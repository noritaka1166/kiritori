import test from "node:test";
import assert from "node:assert/strict";
import { toolbarPosition, draggedPosition, dockToolbar, horizontalSettings } from "../floating-tools.js";

test("the floating rail stays below the header and within the viewport after resize", () => {
  for (const [w, h, header, width, height] of [[1200, 800, 84, 54, 626], [320, 540, 111, 94, 397], [320, 540, 111, 44, 44]]) {
    const pos = toolbarPosition({ x: 1, y: 1 }, w, h, header, width, height);
    assert.equal(pos.left + width, w - 12);
    assert.equal(pos.top + height, h - 8);
    assert.ok(pos.top >= header + 8);
  }
});

test("dragging clamps to the viewport without snapping before release", () => {
  const bounds = { dx: 1000, dy: 100 };
  const start = { x: .5, y: .5 };
  assert.deepEqual(draggedPosition(start, bounds, 490, -60), { x: .99, y: 0 });
  assert.deepEqual(draggedPosition(start, bounds, -600, 60), { x: 0, y: 1 });
  assert.deepEqual(draggedPosition(start, bounds, -300, 20), { x: .2, y: .7 });
});

const viewport = { width: 1000, height: 900, header: 100 };
const center = { x: .5, y: .5 };

test("all four edges snap and orient the toolbar on release", () => {
  for (const x of [5, 995]) {
    const dock = dockToolbar(center, true, { x, y: 300 }, viewport);
    assert.deepEqual(dock, { position: { x: x === 5 ? 0 : 1, y: .25 }, horizontal: false });
  }
  for (const y of [110, 895]) {
    const dock = dockToolbar(center, false, { x: 250, y }, viewport);
    assert.deepEqual(dock, { position: { x: .25, y: y === 110 ? 0 : 1 }, horizontal: true });
  }
});

test("corners use the nearest edge and a tie or center drop keeps the direction", () => {
  for (const horizontal of [true, false]) {
    const dock = (x,y) => dockToolbar(center, horizontal, { x, y }, viewport);
    assert.equal(dock(5, 120).horizontal, false);
    assert.equal(dock(980, 895).horizontal, true);
    assert.equal(dock(10, 110).horizontal, horizontal);
    assert.deepEqual(dock(400, 500), { position: center, horizontal });
  }
});

test("settings use the larger vertical space and stay within both side margins", () => {
  const top = horizontalSettings({ left: 12, right: 188, top: 108, bottom: 160 }, viewport, 272);
  assert.deepEqual(top, { below: true, left: 8, maxHeight: 724 });
  const bottom = horizontalSettings({ left: 812, right: 988, top: 840, bottom: 892 }, viewport, 272);
  assert.deepEqual(bottom, { below: false, left: 720, maxHeight: 724 });
});

test("a full-height toolbar retains the vertical preference for a larger viewport", () => {
  const bounds = toolbarPosition({ x: 0, y: .3 }, 900, 500, 84, 94, 400);
  assert.equal(bounds.dy, 0);
  assert.equal(draggedPosition({ x: 0, y: .3 }, bounds, 20, -80).y, .3);
});
