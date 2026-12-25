// Geometry and lettering, all generated: pills, barbed wire, blackletter.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { hypot, abs, max, min, cos, sin, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v));

// ---------- pills: same height function as visuals/bass-attack/3d/pill.py
const HALF = [[0, .33], [.05, .41], [.13, .49], [.25, .53], [.40, .50], [.53, .42], [.61, .29], [.61, .14], [.53, -.02], [.40, -.18], [.20, -.40], [0, -.62]];
const HEART = [...HALF, ...HALF.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
function heartDist(x, y) { // to the outline, negative inside
  let d = 9, inside = false;
  HEART.forEach(([ax, ay], i) => {
    const [bx, by] = HEART[(i + 1) % HEART.length], t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
    d = min(d, hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  });
  return inside ? -d : d;
}
export function height(x, y, kind) { // half thickness: soft dome, rounded rim, V grooves
  const r = hypot(x, y), rim = max(0, (r - .86) / .14), g = min(abs(x), abs(y)), base = .20 - .03 * r * r - .075 * rim ** 2;
  if (kind === 'heart') { const k = clamp(.5 - heartDist(x, y) / .06); return base - .075 * k * k * (3 - 2 * k); }
  return base - .085 * max(0, 1 - g / .085) * clamp((.97 - r) / .06);
}
export function quarter(q, n, kind) { // polar patch, top and bottom, closed on all sides
  const P = [], uv = [], dark = [], I = [], w = n + 1, t = (i, j) => i * w + j, b = (i, j) => w * w + i * w + j;
  for (const s of [1, -1]) for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) {
    const r = (i / n) ** .8, a = PI / 2 * (q + j / n), x = r * cos(a), y = r * sin(a), f = min(1, .93 / max(r, .01)) / 2.12;
    P.push(x, y, s * height(x, y, kind)); uv.push(.5 + x * f, .5 + y * f);
    const v = 1 - .85 * (kind === 'heart' ? clamp(1.3 - abs(heartDist(x, y) - .01) / .05) : clamp(1.3 - min(abs(x), abs(y)) / .05) * clamp((.97 - r) / .06)); dark.push(v, v, v); // the groove holds the shadow
  }
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) { quad(t(i, j), t(i + 1, j), t(i + 1, j + 1), t(i, j + 1)); quad(b(i, j), b(i, j + 1), b(i + 1, j + 1), b(i + 1, j)); }
    quad(t(n, i), b(n, i), b(n, i + 1), t(n, i + 1));
  }
  const tint = (g, c) => (g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)), g), smooth = tint(geo(P, I, uv), dark), wp = [], wi = [], wu = []; // the two cut faces get their own vertices so the break stays sharp
  for (const j of [0, n]) for (let i = 0; i < n; i++) {
    const k = wp.length / 3, v = j ? [t(i, j), t(i + 1, j), b(i + 1, j), b(i, j)] : [t(i, j), b(i, j), b(i + 1, j), t(i + 1, j)];
    v.forEach(e => { wp.push(P[e * 3], P[e * 3 + 1], P[e * 3 + 2]); wu.push(uv[e * 2], uv[e * 2 + 1]); }); wi.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return mergeGeometries([smooth, tint(geo(wp, wi, wu), wp.map(() => 1))]);
}
export const pill = (n, kind) => mergeGeometries([0, 1, 2, 3].map(q => quarter(q, n, kind)));

function geo(P, I, uv) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(I); g.computeVertexNormals(); return g;
}

// ---------- blades: a tapered four-sided stroke along a curve. born = when it grows, 0..1
export function blade(curve, r0, { seg = 28, flat = .55, taper = t => sin(PI * t ** .6) ** .8, born = [0, 1] } = {}) {
  const P = [], B = [], tri = [], rings = [], up = new THREE.Vector3(0, 0, 1), T = new THREE.Vector3(), N = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, r = r0 * max(0, taper(t)); curve.getPoint(t, C); curve.getTangent(t, T); N.crossVectors(up, T); if (N.lengthSq() < 1e-4) N.set(1, 0, 0); N.normalize(); const M = T.clone().cross(N);
    rings.push([[1, 0], [0, flat], [-1, 0], [0, -flat]].map(([a, b]) => C.clone().addScaledVector(N, a * r).addScaledVector(M, b * r)));
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < 4; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % 4], c = rings[i + 1][(k + 1) % 4], d = rings[i + 1][k];
    for (const [v, q] of [[a, i], [b, i], [c, i + 1], [a, i], [c, i + 1], [d, i + 1]]) { P.push(v.x, v.y, v.z); B.push(born[0] + (born[1] - born[0]) * q / seg); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('born', new THREE.Float32BufferAttribute(B, 1)); g.computeVertexNormals(); return g;
}
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const cubic = p => new THREE.CubicBezierCurve3(...p.map(q => V(...q)));

// ---------- barbed wire: two strands wound round each other, a four-point barb at every step
export function barbed(curve, { r = .018, turns = 24, step = 14, size = 6, closed = false } = {}) {
  const seg = turns * 9, frames = curve.computeFrenetFrames(seg, closed), out = [];
  for (const ph of [0, PI]) {
    const pts = []; for (let i = 0; i <= seg; i++) { const a = ph + i / seg * turns * 2 * PI, c = curve.getPointAt(i / seg); pts.push(c.addScaledVector(frames.normals[i], cos(a) * r).addScaledVector(frames.binormals[i], sin(a) * r)); }
    out.push(strip(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg * 2, r * .85, 5)));
  }
  for (let k = 0; k < step; k++) {
    const i = Math.floor((k + .5) / step * seg), c = curve.getPointAt(i / seg), T = frames.tangents[i];
    for (let s = 0; s < 4; s++) {
      const a = s * PI / 2 + k * .9, d = frames.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(frames.binormals[i], sin(a)), e = T.clone().multiplyScalar((s % 2 ? 1 : -1) * r * 1.6);
      out.push(strip(blade(new THREE.QuadraticBezierCurve3(c.clone().add(e), c.clone().add(e).addScaledVector(d, r * size * .6), c.clone().add(e).addScaledVector(d, r * size).addScaledVector(T, (s % 2 ? 1 : -1) * r * 2.5)), r * 1.1, { seg: 3, flat: 1, taper: t => 1 - t })));
    }
    const coil = []; for (let j = 0; j <= 14; j++) { const a = j / 14 * 4 * PI; coil.push(c.clone().addScaledVector(T, (j / 14 - .5) * r * 5).addScaledVector(frames.normals[i], cos(a) * r * 2.3).addScaledVector(frames.binormals[i], sin(a) * r * 2.3)); }
    out.push(strip(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 22, r * .7, 4)));
  }
  return mergeGeometries(out);
}
function strip(g) { const h = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(h.attributes)) if (n !== 'position' && n !== 'normal') h.deleteAttribute(n); return h; }
export const ring = (R, o) => barbed(new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => V(R * cos(i / 12 * PI), R * sin(i / 12 * PI))), true), { closed: true, ...o });
export const line = (a, b, sag = 0, o) => barbed(new THREE.QuadraticBezierCurve3(V(...a), V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2), V(...b)), o);

// ---------- blackletter: a broad nib held at 45 degrees, dragged along each stroke
const stem = (x, top = 6) => [[x - .5, top], [x, top - .5], [x, .6], [x + .6, 0]];
const G = {
  a: [4.4, [[.3, 5.2], [1.2, 6], [2.9, 5.2], [2.9, .6], [3.5, 0]], [[2.9, 3.4], [.4, 2.6], [.4, .9], [1.2, 0], [2.9, 1.2]]], c: [3.9, [[3, 5], [1.6, 6], [.4, 5], [.4, 1], [1.4, 0], [3, 1]]],
  d: [4.4, [[1, 9], [2.9, 6.4], [2.9, 1], [1.5, 0], [.4, 1], [.4, 4.6], [1.6, 5.6], [2.9, 4.8]]], e: [4, [[.4, 3], [2.8, 4], [2.8, 5], [1.7, 6], [.4, 5], [.4, 1], [1.4, 0], [3, 1]]],
  g: [4.5, [[2.9, 5.2], [1.4, 6], [.4, 5], [.4, 1.2], [1.4, .2], [2.9, 1.2]], [[2.4, 6], [2.9, 5.5], [2.9, -1.6], [1.5, -2.7], [.2, -1.9]]], i: [2.3, stem(.7), [[.4, 8.1], [1, 7.5]]], l: [2.3, stem(.7, 9)],
  m: [7, stem(.7), [[.7, 4.8], [2.3, 6], [3.1, 5.2], [3.1, .5], [3.5, .1]], [[3.1, 4.8], [4.7, 6], [5.5, 5.2], [5.5, .6], [6.1, 0]]], n: [4.7, stem(.7), [[.7, 4.8], [2.3, 6], [3.1, 5.2], [3.1, .6], [3.7, 0]]],
  o: [4.2, [[1.6, 6], [.4, 5], [.4, 1], [1.6, 0], [2.9, 1], [2.9, 5], [1.6, 6]]], s: [3.8, [[2.8, 5.2], [1.6, 6], [.4, 5], [.4, 4.2], [2.7, 2.6], [2.7, .9], [1.5, 0], [.2, .9]]],
  t: [3.3, [[.9, 8], [.9, .9], [1.7, 0], [2.6, .7]], [[-.1, 5.7], [2.5, 5.7]]], u: [4.7, stem(.7), [[.9, .4], [1.5, 0], [3.1, 1.2]], stem(3.1)], w: [6.9, [[.2, 6], [.7, 5.5], [.7, 1], [1.7, 0], [3.1, 1.2]], [[2.6, 6], [3.1, 5.5], [3.1, 1], [4.1, 0], [5.5, 1.2]], [[4.9, 6.6], [5.5, 5.8], [5.5, 1.2]]],
  0: [4.4, [[1.7, 8], [.4, 6.8], [.4, 1.2], [1.7, 0], [3, 1.2], [3, 6.8], [1.7, 8]]], 2: [4.2, [[.3, 6.6], [1.5, 8], [2.9, 6.8], [2.9, 5], [.3, .9], [.5, .6], [2.4, .6], [3.2, 0]]], 6: [4.4, [[2.9, 7.2], [1.8, 8], [.4, 6.6], [.4, 1.2], [1.6, 0], [2.9, 1.2], [2.9, 3.6], [1.8, 4.6], [.4, 3.6]]],
  8: [4.4, [[1.7, 8], [.5, 7], [.5, 5.4], [2.9, 3.2], [2.9, 1.2], [1.7, 0], [.4, 1.2], [.4, 2.9], [2.8, 5.4], [2.8, 7], [1.7, 8]]], $: [4.4, [[2.9, 6.6], [1.6, 7.6], [.4, 6.6], [.4, 5.2], [2.9, 3], [2.9, 1.4], [1.6, .4], [.2, 1.4]], [[1.65, 9], [1.65, -1]]],
};
export function letter(text) { // -> svg markup
  let x = .8, d = ''; const n = .62;
  for (const ch of text) {
    if (ch === ' ') { x += 2.6; continue; }
    const [w, ...strokes] = G[ch];
    for (const s of strokes) s.slice(1).forEach((q, i) => {
      const p = s[i], f = v => v.toFixed(2), c = [[p[0] - n, p[1] - n], [p[0] + n, p[1] + n], [q[0] + n, q[1] + n], [q[0] - n, q[1] - n]];
      if ((q[0] - p[0]) - (q[1] - p[1]) < 0) c.reverse(); // one winding everywhere, or overlaps would punch holes
      d += 'M' + c.map(([a, b]) => f(x + a) + ' ' + f(10 - b)).join('L') + 'Z';
    });
    x += w;
  }
  return `<svg aria-hidden="true" viewBox="0 0 ${x.toFixed(1)} 14" style="aspect-ratio:${(x / 14).toFixed(3)}"><path d="${d}"/></svg>`;
}
