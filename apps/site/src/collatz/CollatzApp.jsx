import { useEffect, useMemo, useRef, useState } from 'react';
import SiteHeader from '../SiteHeader.jsx';
import SiteFooter from '../SiteFooter.jsx';
import '../mathematics-home.css';
import '../tools/tool-page.css';
import { niceTicks, sup, useWidth } from '../tools/charts.jsx';
import { orbit } from './collatzBasins.js';
import { REFERENCE } from './referenceShares.js';

const ROOT = 'https://collatz.mathematics.art/';
const PREPRINT = 'https://www.preprints.org/manuscript/202610.2552';
const CODE = 'https://github.com/Sultanow/collatz/tree/master/07%20Basins%20of%20Attraction';
const GGM = 'https://doi.org/10.1512/iumj.2025.74.60034';

const links = [
  { key: 'basins', label: 'Basins', href: '#basins' },
  { key: 'classes', label: 'Classes', href: '#classes' },
  { key: 'orbit', label: 'Orbit', href: '#orbit' },
  { key: 'paper', label: 'Paper', href: '#paper' },
];

const PRESETS = [-1, 1, 5, 13, 23];
const SIZES = [5, 6, 7]; // N = 10^k
const mapName = c => (c < 0 ? `3x − ${-c}` : `3x + ${c}`);
const validC = c => Number.isInteger(c) && c >= -1 && c <= 999 && Math.abs(c % 2) === 1;
const share = v => v.toFixed(5);
const grouped = n => n.toLocaleString('en-US');

function cyclePreview({ members, length }) {
  const shown = members.slice(0, Math.min(4, length));
  return shown.join(' → ') + (length > shown.length ? ' → …' : ' → ' + members[0]);
}

/** Shares as bars; the reference value of the preprint (if any) as a tick on the same scale. */
function ShareBar({ value, max, reference }) {
  return (
    <span className="tp-bar" aria-hidden="true">
      <span className="tp-bar-fill" style={{ width: `${(100 * value) / max}%` }} />
      {reference !== undefined && <span className="tp-bar-ref" style={{ left: `${(100 * reference) / max}%` }} />}
    </span>
  );
}

/** log₁₀ of the orbit against the step; the cycle in the accent colour. */
function OrbitChart({ values, cycleStart }) {
  const wrap = useRef(null);
  const width = useWidth(wrap);
  const [hi, setHi] = useState(null);
  const height = 260;
  const m = { l: 52, r: 46, t: 14, b: 34 };
  if (width < 100) return <div className="tp-line" ref={wrap} style={{ height }} />;
  const ys = values.map(v => Math.log10(v));
  const lo = Math.floor(Math.min(...ys));
  const top = Math.max(lo + 1, Math.ceil(Math.max(...ys)));
  const W = width - m.l - m.r;
  const H = height - m.t - m.b;
  const last = Math.max(1, values.length - 1);
  const sx = i => m.l + (i / last) * W;
  const sy = y => m.t + H * (1 - (y - lo) / (top - lo));
  const decades = [];
  for (let e = lo; e <= top; e += 1) decades.push(e);
  const everyDecade = Math.ceil(decades.length / 6);
  const { ticks: xticks } = niceTicks(0, last, 6);
  const pathOf = (from, to) => ys.slice(from, to).map((y, k) => `${k ? 'L' : 'M'}${sx(from + k).toFixed(1)} ${sy(y).toFixed(1)}`).join('');
  const tail = cycleStart >= 0 ? cycleStart : values.length;
  const onMove = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left - m.l) / W) * last);
    setHi(i < 0 || i > last ? null : i);
  };
  return (
    <div className="tp-line" ref={wrap} style={{ height }}>
      <svg width={width} height={height} role="img" aria-label="Orbit: log10 of the values against the step"
        onPointerMove={onMove} onPointerLeave={() => setHi(null)}>
        {decades.map((e, k) => (
          <g key={e}>
            <line x1={m.l} x2={width - m.r} y1={sy(e)} y2={sy(e)} className="tp-grid" />
            {k % everyDecade === 0 && <text x={m.l - 8} y={sy(e)} className="tp-axis" textAnchor="end" dominantBaseline="middle">{e === 0 ? '1' : `10${sup(e)}`}</text>}
          </g>
        ))}
        {xticks.filter(t => t <= last).map(t => (
          <text key={t} x={sx(t)} y={height - 12} className="tp-axis" textAnchor="middle">{t}</text>
        ))}
        <text x={width - 4} y={height - 12} className="tp-axis tp-axis-name" textAnchor="end">step</text>
        {hi !== null && <line x1={sx(hi)} x2={sx(hi)} y1={m.t} y2={m.t + H} className="tp-crossline" />}
        <path d={pathOf(0, Math.min(values.length, tail + 1))} className="tp-series is-ink" />
        {cycleStart >= 0 && <path d={pathOf(cycleStart, values.length)} className="tp-series" />}
        {hi !== null && <circle cx={sx(hi)} cy={sy(ys[hi])} r="4.5" className="tp-mark" />}
        <rect x={m.l - 8} y={0} width={W + 16} height={height} fill="transparent" />
      </svg>
      {hi !== null && (
        <div className={`tp-tip${sx(hi) > width * 0.6 ? ' is-left' : ''}`} style={{ left: sx(hi), top: sy(ys[hi]) - 8 }}>
          <span>step {hi}{cycleStart >= 0 && hi >= cycleStart ? ' · in the cycle' : ''}</span>
          <strong>{grouped(values[hi])}</strong>
        </div>
      )}
    </div>
  );
}

export default function CollatzApp() {
  const [c, setC] = useState(-1);
  const [cInput, setCInput] = useState('-1');
  const [size, setSize] = useState(6);
  const [result, setResult] = useState(null);
  const [progress, setProgress] = useState(0);
  const [start, setStart] = useState(27);
  const [startInput, setStartInput] = useState('27');
  const worker = useRef(null);

  useEffect(() => {
    worker.current?.terminate();
    const w = new Worker(new URL('./collatz.worker.js', import.meta.url), { type: 'module' });
    worker.current = w;
    setProgress(0);
    w.onmessage = ({ data }) => {
      if (data.type === 'progress') setProgress(data.p);
      else { setResult(data); setProgress(1); w.terminate(); }
    };
    w.postMessage({ c, N: 10 ** size });
    return () => w.terminate();
  }, [c, size]);

  const busy = !result || result.c !== c || result.N !== 10 ** size;
  const reference = REFERENCE[c];
  const path = useMemo(() => orbit(c, start), [c, start]);

  const chooseC = value => { setC(value); setCInput(String(value)); };
  const submitC = e => {
    e.preventDefault();
    const v = Number(cInput);
    if (validC(v)) setC(v);
  };
  const submitStart = e => {
    e.preventDefault();
    const v = Number(startInput);
    if (Number.isSafeInteger(v) && v >= 1) setStart(v);
  };
  const cError = cInput !== '' && !validC(Number(cInput));
  const startError = startInput !== '' && !(Number.isSafeInteger(Number(startInput)) && Number(startInput) >= 1);
  const maxShare = result ? Math.max(...result.natural, ...(reference ? Object.values(reference).map(r => r[0]) : [0])) : 1;
  const cycleOf = path.cycleStart >= 0 ? Math.min(...path.values.slice(path.cycleStart)) : null;

  return (
    <div className="math-root tp-root">
      <SiteHeader links={links} section={{ label: 'collatz', href: ROOT }} navLabel="Collatz-type maps" />
      <main>
        <section className="tp-hero math-container" aria-labelledby="tp-title">
          <p className="math-overline">Collatz-type maps</p>
          <h1 id="tp-title" className="tp-title">Basins of 3x + c</h1>
          <p className="tp-formula tp-math">
            T<sub>c</sub>(n) = n/2 for even n, (3n + c)/2 for odd n,<span className="tp-formula-gap" />c ≥ −1 odd
          </p>
          <p className="tp-lead">
            Every orbit enters a cycle or grows without bound. Which share of the integers does each cycle attract?
            The preprint proves that every basin has a logarithmic density. Below, the basins of the map you choose are
            counted exactly, in your browser.
          </p>
        </section>

        <section id="basins" className="mh-section math-container tp-section" aria-labelledby="tp-basins-title">
          <header className="mh-section-head">
            <h2 id="tp-basins-title">Basins of attraction</h2>
            <p>The share of n ≤ N whose orbit enters each cycle.</p>
          </header>
          <div className="tp-panel">
            <div className="tp-controls">
              <div className="tp-toggle" role="group" aria-label="Map">
                {PRESETS.map(p => (
                  <button type="button" key={p} aria-pressed={c === p} onClick={() => chooseC(p)}>{mapName(p)}</button>
                ))}
              </div>
              <form className="tp-field" onSubmit={submitC}>
                <label htmlFor="tp-c">c =</label>
                <input id="tp-c" inputMode="numeric" value={cInput} onChange={e => setCInput(e.target.value)} onBlur={submitC}
                  aria-invalid={cError} aria-describedby="tp-c-hint" />
                <span id="tp-c-hint" className={`tp-hint${cError ? ' is-error' : ''}`}>odd, −1 … 999</span>
              </form>
              <div className="tp-toggle" role="group" aria-label="Range">
                {SIZES.map(k => (
                  <button type="button" key={k} aria-pressed={size === k} onClick={() => setSize(k)}>n ≤ 10{sup(k)}</button>
                ))}
              </div>
            </div>
            <div className="tp-status" aria-live="polite">
              {busy
                ? <><span className="tp-progress"><span style={{ width: `${Math.round(progress * 100)}%` }} /></span> Counting {mapName(c)} for n ≤ 10{sup(size)} …</>
                : <>{mapName(c)}: {result.cycles.length} {result.cycles.length === 1 ? 'cycle' : 'cycles'} among n ≤ {grouped(result.N)},
                  counted in {(result.ms / 1000).toFixed(2)} s · {result.unresolved ? `${grouped(result.unresolved)} orbits unresolved` : 'no unresolved orbits'}</>}
            </div>
            {result && (
              <div className={`tp-table-wrap is-flush${busy ? ' is-stale' : ''}`}>
                <table className="tp-table tp-basins">
                  <thead>
                    <tr>
                      <th scope="col">cycle (smallest member)</th>
                      <th scope="col" className="tp-hide-narrow">length · odd</th>
                      <th scope="col" className="tp-bar-col"><span className="tp-visually-hidden">share</span></th>
                      <th scope="col">n ≤ 10{sup(Math.round(Math.log10(result.N)))}</th>
                      <th scope="col" className="tp-hide-narrow">log, window</th>
                      {REFERENCE[result.c] && <th scope="col" className="tp-hide-narrow">preprint, n ≤ 10¹⁰</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {result.cycles.map((cy, i) => {
                      const ref = REFERENCE[result.c]?.[cy.min];
                      return (
                        <tr key={cy.min}>
                          <th scope="row" title={cy.members.join(' → ')}>
                            <span className="tp-cycle-min">{grouped(cy.min)}</span>
                            <span className="tp-cycle-path">{cyclePreview(cy)}</span>
                          </th>
                          <td className="tp-hide-narrow">{cy.length} · {cy.odd}</td>
                          <td className="tp-bar-col"><ShareBar value={result.natural[i]} max={maxShare} reference={ref?.[0]} /></td>
                          <td>{share(result.natural[i])}</td>
                          <td className="tp-hide-narrow">{share(result.logarithmic[i])}</td>
                          {REFERENCE[result.c] && <td className="tp-hide-narrow">{ref ? share(ref[0]) : '–'}</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="tp-key">
            <span className="tp-key-item"><i className="tp-key-bar" /> share of n ≤ N</span>
            {reference && <span className="tp-key-item"><i className="tp-key-tick" /> preprint, Table 1 (n ≤ 10¹⁰)</span>}
          </p>
          <p className="tp-note">
            The preprint proves that every set of positive integers that is completely invariant under T<sub>c</sub> – every
            basin, and the set of unbounded orbits – has a logarithmic density; this answers, in logarithmic form, a question of
            Gonçalves, Greenfeld and Madrid. “log, window” weighs each n by 1/n over the window [N<sup>1/1.1</sup>, N], the window
            ratio of the preprint’s measurements; logarithmic sums from 1 converge only like 1/log N. For 3x − 1, 3x + 5 and
            3x + 13 the preprint lists the shares among n ≤ 10<sup>10</sup>, and first-passage estimates up to 10<sup>200</sup>{' '}
            agree with them to about 10<sup>−4</sup>.
          </p>
        </section>

        <section id="classes" className="mh-section math-container tp-section" aria-labelledby="tp-classes-title">
          <header className="mh-section-head">
            <h2 id="tp-classes-title">Invariant classes</h2>
            <p>Classes of exactly known density for gcd(c, 6) = 1 (Props. 5.1 and 5.2).</p>
          </header>
          {result && result.classes ? (
            <>
              <p className="tp-note tp-note-top">
                gcd(n, c) is constant along every orbit, and among the n prime to c so is the coset of n modulo c in
                (ℤ/cℤ)<sup>×</sup> with respect to H = ⟨2, 3⟩. For {mapName(result.c)}, H has {result.subgroupOrder} elements
                {result.index > 1 ? ` and index ${result.index}` : ' – all units'}. Each basin lies in one class; a class is filled by
                its basins exactly when the remaining orbits in it have density zero.
              </p>
              <div className={`tp-table-wrap${busy ? ' is-stale' : ''}`}>
                <table className="tp-table">
                  <thead>
                    <tr><th scope="col" className="tp-left">class</th><th scope="col">exact density</th><th scope="col">n ≤ 10{sup(Math.round(Math.log10(result.N)))}</th><th scope="col" className="tp-left">basins in the class</th><th scope="col">together</th></tr>
                  </thead>
                  <tbody>
                    {result.classes.map(k => (
                      <tr key={k.label}>
                        <th scope="row" className="tp-left">{k.label}</th>
                        <td>{share(k.density)}</td>
                        <td>{share(k.share)}</td>
                        <td className="tp-left">{k.cycles.length ? k.cycles.map(j => grouped(result.cycles[j].min)).join(', ') : '–'}</td>
                        <td>{share(k.cycles.reduce((s, j) => s + result.natural[j], 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="tp-note tp-note-top">
              {result ? `For ${mapName(result.c)} gcd(c, 6) ≠ 1, so these classes do not apply. ` : ''}
              Try <button type="button" className="tp-inline" onClick={() => chooseC(23)}>3x + 23</button>: 2 and 3 are squares
              modulo 23, so the integers prime to 23 split into two invariant cosets.
            </p>
          )}
        </section>

        <section id="orbit" className="mh-section math-container tp-section" aria-labelledby="tp-orbit-title">
          <header className="mh-section-head">
            <h2 id="tp-orbit-title">Orbit</h2>
            <p>One starting value under {mapName(c)}, until it enters its cycle.</p>
          </header>
          <div className="tp-panel">
            <div className="tp-controls">
              <form className="tp-field" onSubmit={submitStart}>
                <label htmlFor="tp-n">n =</label>
                <input id="tp-n" inputMode="numeric" value={startInput} onChange={e => setStartInput(e.target.value)} onBlur={submitStart}
                  aria-invalid={startError} className="is-wide" />
                {startError && <span className="tp-hint is-error">a positive integer</span>}
              </form>
              <dl className="tp-stats">
                <div><dt>steps to the cycle</dt><dd>{path.cycleStart >= 0 ? grouped(path.cycleStart) : '–'}</dd></div>
                <div><dt>highest value</dt><dd>{grouped(Math.max(...path.values))}</dd></div>
                <div><dt>cycle</dt><dd>{cycleOf !== null ? `through ${grouped(cycleOf)}` : 'not reached'}</dd></div>
              </dl>
            </div>
            <div className="tp-density"><OrbitChart values={path.values} cycleStart={path.cycleStart} /></div>
          </div>
        </section>

        <section id="method" className="mh-section math-container tp-section" aria-labelledby="tp-method-title">
          <header className="mh-section-head">
            <h2 id="tp-method-title">Method</h2>
            <p>Exact counting, every n ≤ N.</p>
          </header>
          <div className="mh-tiles">
            <article className="mh-tile tp-card">
              <span className="tp-card-index">01</span>
              <h3>First passage</h3>
              <p>Numbers are handled in increasing order. The orbit of n is followed until it drops below n; then n lies in
                the basin of that smaller number. A basin is not changed by first passage – the fact the proof builds on.</p>
            </article>
            <article className="mh-tile tp-card">
              <span className="tp-card-index">02</span>
              <h3>Cycles</h3>
              <p>An orbit that never drops below n runs into a cycle whose members all exceed n. Brent’s cycle detection finds
                it; the cycle is named after its smallest member.</p>
            </article>
            <article className="mh-tile tp-card">
              <span className="tp-card-index">03</span>
              <h3>Logarithmic density</h3>
              <p>δ(A) = lim (1/log N) ∑<sub>n&lt;N, n∈A</sub> 1/n. The code is checked against the cycles and shares of
                Table 1 in the preprint and against the invariance of every basin.</p>
            </article>
          </div>
        </section>

        <section id="paper" className="mh-section math-container tp-section" aria-labelledby="tp-paper-title">
          <header className="mh-section-head">
            <h2 id="tp-paper-title">Paper</h2>
            <p>Eldar Sultanow</p>
          </header>
          <div className="mh-tiles">
            <a className="mh-tile tp-card tp-link" href={PREPRINT} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Preprint <span aria-hidden="true">↗</span></span>
              <h3>Same shadows, different forests</h3>
              <p>Cycles and basin densities of Collatz-type maps. Preprints.org, version 4, 2026.</p>
            </a>
            <a className="mh-tile tp-card tp-link" href={CODE} target="_blank" rel="noreferrer">
              <span className="tp-card-index">Programs and data <span aria-hidden="true">↗</span></span>
              <h3>07 Basins of Attraction</h3>
              <p>basin.c, passage.c and backward_mass.c with the raw outputs of all cluster runs. GitHub, Sultanow/collatz.</p>
            </a>
            <a className="mh-tile tp-card tp-link" href={GGM} target="_blank" rel="noreferrer">
              <span className="tp-card-index">The question <span aria-hidden="true">↗</span></span>
              <h3>Gonçalves, Greenfeld and Madrid</h3>
              <p>Generalized Collatz maps with almost bounded orbits – Remark 1.7 asks for these densities. Indiana Univ. Math. J., 2025.</p>
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

