import { computeLevels, densityOnUnits } from './syracuseLaw.js';

// Computes levels 1 … maxN and posts each one as soon as it is ready; densities only up to densityN.
self.onmessage = ({ data: { maxN, densityN } }) => {
  computeLevels(maxN, ({ n, mu, H2, E, maxF }) => {
    const f = n <= densityN ? densityOnUnits(mu) : null;
    self.postMessage({ n, H2, E, maxF, f }, f ? [f.buffer] : []);
  });
};
