import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import SiteHeader from '../SiteHeader.jsx';
import SiteFooter from '../SiteFooter.jsx';
import '../mathematics-home.css';
import './syracuse.css';
import PRECOMPUTED from './levels.json';
import { residueAt } from './syracuseLaw.js';

const LIVE_N = 13; // computed in the browser on every visit (a few tens of milliseconds)
const DENSITY_N = 10; // densities kept for the chart: 2·3⁹ = 39,366 values at n = 10
const MAX_N = PRECOMPUTED.length;
const ROOT = 'https://syracuse.mathematics.art/';
const PREPRINT = 'https://www.preprints.org/manuscript/202612.2413';
const LEAN = 'https://github.com/Sultanow/collatz/tree/master/07%20Basins%20of%20Attraction';
const VIDEO = 'https://youtu.be/n1JhO7bOgMQ';
const TAO = 'https://doi.org/10.1017/fmp.2022.8';

const links = [
  { key: 'density', label: 'Density', href: '#density' },
  { key: 'energy', label: 'Energy', href: '#energy' },
  { key: 'paper', label: 'Paper', href: '#paper' },
];

const ACCENT = '#70dce5';
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const sup = k => String(k).split('').map(d => SUP[+d]).join('');
const sub = k => String(k).split('').map(d => SUB[+d]).join('');
const minus = s => s.replace(/-/g, '−');

/** 4.13·10⁻⁴ style, with a typographic minus. */
function sci(v, digits = 2) {
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(v)));
  return minus(`${(v / 10 ** e).toFixed(digits)}·10${e < 0 ? '⁻' : ''}${sup(Math.abs(e))}`);
}

/** Round tick values covering [min, max]; the domain is widened to the outer ticks. */
function niceTicks(min, max, count = 5) {
  const raw = (max - min) / count || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const r = raw / mag;
  const step = (r >= 7.5 ? 10 : r >= 3.5 ? 5 : r >= 1.5 ? 2 : 1) * mag;
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
  return { ticks, domain: [lo, hi], step };
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

const tickLabel = v => (v < 1 ? String(v) : v.toLocaleString('en-US'));

/** f_n on the units in 3-adic order. Each pixel column shows the highest value it covers. */
function DensityChart({ f, n, scale }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const width = useWidth(wrap);
  const [hover, setHover] = useState(null);
  const height = width < 560 ? 250 : 330;
  const m = { l: 54, r: 14, t: 16, b: 40 };

  const geom = useMemo(() => {
    if (!f || width < 100) return null;
    let max = 0;
    for (let i = 0; i < f.length; i += 1) if (f[i] > max) max = f[i];
    const W = width - m.l - m.r;
    const H = height - m.t - m.b;
    if (scale === 'log') {
      const a = -2;
      const b = Math.ceil(Math.log10(max * 1.05));
      const y = v => m.t + H * (1 - (Math.log10(Math.max(v, 10 ** a)) - a) / (b - a));
      const ticks = [];
      for (let e = a; e <= b; e += 1) ticks.push(10 ** e);
      return { W, H, y, ticks, base: m.t + H };
    }
    const { ticks, domain } = niceTicks(0, max * 1.04, 5);
    const y = v => m.t + H * (1 - v / domain[1]);
    return { W, H, y, ticks, base: m.t + H };
  }, [f, width, height, scale]); // eslint-disable-line react-hooks/exhaustive-deps

  // Column maxima: index of the highest bin under each pixel column.
  const columns = useMemo(() => {
    if (!geom) return null;
    const B = f.length;
    const cols = new Int32Array(geom.W);
    for (let px = 0; px < geom.W; px += 1) {
      const i0 = Math.floor((px * B) / geom.W);
      const i1 = Math.max(i0 + 1, Math.floor(((px + 1) * B) / geom.W));
      let best = i0;
      for (let i = i0; i < i1; i += 1) if (f[i] > f[best]) best = i;
      cols[px] = best;
    }
    return cols;
  }, [geom, f]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !geom || !columns) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';

    // grid and y labels
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const yMean = geom.y(1);
    for (const t of geom.ticks) {
      const y = Math.round(geom.y(t)) + 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,.08)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(width - m.r, y); ctx.stroke();
      if (Math.abs(y - yMean) < 12) continue; // the mean carries its own label
      ctx.fillStyle = '#8f8b84';
      ctx.fillText(tickLabel(t), m.l - 8, y);
    }

    // the two halves: x ≡ 1 and x ≡ 2 (mod 3)
    const mid = Math.round(m.l + geom.W / 2) + 0.5;
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.moveTo(mid, m.t); ctx.lineTo(mid, geom.base); ctx.stroke();
    ctx.fillStyle = '#a9a59d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('x ≡ 1 (mod 3)', m.l + geom.W / 4, height - 14);
    ctx.fillText('x ≡ 2 (mod 3)', m.l + (3 * geom.W) / 4, height - 14);

    // area and outline
    const top = [];
    for (let px = 0; px < geom.W; px += 1) {
      const v = f[columns[px]];
      const y = v > 0 ? geom.y(v) : geom.base;
      top.push([m.l + px, y], [m.l + px + 1, y]);
    }
    ctx.beginPath();
    ctx.moveTo(m.l, geom.base);
    for (const [x, y] of top) ctx.lineTo(x, y);
    ctx.lineTo(m.l + geom.W, geom.base);
    ctx.closePath();
    ctx.fillStyle = 'rgba(112,220,229,.2)';
    ctx.fill();
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // baseline
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(m.l, Math.round(geom.base) + 0.5); ctx.lineTo(width - m.r, Math.round(geom.base) + 0.5); ctx.stroke();

    // reference line: the mean density 1
    const y1 = Math.round(geom.y(1)) + 0.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#a9a59d';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(m.l, y1); ctx.lineTo(width - m.r, y1); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#cfcbc3';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('mean 1', m.l - 8, y1);
  }, [geom, columns, f, width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = e => {
    if (!geom || !columns) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = Math.floor(e.clientX - rect.left - m.l);
    if (px < 0 || px >= geom.W) { setHover(null); return; }
    const i = columns[px];
    setHover({ i, x: m.l + px + 0.5, y: f[i] > 0 ? geom.y(f[i]) : geom.base });
  };

  return (
    <div className="sy-density" ref={wrap} style={{ height }}>
      <canvas ref={canvas} style={{ width: '100%', height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}
        role="img" aria-label={`Density f${sub(n)} of the Syracuse law on the units modulo 3${sup(n)}, in 3-adic order`} />
      {hover && (
        <>
          <span className="sy-cross" style={{ left: hover.x, top: m.t, height: geom.base - m.t }} />
          <span className="sy-dot" style={{ left: hover.x, top: hover.y }} />
          <div className={`sy-tip${hover.x > width * 0.65 ? ' is-left' : ''}`} style={{ left: hover.x, top: Math.max(m.t, hover.y - 8) }}>
            <span>x ≡ {residueAt(n, hover.i)} (mod 3{sup(n)})</span>
            <strong>f{sub(n)}(x) = {f[hover.i].toPrecision(5)}</strong>
          </div>
        </>
      )}
    </div>
  );
}

/** One series over n; filled markers: computed in the browser, hollow: computed beforehand. */
function LineChart({ points, tip, zeroLine = false, yLabel }) {
  const wrap = useRef(null);
  const width = useWidth(wrap);
  const [hi, setHi] = useState(null);
  const height = 250;
  const m = { l: 56, r: 28, t: 14, b: 36 };
  if (!points.length || width < 100) return <div className="sy-line" ref={wrap} style={{ height }} />;

  const ys = points.map(p => p.y);
  let lo = Math.min(...ys);
  let top = Math.max(...ys);
  if (zeroLine) { lo = Math.min(lo, 0); top = Math.max(top, 0); }
  const pad = (top - lo) * 0.06;
  const { ticks, domain, step } = niceTicks(lo - pad, top + pad, 5);
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const W = width - m.l - m.r;
  const H = height - m.t - m.b;
  const x0 = points[0].x;
  const x1 = points[points.length - 1].x;
  const sx = x => m.l + ((x - x0) / (x1 - x0)) * W;
  const sy = y => m.t + H * (1 - (y - domain[0]) / (domain[1] - domain[0]));
  const every = W / (x1 - x0) < 26 ? 2 : 1;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`).join('');
  const onMove = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = x0 + ((e.clientX - rect.left - m.l) / W) * (x1 - x0);
    const k = Math.min(points.length - 1, Math.max(0, Math.round(x - x0)));
    setHi(k);
  };
  const p = hi === null ? null : points[hi];

  return (
    <div className="sy-line" ref={wrap} style={{ height }}>
      <svg width={width} height={height} role="img" aria-label={yLabel} onPointerMove={onMove} onPointerLeave={() => setHi(null)}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={sy(t)} y2={sy(t)} className={zeroLine && t === 0 ? 'sy-zero' : 'sy-grid'} />
            <text x={m.l - 8} y={sy(t)} className="sy-axis" textAnchor="end" dominantBaseline="middle">{minus(t.toFixed(decimals))}</text>
          </g>
        ))}
        {points.filter(q => (q.x - x0) % every === 0).map(q => (
          <text key={q.x} x={sx(q.x)} y={height - 12} className="sy-axis" textAnchor="middle">{q.x}</text>
        ))}
        <text x={width - 4} y={height - 12} className="sy-axis sy-axis-name" textAnchor="end">n</text>
        {p && <line x1={sx(p.x)} x2={sx(p.x)} y1={m.t} y2={m.t + H} className="sy-crossline" />}
        <path d={path} className="sy-series" />
        {points.map(q => (
          <circle key={q.x} cx={sx(q.x)} cy={sy(q.y)} r={p === q ? 5.5 : 4} className={q.live ? 'sy-mark' : 'sy-mark is-hollow'} />
        ))}
        <rect x={m.l - 10} y={0} width={W + 20} height={height} fill="transparent" />
      </svg>
      {p && (
        <div className={`sy-tip${sx(p.x) > width * 0.6 ? ' is-left' : ''}`} style={{ left: sx(p.x), top: sy(p.y) - 8 }}>
          {tip(p).map((line, i) => (i ? <strong key={i}>{line}</strong> : <span key={i}>{line}</span>))}
        </div>
      )}
    </div>
  );
}

export default function SyracuseApp() {
  const [live, setLive] = useState({}); // n → { H2, E, maxF }
  const [densities, setDensities] = useState({}); // n → Float32Array
  const [n, setN] = useState(7);
  const [scale, setScale] = useState('log');
  const [elapsed, setElapsed] = useState(null);

  useEffect(() => {
    const started = performance.now();
    const worker = new Worker(new URL('./syracuse.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const { n: k, H2, E, maxF, f } = data;
      setLive(prev => ({ ...prev, [k]: { H2, E, maxF } }));
      if (f) setDensities(prev => ({ ...prev, [k]: f }));
      if (k === LIVE_N) { setElapsed(performance.now() - started); worker.terminate(); }
    };
    worker.postMessage({ maxN: LIVE_N, densityN: DENSITY_N });
    return () => worker.terminate();
  }, []);

  const rows = useMemo(() => PRECOMPUTED.map((r, i) => {
    const row = live[r.n] ? { ...r, ...live[r.n], live: true } : { ...r, live: false };
    const prev = i ? (live[r.n - 1] ?? PRECOMPUTED[i - 1]) : null;
    return { ...row, dE: prev ? row.E - prev.E : null };
  }), [live]);

  const energyPoints = rows.filter(r => r.n >= 3).map(r => ({ x: r.n, y: r.E, live: r.live }));
  const stepPoints = rows.filter(r => r.n >= 6).map(r => ({ x: r.n, y: r.dE * 1e4, live: r.live }));
  const current = rows[n - 1];

  return (
    <div className="math-root sy-root">
      <SiteHeader links={links} section={{ label: 'syracuse', href: ROOT }} navLabel="Syracuse law" />
      <main>
        <section className="sy-hero math-container" aria-labelledby="sy-title">
          <p className="math-overline">The 3-adic Syracuse law</p>
          <h1 id="sy-title" className="sy-title">Syracuse law</h1>
          <p className="sy-formula sy-math">
            S = ∑<sub>j≥1</sub> 3<sup>j−1</sup> 2<sup>−(a<sub>1</sub>+⋯+a<sub>j</sub>)</sup>,
            <span className="sy-formula-gap" />P(a<sub>i</sub> = k) = 2<sup>−k</sup>
          </p>
          <p className="sy-lead">
            A random series in the 3-adic integers with independent geometric exponents. Its law underlies{' '}
            <a href={TAO} target="_blank" rel="noreferrer">Tao’s theorem</a> that almost all Collatz orbits attain almost bounded
            values. Below, its density and its primitive Fourier energies are computed exactly, in your browser.
          </p>
        </section>

        <section id="density" className="mh-section math-container sy-section" aria-labelledby="sy-density-title">
          <header className="mh-section-head">
            <h2 id="sy-density-title">Density modulo 3ⁿ</h2>
            <p>f<sub>n</sub>(x) = 3<sup>n</sup> P(S ≡ x mod 3<sup>n</sup>), residues in 3-adic order.</p>
          </header>
          <div className="sy-panel">
            <div className="sy-controls">
              <div className="sy-stepper" role="group" aria-label="Level n">
                <button type="button" onClick={() => setN(k => Math.max(1, k - 1))} disabled={n <= 1} aria-label="Decrease n">−</button>
                <input type="range" min="1" max={DENSITY_N} value={n} onChange={e => setN(Number(e.target.value))} aria-label="Level n" />
                <button type="button" onClick={() => setN(k => Math.min(DENSITY_N, k + 1))} disabled={n >= DENSITY_N} aria-label="Increase n">+</button>
                <output className="sy-n">n = {n}</output>
              </div>
              <div className="sy-toggle" role="group" aria-label="Vertical scale">
                {['log', 'linear'].map(s => (
                  <button type="button" key={s} aria-pressed={scale === s} onClick={() => setScale(s)}>{s === 'log' ? 'Log' : 'Linear'}</button>
                ))}
              </div>
              <dl className="sy-stats">
                <div><dt>max f{sub(n)}</dt><dd>{current.maxF.toFixed(2)}</dd></div>
                <div><dt>H₂({n}) = ∫f{sub(n)}²</dt><dd>{current.H2.toFixed(4)}</dd></div>
              </dl>
            </div>
            {densities[n] ? <DensityChart f={densities[n]} n={n} scale={scale} /> : <div className="sy-density sy-wait">Computing…</div>}
          </div>
          <p className="sy-note">
            S is always a 3-adic unit, so residues divisible by 3 carry no mass and are left out; every block of the
            picture is a cylinder x ≡ c (mod 3<sup>k</sup>). The density f of S lies in L<sup>p</sup> for every p &lt; 2 but not in
            L<sup>2</sup>: its peaks keep growing – by a factor close to 3/2 per level – and H<sub>2</sub>(n) grows linearly in n.
          </p>
        </section>

        <section id="energy" className="mh-section math-container sy-section" aria-labelledby="sy-energy-title">
          <header className="mh-section-head">
            <h2 id="sy-energy-title">Primitive Fourier energy</h2>
            <p>E<sub>n</sub> = ∑<sub>ξ ∈ (ℤ/3<sup>n</sup>ℤ)<sup>×</sup></sub> |E e(ξS/3<sup>n</sup>)|<sup>2</sup> = H<sub>2</sub>(n) − H<sub>2</sub>(n−1)</p>
          </header>
          <div className="mh-tiles sy-charts">
            <figure className="mh-tile sy-chart">
              <figcaption>E<sub>n</sub> <span>n ≥ 3</span></figcaption>
              <LineChart points={energyPoints} yLabel="Primitive Fourier energy E_n against n"
                tip={p => [`n = ${p.x}`, `E${sub(p.x)} = ${p.y.toFixed(9)}`]} />
            </figure>
            <figure className="mh-tile sy-chart">
              <figcaption>E<sub>n</sub> − E<sub>n−1</sub> <span>in units of 10⁻⁴, n ≥ 6</span></figcaption>
              <LineChart points={stepPoints} zeroLine yLabel="Step E_n minus E_(n-1) against n"
                tip={p => [`n = ${p.x}`, `E${sub(p.x)} − E${sub(p.x - 1)} = ${sci(p.y / 1e4)}`]} />
            </figure>
          </div>
          <p className="sy-key">
            <span className="sy-key-item"><i className="sy-key-dot" /> computed in your browser just now{elapsed !== null ? ` (n ≤ ${LIVE_N}, ${Math.max(1, Math.round(elapsed))} ms)` : ''}</span>
            <span className="sy-key-item"><i className="sy-key-dot is-hollow" /> computed beforehand with the same code (n = {LIVE_N + 1}–{MAX_N})</span>
          </p>
          <p className="sy-note">
            Farrior and Sultanow prove that E<sub>n</sub> converges to its limit I faster than any power of n:
            E<sub>n</sub> = I + O(n<sup>−A</sup>) for every A &gt; 0. The statement is asymptotic. Up to n = {MAX_N} the steps
            E<sub>n</sub> − E<sub>n−1</sub> are still of order 10<sup>−4</sup>, and from n = 12 on each one is smaller than the one before.
          </p>
          <div className="sy-table-wrap">
            <table className="sy-table">
              <thead>
                <tr><th scope="col">n</th><th scope="col">H<sub>2</sub>(n)</th><th scope="col">E<sub>n</sub></th><th scope="col">E<sub>n</sub> − E<sub>n−1</sub></th><th scope="col">max f<sub>n</sub></th><th scope="col">computed</th></tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.n}>
                    <th scope="row">{r.n}</th>
                    <td>{r.H2.toFixed(9)}</td>
                    <td>{r.E.toFixed(9)}</td>
                    <td>{r.dE === null ? '–' : sci(r.dE, 3)}</td>
                    <td>{r.maxF.toFixed(2)}</td>
                    <td className={r.live ? 'is-live' : ''}>{r.live ? 'in your browser' : 'beforehand'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="method" className="mh-section math-container sy-section" aria-labelledby="sy-method-title">
          <header className="mh-section-head">
            <h2 id="sy-method-title">Method</h2>
            <p>Exact arithmetic on residues, no sampling.</p>
          </header>
          <div className="mh-tiles">
            <article className="mh-tile sy-card">
              <span className="sy-card-index">01</span>
              <h3>Self-similarity</h3>
              <p>S = 2<sup>−a</sup>(1 + 3S′) with a geometric and S′ an independent copy of S. Modulo 3<sup>n</sup> this turns
                the law at level n into one recursion from level n − 1.</p>
            </article>
            <article className="mh-tile sy-card">
              <span className="sy-card-index">02</span>
              <h3>One cycle</h3>
              <p>2 is a primitive root modulo 3<sup>n</sup>: multiplying by 2 runs through all 2·3<sup>n−1</sup> units in a single
                cycle. One value is summed directly, the others follow along the cycle, so a level costs O(3<sup>n</sup>).</p>
            </article>
            <article className="mh-tile sy-card">
              <span className="sy-card-index">03</span>
              <h3>No Fourier transform</h3>
              <p>By Parseval, E<sub>n</sub> = H<sub>2</sub>(n) − H<sub>2</sub>(n−1) with H<sub>2</sub>(n) = 3<sup>n</sup> ∑ P(S ≡ x)<sup>2</sup>.
                The code is checked against exhaustive enumeration for n ≤ 4.</p>
            </article>
          </div>
        </section>

        <section id="paper" className="mh-section math-container sy-section" aria-labelledby="sy-paper-title">
          <header className="mh-section-head">
            <h2 id="sy-paper-title">Paper</h2>
            <p>Joshua Farrior and Eldar Sultanow</p>
          </header>
          <div className="mh-tiles">
            <a className="mh-tile sy-card sy-link" href={PREPRINT} target="_blank" rel="noreferrer">
              <span className="sy-card-index">Preprint <span aria-hidden="true">↗</span></span>
              <h3>Primitive Fourier energy of the 3-adic Syracuse law</h3>
              <p>A stopped-shell approach to boundedness and superpolynomial convergence. Preprints.org, 2026.</p>
            </a>
            <a className="mh-tile sy-card sy-link" href={LEAN} target="_blank" rel="noreferrer">
              <span className="sy-card-index">Lean 4 <span aria-hidden="true">↗</span></span>
              <h3>Formal verification</h3>
              <p>The Lean 4 formalization: binary coding, Hellinger identity, carry potential and contraction. GitHub, Sultanow/collatz.</p>
            </a>
            <a className="mh-tile sy-card sy-link" href={VIDEO} target="_blank" rel="noreferrer">
              <span className="sy-card-index">Video <span aria-hidden="true">↗</span></span>
              <h3>The result explained</h3>
              <p>An explainer on superpolynomial convergence of the Fourier energy. YouTube.</p>
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
