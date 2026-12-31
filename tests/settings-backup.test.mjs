import test from "node:test";
import assert from "node:assert/strict";
import { exportSettings, importSettings, validateBackup } from "../settings-backup.js";
import { defaults } from "../popup-settings.js";

function fixture() {
  const captureSettings = { ...defaults, autoMask: true, maskSettings: {
    types: ["phone"], rules: [{ name: "社員番号", source: "EMP-[0-9]+", enabled: true }]
  } };
  const data = { captureSettings, capturePresets: [{ id: "one", name: "仕事", settings: captureSettings }],
    siteCaptureSettings: { "example.test": captureSettings }, draftRetentionDays: 0, noticeSeconds: 0,
    customAnnotationColors: ["#123abc"], editorToolbarPosition: { x: 1, y: .4, horizontal: false },
    captureFailureHistory: [{ private: true }], seenVersion: "0.2.20" };
  const storage = {
    get: async keys => Object.fromEntries(keys.filter(k => k in data).map(k => [k, data[k]])),
    set: async values => Object.assign(data, values)
  };
  const map = new Map([["interfaceTheme", "dark"], ["editorToolKeys", '{"crop":"7"}']]);
  const local = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  return { data, storage, local, backup: () => exportSettings(storage, local) };
}

test("設定を往復し、マスキングとオフ設定を保持して失敗履歴や既読情報を移さない", async () => {
  const source = fixture();
  const file = JSON.parse(JSON.stringify(await source.backup()));
  assert.equal(file.settings.captureFailureHistory, undefined);
  assert.equal(file.settings.seenVersion, undefined);
  const dest = fixture();
  file.settings.captureFailureHistory = [];
  file.settings.other = "unexpected";
  dest.data.capturePresets = [];
  dest.data.noticeSeconds = 5;
  dest.local.removeItem("interfaceTheme");
  await importSettings(file, dest.storage, dest.local);
  assert.deepEqual(await dest.backup(), await source.backup());
  assert.equal(dest.data.captureFailureHistory.length, 1);
  assert.equal(dest.data.other, undefined);
  assert.equal(dest.local.getItem("interfaceTheme"), "dark");
  assert.equal(JSON.parse(dest.local.getItem("editorToolKeys")).crop, "7");
});

test("不正な設定・正規表現・サイト名・重複プリセットを拒否する", async () => {
  const source = fixture();
  for (const change of [
    f => f.schema++, f => delete f.settings.captureSettings,
    f => f.settings.captureSettings.maskSettings.rules[0].source = "(a+)+",
    f => f.settings.capturePresets.push(f.settings.capturePresets[0]),
    f => f.settings.siteCaptureSettings["bad/path"] = {},
    f => f.settings.noticeSeconds = -10,
    f => f.settings.captureSettings.fixedElements = "unexpected",
    f => f.shortcuts.crop = "Meta+C",
    f => f.settings.capturePresets[0].settings.maskSettings.types = ["unknown"]
  ]) {
    const file = await source.backup();
    change(file);
    assert.throws(() => validateBackup(file));
  }
});

test("旧バックアップは固定要素を隠す設定で読み込める", async () => {
  const file = await fixture().backup();
  delete file.settings.captureSettings.fixedElements;
  delete file.settings.siteCaptureSettings["example.test"].fixedElements;
  delete file.settings.capturePresets[0].settings.fixedElements;
  const result = validateBackup(file).settings;
  assert.equal(result.captureSettings.fixedElements, "hide");
  assert.equal(result.siteCaptureSettings["example.test"].fixedElements, "hide");
  assert.equal(result.capturePresets[0].settings.fixedElements, "hide");
});

test("書き込み失敗時はテーマと編集キーを復元する", async () => {
  const source = fixture();
  const file = await source.backup();
  source.local.setItem("interfaceTheme", "light");
  source.local.removeItem("editorToolKeys");
  source.storage.set = async () => { throw new Error("quota"); };
  await assert.rejects(importSettings(file, source.storage, source.local), /quota/);
  assert.equal(source.local.getItem("interfaceTheme"), "light");
  assert.equal(source.local.getItem("editorToolKeys"), null);
});
