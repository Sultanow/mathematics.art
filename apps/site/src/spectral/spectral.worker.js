import { boxEigenvalues, stabilityScan } from './boxSpectrum.js';

// Eigenvalues of the box, heat-trace fits for f = 1 … 200 and the stability minimum f*.
self.onmessage = ({ data: { a, b, c, N, id } }) => {
  const started = performance.now();
  const eigs = boxEigenvalues(a, b, c, N);
  const scan = stabilityScan(eigs, a, b, c, undefined, p => self.postMessage({ type: 'progress', id, p }));
  self.postMessage({ type: 'done', id, a, b, c, N, lamN: eigs[eigs.length - 1], ms: performance.now() - started, ...scan });
};
