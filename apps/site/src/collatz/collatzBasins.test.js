import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBasins, invariantClasses, orbit, step } from './collatzBasins.js';
import { REFERENCE } from './referenceShares.js';

const minima = r => r.cycles.map(cy => cy.min);

test('the Collatz map: one cycle (1, 2) attracts every n ≤ 10^5', () => {
  const r = computeBasins(1, 1e5);
  assert.deepEqual(minima(r), [1]);
  assert.deepEqual(r.cycles[0].members, [1, 2]);
  assert.equal(r.natural[0], 1);
  assert.equal(r.unresolved, 0);
});

test('the known cycles of 3x − 1, 3x + 5 and 3x + 13 are found', () => {
  const r = computeBasins(-1, 1e5);
  assert.deepEqual(minima(r), [1, 5, 17]);
  assert.deepEqual(r.cycles.map(cy => cy.length), [1, 3, 11]);
  assert.deepEqual(minima(computeBasins(5, 1e5)), [1, 5, 19, 23, 187, 347]);
  assert.deepEqual(minima(computeBasins(13, 1e5)), [1, 13, 131, 211, 227, 251, 259, 283, 287, 319]);
});

test('shares at n ≤ 10^6 agree with Table 1 of the preprint', () => {
  for (const c of [-1, 5, 13]) {
    const r = computeBasins(c, 1e6);
    assert.equal(r.unresolved, 0);
    r.cycles.forEach((cy, i) => {
      const [d10] = REFERENCE[c][cy.min];
      assert.ok(Math.abs(r.natural[i] - d10) < 2e-3, `c=${c} cycle ${cy.min}: ${r.natural[i]} vs ${d10}`);
      assert.ok(Math.abs(r.logarithmic[i] - d10) < 3e-3, `c=${c} cycle ${cy.min} (log window)`);
    });
  }
});

test('basins are completely invariant: n and T(n) lie in the same basin', () => {
  const N = 1e5;
  const { basin } = computeBasins(5, N);
  for (let n = 1; n <= N; n += 1) {
    const t = step(5, n);
    if (t <= N) assert.equal(basin[t], basin[n], `n=${n}`);
  }
});

test('Prop. 5.1: under 3x + 13 the basin of the cycle through 13 is the multiples of 13', () => {
  const N = 1e5;
  const r = computeBasins(13, N);
  const id13 = r.basin[13];
  for (let n = 1; n <= N; n += 1) assert.equal(r.basin[n] === id13, n % 13 === 0, `n=${n}`);
});

test('Prop. 5.2: the classes are invariant and their densities add up to one', () => {
  for (const c of [5, 13, 23, 47]) {
    const ic = invariantClasses(c);
    assert.ok(Math.abs(ic.classes.reduce((s, k) => s + k.density, 0) - 1) < 1e-12);
    for (let n = 1; n <= 2e4; n += 1) assert.equal(ic.classify(step(c, n)), ic.classify(n), `c=${c} n=${n}`);
  }
  assert.equal(invariantClasses(23).index, 2); // 2 and 3 are squares mod 23
  assert.equal(invariantClasses(1), null);
  assert.equal(invariantClasses(9), null);
});

test('orbits end in their cycle', () => {
  const { values, cycleStart } = orbit(1, 27);
  assert.equal(values[0], 27);
  assert.equal(Math.max(...values), 4616);
  assert.ok([1, 2].includes(values[cycleStart]));
});
