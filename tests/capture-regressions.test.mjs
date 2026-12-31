import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { createCaptureStatusTracker } from "../capture-status.js";
import { downloadFile } from "../download-files.js";

test("pagination capture normalizes hidden options at the worker boundary", async () => {
  const source = await readFile(new URL("../service_worker.js", import.meta.url), "utf8");
  const fn = source.slice(source.indexOf("function validateCaptureOptions("), source.indexOf("async function resolveCaptureTab("));
  const validate = vm.runInNewContext(`(${fn.trim()})`);
  const original = { mode: "pagination", format: "png", destination: "both", removeAds: true, manualHide: true };
  const result = validate(original);
  assert.equal(result.destination, "save");
  assert.equal(result.removeAds, false);
  assert.equal(result.manualHide, false);
  assert.equal(original.removeAds, true);
});

test("old jobs and older updates cannot replace the latest capture status", () => {
  const tracker = createCaptureStatusTracker();
  assert.equal(tracker.accept({ jobId: "old", revision: 4 }), true);
  assert.equal(tracker.accept({ jobId: "new", revision: 5 }), true);
  assert.equal(tracker.accept({ jobId: "old", revision: 6 }), false);
  assert.equal(tracker.accept({ jobId: "new", revision: 4 }), false);
  assert.deepEqual(tracker.current(), { jobId: "new", revision: 5 });
  assert.equal(tracker.accept({ jobId: "after-restart", revision: 1 }), true);
});

function mockDownloads(start, search) {
  const listeners = new Set();
  return {
    listeners,
    onChanged: { addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn) },
    emit(delta) { for (const fn of listeners) fn(delta); },
    download: start,
    search
  };
}

test("waits for completed downloads before reporting success", async () => {
  const downloads = mockDownloads(async () => 42, async () => [{ id: 42, state: "in_progress" }]);
  let finished = false;
  const promise = downloadFile(downloads, {}).then(() => { finished = true; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(finished, false);
  downloads.emit({ id: 42, state: { current: "complete" } });
  await promise;
  assert.equal(finished, true);
  assert.equal(downloads.listeners.size, 0);
});

test("handles completion before download returns and rejects interrupted downloads", async () => {
  let downloads;
  downloads = mockDownloads(async () => { downloads.emit({ id: 7, state: { current: "complete" } }); return 7; }, async () => [{ state: "complete" }]);
  await downloadFile(downloads, {});
  assert.equal(downloads.listeners.size, 0);
  downloads = mockDownloads(async () => 8, async () => [{ state: "interrupted", error: "FILE_NO_SPACE" }]);
  await assert.rejects(downloadFile(downloads, {}), /FILE_NO_SPACE/);
  assert.equal(downloads.listeners.size, 0);
});

test("reports a download that becomes interrupted after it starts", async () => {
  const downloads = mockDownloads(async () => 9, async () => [{ state: "in_progress" }]);
  const result = downloadFile(downloads, {});
  await new Promise(resolve => setImmediate(resolve));
  downloads.emit({ id: 9, state: { current: "interrupted" }, error: { current: "NETWORK_FAILED" } });
  await assert.rejects(result, /NETWORK_FAILED/);
  assert.equal(downloads.listeners.size, 0);
});

test("only the initiating popup closes after the worker resolves the capture tab", async () => {
  const source = await readFile(new URL("../popup.js", import.meta.url), "utf8");
  const listener = source.slice(source.indexOf("chrome.runtime.onMessage.addListener("), source.indexOf("openEditor.addEventListener("));
  const worker = await readFile(new URL("../service_worker.js", import.meta.url), "utf8");
  const progress = worker.slice(worker.indexOf("function captureStatus("), worker.indexOf("function captureBadgeText("));
  let receive;
  let closed = 0;
  let rendered = 0;
  const popup = vm.createContext({
    chrome: { runtime: { onMessage: { addListener(fn) { receive = fn; } } } },
    window: { close() { closed++; } },
    pendingRequestId: "mine",
    renderCaptureStatus() { rendered++; }
  });
  vm.runInContext(listener, popup);
  const report = vm.runInNewContext(progress + "\nreportCapture", {
    captureRevision: 0, lastCaptureStatus: null,
    chrome: { runtime: { sendMessage(message) { receive(message); return Promise.resolve(); } } }
  });
  const job = { mode: "element", active: true, phase: "preparing", requestId: "mine" };
  report(job);
  report({ ...job, tabId: 1, requestId: "other" });
  report({ ...job, tabId: 1, active: false, phase: "error" });
  assert.equal(closed, 0);
  report(job, { tabId: 1 });
  assert.equal(closed, 1);
  popup.pendingRequestId = null;
  report(job, { phase: "selecting" });
  assert.equal(closed, 1);
  assert.equal(rendered, 4);
});

test("画像処理との通信が準備中に切れてもページを復元する", async () => {
  const source = await readFile(new URL("../service_worker.js", import.meta.url), "utf8");
  const fn = source.slice(source.indexOf("async function captureFullPage("), source.indexOf("async function captureFullPageFrames("));
  const calls = [];
  const capture = vm.runInNewContext(`(${fn.trim()})`, {
    prepareFullPage: "prepare", restoreFullPage: "restore", updateFullPageProgress: "progress", kiriT: text => text,
    executeInTab: async (id, action) => { calls.push([id, action]); return {}; },
    makeFileStem: () => "test",
    offscreenMessage: async () => { throw new Error("message port closed"); }
  });
  await assert.rejects(capture({ id: 3 }, {}, {}, {}), /message port closed/);
  assert.deepEqual(calls, [[3, "progress"], [3, "prepare"], [3, "progress"], [3, "restore"]]);
});

test("retake releases the capture before opening settings without starting another capture", async () => {
  const source = await readFile(new URL("../service_worker.js", import.meta.url), "utf8");
  const start = source.slice(source.indexOf("async function startCapture("), source.indexOf("async function handleCapture("));
  const open = source.slice(source.indexOf("async function openRetakeSettings("), source.indexOf("function assertRetakeAllowed("));
  const tab = { id: 7, active: true, windowId: 3, url: "https://example.com/" };
  const options = { mode: "region" };
  const events = [];
  const context = {
    activeCapture: null, badgeTimers: new Map(),
    reportCapture(job, changes) { Object.assign(job, changes); events.push(job.phase); },
    async handleCapture(settings, target, job) {
      job.editorOptions = settings;
      events.push("capture");
      return { retake: true, tab: target };
    },
    chrome: {
      storage: { session: { async set({ retakeSettings }) { events.push(retakeSettings.options.mode); } } },
      tabs: { async get() { return tab; } },
      action: { async openPopup({ windowId }) { events.push(context.activeCapture, windowId); } }
    }
  };
  const capture = vm.runInNewContext(start + open + "\nstartCapture", context);
  assert.equal((await capture(options, tab)).retake, true);
  assert.deepEqual(events, ["preparing", "capture", "idle", "region", null, 3]);
});
