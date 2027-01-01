import { computeBasins, invariantClasses } from './collatzBasins.js';

// Counts the basins of T_c for all n ≤ N and, for gcd(c, 6) = 1, the invariant classes of Props. 5.1/5.2.
self.onmessage = ({ data: { c, N } }) => {
  const started = performance.now();
  const r = computeBasins(c, N, { onProgress: p => self.postMessage({ type: 'progress', p }) });
  const ic = invariantClasses(c);
  let classes = null;
  if (ic) {
    const counts = new Float64Array(ic.classes.length);
    for (let n = 1; n <= N; n += 1) counts[ic.classify(n)] += 1;
    classes = ic.classes.map((k, i) => ({
      ...k,
      share: counts[i] / N,
      cycles: r.cycles.map((cy, j) => j).filter(j => ic.classify(r.cycles[j].min) === i),
    }));
  }
  self.postMessage({
    type: 'done',
    c,
    N,
    ms: performance.now() - started,
    cycles: r.cycles.map(({ min, length, odd, members }) => ({ min, length, odd, members: members.slice(0, 48) })),
    natural: r.natural,
    logarithmic: r.logarithmic,
    window: r.window,
    unresolved: r.unresolved,
    classes,
    index: ic ? ic.index : null,
    subgroupOrder: ic ? ic.subgroupOrder : null,
  });
};
