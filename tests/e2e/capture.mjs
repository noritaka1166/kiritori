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
      for (const x of [1, width >> 1, width - 2]) {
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
