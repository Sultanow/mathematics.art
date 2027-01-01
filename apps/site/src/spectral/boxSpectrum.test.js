import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boxEigenvalues, edgesFromAlpha, eggCurve, fitEgg, GRID, plateau, ratioAt, stabilityScan } from './boxSpectrum.js';

const surface = N => new Uint8Array(readFileSync(new URL(`./data/stability_N${N}.bin`, import.meta.url)));

test('eigenvalues of the box are the sorted values π²(l²/a² + n²/b² + m²/c²)', () => {
  const e = boxEigenvalues(1, 1.5, 2.3, 500);
  assert.equal(e.length, 500);
  assert.ok(Math.abs(e[0] - Math.PI ** 2 * (1 + 1 / 2.25 + 1 / 5.29)) < 1e-12);
  for (let k = 1; k < e.length; k += 1) assert.ok(e[k] >= e[k - 1]);
});

test('the stability minimum of the working example is f* = 69 for N = 2000 (paper, Section 4)', () => {
  const s = stabilityScan(boxEigenvalues(1, 1.5, 2.3, 2000), 1, 1.5, 2.3);
  assert.equal(s.fStar, 69);
  assert.ok(s.errors[68] < 0.01);
});

test('the shipped surfaces match a fresh computation at sample grid points', () => {
  for (const N of [2000, 4000]) {
    const z = surface(N);
    for (const [i, j] of [[10, 150], [60, 60], [120, 30], [199, 5]]) {
      const b = ratioAt(i); const c = ratioAt(j);
      assert.equal(stabilityScan(boxEigenvalues(1, b, c, N), 1, b, c).fStar, z[i * GRID + j], `N=${N} (${i}, ${j})`);
    }
  }
});

test('with N = 20000 the edges come back to three digits', () => {
  const s = stabilityScan(boxEigenvalues(1, 1.5, 2.3, 20000), 1, 1.5, 2.3);
  const edges = edgesFromAlpha(s.alphas[s.fStar - 1]);
  [1, 1.5, 2.3].forEach((x, k) => assert.ok(Math.abs(edges[k] / x - 1) < 3e-3, `${edges[k]} vs ${x}`));
});

test('egg fits agree with vulcano.ipynb', () => {
  // For N = 2000 one of the 240 angle bins differs: a lattice point lies exactly on a bin edge and
  // Python and JavaScript round its angle differently – hence the looser tolerance there.
  const cases = [
    [4000, 181, 392, [0.504705, 0.743103, 0.709117, -0.815735], 2e-4],
    [3000, 160, 378, [0.3731, 0.62116, 0.549667, -0.913144], 2e-4],
    [2000, 69, 871, [0.235588, 0.939838, 0.60333, -0.32571], 1e-3],
  ];
  for (const [N, z0, count, ref, tol] of cases) {
    const pts = plateau(surface(N), z0);
    assert.equal(pts.length, count);
    const egg = fitEgg(pts);
    [egg.u0, egg.a, egg.b, egg.kappa].forEach((v, k) => assert.ok(Math.abs(v - ref[k]) < tol, `N=${N} param ${k}: ${v} vs ${ref[k]}`));
    // the fit is a least-squares minimum on its own boundary points: the notebook's parameters do not do better
    const cost = ([u0, a, b, k]) => egg.boundary.reduce((s2, [u, v]) => s2 + ((u - u0) ** 2 / (a * (1 + k * (u - u0))) ** 2 + v * v / (b * b) - 1) ** 2, 0) / 2;
    assert.ok(egg.cost <= cost(ref) + 1e-9);
    const curve = eggCurve(egg);
    assert.ok(curve.length > 300);
  }
});
