import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLevels, densityOnUnits, nextLevel, residueAt } from './syracuseLaw.js';
import levels from './levels.json' with { type: 'json' };

/** Exhaustive enumeration: exponents only matter modulo L = 2·3^{n-1}, the order of 2 mod 3^n. */
function bruteForce(n) {
  const M = 3 ** n; const L = 2 * 3 ** (n - 1); const inv2 = (M + 1) / 2;
  const pow = [1]; for (let i = 1; i < L; i += 1) pow[i] = (pow[i - 1] * inv2) % M; // 2^{-i} mod M
  const prob = r => Math.pow(2, -r) / (1 - Math.pow(2, -L));
  const mu = new Float64Array(M);
  const walk = (j, D, acc, p, t3) => {
    if (j === n) { mu[acc] += p; return; }
    for (let r = 1; r <= L; r += 1) {
      const D2 = (D + r) % L;
      walk(j + 1, D2, (acc + t3 * pow[D2]) % M, p * prob(r), t3 * 3);
    }
  };
  walk(0, 0, 0, 1, 1);
  return mu;
}

test('the recursion agrees with exhaustive enumeration for n ≤ 4', () => {
  computeLevels(4, ({ n, mu }) => {
    const ref = bruteForce(n);
    mu.forEach((v, x) => assert.ok(Math.abs(v - ref[x]) < 1e-13, `n=${n} x=${x}`));
  });
});

test('each level projects onto the previous one, has mass one and lives on the units', () => {
  let prev = Float64Array.of(1);
  for (let n = 1; n <= 8; n += 1) {
    const mu = nextLevel(prev);
    const proj = new Float64Array(prev.length);
    let mass = 0;
    mu.forEach((v, x) => { proj[x % prev.length] += v; mass += v; if (x % 3 === 0) assert.equal(v, 0); });
    assert.ok(Math.abs(mass - 1) < 1e-12);
    proj.forEach((v, y) => assert.ok(Math.abs(v - prev[y]) < 1e-14, `n=${n} y=${y}`));
    prev = mu;
  }
});

test('the shipped table matches a fresh computation', () => {
  computeLevels(12, ({ n, H2, E, maxF }) => {
    const row = levels[n - 1];
    assert.equal(row.n, n);
    assert.ok(Math.abs(row.H2 - H2) < 1e-12 && Math.abs(row.E - E) < 1e-12 && Math.abs(row.maxF - maxF) < 1e-9);
  });
});

test('density positions and residues correspond one to one', () => {
  computeLevels(5, ({ n, mu }) => {
    const f = densityOnUnits(mu);
    assert.equal(f.length, 2 * 3 ** (n - 1));
    const seen = new Set();
    for (let i = 0; i < f.length; i += 1) {
      const x = residueAt(n, i);
      assert.ok(x % 3 !== 0 && !seen.has(x)); seen.add(x);
      assert.ok(Math.abs(f[i] - mu[x] * mu.length) < 1e-4 * Math.max(1, f[i]));
    }
  });
});
