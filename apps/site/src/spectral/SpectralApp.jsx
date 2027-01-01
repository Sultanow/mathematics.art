import { useEffect, useMemo, useRef, useState } from 'react';
import SiteHeader from '../SiteHeader.jsx';
import SiteFooter from '../SiteFooter.jsx';
import '../mathematics-home.css';
import '../tools/tool-page.css';
import { minus, niceTicks, sci, sup, useWidth } from '../tools/charts.jsx';
import { edgesFromAlpha, eggCurve, fitEgg, plateau, RATIO_MAX, RATIO_MIN, toUV } from './boxSpectrum.js';
import VolcanoView from './VolcanoView.jsx';

const ROOT = 'https://spectral.mathematics.art/';
const PAPER = 'https://www.mdpi.com/2075-1680/15/4/284';
const CODE = 'https://github.com/Sultanow/cone-operator-lab/tree/HEAD/rectangle-and-box';
const ELLIPSOIDS = 'https://www.mdpi.com/2673-9909/6/11/179';

const SURFACES = {
  1000: new URL('./data/stability_N1000.bin', import.meta.url).href,
  2000: new URL('./data/stability_N2000.bin', import.meta.url).href,
  3000: new URL('./data/stability_N3000.bin', import.meta.url).href,
  4000: new URL('./data/stability_N4000.bin', import.meta.url).href,
  5000: new URL('./data/stability_N5000.bin', import.meta.url).href,
  6000: new URL('./data/stability_N6000.bin', import.meta.url).href,
};
const PRESETS = [
  { N: 3000, z0: 160 },
  { N: 4000, z0: 181 },
  { N: 2000, z0: 69, paper: true },
];
const PAPER_EGG = { u0: 0.239, a: 0.927, b: 0.601, kappa: -0.339 }; // Eq. (17), N = 2000, f* = 69
const HEAR_SIZES = [2000, 5000, 10000, 20000];

const links = [
  { key: 'hear', label: 'Hear a box', href: '#hear' },
  { key: 'landscape', label: 'Landscape', href: '#landscape' },
  { key: 'paper', label: 'Paper', href: '#paper' },
];

const grouped = n => n.toLocaleString('en-US');
const num = (v, d = 4) => minus(v.toFixed(d));

/** |Â2/A2 − 1| against f on a logarithmic scale; the pointer picks f. */
function ErrorChart({ fs, errors, fStar, picked, onPick }) {
  const wrap = useRef(null);
  const width = useWidth(wrap);
  const height = 250;
  const m = { l: 52, r: 30, t: 14, b: 34 };
  if (width < 100) return <div className="tp-line" ref={wrap} style={{ height }} />;
  const logs = errors.map(e => Math.log10(Math.max(e, 1e-12)));
  const lo = Math.floor(Math.min(...logs));
  const hi = Math.max(lo + 1, Math.ceil(Math.max(...logs)));
  const W = width - m.l - m.r;
  const H = height - m.t - m.b;
  const sx = f => m.l + ((f - fs[0]) / (fs[fs.length - 1] - fs[0])) * W;
  const sy = y => m.t + H * (1 - (y - lo) / (hi - lo));
  const decades = [];
  for (let e = lo; e <= hi; e += 1) decades.push(e);
  const every = Math.ceil(decades.length / 6);
  const path = logs.map((y, i) => `${i ? 'L' : 'M'}${sx(fs[i]).toFixed(1)} ${sy(y).toFixed(1)}`).join('');
  const pick = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    const f = Math.round(fs[0] + ((e.clientX - rect.left - m.l) / W) * (fs[fs.length - 1] - fs[0]));
    if (f >= fs[0] && f <= fs[fs.length - 1]) onPick(f);
  };
  const p = picked ?? fStar;
  const pi = p - fs[0];
  return (
    <div className="tp-line" ref={wrap} style={{ height }}>
      <svg width={width} height={height} role="img" aria-label="Relative error of the reconstructed A2 against f"
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => onPick(null)}>
        {decades.map((e, k) => (
          <g key={e}>
            <line x1={m.l} x2={width - m.r} y1={sy(e)} y2={sy(e)} className="tp-grid" />
            {k % every === 0 && <text x={m.l - 8} y={sy(e)} className="tp-axis" textAnchor="end" dominantBaseline="middle">10{e < 0 ? '⁻' : ''}{sup(Math.abs(e))}</text>}
          </g>
        ))}
        {[1, 50, 100, 150, 200].map(f => <text key={f} x={sx(f)} y={height - 12} className="tp-axis" textAnchor="middle">{f}</text>)}
        <text x={width - 4} y={height - 12} className="tp-axis tp-axis-name" textAnchor="end">f</text>
        <line x1={sx(fStar)} x2={sx(fStar)} y1={m.t} y2={m.t + H} className="tp-ref-line" />
        <text x={sx(fStar) + 6} y={m.t + 10} className="tp-axis tp-axis-strong">f* = {fStar}</text>
        <path d={path} className="tp-series" />
        <line x1={sx(p)} x2={sx(p)} y1={m.t} y2={m.t + H} className="tp-crossline" />
        <circle cx={sx(p)} cy={sy(logs[pi])} r="4.5" className="tp-mark" />
        <rect x={m.l - 8} y={0} width={W + 16} height={height} fill="transparent" />
      </svg>
    </div>
  );
}

/** The true box in ink, the recovered one in the accent colour, in the same isometric frame. */
function BoxSketch({ exact, recovered }) {
  const iso = (x, y, zz) => [(x - y) * 0.866, (x + y) * 0.5 - zz];
  const corners = ([a, b, c]) => [[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0], [0, 0, c], [a, 0, c], [a, b, c], [0, b, c]].map(q => iso(...q));
  const boxes = [exact, recovered].filter(Boolean).map(corners);
  const xs = boxes.flat().map(p => p[0]);
  const ys = boxes.flat().map(p => p[1]);
  const pad = 0.12 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const vb = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
  const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const path = P => E.map(([i, j]) => `M${P[i][0].toFixed(3)} ${P[i][1].toFixed(3)}L${P[j][0].toFixed(3)} ${P[j][1].toFixed(3)}`).join('');
  return (
    <svg className="tp-box" viewBox={vb.map(v => v.toFixed(3)).join(' ')} role="img" aria-label="The exact box and the box recovered from the spectrum">
      <path d={path(boxes[0])} className="tp-box-exact" vectorEffect="non-scaling-stroke" />
      {boxes[1] && <path d={path(boxes[1])} className="tp-box-recovered" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

/** Plateau points in (u, v), the outermost point per angle, the fitted egg and the grid's domain. */
function EggPlot({ points, egg, curve, paperCurve }) {
  const wrap = useRef(null);
  const width = useWidth(wrap);
  const [hover, setHover] = useState(null);
  const lnMin = Math.log(RATIO_MIN);
  const lnMax = Math.log(RATIO_MAX);
  const diamond = [[RATIO_MIN, RATIO_MIN], [RATIO_MIN, RATIO_MAX], [RATIO_MAX, RATIO_MAX], [RATIO_MAX, RATIO_MIN]].map(([x, y]) => toUV(x, y));
  const uLo = (2 * lnMin) / Math.SQRT2 - 0.05;
  const uHi = (2 * lnMax) / Math.SQRT2 + 0.05;
  const vHi = (lnMax - lnMin) / Math.SQRT2 + 0.05;
  const m = { l: 40, r: 14, t: 12, b: 34 };
  const W = Math.max(0, width - m.l - m.r);
  const scale = W / (uHi - uLo);
  const H = 2 * vHi * scale;
  const height = H + m.t + m.b;
  const sx = u => m.l + (u - uLo) * scale;
  const sy = v => m.t + (vHi - v) * scale;
  if (width < 100) return <div className="tp-line" ref={wrap} style={{ height: 320 }} />;
  const poly = pts => pts.map(([u, v], i) => `${i ? 'L' : 'M'}${sx(u).toFixed(1)} ${sy(v).toFixed(1)}`).join('');
  const onMove = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left; const my = e.clientY - rect.top;
    let best = null; let bd = 14 * 14;
    for (const p of points) {
      const d = (sx(p.u) - mx) ** 2 + (sy(p.v) - my) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    setHover(best);
  };
  const { ticks: uticks } = niceTicks(uLo, uHi, 6);
  const { ticks: vticks } = niceTicks(-vHi, vHi, 6);
  return (
    <div className="tp-line" ref={wrap} style={{ height }}>
      <svg width={width} height={height} role="img" aria-label="Plateau points in the rotated log coordinates and the fitted egg"
        onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {vticks.filter(t => Math.abs(t) <= vHi).map(t => (
          <g key={`v${t}`}>
            <line x1={m.l} x2={width - m.r} y1={sy(t)} y2={sy(t)} className={t === 0 ? 'tp-zero' : 'tp-grid'} />
            <text x={m.l - 6} y={sy(t)} className="tp-axis" textAnchor="end" dominantBaseline="middle">{minus(String(t))}</text>
          </g>
        ))}
        {uticks.filter(t => t >= uLo && t <= uHi).map(t => (
          <text key={`u${t}`} x={sx(t)} y={height - 12} className="tp-axis" textAnchor="middle">{minus(String(t))}</text>
        ))}
        <text x={width - 4} y={height - 12} className="tp-axis tp-axis-name" textAnchor="end">u</text>
        <text x={m.l + 6} y={m.t + 4} className="tp-axis tp-axis-name" textAnchor="start" dominantBaseline="hanging">v</text>
        <path d={`${poly(diamond)}Z`} className="tp-domain" />
        {points.map(p => <circle key={`${p.i},${p.j}`} cx={sx(p.u)} cy={sy(p.v)} r="2.1" className="tp-dot" />)}
        {egg && egg.boundary.map(([u, v], k) => <circle key={`b${k}`} cx={sx(u)} cy={sy(v)} r="2.1" className="tp-dot is-outer" />)}
        {paperCurve && <path d={poly(paperCurve)} className="tp-series is-dashed" />}
        {curve && <path d={poly(curve)} className="tp-series" />}
        {hover && <circle cx={sx(hover.u)} cy={sy(hover.v)} r="5" className="tp-mark" />}
      </svg>
      {hover && (
        <div className={`tp-tip${sx(hover.u) > width * 0.6 ? ' is-left' : ''}`} style={{ left: sx(hover.u), top: sy(hover.v) - 8 }}>
          <span>b/a = {hover.x.toFixed(3)}, c/a = {hover.y.toFixed(3)}</span>
          <strong>f* = {hover.z}</strong>
        </div>
      )}
    </div>
  );
}

export default function SpectralApp() {
  // --- hear a box
  const [box, setBox] = useState({ a: 1, b: 1.5, c: 2.3 });
  const [boxInput, setBoxInput] = useState({ a: '1', b: '1.5', c: '2.3' });
  const [hearN, setHearN] = useState(20000);
  const [scan, setScan] = useState(null);
  const [progress, setProgress] = useState(0);
  const [picked, setPicked] = useState(null);
  const run = useRef(0);

  useEffect(() => {
    const id = ++run.current;
    const w = new Worker(new URL('./spectral.worker.js', import.meta.url), { type: 'module' });
    setProgress(0);
    w.onmessage = ({ data }) => {
      if (data.id !== id) return;
      if (data.type === 'progress') setProgress(data.p);
      else { setScan(data); w.terminate(); }
    };
    w.postMessage({ ...box, N: hearN, id });
    return () => w.terminate();
  }, [box, hearN]);

  const validEdge = s => { const v = Number(s); return Number.isFinite(v) && v >= 0.2 && v <= 5; };
  const submitBox = e => {
    e.preventDefault();
    if (['a', 'b', 'c'].every(k => validEdge(boxInput[k]))) {
      const next = { a: Number(boxInput.a), b: Number(boxInput.b), c: Number(boxInput.c) };
      if (next.a !== box.a || next.b !== box.b || next.c !== box.c) setBox(next);
    }
  };
  const busy = !scan || scan.a !== box.a || scan.b !== box.b || scan.c !== box.c || scan.N !== hearN;
  const fShown = scan ? (picked ?? scan.fStar) : null;
  const recovered = scan ? edgesFromAlpha(scan.alphas[fShown - 1]) : null;
  const exact = [box.a, box.b, box.c].sort((p, q) => p - q);

  // --- landscape
  const [N, setN] = useState(3000);
  const [z0, setZ0] = useState(160);
  const [surfaces, setSurfaces] = useState({});
  useEffect(() => {
    if (surfaces[N]) return;
    let live = true;
    fetch(SURFACES[N]).then(r => r.arrayBuffer()).then(buf => { if (live) setSurfaces(s => ({ ...s, [N]: new Uint8Array(buf) })); });
    return () => { live = false; };
  }, [N, surfaces]);
  const z = surfaces[N];
  const pts = useMemo(() => (z ? plateau(z, z0) : []), [z, z0]);
  const egg = useMemo(() => fitEgg(pts), [pts]);
  const curve = useMemo(() => (egg ? eggCurve(egg) : null), [egg]);
  const isPaperCase = N === 2000 && z0 === 69;
  const paperCurve = useMemo(() => (isPaperCase ? eggCurve(PAPER_EGG) : null), [isPaperCase]);
  const range = useMemo(() => {
    if (!z) return [1, 200];
    let lo = 255; let hi = 0;
    for (const v of z) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return [lo, hi];
  }, [z]);

  return (
    <div className="math-root tp-root">
      <SiteHeader links={links} section={{ label: 'spectral', href: ROOT }} navLabel="Spectral geometry" />
      <main>
        <section className="tp-hero math-container" aria-labelledby="tp-title">
          <p className="math-overline">Spectral geometry</p>
          <h1 id="tp-title" className="tp-title">Hearing shapes</h1>
          <p className="tp-lead">
            Can one hear the shape of a drum? For a box one can: its Dirichlet eigenvalues determine volume, surface area and
            total edge length, and these three numbers determine the edges. Below, a box is heard in your browser – and the
            landscape of where this works best is shown as what it looks like, a volcano.
          </p>
          <nav className="tp-rubrics" aria-label="Rubrics">
            <a href="#hear" aria-current="page">3D Box</a>
          </nav>
        </section>

        <section id="hear" className="mh-section math-container tp-section" aria-labelledby="tp-hear-title">
          <header className="mh-section-head">
            <h2 id="tp-hear-title">Hear a box</h2>
            <p>From N eigenvalues of (0, a) × (0, b) × (0, c) back to a, b and c.</p>
          </header>
          <div className="tp-panel">
            <form className="tp-controls" onSubmit={submitBox}>
              {['a', 'b', 'c'].map(k => (
                <div className="tp-field" key={k}>
                  <label htmlFor={`tp-edge-${k}`}>{k} =</label>
                  <input id={`tp-edge-${k}`} inputMode="decimal" value={boxInput[k]} aria-invalid={!validEdge(boxInput[k])}
                    onChange={e => setBoxInput(s => ({ ...s, [k]: e.target.value }))} onBlur={submitBox} />
                </div>
              ))}
              <span className="tp-hint">0.2 … 5</span>
              <div className="tp-toggle" role="group" aria-label="Number of eigenvalues">
                {HEAR_SIZES.map(n => (
                  <button type="button" key={n} aria-pressed={hearN === n} onClick={() => setHearN(n)}>N = {grouped(n)}</button>
                ))}
              </div>
              <button type="submit" className="tp-visually-hidden">Hear</button>
            </form>
            <div className="tp-status" aria-live="polite">
              {busy
                ? <><span className="tp-progress"><span style={{ width: `${Math.round(progress * 100)}%` }} /></span> Computing {grouped(hearN)} eigenvalues and 200 heat-trace fits …</>
                : <span>λ<sub>N</sub> = {scan.lamN.toFixed(1)} · 200 fits in {(scan.ms / 1000).toFixed(2)} s · stability minimum f* = {scan.fStar},
                  relative error of A<sub>2</sub> {sci(scan.errors[scan.fStar - 1])}</span>}
            </div>
            {scan && (
              <div className={`tp-hear${busy ? ' is-stale' : ''}`}>
                <div className="tp-hear-chart">
                  <p className="tp-chart-title">|Â<sub>2</sub>/A<sub>2</sub> − 1| against f <span>point at f to see its box</span></p>
                  <ErrorChart fs={scan.fs} errors={scan.errors} fStar={scan.fStar} picked={picked} onPick={setPicked} />
                </div>
                <div className="tp-hear-box">
                  <BoxSketch exact={exact} recovered={recovered} />
                  <table className="tp-table tp-edges">
                    <thead><tr><th scope="col" className="tp-left">at f = {fShown}</th><th scope="col">exact</th><th scope="col">heard</th><th scope="col">error</th></tr></thead>
                    <tbody>
                      {exact.map((x, k) => (
                        <tr key={k}>
                          <th scope="row" className="tp-left">edge {k + 1}</th>
                          <td>{x.toFixed(4)}</td>
                          <td className="is-live">{recovered ? recovered[k].toFixed(4) : '–'}</td>
                          <td>{recovered ? `${(100 * (recovered[k] / x - 1)).toFixed(2).replace('-', '−')} %` : '–'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          <p className="tp-key">
            <span className="tp-key-item"><i className="tp-key-line is-ink" /> exact box</span>
            <span className="tp-key-item"><i className="tp-key-line" /> box heard from the spectrum</span>
          </p>
          <p className="tp-note">
            The heat trace Z(t) = ∑<sub>k≤N</sub> e<sup>−λ<sub>k</sub>t</sup> is fitted on t ∈ [f/λ<sub>N</sub>, 500/λ<sub>N</sub>] to
            α<sub>0</sub>t<sup>−3/2</sup> + α<sub>1</sub>t<sup>−1</sup> + α<sub>2</sub>t<sup>−1/2</sup> + α<sub>3</sub>. The coefficients give
            abc, ab + bc + ca and a + b + c, so the edges are the roots of one cubic. The window start f decides how well this works;
            f* is where A<sub>2</sub> = (a + b + c)/(4π²) comes out best. With 2,000 eigenvalues the edges are off by several
            per cent; with 20,000 – the paper’s working example – by about 0.2 %.
          </p>
        </section>

        <section id="landscape" className="mh-section math-container tp-section" aria-labelledby="tp-land-title">
          <header className="mh-section-head">
            <h2 id="tp-land-title">The stability landscape</h2>
            <p>f* for every box (1, b, c) with b/a, c/a ∈ [0.3, 3] on a 200 × 200 grid.</p>
          </header>
          <div className="tp-panel">
            <div className="tp-controls">
              <div className="tp-toggle" role="group" aria-label="Number of eigenvalues">
                {Object.keys(SURFACES).map(Number).map(n => (
                  <button type="button" key={n} aria-pressed={N === n} onClick={() => setN(n)}>N = {grouped(n)}</button>
                ))}
              </div>
              <div className="tp-stepper tp-z0" role="group" aria-label="Plateau height z0">
                <label htmlFor="tp-z0">z₀</label>
                <input id="tp-z0" type="range" min={Math.max(2, range[0] + 1)} max={range[1] - 1} value={z0} onChange={e => setZ0(Number(e.target.value))} />
                <output className="tp-n">{z0}</output>
              </div>
              <div className="tp-presets">
                {PRESETS.map(p => (
                  <button type="button" key={`${p.N}-${p.z0}`} className="tp-chip" aria-pressed={N === p.N && z0 === p.z0}
                    onClick={() => { setN(p.N); setZ0(p.z0); }}>
                    N = {grouped(p.N)}, z₀ = {p.z0}{p.paper ? ' · paper' : ''}
                  </button>
                ))}
              </div>
            </div>
            <div className="tp-land">
              <figure className="tp-land-3d">
                {z ? <VolcanoView z={z} z0={z0} curve={curve} label={`Stability landscape f* for N = ${N}, plateau at ${z0}`} /> : <div className="tp-volcano tp-wait">Loading …</div>}
                <figcaption>Drag to turn. Accent: grid points with |f* − z₀| ≤ 1, ring: the fitted egg.</figcaption>
              </figure>
              <figure className="tp-land-egg">
                <EggPlot points={pts} egg={egg} curve={curve} paperCurve={paperCurve} />
                <figcaption>u = (log b/a + log c/a)/√2, v = (log b/a − log c/a)/√2; dashed: the grid’s domain{isPaperCase ? ', dashed accent: Eq. (17) of the paper' : ''}.</figcaption>
              </figure>
            </div>
            <dl className="tp-stats tp-egg-stats">
              <div><dt>plateau points</dt><dd>{pts.length}</dd></div>
              {egg ? (
                <>
                  <div><dt>u₀</dt><dd>{num(egg.u0)}</dd></div>
                  <div><dt>a₀</dt><dd>{num(egg.a)}</dd></div>
                  <div><dt>b₀</dt><dd>{num(egg.b)}</dd></div>
                  <div><dt>κ</dt><dd>{num(egg.kappa)}</dd></div>
                  <div><dt>RMS of S − 1</dt><dd>{num(Math.sqrt((2 * egg.cost) / egg.boundary.length), 4)}</dd></div>
                </>
              ) : <div><dt>egg</dt><dd>too few points</dd></div>}
              {isPaperCase && <div><dt>paper, Eq. (17)</dt><dd>0.239 · 0.927 · 0.601 · −0.339</dd></div>}
            </dl>
          </div>
          <p className="tp-note">
            Near the cube the minimum lies low, around f* ≈ 14: the crater. Towards moderately anisotropic boxes it jumps to the
            top of the scanned range (f ≤ 200) – the rim – and falls off again for strongly elongated boxes. A level set on the flank,
            {' '}{`{f* = z₀}`}, is a closed curve around the crater; around the median of its points the outermost point of each of 240
            angle sectors is taken and the egg ((u − u₀)/(a₀(1 + κ(u − u₀))))² + (v/b₀)² = 1 fitted by least squares, as in the
            notebook vulcano.ipynb. The surfaces were computed with the same fits as above (f = 1 … 200, 251 time points).
          </p>
        </section>

        <section id="method" className="mh-section math-container tp-section" aria-labelledby="tp-method-title">
          <header className="mh-section-head">
            <h2 id="tp-method-title">Method</h2>
            <p>Closed-form spectrum, no eigensolver error.</p>
          </header>
          <div className="mh-tiles">
            <article className="mh-tile tp-card">
              <span className="tp-card-index">01</span>
              <h3>Weyl coefficients</h3>
              <p>For the box Z(t) ≈ abc/(8(πt)<sup>3/2</sup>) − (ab + bc + ca)/(8πt) + (a + b + c)/(8√(πt)) − 1/8. A linear least-squares fit
                of four terms gives the three symmetric functions, Vieta gives the edges.</p>
            </article>
            <article className="mh-tile tp-card">
              <span className="tp-card-index">02</span>
              <h3>Stability minimum</h3>
              <p>A window that starts too early feels the missing eigenvalues beyond λ<sub>N</sub>, one that starts too late loses the
                short-time terms. f* balances the two; it is not universal but depends on N and the shape.</p>
            </article>
            <article className="mh-tile tp-card">
              <span className="tp-card-index">03</span>
              <h3>Checked</h3>
              <p>The browser code reproduces f* = 69 for the working example (1, 1.5, 2.3) with N = 2,000, the shipped surfaces at
                every sampled grid point, and the egg parameters of vulcano.ipynb.</p>
            </article>
          </div>
        </section>

        <section id="paper" className="mh-section math-container tp-section" aria-labelledby="tp-paper-title">
          <header className="mh-section-head">
            <h2 id="tp-paper-title">Paper</h2>
            <p>Eldar Sultanow, Andreas Hatziiliou, Cornelius May and Nane Kratzke</p>
          </header>
          <div className="mh-tiles">
            <a className="mh-tile tp-card tp-link" href={PAPER} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Axioms <span aria-hidden="true">↗</span></span>
              <h3>Hearing the edges</h3>
              <p>Recovering a 3D rectangular box from Dirichlet eigenvalues. Axioms 15 (2026), 284.</p>
            </a>
            <a className="mh-tile tp-card tp-link" href={CODE} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Code and data <span aria-hidden="true">↗</span></span>
              <h3>rectangle-and-box</h3>
              <p>Notebooks, Mathematica files and the stability surfaces for N = 1,000 … 6,000. GitHub, Sultanow/cone-operator-lab.</p>
            </a>
            <a className="mh-tile tp-card tp-link" href={ELLIPSOIDS} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Next <span aria-hidden="true">↗</span></span>
              <h3>Hearing ellipsoids</h3>
              <p>The triaxial ellipsoid, where the spectrum needs certified eigensolvers. AppliedMath, 2026.</p>
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
