import { useId, useLayoutEffect, useMemo, useRef } from 'react';
import { fourierCurve, fourierFormula, framePath } from './portraitShapes.js';

const LABEL_WIDTH = 400 - 2 * 16; // viewBox width minus the label's margins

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
  const formulaRef = useRef(null);
  // Fonts differ per system (Cambria Math on Windows runs wider): squeeze the formula only if it would overflow.
  useLayoutEffect(() => {
    const el = formulaRef.current;
    const fit = () => {
      if (!el) return;
      el.removeAttribute('textLength');
      el.removeAttribute('lengthAdjust');
      if (el.getComputedTextLength() > LABEL_WIDTH) {
        el.setAttribute('textLength', LABEL_WIDTH);
        el.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    };
    fit();
    document.fonts?.ready.then(fit);
  }, [formula]);
  return (
    <svg className="mh-portrait" viewBox="0 0 400 300" role="img" aria-label={alt}>
      <defs><clipPath id={`clip-${id}`}><path d={d} /></clipPath></defs>
      <path className="mh-portrait-fill" d={d} />
      <image href={image} x={200 - headX * size} y={-4} width={size} height={size} clipPath={`url(#clip-${id})`}
        {...(lazy ? { loading: 'lazy' } : {})} />
      <path className="mh-portrait-line" d={d} vectorEffect="non-scaling-stroke" />
      <g aria-hidden="true">
        <text className="mh-curve-name" x="16" y="266">FOURIER CURVE</text>
        <text ref={formulaRef} className="mh-curve-formula" x="16" y="286">{formula}</text>
      </g>
    </svg>
  );
}
