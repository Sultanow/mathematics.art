import { useLayoutEffect, useRef, useState } from 'react';

/* Building blocks shared by the tool pages (syracuse, collatz, …): formatting, ticks, a width hook
   and a one-series line chart. Styles: tool-page.css. */

export const ACCENT = '#70dce5';
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUB = '₀₁₂₃₄₅₆₇₈₉';
export const sup = k => String(k).split('').map(d => SUP[+d]).join('');
export const sub = k => String(k).split('').map(d => SUB[+d]).join('');
export const minus = s => s.replace(/-/g, '−');

/** 4.13·10⁻⁴ style, with a typographic minus. */
export function sci(v, digits = 2) {
  if (v === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(v)));
  return minus(`${(v / 10 ** e).toFixed(digits)}·10${e < 0 ? '⁻' : ''}${sup(Math.abs(e))}`);
}

/** Round tick values covering [min, max]; the domain is widened to the outer ticks. */
export function niceTicks(min, max, count = 5) {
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

export function useWidth(ref) {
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

/** One series over n; filled markers: computed in the browser, hollow: computed beforehand. */
export function LineChart({ points, tip, zeroLine = false, yLabel }) {
  const wrap = useRef(null);
  const width = useWidth(wrap);
  const [hi, setHi] = useState(null);
  const height = 250;
  const m = { l: 56, r: 28, t: 14, b: 36 };
  if (!points.length || width < 100) return <div className="tp-line" ref={wrap} style={{ height }} />;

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
    <div className="tp-line" ref={wrap} style={{ height }}>
      <svg width={width} height={height} role="img" aria-label={yLabel} onPointerMove={onMove} onPointerLeave={() => setHi(null)}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={sy(t)} y2={sy(t)} className={zeroLine && t === 0 ? 'tp-zero' : 'tp-grid'} />
            <text x={m.l - 8} y={sy(t)} className="tp-axis" textAnchor="end" dominantBaseline="middle">{minus(t.toFixed(decimals))}</text>
          </g>
        ))}
        {points.filter(q => (q.x - x0) % every === 0).map(q => (
          <text key={q.x} x={sx(q.x)} y={height - 12} className="tp-axis" textAnchor="middle">{q.x}</text>
        ))}
        <text x={width - 4} y={height - 12} className="tp-axis tp-axis-name" textAnchor="end">n</text>
        {p && <line x1={sx(p.x)} x2={sx(p.x)} y1={m.t} y2={m.t + H} className="tp-crossline" />}
        <path d={path} className="tp-series" />
        {points.map(q => (
          <circle key={q.x} cx={sx(q.x)} cy={sy(q.y)} r={p === q ? 5.5 : 4} className={q.live ? 'tp-mark' : 'tp-mark is-hollow'} />
        ))}
        <rect x={m.l - 10} y={0} width={W + 20} height={height} fill="transparent" />
      </svg>
      {p && (
        <div className={`tp-tip${sx(p.x) > width * 0.6 ? ' is-left' : ''}`} style={{ left: sx(p.x), top: sy(p.y) - 8 }}>
          {tip(p).map((line, i) => (i ? <strong key={i}>{line}</strong> : <span key={i}>{line}</span>))}
        </div>
      )}
    </div>
  );
}

