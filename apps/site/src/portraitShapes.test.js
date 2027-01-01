import test from 'node:test';
import assert from 'node:assert/strict';
import { FRAMES, PORTRAIT_FRAMES, framePath, lameCurve, limacon, roundedReuleaux, teardrop, widthInDirection } from './portraitShapes.js';

const convex = points => {
  let sign = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [a, b, c] = [points[i], points[(i + 1) % points.length], points[(i + 2) % points.length]];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) < 1e-12) continue;
    if (sign === 0) sign = Math.sign(cross); else if (Math.sign(cross) !== sign) return false;
  }
  return true;
};

test('Lamé curve points satisfy |x|^4 + |y|^4 = 1', () => {
  for (const [x, y] of lameCurve(4)) assert.ok(Math.abs(x ** 4 + y ** 4 - 1) < 1e-12);
});

test('the rounded Reuleaux triangle has constant width 1 + 2r in every direction', () => {
  const points = roundedReuleaux(0.2, 400);
  for (let k = 0; k < 180; k += 1) assert.ok(Math.abs(widthInDirection(points, (k * Math.PI) / 180) - 1.4) < 1e-3, `θ=${k}°`);
});

test('all three frames are closed convex curves; the limaçon is broader at the bottom', () => {
  for (const frame of Object.values(FRAMES)) assert.ok(convex(frame.points()), frame.name);
  const pts = limacon(0.4);
  const widthNear = y0 => { const xs = pts.filter(([, y]) => Math.abs(y - y0) < 0.08).map(([x]) => x); return Math.max(...xs) - Math.min(...xs); };
  assert.ok(widthNear(-0.6) > widthNear(0.4));
  const top = teardrop(1).reduce((a, b) => (b[1] > a[1] ? b : a));
  assert.ok(Math.abs(top[0]) < 1e-9 && Math.abs(top[1] - 1) < 1e-9, 'the teardrop tip points up');
});

test('every person has a different frame and the path fits the 400 × 300 box', () => {
  const frames = Object.values(PORTRAIT_FRAMES).map(p => p.frame);
  assert.equal(new Set(frames).size, 3);
  for (const f of frames) {
    const nums = framePath(FRAMES[f].points()).match(/-?\d+(\.\d+)?/g).map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0); const ys = nums.filter((_, i) => i % 2 === 1);
    assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= 400 && Math.min(...ys) >= 0 && Math.max(...ys) <= 300, f);
  }
});
