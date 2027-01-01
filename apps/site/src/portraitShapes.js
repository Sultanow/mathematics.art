/**
 * Closed plane curves used as portrait frames (one per person), computed here rather than drawn.
 * Each generator returns points of a closed convex curve in math coordinates (y up); framePath()
 * scales them into the 400 × 300 portrait viewBox.
 */

const TAU = 2 * Math.PI;

/** Lamé curve |x|^n + |y|^n = 1 (n = 4: the "squircle"). */
export function lameCurve(n = 4, samples = 240) {
  return Array.from({ length: samples }, (_, i) => {
    const t = (TAU * i) / samples;
    const c = Math.cos(t);
    const s = Math.sin(t);
    return [Math.sign(c) * Math.abs(c) ** (2 / n), Math.sign(s) * Math.abs(s) ** (2 / n)];
  });
}

/**
 * Reuleaux triangle of side 1, apex up, with its corners rounded by radius r:
 * the Minkowski sum with a disc, so the curve keeps constant width 1 + 2r.
 * Alternates big arcs (radius 1 + r, centred at the opposite vertex) and small arcs (radius r).
 */
export function roundedReuleaux(r = 0.2, samplesPerArc = 40) {
  const R = 1 / Math.sqrt(3);
  const V = [[0, R], [-0.5, -R / 2], [0.5, -R / 2]];
  const deg = d => (d * Math.PI) / 180;
  const arcs = [
    [V[0], 1 + r, 240, 300], [V[2], r, 300, 360], [V[1], 1 + r, 0, 60],
    [V[0], r, 60, 120], [V[2], 1 + r, 120, 180], [V[1], r, 180, 240],
  ];
  const points = [];
  for (const [[cx, cy], radius, from, to] of arcs) {
    for (let i = 0; i < samplesPerArc; i += 1) {
      const a = deg(from + ((to - from) * i) / samplesPerArc);
      points.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
    }
  }
  return points;
}

/** Limaçon of Pascal r = 1 − a·sin θ (convex for a ≤ 1/2): narrow top, broad bottom. */
export function limacon(a = 0.4, samples = 240) {
  return Array.from({ length: samples }, (_, i) => {
    const t = (TAU * i) / samples;
    const r = 1 - a * Math.sin(t);
    return [r * Math.cos(t), r * Math.sin(t)];
  });
}

/** Teardrop curve x = cos t, y = sin t · sin^m(t/2) (m = 1: a right-angled tip), turned so the tip points up. */
export function teardrop(m = 1, samples = 240) {
  return Array.from({ length: samples }, (_, i) => {
    const t = (TAU * i) / samples;
    const x = Math.cos(t);
    const y = Math.sin(t) * Math.sin(t / 2) ** m;
    return [-y, x];
  });
}

export const FRAMES = {
  lame: { name: 'Lamé curve', formula: '|x|⁴ + |y|⁴ = 1', points: () => lameCurve(4) },
  reuleaux: { name: 'Reuleaux triangle', formula: 'constant width', points: () => roundedReuleaux(0.2) },
  limacon: { name: 'Limaçon of Pascal', formula: 'r = 1 − 0.4 sin θ', points: () => limacon(0.4) },
  teardrop: { name: 'Teardrop curve', formula: 'x = cos t,  y = sin t · sin ½t', points: () => teardrop(1) },
};

/** Each person's frame; headX = horizontal head centre in their 520 px cut-out (measured from its alpha). */
export const PORTRAIT_FRAMES = {
  eldar: { frame: 'lame', headX: 0.566 },
  malik: { frame: 'reuleaux', headX: 0.485 },
  andreas: { frame: 'teardrop', headX: 0.483 },
};

/** Scale a curve to the given height, centre it in the 400 × 300 box (y down) and return an SVG path. */
export function framePath(points, { height = 236, cx = 200, cy = 150 } = {}) {
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  const scale = height / (Math.max(...ys) - Math.min(...ys));
  const mx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const my = (Math.max(...ys) + Math.min(...ys)) / 2;
  return points
    .map(([x, y], i) => `${i ? 'L' : 'M'}${(cx + (x - mx) * scale).toFixed(1)} ${(cy - (y - my) * scale).toFixed(1)}`)
    .join('') + 'Z';
}

/** Width of a point set in direction θ (max minus min of the projection). */
export function widthInDirection(points, theta) {
  const proj = points.map(([x, y]) => x * Math.cos(theta) + y * Math.sin(theta));
  return Math.max(...proj) - Math.min(...proj);
}
