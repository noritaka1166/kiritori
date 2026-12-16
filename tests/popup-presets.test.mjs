import test from "node:test";
import assert from "node:assert/strict";
import { preparePreset, sameSettings } from "../popup-presets.js";

test("名前の前後の空白を除き、空欄と重複を拒否する", () => {
  const items = preparePreset([], "", " 仕事 ", { mode: "full" });
  assert.equal(items[0].name, "仕事");
  assert.throws(() => preparePreset(items, "", "　", {}), /入力/);
  assert.throws(() => preparePreset(items, "", "仕事 ", {}), /同じ名前/);
});

test("指定したプリセットだけを上書きし、元の一覧は変更しない", () => {
  const first = preparePreset([], "", "仕事", { mode: "full" });
  const items = preparePreset(first, "", "SNS", { mode: "element" });
  const settings = { destination: "copy", autoMask: true, maskSettings: { phone: true } };
  const id = items[0].id;
  assert.throws(() => preparePreset(items, id, "SNS", settings), /同じ名前/);
  const updated = preparePreset(items, id, "仕事用", settings);
  assert.deepEqual(updated, [{ id, name: "仕事用", settings }, items[1]]);
  assert.equal(items[0].settings.mode, "full");
});

test("ストレージから復元した設定のキー順は無視し、マスクの変更は区別する", () => {
  const settings = { maskSettings: { rules: [{ name: "ID", source: "abc" }] }, mode: "full" };
  const restored = { mode: "full", maskSettings: { rules: [{ source: "abc", name: "ID" }] } };
  assert.ok(sameSettings(settings, restored));
  restored.maskSettings.rules[0].source = "def";
  assert.ok(!sameSettings(settings, restored));
});
