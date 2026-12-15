import test from "node:test";
import assert from "node:assert/strict";
import { toolbarPosition, draggedPosition } from "../floating-tools.js";

test("the floating rail stays below the header and within the viewport after resize", () => {
  for (const [w, h, header, width, height] of [[1200, 800, 84, 54, 626], [320, 540, 111, 94, 397], [320, 540, 111, 44, 44]]) {
    const pos = toolbarPosition({ x: 1, y: 1 }, w, h, header, width, height);
    assert.equal(pos.left + width, w - 12);
    assert.equal(pos.top + height, h - 8);
    assert.ok(pos.top >= header + 8);
  }
});

test("dragging preserves intermediate positions and only snaps near a side on release", () => {
  const bounds = { dx: 1000, dy: 100 };
  const start = { x: .5, y: .5 };
  assert.deepEqual(draggedPosition(start, bounds, 490, -60), { x: .99, y: 0 });
  assert.deepEqual(draggedPosition(start, bounds, 490, -60, true), { x: 1, y: 0 });
  assert.deepEqual(draggedPosition(start, bounds, -490, 60, true), { x: 0, y: 1 });
  assert.deepEqual(draggedPosition(start, bounds, -300, 20, true), { x: .2, y: .7 });
});

test("a full-height toolbar retains the vertical preference for a larger viewport", () => {
  const bounds = toolbarPosition({ x: 0, y: .3 }, 900, 500, 84, 94, 400);
  assert.equal(bounds.dy, 0);
  assert.equal(draggedPosition({ x: 0, y: .3 }, bounds, 20, -80).y, .3);
});
