/**
 * Exact law of the Syracuse random series S = Σ_{j≥1} 3^{j-1} 2^{-(a_1+…+a_j)} modulo 3^n,
 * with independent exponents P(a = k) = 2^{-k}.
 *
 * Self-similarity S = 2^{-a}(1 + 3S') gives, for every residue x mod 3^n,
 *     μ_n(x) = Σ_{a≥1} 2^{-a} ν_n(2^a x),   ν_n(1 + 3y) = μ_{n-1}(y),
 * i.e. μ_n(x) = ½ ν_n(2x) + ½ μ_n(2x). Since 2 is a primitive root modulo 3^n, the units form
 * one cycle of length L = 2·3^{n-1} under x ↦ 2x: one value is summed directly, all others follow
 * backwards along the cycle. Each level costs O(3^n); non-units carry no mass.
 *
 * Energies: H₂(n) = 3^n Σ_x μ_n(x)², and by Parseval E_n = H₂(n) − H₂(n−1) is the primitive
 * Fourier energy Σ_{ξ ∈ (Z/3^n)^×} |E e(ξS/3^n)|² – no Fourier transform is needed.
 */

/** Neumaier-compensated sum of squares, scaled by `scale`. */
function sumSquares(values, scale) {
  let sum = 0;
  let comp = 0;
  let max = 0;
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    if (v > max) max = v;
    const term = v * v * scale;
    const t = sum + term;
    comp += Math.abs(sum) >= Math.abs(term) ? (sum - t) + term : (term - t) + sum;
    sum = t;
  }
  return { sum: sum + comp, max };
}

/** μ_n from μ_{n-1} (a Float64Array of length 3^{n-1}, indexed by residue). */
export function nextLevel(prev) {
  const M = prev.length * 3;
  const L = (2 * M) / 3;
  const mu = new Float64Array(M);
  const g = u => (u % 3 === 1 ? prev[(u - 1) / 3] : 0);

  // h(1) = Σ_{a≥1} 2^{-a} g(2^a) / (1 − 2^{-L}); terms beyond a ≈ 1100 underflow.
  let h = 0;
  let w = 1;
  let u = 1;
  for (let a = 1; a <= Math.min(L, 1100); a += 1) {
    w *= 0.5;
    u = (2 * u) % M;
    h += w * g(u);
  }
  h /= 1 - Math.pow(2, -L);
  mu[1] = h;

  // Walk the cycle backwards: x = next/2, h(x) = ½ g(next) + ½ h(next).
  let next = 1;
  for (let k = 1; k < L; k += 1) {
    const x = next % 2 === 0 ? next / 2 : (next + M) / 2;
    h = 0.5 * g(next) + 0.5 * h;
    mu[x] = h;
    next = x;
  }
  return mu;
}

/**
 * Levels n = 1 … maxN. Calls onLevel({ n, mu, H2, E, maxF }) after each level; mu is the
 * Float64Array of μ_n (valid during the call only if the caller does not keep it).
 */
export function computeLevels(maxN, onLevel) {
  let mu = Float64Array.of(1);
  let H2prev = 1; // H₂(0) = 1
  for (let n = 1; n <= maxN; n += 1) {
    mu = nextLevel(mu);
    const { sum: H2, max } = sumSquares(mu, mu.length);
    onLevel({ n, mu, H2, E: H2 - H2prev, maxF: max * mu.length });
    H2prev = H2;
  }
}

/** Number of base-3 digits of a power of three. */
function levelOf(M) {
  let n = 0;
  for (let m = M; m > 1; m /= 3) n += 1;
  return n;
}

/** Reverse the lowest `digits` base-3 digits of r. */
function reverseDigits(r, digits) {
  let out = 0;
  for (let i = 0; i < digits; i += 1) { out = out * 3 + (r % 3); r = (r - (r % 3)) / 3; }
  return out;
}

/**
 * Density f_n = 3^n μ_n on the units (S is always a 3-adic unit), in 3-adic order: residues with
 * x ≡ 1 (mod 3) fill the first half, x ≡ 2 the second, and within each half the remaining digits are
 * read from the lowest upwards, so every cylinder x ≡ c (mod 3^k) is one contiguous block.
 */
export function densityOnUnits(mu) {
  const M = mu.length;
  const n = levelOf(M);
  const half = M / 3;
  const out = new Float32Array(2 * half);
  for (let x = 0; x < M; x += 1) {
    const d0 = x % 3;
    if (d0 === 0) continue;
    out[(d0 - 1) * half + reverseDigits((x - d0) / 3, n - 1)] = mu[x] * M;
  }
  return out;
}

/** The residue x mod 3^n shown at position i of densityOnUnits. */
export function residueAt(n, i) {
  const half = 3 ** (n - 1);
  const d0 = 1 + Math.floor(i / half);
  return d0 + 3 * reverseDigits(i % half, n - 1);
}
