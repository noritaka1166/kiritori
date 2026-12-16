import test from "node:test";
import assert from "node:assert/strict";
import { commandKey, editorCommand, shiftCrop, toolKeys, duplicateKeys, readBindings, shortcutKey, displayKey } from "../editor-shortcuts.js";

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

test("修飾キーとファンクションキーの登録と実行で同じ表記を使う", () => {
  const event = { key: "K", metaKey: true, shiftKey: true };
  const combo = shortcutKey(event);
  assert.equal(combo, "Shift+Meta+K");
  assert.equal(displayKey(combo, true), "⇧⌘K");
  const saved = readBindings(JSON.stringify({ crop: combo, select: "F24", rect: "Fn+F8" }));
  assert.deepEqual(editorCommand(event, saved), { tool: "crop" });
  assert.deepEqual(editorCommand({ key: "F24" }, saved), { tool: "select" });
  assert.deepEqual(editorCommand({ key: "F8", getModifierState: m => m === "Fn" }, saved), { tool: "rect" });
  assert.equal(editorCommand({ key: "F8" }, saved), undefined);
  assert.equal(shortcutKey({ key: "√", code: "KeyV", altKey: true }), "Alt+V");
});

test("取り消し・やり直しと修飾キー単独を割り当てない", () => {
  for (const key of ["Meta", "Control", "Fn", "F25", "Tab", "Delete", "ArrowLeft"]) {
    assert.equal(shortcutKey({ key }), "");
  }
  assert.equal(shortcutKey({ key: "z", ctrlKey: true }), "");
  assert.equal(shortcutKey({ key: "Z", metaKey: true, shiftKey: true }), "");
});

test("標準操作は登録できず、古い設定が残っていても発火しない", () => {
  for (const mod of ["ctrlKey", "metaKey"]) {
    for (const key of ["a", "c", "v", "x", "w", "s", "p", "t", "r", "l", "f", "1", "z", "y"]) {
      const event = { key, [mod]: true };
      assert.equal(shortcutKey(event), "");
      assert.equal(editorCommand(event, { crop: (mod === "ctrlKey" ? "Control+" : "Meta+") + key.toUpperCase() }), undefined);
    }
    for (const key of ["t", "n", "r", "v", "z"]) {
      assert.equal(shortcutKey({ key, [mod]: true, shiftKey: true }), "");
    }
  }
  assert.equal(shortcutKey({ key: "F5" }), "");
  assert.equal(shortcutKey({ key: "F8" }), "F8");
});

test("撮影キーと標準操作だけを解除し、別のツールに移した既定キーを保持する", () => {
  assert.equal(commandKey("⌘⇧8"), "Shift+Meta+8");
  assert.equal(commandKey("Command+Shift+8"), "Shift+Meta+8");
  assert.equal(commandKey("Ctrl+Shift+7"), "Control+Shift+7");
  const blocked = [];
  const saved = readBindings(JSON.stringify({ crop: "Meta+C", rect: "C", line: "Control+Shift+7" }), blocked, commandKey("Ctrl+Shift+7"));
  assert.equal(saved.crop, "");
  assert.equal(saved.line, "");
  assert.equal(saved.rect, "C");
  assert.deepEqual(blocked, ["Meta+C", "Control+Shift+7"]);
});
