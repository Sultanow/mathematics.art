/**
 * Hearing a 3D box (Sultanow, Hatziiliou, May, Kratzke, Axioms 15 (2026) 284).
 *
 * Dirichlet eigenvalues of (0,a)×(0,b)×(0,c): λ = π²(l²/a² + n²/b² + m²/c²), l, n, m ≥ 1.
 * The heat trace Z(t) = Σ_{k≤N} e^{−λ_k t} is fitted on a logarithmic grid t ∈ [f/λ_N, 500/λ_N] to
 *     Z(t) ≈ α0 t^{−3/2} + α1 t^{−1} + α2 t^{−1/2} + α3,
 * and for the box  α0 = abc/(8π^{3/2}),  α1 = −(ab+bc+ca)/(8π),  α2 = (a+b+c)/(8√π),  α3 = −1/8,
 * so the edges are the roots of x³ − e1 x² + e2 x − e3 with e1 = 8√π α2, e2 = −8π α1, e3 = 8π^{3/2} α0.
 * f* is the f ∈ {1, …, 200} with the smallest relative error of Â2 = 2α2/π^{3/2} against
 * A2 = (a+b+c)/(4π²) – the stability minimum the paper maps over aspect ratios.
 */

const PI = Math.PI;

/** The N smallest Dirichlet eigenvalues of the box, sorted. */
export function boxEigenvalues(a, b, c, N) {
  let cut = ((6 * PI * PI * N) / (a * b * c)) ** (2 / 3) * 1.25;
  for (let iter = 0; iter < 12; iter += 1) {
    const vals = [];
    const lmax = Math.ceil((a * Math.sqrt(cut)) / PI);
    for (let l = 1; l <= lmax; l += 1) {
      const rl = PI * PI * (l * l) / (a * a);
      if (rl >= cut) break;
      for (let n = 1; ; n += 1) {
        const rn = rl + PI * PI * (n * n) / (b * b);
        if (rn >= cut) break;
        for (let m = 1; ; m += 1) {
          const v = rn + PI * PI * (m * m) / (c * c);
          if (v >= cut) break;
          vals.push(v);
        }
      }
    }
    if (vals.length >= N) return Float64Array.from(vals).sort().subarray(0, N);
    cut *= 1.35;
  }
  throw new Error('eigenvalue enumeration did not converge');
}

/** Least squares for a tall matrix with 4 columns (Householder QR on scaled columns). */
function lstsq4(X, y, m) {
  const k = 4;
  const A = new Float64Array(m * k);
  const scale = new Float64Array(k);
  for (let j = 0; j < k; j += 1) {
    let s = 0;
    for (let i = 0; i < m; i += 1) s = Math.max(s, Math.abs(X[i * k + j]));
    scale[j] = s || 1;
    for (let i = 0; i < m; i += 1) A[i * k + j] = X[i * k + j] / scale[j];
  }
  const r = Float64Array.from(y);
  for (let j = 0; j < k; j += 1) {
    let norm = 0;
    for (let i = j; i < m; i += 1) norm += A[i * k + j] ** 2;
    norm = Math.sqrt(norm);
    const alpha = A[j * k + j] > 0 ? -norm : norm;
    const v = new Float64Array(m);
    for (let i = j; i < m; i += 1) v[i] = A[i * k + j];
    v[j] -= alpha;
    let vv = 0;
    for (let i = j; i < m; i += 1) vv += v[i] * v[i];
    if (vv === 0) continue;
    for (let col = j; col < k; col += 1) {
      let d = 0;
      for (let i = j; i < m; i += 1) d += v[i] * A[i * k + col];
      const f = (2 * d) / vv;
      for (let i = j; i < m; i += 1) A[i * k + col] -= f * v[i];
    }
    let d = 0;
    for (let i = j; i < m; i += 1) d += v[i] * r[i];
    const f = (2 * d) / vv;
    for (let i = j; i < m; i += 1) r[i] -= f * v[i];
  }
  const x = new Float64Array(k);
  for (let j = k - 1; j >= 0; j -= 1) {
    let s = r[j];
    for (let col = j + 1; col < k; col += 1) s -= A[j * k + col] * x[col];
    x[j] = s / A[j * k + j];
  }
  for (let j = 0; j < k; j += 1) x[j] /= scale[j];
  return x;
}

/**
 * Fit of the heat trace on t ∈ [f/λ_N, tmaxFactor/λ_N] (m log-spaced points). Terms with λt > 40 are
 * dropped: e^{−40} ≈ 4·10⁻¹⁸ is far below every Z(t) on the grid.
 */
export function heatFit(eigs, f, { tmaxFactor = 500, m = 251 } = {}) {
  const lamN = eigs[eigs.length - 1];
  const t0 = f / lamN;
  const t1 = tmaxFactor / lamN;
  const X = new Float64Array(m * 4);
  const Z = new Float64Array(m);
  for (let i = 0; i < m; i += 1) {
    const t = t0 * (t1 / t0) ** (i / (m - 1));
    const lim = 40 / t;
    let z = 0;
    for (let k = 0; k < eigs.length; k += 1) {
      const lam = eigs[k];
      if (lam > lim) break;
      z += Math.exp(-lam * t);
    }
    Z[i] = z;
    X[i * 4] = t ** -1.5; X[i * 4 + 1] = 1 / t; X[i * 4 + 2] = t ** -0.5; X[i * 4 + 3] = 1;
  }
  return lstsq4(X, Z, m);
}

export const A2exact = (a, b, c) => (a + b + c) / (4 * PI * PI);
export const A2fromAlpha = alpha => (2 * alpha[2]) / PI ** 1.5;

/** Relative A2 error for every f in fs, the fits themselves and the stability minimum f*. */
export function stabilityScan(eigs, a, b, c, fs = Array.from({ length: 200 }, (_, i) => i + 1), onProgress) {
  const A2 = A2exact(a, b, c);
  const alphas = [];
  const errors = [];
  let best = 0;
  fs.forEach((f, i) => {
    const alpha = heatFit(eigs, f);
    alphas.push(Array.from(alpha));
    errors.push(Math.abs(A2fromAlpha(alpha) / A2 - 1));
    if (errors[i] < errors[best]) best = i;
    if (onProgress && i % 10 === 9) onProgress((i + 1) / fs.length);
  });
  return { fs, alphas, errors, fStar: fs[best] };
}

/** Edges from a fit: the real roots of x³ − e1 x² + e2 x − e3 (Vieta), sorted; null if not all real. */
export function edgesFromAlpha(alpha) {
  const e1 = 8 * Math.sqrt(PI) * alpha[2];
  const e2 = -8 * PI * alpha[1];
  const e3 = 8 * PI ** 1.5 * alpha[0];
  // depressed cubic y³ + p y + q with x = y + e1/3
  const p = e2 - (e1 * e1) / 3;
  const q = (-2 * e1 ** 3) / 27 + (e1 * e2) / 3 - e3;
  if (p >= 0) return null;
  const arg = ((3 * q) / (2 * p)) * Math.sqrt(-3 / p);
  if (Math.abs(arg) > 1 + 1e-9) return null;
  const phi = Math.acos(Math.max(-1, Math.min(1, arg)));
  const r = 2 * Math.sqrt(-p / 3);
  return [0, 1, 2].map(k => r * Math.cos((phi - 2 * PI * k) / 3) + e1 / 3).sort((x, y) => x - y);
}

/* ---------------------------------------------------------------- the stability landscape and its egg */

export const GRID = 200;
export const RATIO_MIN = 0.3;
export const RATIO_MAX = 3.0;
/** The i-th aspect ratio of the logarithmic grid (np.geomspace(0.3, 3, 200)). */
export const ratioAt = i => {
  // as np.geomspace does it: 10 ** linspace(log10(min), log10(max)), endpoints exact
  if (i === 0) return RATIO_MIN;
  if (i === GRID - 1) return RATIO_MAX;
  const lo = Math.log10(RATIO_MIN);
  return 10 ** (lo + i * ((Math.log10(RATIO_MAX) - lo) / (GRID - 1)));
};

/** Rotated log coordinates: u = (log x + log y)/√2, v = (log x − log y)/√2. */
export const toUV = (x, y) => [(Math.log(x) + Math.log(y)) / Math.SQRT2, (Math.log(x) - Math.log(y)) / Math.SQRT2];
export const fromUV = (u, v) => [Math.exp((u + v) / Math.SQRT2), Math.exp((u - v) / Math.SQRT2)];

/** Grid points with |z − z0| ≤ band, as { i, j, x, y, u, v, z }. z is a Uint8Array, index i·GRID + j (x = b/a by i, y = c/a by j). */
export function plateau(z, z0, band = 1) {
  const out = [];
  for (let i = 0; i < GRID; i += 1) {
    for (let j = 0; j < GRID; j += 1) {
      const v = z[i * GRID + j];
      if (Math.abs(v - z0) <= band) {
        const x = ratioAt(i);
        const y = ratioAt(j);
        const [uu, vv] = toUV(x, y);
        out.push({ i, j, x, y, u: uu, v: vv, z: v });
      }
    }
  }
  return out;
}

const median = arr => {
  const s = [...arr].sort((p, q) => p - q);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};

/** S(u, v) − 1 for the egg ((u−u0)/(a(1+κ(u−u0))))² + (v/b)² = 1. */
function eggResiduals([u0, a, b, kappa], us, vs) {
  return us.map((u, k) => {
    const g = 1 + kappa * (u - u0);
    if (g <= 0) return 1e3;
    return (u - u0) ** 2 / (a * g) ** 2 + vs[k] ** 2 / b ** 2 - 1;
  });
}

/**
 * The notebook's egg fit: around the median of the plateau points take the outermost point in each of
 * 240 angle bins, then fit u0, a, b, κ by least squares (Levenberg–Marquardt, κ ∈ [−2, 2]).
 */
export function fitEgg(points, { bins = 240 } = {}) {
  if (points.length < 8) return null;
  const U = points.map(p => p.u);
  const V = points.map(p => p.v);
  const u0i = median(U);
  const v0i = median(V);
  const outer = new Array(bins).fill(-1);
  points.forEach(p => {
    const du = p.u - u0i;
    const dv = p.v - v0i;
    const theta = Math.atan2(dv, du);
    const k = Math.floor(((theta + PI) / (2 * PI)) * bins);
    if (k >= bins) return; // θ = π falls outside np.digitize's last bin in the notebook, so skip it too
    const r = Math.hypot(du, dv);
    if (r > outer[k]) outer[k] = r;
  });
  const us = [];
  const vs = [];
  outer.forEach((r, k) => {
    if (r < 0) return;
    const th = -PI + ((k + 0.5) * 2 * PI) / bins;
    us.push(u0i + r * Math.cos(th));
    vs.push(v0i + r * Math.sin(th));
  });
  let p = [u0i, (Math.max(...us) - Math.min(...us)) / 2, Math.max(...vs.map(Math.abs)), 0];
  const lo = [-Infinity, 1e-6, 1e-6, -2];
  const hi = [Infinity, Infinity, Infinity, 2];
  const clamp = q => q.map((x, i) => Math.min(hi[i], Math.max(lo[i], x)));
  const cost = q => eggResiduals(q, us, vs).reduce((s, r) => s + r * r, 0) / 2;
  let c0 = cost(p);
  let lambda = 1e-3;
  for (let iter = 0; iter < 500; iter += 1) {
    const r = eggResiduals(p, us, vs);
    const J = p.map((_, j) => {
      const h = 1e-7 * Math.max(1, Math.abs(p[j]));
      const q = [...p]; q[j] += h;
      const r2 = eggResiduals(q, us, vs);
      return r2.map((x, i) => (x - r[i]) / h);
    });
    const JTJ = [0, 1, 2, 3].map(a => [0, 1, 2, 3].map(b => J[a].reduce((s, x, i) => s + x * J[b][i], 0)));
    const JTr = [0, 1, 2, 3].map(a => J[a].reduce((s, x, i) => s + x * r[i], 0));
    let improved = false;
    for (let tries = 0; tries < 12 && !improved; tries += 1) {
      const M = JTJ.map((row, a) => row.map((x, b) => (a === b ? x * (1 + lambda) + 1e-12 : x)));
      const step = solve4(M, JTr.map(x => -x));
      const q = clamp(p.map((x, j) => x + step[j]));
      const c1 = cost(q);
      if (c1 < c0) {
        const gain = c0 - c1;
        p = q; c0 = c1; lambda = Math.max(lambda / 3, 1e-12); improved = true;
        if (gain < 1e-15 * (1 + c0)) return finishEgg(p, c0, us, vs, points.length);
      } else lambda *= 4;
    }
    if (!improved) break;
  }
  return finishEgg(p, c0, us, vs, points.length);
}

function finishEgg([u0, a, b, kappa], cost, us, vs, n) {
  return { u0, a, b, kappa, cost, boundary: us.map((u, k) => [u, vs[k]]), points: n };
}

function solve4(M, y) {
  const A = M.map((row, i) => [...row, y[i]]);
  for (let c = 0; c < 4; c += 1) {
    let piv = c;
    for (let r = c + 1; r < 4; r += 1) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = c + 1; r < 4; r += 1) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 5; k += 1) A[r][k] -= f * A[c][k];
    }
  }
  const x = [0, 0, 0, 0];
  for (let r = 3; r >= 0; r -= 1) {
    let s = A[r][4];
    for (let k = r + 1; k < 4; k += 1) s -= A[r][k] * x[k];
    x[r] = s / A[r][r];
  }
  return x;
}

/** Points of the egg curve: for each angle θ around (u0, 0) the radius where S = 1 (bisection). */
export function eggCurve({ u0, a, b, kappa }, samples = 360) {
  const pts = [];
  for (let s = 0; s <= samples; s += 1) {
    const th = -PI + (2 * PI * s) / samples;
    const c = Math.cos(th);
    const sn = Math.sin(th);
    const F = R => {
      const g = 1 + kappa * R * c;
      if (g <= 0) return 1e6;
      return (R * R * c * c) / (a * a * g * g) + (R * R * sn * sn) / (b * b) - 1;
    };
    let hi = 1e-6;
    while (F(hi) < 0 && hi < 10) hi *= 2;
    if (hi >= 10) continue;
    let lo = 0;
    for (let k = 0; k < 60; k += 1) { const mid = (lo + hi) / 2; if (F(mid) < 0) lo = mid; else hi = mid; }
    const R = (lo + hi) / 2;
    pts.push([u0 + R * c, R * sn]);
  }
  return pts;
}
