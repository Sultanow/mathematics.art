import { useId, useMemo } from 'react';
import { fourierCurve, fourierFormula, framePath } from './portraitShapes.js';

/**
 * A portrait cut-out clipped by the person's Fourier curve, drawn like a plot on the graph paper of its
 * tile, with the curve's formula underneath. The label lives inside the SVG, so it scales with the tile
 * and never runs into the curve. headX: horizontal head centre in the cut-out (0–1).
 */
export default function PortraitFrame({ image, alt, terms, headX = 0.5, lazy = true }) {
  const id = useId().replace(/:/g, '');
  const d = useMemo(() => framePath(fourierCurve(terms)), [terms]);
  const formula = useMemo(() => fourierFormula(terms), [terms]);
  const size = 286; // rendered size of the 520 px cut-out: head ≈ a third of the frame's width
  return (
    <svg className="mh-portrait" viewBox="0 0 400 300" role="img" aria-label={alt}>
      <defs><clipPath id={`clip-${id}`}><path d={d} /></clipPath></defs>
      <path className="mh-portrait-fill" d={d} />
      <image href={image} x={200 - headX * size} y={-4} width={size} height={size} clipPath={`url(#clip-${id})`}
        {...(lazy ? { loading: 'lazy' } : {})} />
      <path className="mh-portrait-line" d={d} vectorEffect="non-scaling-stroke" />
      <g aria-hidden="true">
        <text className="mh-curve-name" x="16" y="266">FOURIER CURVE</text>
        <text className="mh-curve-formula" x="16" y="286">{formula}</text>
      </g>
    </svg>
  );
}
