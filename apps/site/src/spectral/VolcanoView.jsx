import { useEffect, useRef, useState } from 'react';
import { fromUV, GRID, RATIO_MAX, RATIO_MIN } from './boxSpectrum.js';

/*
 * The stability landscape f*(b/a, c/a) as a WebGL height field – the "volcano": a flat crater around the
 * near-cube regime, a steep rim where the scan saturates and flanks falling off outwards. Grid points with
 * |f* − z0| ≤ band are drawn in the accent colour, the fitted egg lies on the flank as a ring at height z0.
 * Drag to turn it; it turns slowly by itself until touched (not with prefers-reduced-motion).
 */

const HEIGHT = 0.78; // world height of f* = 200
const ZMAX = 200;
const LOGSPAN = Math.log(RATIO_MAX / RATIO_MIN);
const toWorld = ratio => -1 + (2 * Math.log(ratio / RATIO_MIN)) / LOGSPAN;

const VS = `
attribute vec3 aPos; attribute vec3 aNormal; attribute float aBand;
uniform mat4 uMVP; varying vec3 vNormal; varying float vH; varying float vBand;
void main() { vNormal = aNormal; vH = aPos.z / ${HEIGHT.toFixed(3)}; vBand = aBand; gl_Position = uMVP * vec4(aPos, 1.0); }`;
const FS = `
precision mediump float;
varying vec3 vNormal; varying float vH; varying float vBand;
uniform vec3 uLight; uniform vec4 uFlat; uniform float uUseFlat;
void main() {
  if (uUseFlat > 0.5) { gl_FragColor = uFlat; return; }
  vec3 n = normalize(vNormal);
  float lam = max(dot(n, uLight), 0.0);
  vec3 ink = mix(vec3(0.13, 0.135, 0.14), vec3(0.88, 0.87, 0.84), pow(clamp(vH, 0.0, 1.0), 0.75));
  vec3 base = mix(ink, vec3(0.44, 0.86, 0.90), step(0.5, vBand));
  gl_FragColor = vec4(base * (0.38 + 0.72 * lam), 1.0);
}`;

function mat4mul(a, b) {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
    let s = 0;
    for (let k = 0; k < 4; k += 1) s += a[k * 4 + j] * b[i * 4 + k];
    o[i * 4 + j] = s;
  }
  return o;
}
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  const o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = (2 * far * near) / (near - far);
  return o;
}
function lookAt(eye, target, up) {
  const z = norm(sub(eye, target));
  const x = norm(cross(up, z));
  const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

/** Vertices (x, y, height), normals and band flags of the height field; triangle indices. */
function buildMesh(z, z0, band) {
  const n = GRID;
  const pos = new Float32Array(n * n * 3);
  const nor = new Float32Array(n * n * 3);
  const flag = new Float32Array(n * n);
  const h = (i, j) => (z[i * n + j] / ZMAX) * HEIGHT;
  const step = 2 / (n - 1);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const k = i * n + j;
      pos[3 * k] = -1 + i * step;
      pos[3 * k + 1] = -1 + j * step;
      pos[3 * k + 2] = h(i, j);
      const dx = (h(Math.min(n - 1, i + 1), j) - h(Math.max(0, i - 1), j)) / (2 * step);
      const dy = (h(i, Math.min(n - 1, j + 1)) - h(i, Math.max(0, j - 1))) / (2 * step);
      const l = Math.hypot(dx, dy, 1);
      nor[3 * k] = -dx / l; nor[3 * k + 1] = -dy / l; nor[3 * k + 2] = 1 / l;
      flag[k] = Math.abs(z[k] - z0) <= band ? 1 : 0;
    }
  }
  const idx = new Uint16Array((n - 1) * (n - 1) * 6);
  let p = 0;
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = 0; j < n - 1; j += 1) {
      const a = i * n + j; const b = a + n;
      idx[p++] = a; idx[p++] = b; idx[p++] = a + 1;
      idx[p++] = a + 1; idx[p++] = b; idx[p++] = b + 1;
    }
  }
  return { pos, nor, flag, idx };
}

/** A flat ribbon along the egg at height z0 (WebGL lines are one pixel wide). */
function buildRing(curve, z0) {
  const pts = curve
    .map(([u, v]) => fromUV(u, v))
    .map(([x, y]) => [toWorld(x), toWorld(y)])
    .filter(([x, y]) => Math.abs(x) <= 1.001 && Math.abs(y) <= 1.001);
  if (pts.length < 3) return null;
  const zz = (z0 / ZMAX) * HEIGHT + 0.006;
  const w = 0.011;
  const out = [];
  for (let k = 0; k < pts.length - 1; k += 1) {
    const [x0, y0] = pts[k]; const [x1, y1] = pts[k + 1];
    const dx = x1 - x0; const dy = y1 - y0; const l = Math.hypot(dx, dy);
    if (l === 0 || l > 0.2) continue; // skip gaps where the curve leaves the domain
    const nx = (-dy / l) * w; const ny = (dx / l) * w;
    out.push(x0 - nx, y0 - ny, zz, x0 + nx, y0 + ny, zz, x1 - nx, y1 - ny, zz);
    out.push(x0 + nx, y0 + ny, zz, x1 + nx, y1 + ny, zz, x1 - nx, y1 - ny, zz);
  }
  return new Float32Array(out);
}

export default function VolcanoView({ z, z0, band = 1, curve, label }) {
  const wrap = useRef(null);
  const canvas = useRef(null);
  const overlay = useRef(null);
  const state = useRef({ yaw: -0.75, pitch: 0.84, auto: true, dragging: null });
  const gl = useRef(null);
  const [failed, setFailed] = useState(false);

  // GL setup once
  useEffect(() => {
    const c = canvas.current;
    const ctx = c.getContext('webgl', { antialias: true, premultipliedAlpha: true }) || c.getContext('experimental-webgl');
    if (!ctx) { setFailed(true); return undefined; }
    try {
      const prog = ctx.createProgram();
      ctx.attachShader(prog, compile(ctx, ctx.VERTEX_SHADER, VS));
      ctx.attachShader(prog, compile(ctx, ctx.FRAGMENT_SHADER, FS));
      ctx.linkProgram(prog);
      if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) throw new Error(ctx.getProgramInfoLog(prog));
      gl.current = {
        ctx, prog,
        buf: { pos: ctx.createBuffer(), nor: ctx.createBuffer(), flag: ctx.createBuffer(), idx: ctx.createBuffer(), ring: ctx.createBuffer(), frame: ctx.createBuffer() },
        loc: {
          aPos: ctx.getAttribLocation(prog, 'aPos'), aNormal: ctx.getAttribLocation(prog, 'aNormal'), aBand: ctx.getAttribLocation(prog, 'aBand'),
          uMVP: ctx.getUniformLocation(prog, 'uMVP'), uLight: ctx.getUniformLocation(prog, 'uLight'),
          uFlat: ctx.getUniformLocation(prog, 'uFlat'), uUseFlat: ctx.getUniformLocation(prog, 'uUseFlat'),
        },
        count: 0, ringCount: 0, frameCount: 0,
      };
      // frame: the domain square at height 0 and a vertical f* axis at one corner
      const f = [-1, -1, 0, 1, -1, 0, 1, -1, 0, 1, 1, 0, 1, 1, 0, -1, 1, 0, -1, 1, 0, -1, -1, 0, -1, 1, 0, -1, 1, HEIGHT];
      ctx.bindBuffer(ctx.ARRAY_BUFFER, gl.current.buf.frame);
      ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array(f), ctx.STATIC_DRAW);
      gl.current.frameCount = f.length / 3;
    } catch (e) {
      console.error(e); // eslint-disable-line no-console
      setFailed(true);
    }
    return undefined;
  }, []);

  // mesh whenever the surface or the band changes
  useEffect(() => {
    const G = gl.current;
    if (!G || !z) return;
    const { ctx, buf } = G;
    const m = buildMesh(z, z0, band);
    ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.pos); ctx.bufferData(ctx.ARRAY_BUFFER, m.pos, ctx.STATIC_DRAW);
    ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.nor); ctx.bufferData(ctx.ARRAY_BUFFER, m.nor, ctx.STATIC_DRAW);
    ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.flag); ctx.bufferData(ctx.ARRAY_BUFFER, m.flag, ctx.STATIC_DRAW);
    ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, buf.idx); ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, m.idx, ctx.STATIC_DRAW);
    G.count = m.idx.length;
  }, [z, z0, band]);

  useEffect(() => {
    const G = gl.current;
    if (!G) return;
    const ring = curve ? buildRing(curve, z0) : null;
    G.ctx.bindBuffer(G.ctx.ARRAY_BUFFER, G.buf.ring);
    G.ctx.bufferData(G.ctx.ARRAY_BUFFER, ring || new Float32Array(0), G.ctx.STATIC_DRAW);
    G.ringCount = ring ? ring.length / 3 : 0;
  }, [curve, z0]);

  // render loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const frame = now => {
      const G = gl.current;
      const c = canvas.current;
      const o = overlay.current;
      const w = wrap.current;
      if (G && c && w && G.count) {
        const S = state.current;
        if (S.auto && !reduce) S.yaw += ((now - last) / 1000) * 0.12;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = w.clientWidth; const H = w.clientHeight;
        if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
          c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
          o.width = c.width; o.height = c.height;
        }
        const { ctx, prog, buf, loc } = G;
        ctx.viewport(0, 0, c.width, c.height);
        ctx.clearColor(0, 0, 0, 0);
        ctx.clear(ctx.COLOR_BUFFER_BIT | ctx.DEPTH_BUFFER_BIT);
        ctx.enable(ctx.DEPTH_TEST);
        ctx.useProgram(prog);
        const dist = 3.75 * Math.max(1, 1.38 / (W / H)); // step back on narrow screens
        const eye = [dist * Math.cos(S.pitch) * Math.cos(S.yaw), dist * Math.cos(S.pitch) * Math.sin(S.yaw), 0.28 + dist * Math.sin(S.pitch)];
        const mvp = mat4mul(perspective(0.62, W / H, 0.1, 20), lookAt(eye, [0, 0, 0.22], [0, 0, 1]));
        ctx.uniformMatrix4fv(loc.uMVP, false, mvp);
        ctx.uniform3fv(loc.uLight, norm([-0.45, -0.6, 0.85]));
        // surface
        ctx.uniform1f(loc.uUseFlat, 0);
        ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.pos); ctx.enableVertexAttribArray(loc.aPos); ctx.vertexAttribPointer(loc.aPos, 3, ctx.FLOAT, false, 0, 0);
        ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.nor); ctx.enableVertexAttribArray(loc.aNormal); ctx.vertexAttribPointer(loc.aNormal, 3, ctx.FLOAT, false, 0, 0);
        ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.flag); ctx.enableVertexAttribArray(loc.aBand); ctx.vertexAttribPointer(loc.aBand, 1, ctx.FLOAT, false, 0, 0);
        ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, buf.idx);
        ctx.drawElements(ctx.TRIANGLES, G.count, ctx.UNSIGNED_SHORT, 0);
        // ring and frame in flat colours (normal and band attributes constant)
        ctx.disableVertexAttribArray(loc.aNormal); ctx.vertexAttrib3f(loc.aNormal, 0, 0, 1);
        ctx.disableVertexAttribArray(loc.aBand); ctx.vertexAttrib1f(loc.aBand, 0);
        ctx.uniform1f(loc.uUseFlat, 1);
        if (G.ringCount) {
          ctx.uniform4f(loc.uFlat, 0.62, 0.96, 1.0, 1);
          ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.ring); ctx.vertexAttribPointer(loc.aPos, 3, ctx.FLOAT, false, 0, 0);
          ctx.drawArrays(ctx.TRIANGLES, 0, G.ringCount);
        }
        ctx.uniform4f(loc.uFlat, 0.55, 0.54, 0.52, 1);
        ctx.bindBuffer(ctx.ARRAY_BUFFER, buf.frame); ctx.vertexAttribPointer(loc.aPos, 3, ctx.FLOAT, false, 0, 0);
        ctx.drawArrays(ctx.LINES, 0, G.frameCount);
        // labels
        const g2 = o.getContext('2d');
        g2.setTransform(dpr, 0, 0, dpr, 0, 0);
        g2.clearRect(0, 0, W, H);
        const project = ([x, y, zz]) => {
          const v = [x, y, zz, 1];
          const r = [0, 1, 2, 3].map(i => mvp[i] * v[0] + mvp[4 + i] * v[1] + mvp[8 + i] * v[2] + mvp[12 + i] * v[3]);
          return [((r[0] / r[3]) * 0.5 + 0.5) * W, ((-r[1] / r[3]) * 0.5 + 0.5) * H];
        };
        g2.font = '11px "Segoe UI", system-ui, sans-serif';
        g2.fillStyle = '#a9a59d';
        g2.textAlign = 'center';
        g2.textBaseline = 'middle';
        const tick = (p, text) => { const [sx, sy] = project(p); g2.fillText(text, sx, sy); };
        for (const [r, t] of [[RATIO_MIN, '0.3'], [1, '1'], [RATIO_MAX, '3']]) {
          tick([toWorld(r), -1.14, 0], t);
          tick([1.14, toWorld(r), 0], t);
        }
        g2.fillStyle = '#cfcbc3';
        tick([0, -1.32, 0], 'b/a');
        tick([1.32, 0, 0], 'c/a');
        g2.fillStyle = '#a9a59d';
        for (const f of [0, 100, 200]) tick([-1.1, 1.1, (f / ZMAX) * HEIGHT], String(f));
        g2.fillStyle = '#cfcbc3';
        tick([-1.1, 1.1, HEIGHT + 0.12], 'f*');
      }
      last = now;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onDown = e => {
    state.current.auto = false;
    state.current.dragging = { x: e.clientX, y: e.clientY, yaw: state.current.yaw, pitch: state.current.pitch };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = e => {
    const d = state.current.dragging;
    if (!d) return;
    state.current.yaw = d.yaw - (e.clientX - d.x) * 0.008;
    state.current.pitch = Math.max(0.08, Math.min(1.45, d.pitch + (e.clientY - d.y) * 0.006));
  };
  const onUp = () => { state.current.dragging = null; };

  return (
    <div className="tp-volcano" ref={wrap}>
      {failed ? <p className="tp-wait">This browser cannot draw WebGL.</p> : (
        <>
          <canvas ref={canvas} role="img" aria-label={label} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
          <canvas ref={overlay} className="tp-volcano-labels" aria-hidden="true" />
        </>
      )}
    </div>
  );
}
