import { useEffect, useMemo, useRef, useState } from 'react';
import SiteHeader from '../SiteHeader.jsx';
import SiteFooter from '../SiteFooter.jsx';
import '../mathematics-home.css';
import '../tools/tool-page.css';
import { ACCENT, LineChart, niceTicks, sci, sub, sup, useWidth } from '../tools/charts.jsx';
import PRECOMPUTED from './levels.json';
import { residueAt } from './syracuseLaw.js';

const LIVE_N = 13; // computed in the browser on every visit (a few tens of milliseconds)
const DENSITY_N = 10; // densities kept for the chart: 2·3⁹ = 39,366 values at n = 10
const MAX_N = PRECOMPUTED.length;
const ROOT = 'https://syracuse.mathematics.art/';
const PREPRINT = 'https://www.preprints.org/manuscript/202612.2413';
const LEAN = 'https://github.com/Sultanow/collatz/tree/master/07%20Basins%20of%20Attraction';
const VIDEO = 'https://youtu.be/n1JhO7bOgMQ';
const SLIDES = 'https://de.slideshare.net/slideshow/die-mathematische-zwickmuhle-collatz-und-das-syracuse-gesetz-zum-mitrechnen/289679949';
const TAO = 'https://doi.org/10.1017/fmp.2022.8';

const links = [
  { key: 'density', label: 'Density', href: '#density' },
  { key: 'energy', label: 'Energy', href: '#energy' },
  { key: 'paper', label: 'Paper', href: '#paper' },
];

const tickLabel = v => (v < 1 ? String(v) : v.toLocaleString('en-US'));

/** f_n on the units in 3-adic order. Each pixel column shows the highest value it covers. */
function DensityChart({ f, n, scale }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const width = useWidth(wrap);
  const [hover, setHover] = useState(null);
  const height = width < 560 ? 266 : 346;
  const m = { l: 54, r: 14, t: 16, b: 56 };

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
    ctx.textBaseline = 'alphabetic';
    // second digit: each half splits into x ≡ d₀ + 3d₁ (mod 9), d₁ = 0, 1, 2
    if (n >= 2) {
      ctx.strokeStyle = 'rgba(255,255,255,.28)';
      for (let k = 1; k < 6; k += 1) {
        if (k === 3) continue;
        const x = Math.round(m.l + (k * geom.W) / 6) + 0.5;
        ctx.beginPath(); ctx.moveTo(x, geom.base); ctx.lineTo(x, geom.base + 6); ctx.stroke();
      }
      ctx.fillStyle = '#8f8b84';
      ctx.textAlign = 'center';
      [1, 4, 7, 2, 5, 8].forEach((r, k) => ctx.fillText(String(r), m.l + ((k + 0.5) * geom.W) / 6, geom.base + 17));
      ctx.textAlign = 'right';
      ctx.fillText('mod 9', m.l - 8, geom.base + 17);
    }
    ctx.fillStyle = '#a9a59d';
    ctx.textAlign = 'center';
    ctx.fillText('x ≡ 1 (mod 3)', m.l + geom.W / 4, height - 12);
    ctx.fillText('x ≡ 2 (mod 3)', m.l + (3 * geom.W) / 4, height - 12);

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
    <div className="tp-density" ref={wrap} style={{ height }}>
      <canvas ref={canvas} style={{ width: '100%', height }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}
        role="img" aria-label={`Density f${sub(n)} of the Syracuse law on the units modulo 3${sup(n)}, in 3-adic order`} />
      {hover && (
        <>
          <span className="tp-cross" style={{ left: hover.x, top: m.t, height: geom.base - m.t }} />
          <span className="tp-dot" style={{ left: hover.x, top: hover.y }} />
          <div className={`tp-tip${hover.x > width * 0.65 ? ' is-left' : ''}`} style={{ left: hover.x, top: Math.max(m.t, hover.y - 8) }}>
            <span>x ≡ {residueAt(n, hover.i)} (mod 3{sup(n)})</span>
            <strong>f{sub(n)}(x) = {f[hover.i].toPrecision(5)}</strong>
          </div>
        </>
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
    <div className="math-root tp-root">
      <SiteHeader links={links} section={{ label: 'syracuse', href: ROOT }} navLabel="Syracuse law" />
      <main>
        <section className="tp-hero math-container" aria-labelledby="tp-title">
          <p className="math-overline">The 3-adic Syracuse law</p>
          <h1 id="tp-title" className="tp-title">Syracuse law</h1>
          <p className="tp-formula tp-math">
            S = ∑<sub>j≥1</sub> 3<sup>j−1</sup> 2<sup>−(a<sub>1</sub>+⋯+a<sub>j</sub>)</sup>,
            <span className="tp-formula-gap" />P(a<sub>i</sub> = k) = 2<sup>−k</sup>
          </p>
          <p className="tp-lead">
            A random series in the 3-adic integers with independent geometric exponents. Its law underlies{' '}
            <a href={TAO} target="_blank" rel="noreferrer">Tao’s theorem</a> that almost all Collatz orbits attain almost bounded
            values. Below, its density and its primitive Fourier energies are computed in your browser.
          </p>
        </section>

        <section id="density" className="mh-section math-container tp-section" aria-labelledby="tp-density-title">
          <header className="mh-section-head">
            <h2 id="tp-density-title">Density modulo 3ⁿ</h2>
            <p>f<sub>n</sub>(x) = 3<sup>n</sup> P(S ≡ x mod 3<sup>n</sup>), residues in 3-adic order.</p>
          </header>
          <div className="tp-panel">
            <div className="tp-controls">
              <div className="tp-stepper" role="group" aria-label="Level n">
                <button type="button" onClick={() => setN(k => Math.max(1, k - 1))} disabled={n <= 1} aria-label="Decrease n">−</button>
                <input type="range" min="1" max={DENSITY_N} value={n} onChange={e => setN(Number(e.target.value))} aria-label="Level n" />
                <button type="button" onClick={() => setN(k => Math.min(DENSITY_N, k + 1))} disabled={n >= DENSITY_N} aria-label="Increase n">+</button>
                <output className="tp-n">n = {n}</output>
              </div>
              <div className="tp-toggle" role="group" aria-label="Vertical scale">
                {['log', 'linear'].map(s => (
                  <button type="button" key={s} aria-pressed={scale === s} onClick={() => setScale(s)}>{s === 'log' ? 'Log' : 'Linear'}</button>
                ))}
              </div>
              <dl className="tp-stats">
                <div><dt>max f{sub(n)}</dt><dd>{current.maxF.toFixed(2)}</dd></div>
                <div><dt>H₂({n}) = ∫f{sub(n)}²</dt><dd>{current.H2.toFixed(4)}</dd></div>
              </dl>
            </div>
            {densities[n] ? <DensityChart f={densities[n]} n={n} scale={scale} /> : <div className="tp-density tp-wait">Computing…</div>}
          </div>
          <p className="tp-note">
            The axis runs through the residues in 3-adic order, reading the digits of x = d<sub>0</sub> + 3d<sub>1</sub> + 9d<sub>2</sub> + …
            from the lowest up: the first digit splits it into x ≡ 1 and x ≡ 2 (mod 3), the second splits each half by x mod 9, and so
            on – x sits at 0.d<sub>0</sub>d<sub>1</sub>d<sub>2</sub>… in base 3. Every block is a residue class x ≡ c (mod 3<sup>k</sup>), a ball
            in ℤ<sub>3</sub>; residues divisible by 3 are left out, since S is always a 3-adic unit. The density f of S lies in L<sup>p</sup> for every p &lt; 2 but not in
            L<sup>2</sup>: its peaks keep growing – by a factor close to 3/2 per level – and H<sub>2</sub>(n) grows linearly in n.
          </p>
        </section>

        <section id="energy" className="mh-section math-container tp-section" aria-labelledby="tp-energy-title">
          <header className="mh-section-head">
            <h2 id="tp-energy-title">Primitive Fourier energy</h2>
            <p>E<sub>n</sub> = ∑<sub>ξ ∈ (ℤ/3<sup>n</sup>ℤ)<sup>×</sup></sub> |E e(ξS/3<sup>n</sup>)|<sup>2</sup> = H<sub>2</sub>(n) − H<sub>2</sub>(n−1)</p>
          </header>
          <div className="mh-tiles tp-charts">
            <figure className="mh-tile tp-chart">
              <figcaption>E<sub>n</sub> <span>n ≥ 3</span></figcaption>
              <LineChart points={energyPoints} yLabel="Primitive Fourier energy E_n against n"
                tip={p => [`n = ${p.x}`, `E${sub(p.x)} = ${p.y.toFixed(9)}`]} />
            </figure>
            <figure className="mh-tile tp-chart">
              <figcaption>E<sub>n</sub> − E<sub>n−1</sub> <span>in units of 10⁻⁴, n ≥ 6</span></figcaption>
              <LineChart points={stepPoints} zeroLine yLabel="Step E_n minus E_(n-1) against n"
                tip={p => [`n = ${p.x}`, `E${sub(p.x)} − E${sub(p.x - 1)} = ${sci(p.y / 1e4)}`]} />
            </figure>
          </div>
          <p className="tp-key">
            <span className="tp-key-item"><i className="tp-key-dot" /> computed in your browser just now{elapsed !== null ? ` (n ≤ ${LIVE_N}, ${Math.max(1, Math.round(elapsed))} ms)` : ''}</span>
            <span className="tp-key-item"><i className="tp-key-dot is-hollow" /> computed beforehand with the same code (n = {LIVE_N + 1}–{MAX_N})</span>
          </p>
          <p className="tp-note">
            Farrior and Sultanow prove that E<sub>n</sub> converges to its limit I faster than any power of n:
            E<sub>n</sub> = I + O(n<sup>−A</sup>) for every A &gt; 0. The statement is asymptotic. Up to n = {MAX_N} the steps
            E<sub>n</sub> − E<sub>n−1</sub> are still of order 10<sup>−4</sup>, and from n = 12 on each one is smaller than the one before.
          </p>
          <div className="tp-table-wrap">
            <table className="tp-table">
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

        <section id="method" className="mh-section math-container tp-section" aria-labelledby="tp-method-title">
          <header className="mh-section-head">
            <h2 id="tp-method-title">Method</h2>
            <p>Arithmetic on residues, no sampling.</p>
          </header>
          <div className="mh-tiles">
            <article className="mh-tile tp-card">
              <span className="tp-card-index">01</span>
              <h3>Self-similarity</h3>
              <p>S = 2<sup>−a</sup>(1 + 3S′) with a geometric and S′ an independent copy of S. Modulo 3<sup>n</sup> this turns
                the law at level n into one recursion from level n − 1.</p>
            </article>
            <article className="mh-tile tp-card">
              <span className="tp-card-index">02</span>
              <h3>One cycle</h3>
              <p>2 is a primitive root modulo 3<sup>n</sup>: multiplying by 2 runs through all 2·3<sup>n−1</sup> units in a single
                cycle. One value is summed directly, the others follow along the cycle, so a level costs O(3<sup>n</sup>).</p>
            </article>
            <article className="mh-tile tp-card">
              <span className="tp-card-index">03</span>
              <h3>No Fourier transform</h3>
              <p>By Parseval, E<sub>n</sub> = H<sub>2</sub>(n) − H<sub>2</sub>(n−1) with H<sub>2</sub>(n) = 3<sup>n</sup> ∑ P(S ≡ x)<sup>2</sup>.
                The code is checked against exhaustive enumeration for n ≤ 4.</p>
            </article>
          </div>
        </section>

        <section id="paper" className="mh-section math-container tp-section" aria-labelledby="tp-paper-title">
          <header className="mh-section-head">
            <h2 id="tp-paper-title">Paper</h2>
            <p>Joshua Farrior and Eldar Sultanow</p>
          </header>
          <div className="mh-tiles tp-tiles-4">
            <a className="mh-tile tp-card tp-link" href={PREPRINT} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Preprint <span aria-hidden="true">↗</span></span>
              <h3>Primitive Fourier energy of the 3-adic Syracuse law</h3>
              <p>A stopped-shell approach to boundedness and superpolynomial convergence. Preprints.org, 2026.</p>
            </a>
            <a className="mh-tile tp-card tp-link" href={LEAN} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Lean 4 <span aria-hidden="true">↗</span></span>
              <h3>Formal verification</h3>
              <p>The Lean 4 formalization: binary coding, Hellinger identity, carry potential and contraction. GitHub, Sultanow/collatz.</p>
            </a>
            <a className="mh-tile tp-card tp-link" href={VIDEO} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Video <span aria-hidden="true">↗</span></span>
              <h3>The result explained</h3>
              <p>An explainer on superpolynomial convergence of the Fourier energy. YouTube.</p>
            </a>
            <a className="mh-tile tp-card tp-link" href={SLIDES} target="_blank" rel="noreferrer" hrefLang="de">
              <span className="tp-card-index">Slides · German <span aria-hidden="true">↗</span></span>
              <h3 lang="de">Die mathematische Zwickmühle</h3>
              <p>Collatz and the Syracuse law to compute along: from the random model and the binary code to the 16‑bit blocks. SlideShare.</p>
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
