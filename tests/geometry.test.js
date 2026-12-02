import { test } from "node:test";
import assert from "node:assert/strict";
import { chargeRadius, columnPoints, distance, progressBar, ringPoints } from "../packs/BP/scripts/geometry.js";

test("ringPoints are evenly spaced at the radius", () => {
  const c = { x: 10, y: 64, z: -5 };
  const pts = ringPoints(c, 6, 6);
  assert.equal(pts.length, 6);
  for (const p of pts) {
    assert.ok(Math.abs(distance(p, c) - 6) < 1e-9);
    assert.equal(p.y, 64);
  }
  assert.ok(Math.abs(distance(pts[0], pts[1]) - 6) < 1e-9); // hexagon side == radius
});

test("columnPoints run from the top down to the base", () => {
  const pts = columnPoints({ x: 0, y: 70, z: 0 }, 10, 5);
  assert.deepEqual(pts.map((p) => p.y), [80, 75, 70]);
});

test("chargeRadius shrinks and clamps", () => {
  assert.equal(chargeRadius(0), 8);
  assert.equal(chargeRadius(1), 0.5);
  assert.equal(chargeRadius(2), 0.5);
  assert.ok(chargeRadius(0.5) < 8 && chargeRadius(0.5) > 0.5);
});

test("progressBar fills proportionally", () => {
  assert.equal(progressBar(0, 4), "▯▯▯▯");
  assert.equal(progressBar(0.5, 4), "▮▮▯▯");
  assert.equal(progressBar(1, 4), "▮▮▮▮");
});
