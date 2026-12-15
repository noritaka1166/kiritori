import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { collectMaskRects, maskFrame } from "../auto-mask.js";

function scan(data, fields = []) {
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
  const result = vm.runInNewContext(`(${collectMaskRects})()`, { document, NodeFilter: { SHOW_TEXT: 4 } });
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
