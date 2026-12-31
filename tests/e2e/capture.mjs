import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "../..");
const viewport = { width: 1000, height: 480 };

async function launch(t, scale) {
  const dir = await mkdtemp(join(tmpdir(), "kiritori-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const extension = join(dir, "extension");
  for (const name of await readdir(root)) {
    if (/\.(js|html|css)$/.test(name) || ["icons", "_locales"].includes(name)) {
      await cp(join(root, name), join(extension, name), { recursive: true });
    }
  }
  // captureVisibleTab requires activeTab (user gesture) or <all_urls>.
  const manifest = JSON.parse(await readFile(join(root, "manifest.json")));
  manifest.host_permissions = ["<all_urls>"];
  await writeFile(join(extension, "manifest.json"), JSON.stringify(manifest));
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium", headless: true, viewport, deviceScaleFactor: scale,
    args: [`--force-device-scale-factor=${scale}`, `--disable-extensions-except=${extension}`, `--load-extension=${extension}`, "--force-color-profile=srgb"]
  });
  t.after(() => context.close());
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
  const control = context.pages()[0];
  await control.goto(new URL("/transfer.html", worker.url()).href);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: dir });
  return { dir, page, control, cdp };
}

async function selectArea(page, cdp) {
  await page.waitForSelector("html > div", { timeout: 5000 });
  await page.mouse.click(240, 240);
  // The picker uses a closed shadow root. Locate the actual confirm button.
  const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
  function findButton(node) {
    if (node.nodeName === "BUTTON") return node;
    for (const child of [...node.children ?? [], ...node.shadowRoots ?? []]) {
      const match = findButton(child);
      if (match) return match;
    }
  }
  const { model } = await cdp.send("DOM.getBoxModel", { nodeId: findButton(root).nodeId });
  const [x, y, , , right, bottom] = model.border;
  await page.mouse.click((x + right) / 2, (y + bottom) / 2);
}

async function checkImage(page, file, width, height, offset, scale, tolerance) {
  const result = await page.evaluate(async ({ data, width, height, offset, scale, tolerance }) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    if (img.width !== width || img.height !== height) return [img.width, img.height];
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y++) {
      const expected = (Math.floor((offset + y) / scale) * 71) % 251;
      for (let x = 0; x < width; x++) {
        const actual = pixels[(y * width + x) * 4];
        if (Math.abs(actual - expected) > tolerance) return { x, y, expected, actual };
      }
    }
    return null;
  }, { data: await readFile(file, "base64"), width, height, offset, scale, tolerance });
  assert.equal(result, null, JSON.stringify(result));
}

for (const [mode, format, scale] of [["full", "png", 1], ["full", "png", 2], ["scroll-area", "png", 2], ["full", "pdf", 1]]) {
  test(`${mode} / ${format} / DPR ${scale}`, { timeout: 45000 }, async t => {
    const { page, control, dir, cdp } = await launch(t, scale);
    const area = mode === "scroll-area";
    const width = area ? 377 : viewport.width;
    const height = area ? 763 : 2047;
    const rows = Array.from({ length: height }, (_, i) =>
      `<div style="height:1px;background:rgb(${i * 71 % 251} ${i * 71 % 251} ${i * 71 % 251})"></div>`).join("");
    await page.route("https://fixture.test/**", route => route.fulfill({
      contentType: "text/html", body: `<!doctype html><style>body{margin:0}::-webkit-scrollbar{display:none}
      ${area ? "main{margin:140px 0 0 97px;width:377px;height:211px;overflow:auto;border:4px solid red}" : ""}
      </style><main>${rows}</main>`
    }));
    await page.goto("https://fixture.test/");
    assert.equal(await page.evaluate(() => devicePixelRatio), scale);
    const scrollTop = value => page.evaluate(({ area, value }) => {
      const target = area ? document.querySelector("main") : document.scrollingElement;
      if (value !== undefined) target.scrollTop = value;
      return target.scrollTop;
    }, { area, value });
    assert.equal(await scrollTop(53), 53);
    const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }),
      { mode, format, destination: "save", preview: false, splitOutput: format === "pdf", scrollSpeed: "fast" });
    if (area) await selectArea(page, cdp);
    const response = await capture;
    assert.ok(response.ok, JSON.stringify(response));
    assert.equal(await scrollTop(), 53);
    const files = (await readdir(dir)).filter(name => name.endsWith("." + format));
    assert.equal(files.length, 1);
    const file = join(dir, files[0]);
    if (format === "png") return checkImage(page, file, width * scale, height * scale, 0, scale, 0);
    execFileSync("pdftocairo", ["-png", "-r", "96", file, join(dir, "sheet")]);
    const sheets = (await readdir(dir)).filter(name => name.startsWith("sheet-")).sort();
    assert.equal(sheets.length, Math.ceil(height / viewport.height));
    for (const [index, sheet] of sheets.entries()) {
      const offset = index * viewport.height;
      await checkImage(page, join(dir, sheet), width, Math.min(viewport.height, height - offset), offset, scale, 10);
    }
  });
}


test("region selection can be resized, moved and confirmed with Enter", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><body>Region</body>" }));
  await page.goto("https://fixture.test/");
  const selection = control.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ url: "https://fixture.test/*" });
    const { selectRegion } = await import(chrome.runtime.getURL("page-capture.js"));
    const [result] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: selectRegion, args: ["Select", { done: "Done", cancel: "Cancel" }] });
    return result.result;
  });
  await page.waitForSelector("html > div");
  await page.mouse.move(100, 100); await page.mouse.down(); await page.mouse.move(300, 250); await page.mouse.up();
  await page.mouse.move(300, 250); await page.mouse.down(); await page.mouse.move(350, 280); await page.mouse.up();
  await page.mouse.move(200, 180); await page.mouse.down(); await page.mouse.move(220, 200); await page.mouse.up();
  await page.keyboard.press("Enter");
  assert.deepEqual(await selection, { x: 120, y: 120, width: 250, height: 180 });
});

for (const confirm of ["Enter", "button"]) {
  test(`region output excludes selection UI after ${confirm}`, { timeout: 30000 }, async t => {
    const { page, control, dir, cdp } = await launch(t, 1);
    await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;background:rgb(120,150,180)}</style>' }));
    await page.goto("https://fixture.test/");
    const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "region", format: "png", destination: "save", preview: false });
    await page.waitForSelector("html > div");
    await page.mouse.move(100, 100); await page.mouse.down(); await page.mouse.move(300, 250); await page.mouse.up();
    await page.mouse.move(300, 250); await page.mouse.down(); await page.mouse.move(350, 280); await page.mouse.up();
    if (confirm === "Enter") { await page.mouse.move(450, 350); await page.keyboard.press("Enter"); }
    else {
      const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
      function find(node) { if (node.nodeName === "BUTTON" && !node.attributes?.includes("disabled")) return node; for (const child of [...node.children ?? [], ...node.shadowRoots ?? []]) { const found = find(child); if (found) return found; } }
      const { model } = await cdp.send("DOM.getBoxModel", { nodeId: find(root).nodeId });
      await page.mouse.click((model.border[0] + model.border[4]) / 2, (model.border[1] + model.border[5]) / 2);
    }
    const result = await capture; assert.ok(result.ok, JSON.stringify(result));
    const file = (await readdir(dir)).find(name => name.endsWith(".png")); assert.ok(file);
    const actual = await page.evaluate(async data => {
      const image = new Image(); image.src = "data:image/png;base64," + data; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
      const ctx = canvas.getContext("2d"); ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] !== 120 || pixels[i+1] !== 150 || pixels[i+2] !== 180 || pixels[i+3] !== 255) return { width: image.width, height: image.height, index: i / 4, rgba: Array.from(pixels.slice(i, i + 4)) };
      return { width: image.width, height: image.height };
    }, await readFile(join(dir, file), "base64"));
    assert.deepEqual(actual, { width: 250, height: 180 });
  });
}

test("region selection cancels with Escape", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><body>Region</body>" }));
  await page.goto("https://fixture.test/");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "region", format: "png", destination: "save", preview: false });
  await page.waitForSelector("html > div");
  await page.mouse.move(100, 100); await page.mouse.down(); await page.mouse.move(300, 250); await page.mouse.up();
  await page.keyboard.press("Escape");
  assert.equal((await capture).cancelled, true);
  assert.equal(await page.locator("html > div").count(), 0);
});

test("element selection handles parent navigation and Escape from an input", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="parent" style="position:absolute;left:100px;top:100px;width:300px;height:200px"><input id="child" style="margin:30px;width:100px;height:30px"></div>' }));
  await page.goto("https://fixture.test/");
  await page.locator("#child").focus();
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "element", format: "png", destination: "save", preview: false });
  await page.waitForSelector("html > div");
  await page.mouse.move(150, 150);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Escape");
  const result = await capture;
  assert.equal(result.cancelled, true, JSON.stringify(result));
  assert.equal(await page.locator("html > div").count(), 0);
});

test("editor crop stays pending, resizes, cancels, and preserves undo", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><body style="background:#abc">Editor</body>' }));
  await page.goto("https://fixture.test/");
  const newPage = page.context().waitForEvent("page", { timeout: 10000 });
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "viewport", format: "png", destination: "save", preview: true });
  const editor = await newPage;
  await editor.waitForURL(/editor\.html/);
  await editor.waitForFunction(() => !document.querySelector("#export").disabled, null, { timeout: 10000 });
  const canvas = editor.locator("#canvas");
  const original = await canvas.evaluate(el => ({ width: el.width, height: el.height }));
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  const drag = async (x1, y1, x2, y2) => { await editor.mouse.move(x1, y1); await editor.mouse.down(); await editor.mouse.move(x2, y2); await editor.mouse.up(); };
  await drag(box.x + 100, box.y + 100, box.x + 300, box.y + 250);
  assert.deepEqual(await canvas.evaluate(el => ({ width: el.width, height: el.height })), original);
  await drag(box.x + 300, box.y + 250, box.x + 340, box.y + 280);
  await editor.keyboard.press("Escape");
  assert.deepEqual(await canvas.evaluate(el => ({ width: el.width, height: el.height })), original);
  await drag(box.x + 100, box.y + 100, box.x + 300, box.y + 250);
  await drag(box.x + 300, box.y + 250, box.x + 340, box.y + 280);
  await editor.keyboard.press("Enter");
  const cropped = await canvas.evaluate(el => ({ width: el.width, height: el.height }));
  assert.ok(cropped.width > 200 && cropped.height > 150, JSON.stringify(cropped));
  await editor.locator("#undo").click();
  assert.deepEqual(await canvas.evaluate(el => ({ width: el.width, height: el.height })), original);
  await editor.locator("#redo").click();
  assert.deepEqual(await canvas.evaluate(el => ({ width: el.width, height: el.height })), cropped);
  editor.once("dialog", dialog => dialog.accept());
  await editor.locator("#cancel").click();
  assert.equal((await capture).cancelled, true);
});

test("element ArrowUp selects the parent and Enter captures it", { timeout: 30000 }, async t => {
  const { page, control, dir } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="parent" style="position:absolute;left:100px;top:100px;width:300px;height:200px;background:red"><div style="position:absolute;left:30px;top:30px;width:100px;height:40px;background:blue"></div></div>' }));
  await page.goto("https://fixture.test/");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "element", format: "png", destination: "save", preview: false });
  await page.waitForSelector("html > div");
  await page.mouse.move(150, 150);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  const result = await capture;
  assert.ok(result.ok, JSON.stringify(result));
  const file = (await readdir(dir)).find(name => name.endsWith(".png"));
  assert.ok(file);
  const size = await page.evaluate(async data => { const img = new Image(); img.src = "data:image/png;base64," + data; await img.decode(); return [img.width, img.height]; }, await readFile(join(dir, file), "base64"));
  assert.deepEqual(size, [300, 200]);
});
