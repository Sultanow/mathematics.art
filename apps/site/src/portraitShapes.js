/**
 * Portrait frames: closed Fourier curves r(θ) = 1 + Σ a_k cos(kθ + φ_k), k = 2…4 – the low-order
 * harmonic outlines that morphometrics uses to describe pebbles, seeds, leaves and cells. Each person
 * gets their own coefficients, so every frame is organic and asymmetric, yet given by one formula.
 */

const TAU = 2 * Math.PI;

/** Radius r(θ) = 1 + Σ a cos(kθ + φ); terms are [k, a, φ]. */
export function fourierRadius(terms, theta) {
  return 1 + terms.reduce((sum, [k, a, phi]) => sum + a * Math.cos(k * theta + phi), 0);
}

/** Points of the curve in math coordinates (y up). */
export function fourierCurve(terms, samples = 360) {
  return Array.from({ length: samples }, (_, i) => {
    const t = (TAU * i) / samples;
    const r = fourierRadius(terms, t);
    return [r * Math.cos(t), r * Math.sin(t)];
  });
}

/** The formula printed under the portrait, built from the same terms as the curve. */
export function fourierFormula(terms) {
  const sign = x => (x < 0 ? '−' : '+');
  return 'r = 1\u2009' + terms.map(([k, a, phi]) => {
    const phase = phi === 0 ? '' : `\u202f${sign(phi)}\u202f${Math.abs(phi).toFixed(1)}`;
    return `${sign(a)}\u2009${Math.abs(a).toFixed(2)} cos(${k}θ${phase})`;
  }).join('\u2009');
}

/** Each person's curve on the home page; headX = horizontal head centre in their 520 px cut-out (measured from its alpha). */
export const PORTRAIT_FRAMES = {
  eldar: { terms: [[2, 0.09, -1.2], [3, 0.08, 0.2], [4, 0.04, 1.7]], headX: 0.566 },
  malik: { terms: [[2, 0.07, -0.9], [3, 0.11, -2.1], [4, 0.04, -1.7]], headX: 0.485 },
  andreas: { terms: [[2, 0.12, -2.2], [3, 0.05, 0.7], [4, 0.04, -0.4]], headX: 0.483 },
};

/** A second set for the legal notice, so each person appears in another outline there. */
export const LEGAL_PORTRAIT_FRAMES = {
  eldar: { terms: [[2, 0.13, 1], [3, 0.09, 1.8], [4, 0.04, 2.6]], headX: 0.566 },
  malik: { terms: [[2, 0.08, -1.6], [3, 0.08, 1.7], [4, 0.05, -1.5]], headX: 0.485 },
  andreas: { terms: [[2, 0.07, 0.3], [3, 0.06, 0.3], [4, 0.05, 1.1]], headX: 0.483 },
};

/** Scale a curve to the given height, centre it in the 400 × 300 box (y down) and return an SVG path. */
export function framePath(points, { height = 212, cx = 200, cy = 130 } = {}) {
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  const scale = height / (Math.max(...ys) - Math.min(...ys));
  const mx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const my = (Math.max(...ys) + Math.min(...ys)) / 2;
  return points
    .map(([x, y], i) => `${i ? 'L' : 'M'}${(cx + (x - mx) * scale).toFixed(1)} ${(cy - (y - my) * scale).toFixed(1)}`)
    .join('') + 'Z';
}
