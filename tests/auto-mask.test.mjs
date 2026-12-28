import { maskSettings, hasMaskTargets, patternError } from "../mask-settings.js";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { collectMaskRects, maskFrame } from "../auto-mask.js";

function scan(data, fields = [], settings) {
  const nodes = [{ data }];
  const found = [];
  const visible = { left: 10, top: 20, right: 30, bottom: 40 };
  let start;
  const document = {
    documentElement: { clientWidth: 800, clientHeight: 600 },
    createTreeWalker: () => ({ nextNode: () => nodes.shift() }),
    createRange: () => ({
      setStart(_, index) { start = index; },
      setEnd(_, index) { found.push(data.slice(start, index)); },
      getClientRects: () => [visible, { ...visible, top: 700, bottom: 730 }]
    }),
    querySelectorAll: () => fields.map(field => ({ ...field, getBoundingClientRect: () => visible }))
  };
  const result = vm.runInNewContext(`(${collectMaskRects})(settings)`, { settings, document, window: { innerWidth: 800, innerHeight: 600 }, NodeFilter: { SHOW_TEXT: 4 } });
  return { found, result };
}

test("detects email, Japanese phones, IPv4 and card candidates at original offsets", () => {
  const values = ["a+b@example.test", "０９０－１２３４－５６７８", "03-1234-5678", "+81 90 1234 5678", "192.168.0.1", "4111 1111 1111 1111"];
  const { found, result } = scan("📞 " + values.join("、"));
  assert.deepEqual(found, values);
  assert.equal(result.rects.length, values.length);
  assert.ok(!JSON.stringify(result).includes("example.test"));
});

test("ignores dates and invalid IPs, masks sensitive controls and matching text fields", () => {
  const { found, result } = scan("2026-12-16 999.0.0.1", [
    { type: "password" }, { type: "tel" }, { type: "email" },
    { type: "textarea", value: "test@example.org" }, { type: "text", value: "Hello" }
  ]);
  assert.deepEqual(found, []);
  assert.equal(result.rects.length, 4);
});

test("opaque masks cover padded bounds at device resolution before cropping", () => {
  const bitmap = { width: 1600, height: 1200 };
  assert.equal(maskFrame(bitmap), bitmap);
  const operations = [];
  const ctx = { drawImage: () => operations.push("source"), fillRect(...args) { operations.push([this.fillStyle, ...args]); } };
  const document = { createElement: () => ({ getContext: () => ctx }) };
  vm.runInNewContext(`(${maskFrame})(bitmap, masks)`, { bitmap, masks: scan("a@b.org").result, document });
  assert.deepEqual(operations, ["source", ["#000", 14, 34, 52, 52]]);
});

test("masking requires review even for saved quick capture settings", async () => {
  const source = await readFile(new URL("../service_worker.js", import.meta.url), "utf8");
  const validate = vm.runInNewContext(`(${source.slice(source.indexOf("function validateCaptureOptions("), source.indexOf("async function resolveCaptureTab("))})`);
  for (const mode of ["viewport", "element", "region", "scroll-area", "full", "pagination"]) {
    const options = { mode, format: "png", destination: "save", preview: false };
    assert.equal(validate(options).preview, false);
    assert.equal(validate({ ...options, autoMask: true }).preview, true);
  }
});

test("phone only leaves email content, email controls and password fields untouched", () => {
  const fields = [{ type: "email" }, { type: "password" }, { type: "tel" }];
  const { found, result } = scan("me@example.org 090-1234-5678", fields, maskSettings({ types: ["phone"] }));
  assert.deepEqual(found, ["090-1234-5678"]);
  assert.equal(result.rects.length, 2);
});

test("every built-in can be selected independently and previous settings enable all", () => {
  const examples = { email: "a@b.org", phone: "09012345678", card: "4111111111111111", ipv4: "192.0.2.1" };
  for (const [key, value] of Object.entries(examples)) {
    assert.deepEqual(scan(Object.values(examples).join("、"), [], maskSettings({ types: [key] })).found, [value]);
  }
  assert.equal(maskSettings().types.length, 5);
  assert.equal(hasMaskTargets(maskSettings({ types: [] })), false);
});

test("custom patterns match original text and ordinary fields without built-ins", () => {
  const rules = [
    { name: "社員番号", source: "EMP-\\d{6}", enabled: true },
    { name: "部署", source: "営業部", enabled: true },
    { name: "無効", source: "総務部", enabled: false }
  ];
  const config = maskSettings({ types: [], rules });
  const { found, result } = scan("EMP-123456 a@b.org 総務部 営業部", [{ type: "text", value: "営業部" }], config);
  assert.deepEqual(found, ["EMP-123456", "営業部"]);
  assert.equal(result.rects.length, 3);
  assert.equal(hasMaskTargets(config), true);
  assert.equal(hasMaskTargets(maskSettings({ types: [], rules: [rules[2]] })), false);
});

test("invalid, empty and repeated-group custom patterns are rejected", () => {
  for (const source of ["", "[", "a*", "(a+)+", "(foo)\\1", "a".repeat(201)]) assert.ok(patternError(source));
  for (const source of ["EMP-\\d{6}", "営業部|総務部", "[A-Z]+-\\d+"]) assert.equal(patternError(source), "");
});

test("撮影範囲と縦横比が異なるフレームを黒塗り前に拒否する", () => {
  const masks = { width: 1000, height: 600, rects: [] };
  assert.throws(() => maskFrame({ width: 1000, height: 513 }, masks), /マスキング位置/);
  const image = { width: 1250, height: 750 };
  assert.equal(maskFrame(image, masks), image);
});

test("文字クラスやエスケープの後も後方参照とグループの繰り返しを検出する", () => {
  for (const source of [String.raw`[\])+]x`, String.raw`(a)\\1`, "[[)+]x"]) {
    assert.equal(patternError(source), "");
  }
  for (const source of [String.raw`[\]](a)\1`, String.raw`\[(a)+\]`, String.raw`(?<id>a)\k<id>`]) {
    assert.match(patternError(source), /後方参照/);
  }
});

test("隣り合う電話番号がカード候補と重なっても末尾まで隠す", () => {
  const numbers = ["090-1234-5678", "080-9876-5432"];
  const { found } = scan(numbers.join(" "));
  for (const number of numbers) assert.ok(found.includes(number), JSON.stringify(found));
});
