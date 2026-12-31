import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

async function load(name) {
  const source = await readFile(new URL(`../${name}`, import.meta.url));
  return import(`data:text/javascript;base64,${source.toString("base64")}`);
}
const selection = await load("page-selection.js");
const capture = await load("page-capture.js");

// Chrome serializes each function, so run the serialized source in an isolated context.
function inject(fn, globals, ...args) {
  const context = vm.createContext({ ...globals, args });
  return vm.runInContext(`(${fn.toString()})(...args)`, context);
}

test("all page functions can be serialized independently", () => {
  for (const fn of Object.values({ ...selection, ...capture })) {
    assert.equal(typeof fn, "function");
    assert.doesNotThrow(() => new vm.Script(`(${fn.toString()})`));
  }
});

test("region stops dragging when release is missed and waits for paint before resolving", async () => {
  const nodes = [], frames = [], keys = {};
  function node() {
    const listeners = {};
    return { style: {}, children: [], listeners, append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); }, attachShadow() { return node(); }, setPointerCapture() {}, remove() { this.removed = true; }, addEventListener(type, fn) { listeners[type] = fn; }, removeEventListener(type) { delete listeners[type]; } };
  }
  const document = { createElement() { const el = node(); nodes.push(el); return el; }, documentElement: node() };
  const window = { addEventListener(type, fn) { keys[type] = fn; }, removeEventListener(type) { delete keys[type]; } };
  const result = inject(capture.selectRegion, { document, window, innerWidth: 800, innerHeight: 600, requestAnimationFrame: fn => frames.push(fn), setTimeout, clearTimeout }, "Select");
  const [host, overlay] = nodes;
  overlay.listeners.pointerdown({ button: 0, clientX: 100, clientY: 100, pointerId: 1 });
  overlay.listeners.pointermove({ buttons: 1, clientX: 300, clientY: 250 });
  overlay.listeners.pointermove({ buttons: 0, clientX: 500, clientY: 400 });
  let resolved = false; result.then(() => { resolved = true; });
  keys.keydown({ key: "Enter", preventDefault() {}, stopImmediatePropagation() {} });
  await Promise.resolve(); assert.equal(resolved, false); assert.equal(host.removed, true);
  frames.shift()(); frames.shift()();
  assert.deepEqual({ ...await result }, { x: 100, y: 100, width: 200, height: 150 });
});

test("page metadata and pagination snapshots work in an isolated page", () => {
  const globals = {
    document: { title: "Page", documentElement: { clientWidth: 800, clientHeight: 600 }, body: { innerText: "content" }, readyState: "complete" },
    location: { href: "https://example.test/" }
  };
  const info = inject(selection.readPageInfo, globals);
  assert.equal(info.title, "Page");
  assert.equal(info.viewportHeight, 600);
  const snapshot = inject(selection.paginationSnapshot, globals);
  assert.match(snapshot.signature, /^https:\/\/example\.test\/\|7\|\d+$/);
  assert.equal(snapshot.ready, true);
});

test("quirks-mode metadata uses the actual viewport instead of the document height", () => {
  const globals = {
    document: { compatMode: "BackCompat", title: "Page", documentElement: { clientWidth: 800, clientHeight: 3000 }, body: { clientWidth: 800, clientHeight: 600 } },
    location: { href: "https://example.test/" }, innerWidth: 800, innerHeight: 600
  };
  const info = inject(selection.readPageInfo, globals);
  assert.equal(info.viewportHeight, 600);
  assert.equal(info.viewportWidth, 800);
});

test("cancellation only affects the matching page selection", () => {
  let cancelled = 0;
  const globals = { __kiritoriPaginationPicker: { jobId: "one", cancel: () => cancelled++ } };
  inject(selection.cancelPaginationSelection, globals, "other");
  assert.equal(cancelled, 0);
  inject(selection.cancelPaginationSelection, globals, "one");
  assert.equal(cancelled, 1);
});

test("full-page cleanup restores scroll position and removes capture state", () => {
  let removed = false;
  let position;
  const element = { dataset: { localcaptureHidden: "true" } };
  const window = {
    __localCaptureState: { x: 12, y: 34, hidden: [element], style: { remove: () => { removed = true; } } },
    scrollTo: (...args) => { position = args; }
  };
  assert.equal(inject(capture.restoreFullPage, { window }), true);
  assert.equal(element.dataset.localcaptureHidden, undefined);
  assert.equal(removed, true);
  assert.deepEqual(position, [12, 34]);
  assert.equal(window.__localCaptureState, undefined);
  assert.equal(inject(capture.restoreFullPage, { window }), false);
});

test("scroll-area operations ignore absent or unrelated capture state", () => {
  const window = { __kiritoriScrollCapture: { jobId: "one", element: { isConnected: true } } };
  assert.equal(inject(capture.scrollScrollableArea, { window }, "other", 50), null);
  assert.equal(inject(capture.readScrollableAreaMetrics, { window }, "other"), null);
  assert.equal(inject(capture.restoreScrollableArea, { window }, "other"), false);
  assert.equal(window.__kiritoriScrollCapture.jobId, "one");
});

function elementPicker() {
  const listeners = {};
  let buttonIndex = 0;
  let status;
  const window = {
    addEventListener(name, fn) { listeners[name] = fn; },
    removeEventListener(name) { delete listeners[name]; }
  };
  let removed = false;
  const parentElement = { tagName: "DIV", isConnected: true, getBoundingClientRect: () => ({ left: -7, top: 10.4, right: 830, bottom: 625, width: 837, height: 614.6 }) };
  const child = { tagName: "SPAN", isConnected: true, parentElement, getBoundingClientRect: () => ({ left: 10.3, top: 20, right: 50.2, bottom: 40, width: 39.9, height: 20 }) };
  const document = {
    documentElement: { clientWidth: 800, clientHeight: 600, appendChild() {} },
    elementFromPoint: () => child,
    createElement: (tag) => {
      const buttonName = tag === "button" ? (buttonIndex++ === 0 ? "doneClick" : "cancelClick") : null;
      return {
      style: {}, append() {}, focus() {}, setAttribute() {}, attachShadow: () => ({ append() {} }),
      set textContent(value) { if (tag === "span" && value.includes(" · ↑")) status = value; },
      addEventListener: buttonName ? (name, fn) => { listeners[buttonName] = fn; } : window.addEventListener,
      remove() { removed = true; }
    }; }
  };
  const port = { postMessage() {}, disconnect() {}, onDisconnect: { addListener() {} } };
  const result = inject(selection.selectCaptureElement, {
    window, document, chrome: { runtime: { connect: () => port } },
    requestAnimationFrame: fn => fn(), setTimeout, clearTimeout, setInterval, clearInterval
  }, "job", "Select");
  const event = { preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} };
  listeners.mousemove(event);
  return { result, window, listeners, status: () => status, key: key => listeners.keydown({ ...event, key }), click: () => listeners.click(event), removed: () => removed };
}

test("element click selects, then button captures the parent clipped to the viewport", async () => {
  const picker = elementPicker();
  assert.match(picker.status(), /^span · ↑0/);
  picker.key("ArrowUp");
  assert.match(picker.status(), /^div · ↑1/);
  picker.click();
  assert.equal(picker.removed(), false);
  picker.listeners.doneClick();
  const result = await picker.result;
  assert.deepEqual({ ...result.region }, { x: 0, y: 10, width: 800, height: 590 });
  assert.ok(picker.removed());
  assert.equal(picker.listeners.keydown, undefined);
});

test("ArrowDown returns to the child and Enter rounds out fractional bounds", async () => {
  const picker = elementPicker();
  picker.click();
  picker.key("ArrowUp");
  picker.key("ArrowDown");
  picker.key("Enter");
  assert.deepEqual({ ...(await picker.result).region }, { x: 10, y: 20, width: 41, height: 20 });
});

test("Escape and matching popup cancellation remove the element overlay", async () => {
  for (const escape of [true, false]) {
    const picker = elementPicker();
    const cancel = id => inject(selection.cancelManualSelection, { window: picker.window }, id);
    cancel("other");
    assert.ok(!picker.removed());
    if (escape) picker.key("Escape");
    else cancel("job");
    assert.equal(await picker.result, null);
    assert.ok(picker.removed());
    assert.equal(picker.window.__kiritoriElementPicker, undefined);
  }
});

test("copy notices replace each other, expire, and disappear before a new capture", async () => {
  const hosts = new Set();
  const timers = new Map();
  function element() {
    return {
      style: {}, content: [], setAttribute(k, v) { this[k] = v; },
      attachShadow() { return this.shadow = element(); },
      append(item) { this.content.push(item); },
      remove() { hosts.delete(this); }
    };
  }
  const context = vm.createContext({
    document: { createElement: element, documentElement: { append: host => hosts.add(host) } },
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    requestAnimationFrame(fn) { fn(); }
  });
  const show = vm.runInContext(`(${selection.updateCopyNotice})`, context);
  await show("Copied");
  const [host] = hosts;
  assert.match(host.style.cssText, /pointer-events:none/);
  const [status] = host.shadow.content;
  assert.equal(status.role, "status");
  assert.match(status.content[1], /Copied/);
  assert.deepEqual([...timers.values()], [3000]);
  await show("Saved", false, 10);
  assert.deepEqual([...timers.values()], [10000]);
  await show("Failed", true);
  assert.equal(hosts.size, 1);
  assert.equal([...hosts][0].shadow.content[0].role, "alert");
  assert.deepEqual([...timers.values()], [5000]);
  await show();
  assert.equal(hosts.size, 0);
  assert.equal(timers.size, 0);
  await show("Copied");
  const [expire] = timers.keys();
  expire();
  assert.equal(hosts.size, 0);
  assert.equal(context.__kiriToriCopyNotice, undefined);
});

test("element picker provides a clickable cancel control", async () => {
  const picker = elementPicker();
  picker.listeners.cancelClick();
  assert.equal(await picker.result, null);
  assert.ok(picker.removed());
});

test("full page progress hides during capture and removes only the matching job", async () => {
  const elements = [];
  const document = {
    documentElement: { appendChild() {} },
    createElement() {
      const el = { style: { setProperty(name, value, priority) { this[name] = value; this.priority = priority; } }, children: [], append(...nodes) { this.children.push(...nodes); },
        attachShadow() { return { append() {} }; }, setAttribute() {}, addEventListener(name, fn) { this[name] = fn; },
        remove() { this.removed = true; } };
      elements.push(el); return el;
    }
  };
  const window = {};
  const messages = [];
  const globals = { document, window, chrome: { runtime: { sendMessage: msg => { messages.push(msg); return Promise.resolve(); } } }, requestAnimationFrame: fn => fn() };
  inject(capture.updateFullPageProgress, globals, "job", "Frame 1", "Cancel");
  assert.equal(window.__kiritoriFullProgress.text.textContent, "Frame 1");
  elements[3].click();
  assert.equal(messages[0].jobId, "job");
  await inject(capture.updateFullPageProgress, globals, "job", "", "", "hide");
  assert.equal(window.__kiritoriFullProgress.host.style.display, "none");
  assert.equal(window.__kiritoriFullProgress.host.style.priority, "important");
  await inject(capture.updateFullPageProgress, globals, "job", "", "", "show");
  assert.equal(window.__kiritoriFullProgress.host.style.display, "block");
  inject(capture.updateFullPageProgress, globals, "other", "", "", "remove");
  assert.ok(window.__kiritoriFullProgress);
  inject(capture.updateFullPageProgress, globals, "job", "", "", "remove");
  assert.equal(window.__kiritoriFullProgress, undefined);
});
