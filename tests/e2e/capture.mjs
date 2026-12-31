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
    const pdfArgs = ["-png", "-r", "96", file, join(dir, "sheet")];
    if (process.platform !== "darwin") execFileSync("/usr/bin/pdftocairo", pdfArgs);
    else if (process.arch === "arm64") execFileSync("/opt/homebrew/bin/pdftocairo", pdfArgs);
    else execFileSync("/usr/local/bin/pdftocairo", pdfArgs);
    const sheets = (await readdir(dir)).filter(name => name.startsWith("sheet-")).sort();
    assert.equal(sheets.length, Math.ceil(height / viewport.height));
    for (const [index, sheet] of sheets.entries()) {
      const offset = index * viewport.height;
      await checkImage(page, join(dir, sheet), width, Math.min(viewport.height, height - offset), offset, scale, 10);
    }
  });
}

test("full-page capture uses viewport height on a quirks-mode page", { timeout: 45000 }, async t => {
  const { page, control, dir } = await launch(t, 1);
  const height = 1237;
  const rows = Array.from({ length: height }, (_, i) => `<div style="height:1px;background:rgb(${i * 71 % 251} ${i * 71 % 251} ${i * 71 % 251})"></div>`).join("");
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: `<html><style>html{overflow-y:scroll}body{margin:0}::-webkit-scrollbar{display:none}</style><body>${rows}</body></html>` }));
  await page.goto("https://fixture.test/");
  assert.equal(await page.evaluate(() => document.compatMode), "BackCompat");
  assert.ok(await page.evaluate(() => document.documentElement.clientHeight > innerHeight));
  const response = await control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "full", format: "png", destination: "save", preview: false, scrollSpeed: "fast" });
  assert.ok(response.ok, JSON.stringify(response));
  const file = (await readdir(dir)).find(name => name.endsWith(".png")); assert.ok(file);
  await checkImage(page, join(dir, file), viewport.width, height, 0, 1, 0);
});

for (const policy of ["hide", "first"]) {
  test(`full-page capture: fixed and sticky elements ${policy}`, { timeout: 30000 }, async t => {
    const { page, control, dir } = await launch(t, 1);
    await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;background:white}body{height:1300px}#fixed{position:fixed;top:0;left:0;width:50%;height:40px;background:rgb(220,20,30);z-index:3}#sticky{position:sticky;top:0;margin-left:50%;width:50%;height:40px;background:rgb(20,40,220)}</style><div id="fixed"></div><div id="sticky"></div>' }));
    await page.goto("https://fixture.test/"); await page.evaluate(() => window.scrollTo(0,130));
    const before = await page.evaluate(() => ({ y: scrollY, fixed: getComputedStyle(document.querySelector("#fixed")).visibility, sticky: getComputedStyle(document.querySelector("#sticky")).visibility }));
    const result = await control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "full", format: "png", destination: "save", preview: false, scrollSpeed: "fast", fixedElements: policy });
    assert.ok(result.ok, JSON.stringify(result));
    assert.deepEqual(await page.evaluate(() => ({ y: scrollY, fixed: getComputedStyle(document.querySelector("#fixed")).visibility, sticky: getComputedStyle(document.querySelector("#sticky")).visibility })), before);
    assert.equal(await page.locator("[data-localcapture-hidden]").count(), 0);
    const file = (await readdir(dir)).find(name => name.endsWith(".png")); assert.ok(file);
    const pixels = await page.evaluate(async data => { const image = new Image(); image.src = "data:image/png;base64," + data; await image.decode(); const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const ctx = c.getContext("2d"); ctx.drawImage(image, 0, 0); return { size: [image.width,image.height], colors: [[10,10],[510,10],[10,490],[510,490],[10,970]].map(([x,y]) => Array.from(ctx.getImageData(x,y,1,1).data)) }; }, await readFile(join(dir, file), "base64"));
    const white = [255,255,255,255], red = [220,20,30,255], blue = [20,40,220,255];
    assert.deepEqual(pixels, { size: [1000,1300], colors: [policy === "first" ? red : white, policy === "first" ? blue : white, white, white, white] });
  });
}

test("cancelling first-screen capture restores hidden elements and scroll position", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>body{margin:0;height:3000px}header{position:fixed;top:0;height:40px;background:red}</style><header>Header</header>' }));
  await page.goto("https://fixture.test/"); await page.evaluate(() => scrollTo(0,130));
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "full", format: "png", destination: "save", preview: false, scrollSpeed: "slow", fixedElements: "first" });
  await page.waitForFunction(() => document.querySelector("header")?.dataset.localcaptureHidden === "1");
  await control.evaluate(() => chrome.runtime.sendMessage({ type: "capture:cancel" }));
  assert.equal((await capture).cancelled, true);
  assert.deepEqual(await page.evaluate(() => ({ scroll: scrollY, visibility: getComputedStyle(document.querySelector("header")).visibility, hidden: document.querySelector("header").dataset.localcaptureHidden !== undefined })), { scroll: 130, visibility: "visible", hidden: false });
});

test("popup saves and restores the fixed-elements option for full-page capture", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><body>Fixture</body>" }));
  await page.goto("https://fixture.test/");
  const popup = await page.context().newPage(); await popup.goto(new URL("/popup.html", control.url()).href);
  await popup.waitForFunction(() => !document.querySelector('#preset-open').disabled);
  await popup.locator('[name="mode"][value="full"]').check();
  await popup.locator("#advanced-settings > summary").click();
  assert.equal(await popup.locator("#fixed-elements").inputValue(), "hide");
  await popup.locator("#fixed-elements").selectOption("first");
  await popup.waitForFunction(async () => (await chrome.storage.local.get("captureSettings")).captureSettings?.fixedElements === "first");
  await popup.reload(); await popup.waitForFunction(() => !document.querySelector('#preset-open').disabled);
  assert.equal(await popup.locator("#fixed-elements").inputValue(), "first");
  assert.equal(await popup.locator("#fixed-elements-setting").evaluate(el => el.hidden), false);
  await popup.evaluate(async () => { const { captureSettings } = await chrome.storage.local.get("captureSettings"); delete captureSettings.fixedElements; await chrome.storage.local.set({ captureSettings, capturePresets: [{ id: "legacy", name: "Legacy", settings: captureSettings }] }); });
  await popup.reload(); await popup.waitForFunction(() => !document.querySelector('#preset-open').disabled);
  assert.equal(await popup.locator("#fixed-elements").inputValue(), "hide");
  assert.equal(await popup.locator("#preset-picker").inputValue(), "legacy");
  await popup.locator('[name="mode"][value="viewport"]').check();
  assert.equal(await popup.locator("#fixed-elements-setting").evaluate(el => el.hidden), true);
});

test("pagination full-page capture keeps the first-screen header on every page", { timeout: 45000 }, async t => {
  const { page, control, dir } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;background:white}body{height:1000px}header{position:fixed;top:0;left:0;width:100%;height:40px;background:rgb(220,20,30)}button{position:absolute;top:100px;left:100px}</style><header></header><button id="next">Next</button><p id="counter">Page one</p><script>document.querySelector("#next").onclick=()=>{document.querySelector("#counter").textContent="Page two"}</script>' }));
  await page.goto("https://fixture.test/");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "pagination", paginationScope: "full", paginationLimit: 2, paginationWait: 500, format: "png", destination: "save", preview: false, scrollSpeed: "fast", fixedElements: "first" });
  await page.waitForSelector("html > div"); await page.locator("#next").click();
  assert.ok((await capture).ok);
  const files = (await readdir(dir)).filter(name => name.endsWith(".png")).sort(); assert.equal(files.length, 2);
  for (const file of files) {
    const pixels = await page.evaluate(async data => { const image = new Image(); image.src = "data:image/png;base64," + data; await image.decode(); const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const ctx = c.getContext("2d"); ctx.drawImage(image,0,0); return [[10,10],[10,490]].map(([x,y]) => Array.from(ctx.getImageData(x,y,1,1).data)); }, await readFile(join(dir,file), "base64"));
    assert.deepEqual(pixels, [[220,20,30,255],[255,255,255,255]]);
  }
});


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
      function find(node) {
        if (node.nodeName === "BUTTON" && !node.attributes?.includes("disabled")) return node;
        for (const child of [...node.children ?? [], ...node.shadowRoots ?? []]) {
          const found = find(child);
          if (found) return found;
        }
      }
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
  await page.mouse.click(150, 150);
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

test("editor selects overlapping rectangles and edits multiline text through export", { timeout: 45000 }, async t => {
  const { page, control, dir } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>body{background:#fff}</style>' }));
  await page.goto("https://fixture.test/");
  const editorPromise = page.context().waitForEvent("page");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "viewport", format: "png", destination: "save", preview: true });
  const editor = await editorPromise;
  await editor.waitForURL(/editor\.html/);
  await editor.waitForFunction(() => !document.querySelector("#export").disabled);
  const canvas = editor.locator("#canvas"); await canvas.scrollIntoViewIfNeeded();
  const at = async (x, y) => { const b = await canvas.boundingBox(); return [b.x + x, b.y + y]; };
  const drag = async (x1, y1, x2, y2) => { const a = await at(x1, y1), b = await at(x2, y2); await editor.mouse.move(...a); await editor.mouse.down(); await editor.mouse.move(...b); await editor.mouse.up(); };
  await editor.locator('[data-tool="rect"]').click();
  assert.match(await editor.locator("#size-label-text").textContent(), /thickness|太さ/i);
  await drag(400, 80, 730, 300); await drag(480, 130, 680, 260);
  await editor.locator('[data-tool="select"]').click();
  await drag(550, 190, 570, 210);
  assert.match(await editor.locator("#object-size-label-text").textContent(), /thickness|太さ/i);
  const box = editor.locator("#object-box");
  const xAfter = Number(await box.getAttribute("x"));
  assert.ok(xAfter > 600 && xAfter < 650, String(xAfter));
  const handle = editor.locator("#text-resize-handle");
  const h = await handle.boundingBox(); await editor.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await editor.mouse.down(); await editor.mouse.move(h.x + h.width / 2 + 25, h.y + h.height / 2 + 20); await editor.mouse.up();
  const widthAfter = Number(await box.getAttribute("width")); assert.ok(widthAfter > 260, String(widthAfter));
  await editor.locator("#undo").click(); await editor.mouse.click(...await at(570, 210)); assert.ok(Number(await box.getAttribute("width")) < widthAfter);
  await editor.locator("#redo").click(); await editor.mouse.click(...await at(570, 210)); assert.equal(Number(await box.getAttribute("width")), widthAfter);
  const withoutText = await canvas.evaluate(el => el.toDataURL("image/png"));
  await editor.locator('[data-tool="text"]').click();
  await editor.mouse.click(...await at(450, 100));
  const field = editor.locator("#inline-text");
  await field.pressSequentially("Long first line"); await field.press("Shift+Enter"); await field.press("Shift+Enter"); await field.pressSequentially("short");
  await field.evaluate(el => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true })));
  await field.evaluate(el => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 229, bubbles: true })));
  assert.equal(await field.isVisible(), true);
  assert.equal(await field.inputValue(), "Long first line\n\nshort");
  await field.press("Enter");
  assert.equal(await field.isVisible(), false);
  const selectedHeight = Number(await box.getAttribute("height")); assert.ok(selectedHeight >= 100, String(selectedHeight));
  await editor.mouse.click(...await at(460, 185));
  assert.equal(await field.inputValue(), "Long first line\n\nshort");
  await field.press("End"); await field.pressSequentially(" edited"); await field.press("Enter");
  assert.equal(await editor.locator("#object-text").inputValue(), "Long first line\n\nshort edited");
  await editor.locator("#undo").click(); await editor.mouse.click(...await at(460, 185)); assert.equal(await field.inputValue(), "Long first line\n\nshort");
  await field.press("Enter"); await editor.locator("#redo").click(); await editor.mouse.click(...await at(460, 185)); assert.equal(await field.inputValue(), "Long first line\n\nshort edited"); await field.press("Enter");
  const before = await canvas.evaluate(el => el.toDataURL("image/png"));
  const linePixels = await editor.evaluate(async ({ withoutText, before }) => {
    const load = async src => { const img = new Image(); img.src = src; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0); return ctx.getImageData(0, 0, c.width, c.height).data; };
    const [oldPixels, newPixels] = await Promise.all([load(withoutText), load(before)]);
    const scale = document.querySelector("#canvas").getBoundingClientRect().width / 1000;
    const left = Math.floor(450 / scale), top = Math.floor(100 / scale);
    const counts = [0, 0, 0];
    for (let line = 0; line < 3; line++) for (let y = top + line * 45; y < top + (line + 1) * 45; y++) for (let x = left; x < left + 300; x++) { const i = (y * 1000 + x) * 4; if (oldPixels[i] !== newPixels[i] || oldPixels[i+1] !== newPixels[i+1] || oldPixels[i+2] !== newPixels[i+2]) counts[line]++; }
    return counts;
  }, { withoutText, before });
  assert.ok(linePixels[0] > 0 && linePixels[2] > 0, JSON.stringify(linePixels));
  assert.equal(linePixels[1], 0, JSON.stringify(linePixels));
  await editor.locator("#export").click(); assert.ok((await capture).ok);
  const file = (await readdir(dir)).find(name => name.endsWith(".png")); assert.ok(file);
  const comparison = await page.evaluate(async ({ before, data }) => {
    const load = async src => { const img = new Image(); img.src = src; await img.decode(); return img; };
    const [a, b] = await Promise.all([load(before), load("data:image/png;base64," + data)]);
    const sample = img => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0); return ctx.getImageData(0, 0, c.width, c.height).data; };
    const first = sample(a), second = sample(b); let changed = 0;
    for (let i = 0; i < first.length; i++) if (first[i] !== second[i]) changed++;
    return { changed, width: b.width, height: b.height };
  }, { before, data: await readFile(join(dir, file), "base64") });
  assert.deepEqual(comparison, { changed: 0, width: 1000, height: 480 });
});

for (const effect of ["redact", "mosaic", "marker"]) {
  test(`editor selects, moves, resizes and deletes ${effect}`, { timeout: 30000 }, async t => {
    const { page, control } = await launch(t, 1);
    await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;min-height:100%;background:repeating-linear-gradient(90deg,#fff 0 7px,#000 7px 14px)}</style>' }));
    await page.goto("https://fixture.test/");
    const editorPromise = page.context().waitForEvent("page");
    const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "viewport", format: "png", destination: "save", preview: true });
    const editor = await editorPromise; await editor.waitForURL(/editor\.html/); await editor.waitForFunction(() => !document.querySelector("#export").disabled);
    const canvas = editor.locator("#canvas"); await canvas.scrollIntoViewIfNeeded();
    const at = async (x, y) => { const b = await canvas.boundingBox(); return [b.x + x, b.y + y]; };
    const drag = async (x1, y1, x2, y2) => { const a = await at(x1,y1), b = await at(x2,y2); await editor.mouse.move(...a); await editor.mouse.down(); await editor.mouse.move(...b); await editor.mouse.up(); };
    const baseline = await canvas.evaluate(el => el.toDataURL());
    await editor.locator(`[data-tool="${effect}"]`).click();
    await drag(500, 240, 730, 340);
    const initial = await canvas.evaluate(el => el.toDataURL()); assert.ok(initial !== baseline, `effect ${effect} changed the canvas`);
    await editor.locator('[data-tool="select"]').click(); await drag(580, 280, 600, 300);
    assert.equal(await editor.locator("#object-controls").isVisible(), true);
    assert.equal(await editor.locator("#object-size-label").isVisible(), false);
    assert.equal(await editor.locator("#palette-panel").isVisible(), effect !== "mosaic");
    const box = editor.locator("#object-box"); assert.ok(Number(await box.getAttribute("x")) > 610);
    const handle = await editor.locator("#text-resize-handle").boundingBox();
    await editor.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2); await editor.mouse.down(); await editor.mouse.move(handle.x + handle.width / 2 + 20, handle.y + handle.height / 2 + 15); await editor.mouse.up();
    const resized = await canvas.evaluate(el => el.toDataURL()); assert.notEqual(resized, initial);
    if (effect === "marker") await editor.keyboard.press("Delete");
    else await editor.locator("#object-delete").click();
    assert.equal(await canvas.evaluate(el => el.toDataURL()), baseline);
    await editor.locator("#undo").click(); assert.equal(await canvas.evaluate(el => el.toDataURL()), resized);
    await editor.locator("#redo").click(); assert.equal(await canvas.evaluate(el => el.toDataURL()), baseline);
    editor.once("dialog", dialog => dialog.accept()); await editor.locator("#cancel").click(); assert.equal((await capture).cancelled, true);
  });
}

test("ellipse interior selects the topmost shape and supports moving and resizing", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;background:#fff}</style>' }));
  await page.goto("https://fixture.test/");
  const editorPromise = page.context().waitForEvent("page");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "viewport", format: "png", destination: "save", preview: true });
  const editor = await editorPromise; await editor.waitForURL(/editor\.html/); await editor.waitForFunction(() => !document.querySelector("#export").disabled);
  const canvas = editor.locator("#canvas"); await canvas.scrollIntoViewIfNeeded();
  const at = async (x, y) => { const b = await canvas.boundingBox(); return [b.x + x, b.y + y]; };
  const drag = async (x1, y1, x2, y2) => { const a = await at(x1,y1), b = await at(x2,y2); await editor.mouse.move(...a); await editor.mouse.down(); await editor.mouse.move(...b); await editor.mouse.up(); };
  await editor.locator('[data-tool="rect"]').click(); await drag(400, 80, 740, 320);
  await editor.locator('[data-tool="ellipse"]').click(); await drag(480, 140, 700, 280);
  await editor.locator('[data-tool="select"]').click(); await drag(580, 210, 600, 230);
  assert.match(await editor.locator("#object-label").textContent(), /ellipse|丸/i);
  const box = editor.locator("#object-box"); const x = Number(await box.getAttribute("x")); assert.ok(x > 600 && x < 650, String(x));
  const initialWidth = Number(await box.getAttribute("width"));
  const handle = await editor.locator("#text-resize-handle").boundingBox();
  await editor.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2); await editor.mouse.down(); await editor.mouse.move(handle.x + handle.width / 2 + 20, handle.y + handle.height / 2 + 15); await editor.mouse.up();
  assert.ok(Number(await box.getAttribute("width")) > initialWidth);
  await editor.locator("#undo").click(); await editor.mouse.click(...await at(600, 230)); assert.equal(Number(await box.getAttribute("width")), initialWidth);
  editor.once("dialog", dialog => dialog.accept()); await editor.locator("#cancel").click(); assert.equal((await capture).cancelled, true);
});

test("Alt-click cycles overlapping annotations without changing them", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;background:#fff}</style>' }));
  await page.goto("https://fixture.test/");
  const editorPromise = page.context().waitForEvent("page");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "viewport", format: "png", destination: "save", preview: true });
  const editor = await editorPromise; await editor.waitForURL(/editor\.html/); await editor.waitForFunction(() => !document.querySelector("#export").disabled);
  const canvas = editor.locator("#canvas"); await canvas.scrollIntoViewIfNeeded();
  const at = async (x,y) => { const b = await canvas.boundingBox(); return [b.x+x,b.y+y]; };
  const drag = async (x1,y1,x2,y2) => { const a = await at(x1,y1), b = await at(x2,y2); await editor.mouse.move(...a); await editor.mouse.down(); await editor.mouse.move(...b); await editor.mouse.up(); };
  await editor.locator('[data-tool="rect"]').click(); await drag(400, 90, 740, 320);
  await editor.locator('[data-tool="ellipse"]').click(); await drag(460, 130, 720, 290);
  await editor.locator('[data-tool="marker"]').click(); await drag(510, 170, 680, 270);
  const original = await canvas.evaluate(el => el.toDataURL());
  await editor.locator('[data-tool="select"]').click(); await editor.mouse.click(...await at(580, 210));
  const label = editor.locator("#object-label"); assert.match(await label.textContent(), /marker|マーカー/i);
  const cycle = async () => { await editor.keyboard.down("Alt"); await editor.mouse.click(...await at(580, 210)); await editor.keyboard.up("Alt"); };
  await cycle(); assert.match(await label.textContent(), /ellipse|丸/i);
  await cycle(); assert.match(await label.textContent(), /rectangle|四角/i);
  await cycle(); assert.match(await label.textContent(), /marker|マーカー/i);
  assert.equal(await canvas.evaluate(el => el.toDataURL()), original);
  await cycle(); await cycle();
  await drag(580, 210, 600, 225); assert.match(await label.textContent(), /rectangle|四角/i);
  const moved = await canvas.evaluate(el => el.toDataURL()); assert.notEqual(moved, original);
  await drag(600, 225, 610, 235); assert.match(await label.textContent(), /rectangle|四角/i);
  assert.notEqual(await canvas.evaluate(el => el.toDataURL()), moved);
  await editor.locator("#undo").click(); assert.equal(await canvas.evaluate(el => el.toDataURL()), moved);
  await editor.locator("#undo").click(); assert.equal(await canvas.evaluate(el => el.toDataURL()), original);
  await editor.locator("#redo").click(); assert.notEqual(await canvas.evaluate(el => el.toDataURL()), original);
  editor.once("dialog", dialog => dialog.accept()); await editor.locator("#cancel").click(); assert.equal((await capture).cancelled, true);
});

test("arrow key edits save the draft without repeated status notifications", { timeout: 30000 }, async t => {
  const { page, control } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;background:#fff}</style>' }));
  await page.goto("https://fixture.test/");
  const editorPromise = page.context().waitForEvent("page");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "viewport", format: "png", destination: "save", preview: true });
  const editor = await editorPromise; await editor.waitForURL(/editor\.html/); await editor.waitForFunction(() => !document.querySelector("#export").disabled);
  const canvas = editor.locator("#canvas"); await canvas.scrollIntoViewIfNeeded();
  const at = async (x,y) => { const b = await canvas.boundingBox(); return [b.x+x,b.y+y]; };
  await editor.locator('[data-tool="rect"]').click();
  await editor.mouse.move(...await at(450, 140)); await editor.mouse.down(); await editor.mouse.move(...await at(700, 300)); await editor.mouse.up();
  await editor.locator('[data-tool="select"]').click(); await editor.mouse.click(...await at(550, 210));
  await editor.waitForFunction(() => document.querySelector("#draft-status").textContent === "", null, { timeout: 6000 });
  const draftId = new URL(editor.url()).searchParams.get("job");
  const getDraft = () => editor.evaluate(async id => (await import(chrome.runtime.getURL("draft-store.js"))).draftStore.get(id), draftId);
  await editor.waitForFunction(async id => { const store = (await import(chrome.runtime.getURL("draft-store.js"))).draftStore; return (await store.get(id))?.history.at(-1).operations.length === 1; }, draftId);
  const previousX = (await getDraft()).history.at(-1).operations[0].x;
  await editor.evaluate(() => { window.testDraftMessages = []; const node = document.querySelector("#draft-status"); window.testDraftObserver = new MutationObserver(() => window.testDraftMessages.push(node.textContent)); window.testDraftObserver.observe(node, { childList: true, characterData: true, subtree: true }); });
  await editor.keyboard.press("ArrowRight"); await editor.keyboard.press("ArrowRight"); await editor.keyboard.press("ArrowRight");
  await editor.waitForFunction(async ({ id, x }) => { const store = (await import(chrome.runtime.getURL("draft-store.js"))).draftStore; return (await store.get(id))?.history.at(-1).operations[0]?.x === x + 3; }, { id: draftId, x: previousX });
  assert.deepEqual(await editor.evaluate(() => window.testDraftMessages), []);
  editor.once("dialog", dialog => dialog.accept()); await editor.locator("#cancel").click(); assert.equal((await capture).cancelled, true);
});

test("selected mosaic grain can be changed, undone, redone and exported", { timeout: 30000 }, async t => {
  const { page, control, dir } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><style>html,body{margin:0;min-height:100%;background:repeating-linear-gradient(90deg,#fff 0 7px,#000 7px 14px)}</style>' }));
  await page.goto("https://fixture.test/");
  const editorPromise = page.context().waitForEvent("page");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "viewport", format: "png", destination: "save", preview: true });
  const editor = await editorPromise; await editor.waitForURL(/editor\.html/); await editor.waitForFunction(() => !document.querySelector("#export").disabled);
  const canvas = editor.locator("#canvas"); await canvas.scrollIntoViewIfNeeded();
  const at = async (x,y) => { const b = await canvas.boundingBox(); return [b.x+x,b.y+y]; };
  const drag = async (x1,y1,x2,y2) => { const a = await at(x1,y1), b = await at(x2,y2); await editor.mouse.move(...a); await editor.mouse.down(); await editor.mouse.move(...b); await editor.mouse.up(); };
  await editor.locator('[data-tool="mosaic"]').click();
  await editor.locator("#mosaic-block").fill("12"); await drag(500, 240, 730, 340);
  await editor.locator("#mosaic-block").fill("20"); await drag(500, 105, 730, 180);
  const original = await canvas.evaluate(el => el.toDataURL());
  await editor.locator('[data-tool="select"]').click(); await editor.mouse.click(...await at(580, 280));
  const grain = editor.locator("#object-mosaic-block"); assert.equal(await grain.inputValue(), "12");
  await grain.fill("36"); await grain.press("Tab");
  const changed = await canvas.evaluate(el => el.toDataURL()); assert.notEqual(changed, original); assert.equal(await grain.inputValue(), "36");
  await editor.mouse.click(...await at(580, 140)); assert.equal(await grain.inputValue(), "20");
  await editor.mouse.click(...await at(580, 280)); assert.equal(await grain.inputValue(), "36");
  await editor.locator("#undo").click(); assert.equal(await canvas.evaluate(el => el.toDataURL()), original);
  await editor.mouse.click(...await at(580, 280)); assert.equal(await grain.inputValue(), "12");
  await editor.locator("#redo").click(); assert.equal(await canvas.evaluate(el => el.toDataURL()), changed);
  await editor.mouse.click(...await at(580, 280)); assert.equal(await grain.inputValue(), "36");
  await grain.fill("999"); await grain.press("Tab"); assert.equal(await grain.inputValue(), "160");
  await editor.locator('[data-tool="mosaic"]').click(); assert.equal(await editor.locator("#mosaic-block").inputValue(), "20");
  const expected = await canvas.evaluate(el => el.toDataURL());
  await editor.locator("#export").click(); assert.ok((await capture).ok);
  const file = (await readdir(dir)).find(name => name.endsWith(".png")); assert.ok(file);
  const identical = await page.evaluate(async ({ expected, data }) => {
    const get = async src => { const img = new Image(); img.src = src; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0); return ctx.getImageData(0, 0, c.width, c.height).data; };
    const [a,b] = await Promise.all([get(expected), get("data:image/png;base64," + data)]); return a.length === b.length && a.every((value, i) => value === b[i]);
  }, { expected, data: await readFile(join(dir, file), "base64") });
  assert.equal(identical, true);
});

test("element ArrowUp selects the parent and Enter captures it", { timeout: 30000 }, async t => {
  const { page, control, dir } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="parent" style="position:absolute;left:100px;top:100px;width:300px;height:200px;background:red"><div style="position:absolute;left:30px;top:30px;width:100px;height:40px;background:blue"></div></div>' }));
  await page.goto("https://fixture.test/");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "element", format: "png", destination: "save", preview: false });
  await page.waitForSelector("html > div");
  await page.mouse.click(150, 150);
  await page.keyboard.press("ArrowUp");
  await page.mouse.move(700, 350);
  await page.keyboard.press("Enter");
  const result = await capture;
  assert.ok(result.ok, JSON.stringify(result));
  const file = (await readdir(dir)).find(name => name.endsWith(".png"));
  assert.ok(file);
  const size = await page.evaluate(async data => { const img = new Image(); img.src = "data:image/png;base64," + data; await img.decode(); return [img.width, img.height]; }, await readFile(join(dir, file), "base64"));
  assert.deepEqual(size, [300, 200]);
});

test("element selection waits for confirmation and allows reselection", { timeout: 30000 }, async t => {
  const { page, control, dir, cdp } = await launch(t, 1);
  await page.route("https://fixture.test/**", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><div style="position:absolute;left:100px;top:100px;width:100px;height:80px;background:red"></div><div style="position:absolute;left:500px;top:150px;width:160px;height:120px;background:rgb(10,180,80)"></div>' }));
  await page.goto("https://fixture.test/");
  const capture = control.evaluate(options => chrome.runtime.sendMessage({ type: "capture:start", options }), { mode: "element", format: "png", destination: "save", preview: false });
  await page.waitForSelector("html > div:nth-last-child(1)");
  await page.mouse.move(130, 130); await page.keyboard.press("Enter");
  assert.equal((await readdir(dir)).filter(name => name.endsWith(".png")).length, 0);
  await page.mouse.click(130, 130);
  assert.equal((await readdir(dir)).filter(name => name.endsWith(".png")).length, 0);
  await page.mouse.click(550, 190);
  await page.mouse.move(850, 350);
  const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
  function findButton(node) {
    if (node.nodeName === "BUTTON") return node;
    for (const child of [...node.children ?? [], ...node.shadowRoots ?? []]) {
      const found = findButton(child);
      if (found) return found;
    }
  }
  const button = findButton(root); assert.ok(button); assert.ok(!button.attributes?.includes("disabled"));
  const { model } = await cdp.send("DOM.getBoxModel", { nodeId: button.nodeId });
  await page.mouse.click((model.border[0] + model.border[4]) / 2, (model.border[1] + model.border[5]) / 2);
  assert.ok((await capture).ok);
  const file = (await readdir(dir)).find(name => name.endsWith(".png")); assert.ok(file);
  const result = await page.evaluate(async data => {
    const image = new Image(); image.src = "data:image/png;base64," + data; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext("2d"); ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] !== 10 || pixels[i+1] !== 180 || pixels[i+2] !== 80 || pixels[i+3] !== 255) return { width: image.width, height: image.height, badPixel: i / 4 };
    }
    return { width: image.width, height: image.height };
  }, await readFile(join(dir, file), "base64"));
  assert.deepEqual(result, { width: 160, height: 120 });
});
