import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGAL_PORTRAIT_FRAMES, PORTRAIT_FRAMES, fourierCurve, fourierFormula, fourierRadius, framePath } from './portraitShapes.js';

const frames = [...Object.entries(PORTRAIT_FRAMES), ...Object.entries(LEGAL_PORTRAIT_FRAMES).map(([who, f]) => [`${who} (legal)`, f])];

test('curve points lie at the radius the formula gives', () => {
  const terms = [[2, 0.1, 0.3], [3, -0.05, 0]];
  fourierCurve(terms, 90).forEach(([x, y], i) => {
    const t = (2 * Math.PI * i) / 90;
    const r = 1 + 0.1 * Math.cos(2 * t + 0.3) - 0.05 * Math.cos(3 * t);
    assert.ok(Math.abs(Math.hypot(x, y) - r) < 1e-12);
  });
});

test('the printed formula names every term with its sign', () => {
  assert.equal(fourierFormula([[2, 0.09, -1.2], [3, 0.08, 0]]), 'r = 1\u2009+\u20090.09 cos(2θ\u202f−\u202f1.2)\u2009+\u20090.08 cos(3θ)');
});

test('each frame is a simple closed curve: the radius stays well away from zero', () => {
  for (const [who, { terms }] of frames) {
    for (let i = 0; i < 720; i += 1) assert.ok(fourierRadius(terms, (Math.PI * i) / 360) > 0.6, who);
  }
});

test('no frame is mirror-symmetric about the vertical axis', () => {
  for (const [who, { terms }] of frames) {
    let gap = 0;
    for (let i = 0; i < 360; i += 1) {
      const t = (Math.PI * i) / 180;
      gap = Math.max(gap, Math.abs(fourierRadius(terms, t) - fourierRadius(terms, Math.PI - t)));
    }
    assert.ok(gap > 0.05, who);
  }
});

test('every person has their own curve on each page, and its path fits above the label', () => {
  assert.equal(new Set(frames.map(([, f]) => JSON.stringify(f.terms))).size, 6);
  for (const [who, { terms }] of frames) {
    const nums = framePath(fourierCurve(terms)).match(/-?\d+(\.\d+)?/g).map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0); const ys = nums.filter((_, i) => i % 2 === 1);
    assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) <= 400 && Math.min(...ys) >= 0 && Math.max(...ys) <= 250, who);
  }
});
