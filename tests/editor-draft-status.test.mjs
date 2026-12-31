import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

test("automatic draft updates stay quiet, report failure, and clear it after recovery", async () => {
  const source = await readFile(new URL("../editor.js", import.meta.url), "utf8");
  const code = source.slice(source.indexOf("function saveDraft()"), source.indexOf("async function deleteDraft()"));
  const notices = [], requests = [];
  let ok = true;
  const context = vm.createContext({
    draftDb: {}, draftData: { id: "draft", retentionDays: 7 }, draftClosed: false,
    history: [{ operations: [] }], redoStack: [], inlineEdit: null, inlineText: { value: "" },
    draftWrite: Promise.resolve(), draftRevision: 0, draftUpdateFailed: false,
    historyForDraft: history => structuredClone(history), structuredClone,
    showDraftStatus: message => notices.push(message),
    chrome: { runtime: { sendMessage: message => { requests.push(message); return Promise.resolve({ ok }); } } }
  });
  vm.runInContext(code, context);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  context.saveDraft(); context.saveDraft(); await flush();
  assert.equal(requests.length, 2); assert.deepEqual(notices, []);
  ok = false; context.saveDraft(); await flush();
  assert.deepEqual(notices, ["下書きを保存できませんでした。"]);
  ok = true; context.saveDraft(); await flush();
  assert.deepEqual(notices, ["下書きを保存できませんでした。", ""]);
  context.draftClosed = true; context.saveDraft(); await flush(); assert.equal(requests.length, 4);
});
