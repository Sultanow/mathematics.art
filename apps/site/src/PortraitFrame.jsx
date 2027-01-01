import { useId, useMemo } from 'react';
import { FRAMES, framePath } from './portraitShapes.js';

/**
 * A portrait cut-out clipped by a mathematical curve, drawn like a plot on the graph paper of its tile,
 * with the curve's name in the corner. headX: horizontal head centre in the cut-out (0–1).
 */
export default function PortraitFrame({ image, alt, frame, headX = 0.5, lazy = true }) {
  const id = useId().replace(/:/g, '');
  const { name, formula, points } = FRAMES[frame];
  const d = useMemo(() => framePath(points()), [points]);
  const size = 286; // rendered size of the 520 px cut-out: head ≈ a third of the frame's width; frame bottom leaves room for the label
  return (
    <>
      <svg className="mh-portrait" viewBox="0 0 400 300" role="img" aria-label={alt}>
        <defs><clipPath id={`clip-${id}`}><path d={d} /></clipPath></defs>
        <path className="mh-portrait-fill" d={d} />
        <image href={image} x={200 - headX * size} y={4} width={size} height={size} clipPath={`url(#clip-${id})`}
          {...(lazy ? { loading: 'lazy' } : {})} />
        <path className="mh-portrait-line" d={d} vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="mh-curve" aria-hidden="true">{name}<em>{formula}</em></span>
    </>
  );
}
