import test from "node:test";
import assert from "node:assert/strict";
import { editorCommand, shiftCrop, toolKeys, duplicateKeys, readBindings } from "../editor-shortcuts.js";

test("ツールのキーは重複せず、英字の大小にかかわらず切り替えられる", () => {
  for (const [tool, key] of Object.entries(toolKeys)) {
    assert.deepEqual(editorCommand({ key: key.toLowerCase() }), { tool });
    assert.deepEqual(editorCommand({ key }), { tool });
  }
});

test("入力中、IME変換中、既存のキーボード操作には割り込まない", () => {
  for (const key of ["r", "Delete", "ArrowLeft"]) {
    for (const field of ["ctrlKey", "metaKey", "altKey", "isComposing", "defaultPrevented"]) {
      assert.equal(editorCommand({ key, [field]: true }), undefined);
    }
    assert.equal(editorCommand({ key, target: { closest: () => true } }), undefined);
  }
  assert.equal(editorCommand({ key: "Backspace", repeat: true }), undefined);
  assert.deepEqual(editorCommand({ key: "Delete" }), { remove: true });
});

test("矢印は1px、Shift併用で10px、切り抜き範囲は元画像の端で止まる", () => {
  const image = { naturalWidth: 100, naturalHeight: 90 };
  const crop = { x: 2, y: 0, width: 95, height: 80 };
  const right = editorCommand({ key: "ArrowRight" });
  assert.deepEqual(shiftCrop(crop, right, image), { ...crop, x: 3 });
  const down = editorCommand({ key: "ArrowDown", shiftKey: true, repeat: true });
  assert.deepEqual(down, { x: 0, y: 10 });
  const bottom = shiftCrop(crop, down, image);
  assert.equal(bottom.y, 10);
  assert.equal(shiftCrop(bottom, down, image), null);
  assert.equal(shiftCrop(crop, { x: -10, y: 0 }, image).x, 0);
});

test("変更したキーと解除したキーを復元し、既定値は保持する", () => {
  const keys = readBindings(JSON.stringify({ crop: "7", rect: "", line: "" }));
  assert.deepEqual(editorCommand({ key: "7" }, keys), { tool: "crop" });
  assert.equal(editorCommand({ key: "c" }, keys), undefined);
  assert.equal(editorCommand({ key: "r" }, keys), undefined);
  assert.equal(duplicateKeys(keys).size, 0);
  assert.deepEqual(editorCommand({ key: "c" }), { tool: "crop" });
});

test("設定が破損した場合と重複した場合は既定値に戻す", () => {
  const invalid = { ...toolKeys, crop: "V" };
  assert.deepEqual([...duplicateKeys(invalid)], ["V"]);
  assert.deepEqual(readBindings(JSON.stringify(invalid)), toolKeys);
  assert.deepEqual(readBindings("{"), toolKeys);
});
