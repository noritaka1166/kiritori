import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { writeClipboardPng } from "../image-clipboard.js";

function write(png, write, focused = true) {
  return vm.runInNewContext(`(${writeClipboardPng})(png)`, {
    png, fetch, document: { hasFocus: () => focused },
    navigator: { clipboard: { write } },
    ClipboardItem: class { constructor(items) { this.items = items; } }
  });
}

test("editor blobs and isolated tab data URLs both write one PNG", async () => {
  const dataUrl = "data:image/png;base64,iVBORw0KGgo=";
  const blob = await (await fetch(dataUrl)).blob();
  for (const input of [blob, dataUrl]) {
    const calls = [];
    assert.equal(await write(input, items => calls.push(items)), true);
    assert.equal(calls.length, 1);
    const item = calls[0][0].items;
    assert.deepEqual(Object.keys(item), ["image/png"]);
    assert.deepEqual(await item["image/png"].arrayBuffer(), await blob.arrayBuffer());
  }
});

test("an unfocused page, a missing API or a rejected write never reports success", async () => {
  const blob = new Blob(["test"], { type: "image/png" });
  let calls = 0;
  const reject = async () => { calls++; throw new Error("denied"); };
  assert.equal(await write(blob, reject, false), false);
  assert.equal(await write(blob, undefined), false);
  assert.equal(await write(new Blob([]), reject), false);
  assert.equal(calls, 0);
  assert.equal(await write(blob, reject), false);
  assert.equal(calls, 1);
});

test("worker skips a second copy and releases pending files on clipboard failure", async () => {
  const source = await readFile(new URL("../service_worker.js", import.meta.url), "utf8");
  const calls = [];
  const copy = vm.runInNewContext(source.slice(source.indexOf("function wantsCopy("), source.indexOf("async function saveCaptureFiles(")) + "\ncopyCaptureArtifact", {
    writeClipboardPng,
    executeInTab: async (id, fn, args) => { calls.push([id, fn, ...args]); return false; },
    offscreenMessage: async message => { calls.push([message.type, ...message.urls]); }
  });
  const artifact = { clipboard: { dataUrl: "image" }, files: [{ url: "blob:test" }] };
  assert.equal(await copy({ destination: "save" }, artifact, 5, false), false);
  assert.equal(await copy({ destination: "both" }, artifact, 5, true), true);
  assert.equal(calls.length, 0);
  await assert.rejects(copy({ destination: "both" }, artifact, 5, false), /クリップボード/);
  assert.deepEqual(calls, [[5, writeClipboardPng, "image"], ["release", "blob:test"]]);
});
