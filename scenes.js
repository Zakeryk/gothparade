// One world per section. Each returns { scene, cam, ink, update(u, f) }: u runs 0..1 down the section (a little below 0 while it is
// being revealed), f is the frame: beat, kick 0..1, spec(k 0..1), asp, live (the track is playing), film (shaded look on), still (reduced motion).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as S from './shapes.js';
const { sin, cos, PI, abs, min, max, tan, floor, pow } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = x => (x = clamp(x), x * x * (3 - 2 * x)), span = (u, a, b) => clamp((u - a) / (b - a));
const RED = new THREE.Color(0xe10600), BLACK = new THREE.Color(0), std = (color, roughness, metalness = 0, o) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const mesh = (g, m, p) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); return o; };
const camera = (fov = 40) => new THREE.PerspectiveCamera(fov, 1, .05, 200);
const back = (w, h, fov, asp) => max(h / 2, w / 2 / asp) / tan(fov * PI / 360); // how far away w x h just fits
const lamp = (c, i, ...p) => { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); return l; };
const loader = new THREE.TextureLoader(), tex = u => loader.loadAsync(u).then(t => (t.colorSpace = THREE.SRGBColorSpace, t.anisotropy = 8, t));
const chrome = (r = .2) => std(0xdddddd, r, 1);
const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0), ((s ^ s >>> 14) >>> 0) / 4294967296);

export function studio(renderer) { // black room, white strips, red walls low down: what every reflection sees
  const s = new THREE.Scene(), b = (w, h, d, x, y, z, c, k) => s.add(mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }), [x, y, z]));
  b(1.6, .1, 14, 0, 7, 0, 0xffffff, 16); for (const q of [1, -1]) { b(.1, 1.1, 12, q * 8, 3.2, 0, 0xffffff, 7); b(.1, 2.5, 5, q * 7, -.5, q * 0, RED, 1.6); b(3, .5, .1, q * 4, 3.4, 8, 0xffffff, 5); b(3, .5, .1, q * 4, 3.4, -8, 0xffffff, 5); }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .015).texture; p.dispose(); return t;
}

function spikes(n, R, thick, mat) { // spectrum as thorns round a disc, top to bottom, left = right
  const m = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 4).translate(0, .5, 0), mat, n * 2), o = new THREE.Object3D(); m.frustumCulled = false;
  return { m, set(f, len, base = .12) {
    for (let k = 0; k < n; k++) for (const s of [0, 1]) {
      const a = (k + .5) / n * PI, x = sin(a) * (s ? -1 : 1), y = cos(a); o.position.set(x * R, y * R, 0); o.rotation.z = Math.atan2(-x, y); o.scale.set(thick, base + len * f.spec(k / n) * (k % 2 ? .6 : 1), thick); o.updateMatrix(); m.setMatrixAt(k * 2 + s, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  } };
}
const world = (bg, env) => { const s = new THREE.Scene(); s.background = bg; s.environment = env; return s; };

// ---------- 1. the eye opens, grows teeth, swallows the camera
export async function eye({ env, lite }) {
  const s = world(BLACK, env), cam = camera(), N = 52, bits = [], c = document.createElement('canvas'); [c.width, c.height] = lite ? [960, 540] : [1280, 720];
  const get = async i => { bits[i] = await createImageBitmap(await (await fetch(`media/eye/${String(i + 1).padStart(2, '0')}.webp`)).blob(), { imageOrientation: 'flipY', resizeWidth: c.width, resizeHeight: c.height, resizeQuality: 'high' }); };
  await get(0);
  const t = new THREE.Texture(bits[0]); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const pic = mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshBasicMaterial({ map: t })); s.add(pic);
  pic.material.onBeforeCompile = p => { p.fragmentShader = p.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec2 rim = smoothstep(vec2(0.), vec2(.05, .16), min(vMapUv, 1. - vMapUv)); diffuseColor.rgb *= rim.x * rim.y;'); }; // no hard frame edge on tall screens
  const rings = [5.4, 4.6, 5.0].map((R, i) => { const m = mesh(S.ring(R, { r: .045, turns: 60, step: 22, size: 9 }), chrome(.25), [0, 0, 1.2 + i * 2.2]); s.add(m); return m; });
  const { paths } = new SVGLoader().parse(await (await fetch('media/logo.svg')).text()), shapes = paths.flatMap(p => SVGLoader.createShapes(p));
  const body = new THREE.ExtrudeGeometry(shapes, { depth: 60, bevelThickness: 6, bevelSize: 3, bevelOffset: -6, bevelSegments: 1, curveSegments: 5 }), logo = new THREE.Group(), L = new THREE.Group();
  const style = SVGLoader.getStrokeStyle(58, '#000', 'round', 'round'), rim = mergeGeometries(shapes.flatMap(p => [p, ...p.holes]).map(p => SVGLoader.pointsToStroke(p.getPoints(4), style)).filter(Boolean));
  L.add(mesh(body, std(0xffffff, .2, .55, { emissive: 0xffffff, emissiveIntensity: .16 })), mesh(rim, new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }), [0, 0, -12])); L.children.forEach(m => m.position.set(-976, -343, m.position.z)); L.scale.set(1 / 1953, -1 / 1953, 1 / 1953); logo.add(L); s.add(logo, lamp(0xffffff, 2.5, 0, 3, 6));
  (async () => { for (let i = 1; i < N; i++) if (!lite || i % 2) await get(i).catch(() => 0); })();
  let shown = 0;
  return { scene: s, cam, ink: { th: .3, hatch: .16, freq: 46 }, flips: true, update(u, f) {
    const want = clamp(floor(mix(0, 6, span(u, 0, .12)) + mix(0, N - 7, ease(span(u, .1, .95))) + f.kick * 2.4 * (1 - u)), 0, N - 1); let i = want; while (i && !bits[i]) i--;
    if (i !== shown) { t.image = bits[i]; t.needsUpdate = true; shown = i; }
    const fill = max(1, f.asp / (16 / 9)) * 9 / 9, tall = f.asp < 1, z = 9 / 2 / tan(cam.fov * PI / 360); cam.position.set(0, 0, z); // plane is 9 high: exactly the frame
    const small = tall ? mix(f.asp * 9 / 16 * 1.12, .62, .25) : .78 * fill, k = mix(small, fill * (tall ? 1.05 : 1.12), ease(span(u, .15, .8))) * (1 + .025 * f.kick); pic.scale.setScalar(k); pic.position.y = tall ? 0 : mix(.55, 0, ease(span(u, .05, .5)));
    rings.forEach((r, j) => { r.rotation.z = (j % 2 ? -1 : 1) * (f.beat * .035 + u * 2.5 + j); r.position.z = mix(1.2 + j * 1.6, 3 + j * 7, u * u * 1.4 + u * .3); r.scale.setScalar(mix(tall ? .62 : .86, 1, u) * (1 + .02 * f.kick)); });
    const w = min(9 * f.asp * .8, 8.3); logo.scale.setScalar(w * (1 + u * 3.2)); logo.position.set(0, mix(tall ? -2.55 : -2.72, -7.5, pow(u * 1.6, 1.4)), 1); logo.rotation.x = -u * .8; logo.visible = u < .6;
  } };
}

// ---------- 3. the car: tail lights, along its flank, face to face
export async function car({ env }) {
  const s = world(BLACK, env), cam = camera(30), root = new THREE.Group(), wheels = [], rimL = lamp(0xffffff, 1.1, 0, 3, -6), M = {
    white: std(0xeeeeea, .2), black: std(0x050505, .1), carbon: std(0x0c0c0c, .28), bronze: std(0x9b7a4e, .34, .85), blue: std(0x2243c8, .16, 1), rubber: std(0x0a0a0a, .7), caliper: std(0xc51008, .3), disc: std(0x5a5a5e, .35, .8), steel: std(0x999999, .25, 1), cream: std(0xcdc5b4, .5), dark: std(0x080808, .5),
    tail: std(0x500000, .15, 0, { emissive: 0xff1004 }), lens: std(0x222222, .1, .6, { emissive: 0xffffff }), glass: std(0x050505, .03, .4, { transparent: true, opacity: .55 }), plate: new THREE.MeshBasicMaterial({ color: 0xdddddd }), yellow: std(0xf0c000, .35) };
  const NAME = { 'side glass': 'glass', 'rear glass': 'glass', screen: 'glass', 'burnt blue': 'blue', 'plate white': 'plate', Projector_Glass: 'lens', Turn_Signal_LED: 'lens', _0098_DodgerBlue: 'blue', Carbon_Fiber: 'carbon', Ferrari_Yellow: 'yellow', Interior_dark: 'dark', Leather: 'dark', metal_gray: 'steel', Taillight_Glass: 'tail', Leather_red: 'dark' };
  Object.values(M).forEach(m => { m.side = THREE.DoubleSide; }); s.add(root, rimL, lamp(0xffffff, .55, 2, 6, 3), lamp(0xffffff, .55, 2, 6, -3), lamp(RED, 2, -6, 1.5, 0));
  const floor_ = mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .84 })); floor_.rotation.x = -PI / 2; s.add(floor_);
  const arch = [mesh(S.ring(4.2, { r: .035, turns: 60, step: 26, size: 9 }), chrome(.25), [0, .6, -4.5]), mesh(S.ring(4.2, { r: .035, turns: 60, step: 26, size: 9 }), chrome(.25), [0, .6, 4.5])]; s.add(...arch);
  const ready = new GLTFLoader().loadAsync('media/car.glb').then(({ scene }) => { // 114 parts -> one mesh per material, wheels kept apart so they turn
    scene.updateMatrixWorld(true); const sets = new Map();
    scene.traverse(o => {
      if (!o.isMesh) return; let p = o.parent; while (p && !/^wheel\d*$/.test(p.name)) p = p.parent; if (p && !p.children.some(q => /^rim/.test(q.name))) p = null;
      const g = o.geometry.clone().applyMatrix4(p ? p.matrixWorld.clone().invert().multiply(o.matrixWorld) : o.matrixWorld); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      const m = NAME[o.material.name] || o.material.name, key = (p ? p.uuid : '') + m; if (!sets.has(key)) sets.set(key, { p, m, list: [] }); sets.get(key).list.push(g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g));
    });
    const groups = new Map(), whole = new THREE.Group();
    for (const { p, m, list } of sets.values()) {
      let to = whole; if (p) { if (!groups.has(p)) { const g = new THREE.Group(); p.matrixWorld.decompose(g.position, g.quaternion, g.scale); g.userData.q = g.quaternion.clone(); g.userData.side = Math.sign(g.position.x); groups.set(p, g); whole.add(g); } to = groups.get(p); }
      const o = mesh(mergeGeometries(list.map(g => (g.morphAttributes = {}, g))), M[m] || M.dark); if (m === 'glass') o.renderOrder = 2; to.add(o);
    }
    root.add(whole); wheels.push(...groups.values()); { const twin = whole.clone(); twin.scale.y = -1; root.add(twin); wheels.push(...twin.children.filter(c => c.isGroup)); wheels.slice(4).forEach((w, i) => { w.userData = wheels[i].userData; }); }
  });
  const spin = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), at = new THREE.Vector3();
  return { scene: s, cam, ready, ink: { th: .54, hatch: .5, freq: 78 }, update(u, f) {
    const on = f.still ? 1 : ease(span(u, .05, .2)), a = PI * ease(span(u, .2, .82)), q = sin(a), w = mix(2.35, 4.9, q * q) * (f.asp < 1 ? mix(1, .72, q) : 1), d = back(w, 1.9, 30, f.asp) + .9 + .3 * q, in_ = ease(span(u, .86, 1));
    s.environmentIntensity = mix(.02, .66, on); s.children.forEach(l => { if (l.isLight) l.intensity = (l.userData.i ??= l.intensity) * on; });
    M.tail.emissiveIntensity = mix(5, 1.6, on) + 3 * f.kick; M.lens.emissiveIntensity = ease(span(u, .6, .8)) * (1.2 + 2 * f.kick);
    at.set(0, mix(.62, .56, q), 0); cam.position.set(sin(a) * d, mix(.85, .55, q), cos(a) * mix(d + 1.9, d, q) * mix(1, .62, in_)); cam.lookAt(at); rimL.position.set(-cam.position.x, 4, -cam.position.z);
    for (const g of wheels) g.quaternion.copy(spin.setFromAxisAngle(X, -u * 26)).multiply(g.userData.q); arch.forEach((r, i) => { r.rotation.z = (i ? -1 : 1) * u * 1.5; });
  } };
}

// ---------- 4. pill rain, one lands dead centre and breaks
export async function pills({ env, lite }) {
  const s = world(BLACK, env), cam = camera(), [cross, heart] = await Promise.all(['media/pill.webp', 'media/heart.webp'].map(tex)), chalk = map => std(0xffffff, .85, 0, { map, bumpMap: map, bumpScale: 1.2, vertexColors: true, envMapIntensity: .16 }), mats = [chalk(cross), chalk(heart)];
  const n = lite ? 34 : 60, R = rng(5), r = (a, b) => a + (b - a) * R(), kinds = ['cross', 'heart'].map((k, i) => { const m = new THREE.InstancedMesh(S.pill(lite ? 12 : 18, k), mats[i], n); m.frustumCulled = false; s.add(m); return m; });
  const drops = Array.from({ length: n }, (_, i) => ({ x: r(1.05, 5), y: r(-7, 7), z: r(-8, 2.2), s: r(.3, .66), v: [r(-2, 2), r(-2, 2), r(-2, 2)], k: i % 2 })), o = new THREE.Object3D();
  const hero = [0, 1, 2, 3].map(q => { const m = mesh(S.quarter(q, lite ? 48 : 80, 'heart'), mats[1]); s.add(m); return m; });
  s.add(lamp(0xffffff, 3.2, -4, 5, 1.7), lamp(RED, 2, 4, -4, 1));
  return { scene: s, cam, ink: { th: .58, hatch: .34, freq: 54 }, look(film) { s.background = film ? RED : BLACK; }, update(u, f) {
    const b = f.still ? 0 : floor(f.beat) + 1 - Math.exp(-(f.beat % 1) / .16), t = b * .32 + u * 9, narrow = clamp(f.asp / 1.5, .42, 1), c = [0, 0];
    for (const p of drops) for (const m of [1, -1]) {
      o.position.set(m * p.x * narrow, ((p.y - t * (1.1 + p.s) % 14 + 21) % 14) - 7, p.z); o.rotation.set(p.v[0] * t * .55, m * p.v[1] * t * .55, m * p.v[2] * t * .55); o.scale.setScalar(p.s * mix(.8, 1, narrow)); o.updateMatrix(); kinds[p.k].setMatrixAt(c[p.k]++, o.matrix);
    }
    kinds.forEach(k => { k.instanceMatrix.needsUpdate = true; });
    const fall = ease(span(u, -.1, .34)), open = pow(span(u, .56, 1), 1.5) * 1.9, thump = u > .3 && u < .6 ? f.kick * .09 : 0, d = back(3.1, 3.1, 40, f.asp);
    hero.forEach((h, q) => { const a = PI / 2 * (q + .5), y = mix(6.5, 0, fall), sp = (1 - fall) * 9.42 + .32 * (1 - open / 1.9); h.position.set(cos(a) * open, sin(a) * open + y, open * .5); h.rotation.set(-sp - sin(a) * open * .5, cos(a) * open * .5, 0); h.scale.set(1 + thump, 1 + thump, 1 + thump * 3); });
    cam.position.set(0, 0, mix(d, d * .8, ease(span(u, .5, 1)))); cam.lookAt(0, 0, 0);
  } };
}

// ---------- 6. shows, the last thing on the page: his footage fills the frame, the signal drops, and it was the LED wall of a full room all along
const WALL = `varying vec2 v; flat varying float dark; uniform sampler2D V; uniform vec2 crop;
void main() { v = uv; float n = 0., r = 0.; for (int i = 0; i < 25; i++) { vec3 c = textureLod(V, vec2(float(i % 5) + .5, float(i / 5) + .5) / 5., 0.).rgb; n += step(max(c.r, max(c.g, c.b)), .2) / 25.; r += step(.35, c.r - c.g) / 25.; } dark = max(n, step(r, .1));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`; // dark: how much of the picture is black. White only turns to ink when it sits on red with no black around
const SIGNAL = `varying vec2 v; flat varying float dark; uniform sampler2D V, D, T; uniform vec2 crop, cropD, cells; uniform float src, kick, lost, time, film, gain;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 P(vec2 u) { vec2 q = (u - .5) * crop + .5, d = (u - .5) * cropD + .5; d.x = min(d.x, .998) / 1.5; vec3 c = src < .5 ? texture2D(D, d).rgb * 1.25 : src < 1.5 ? texture2D(V, q).rgb : texture2D(T, vec2(u.x, (u.y - .5) * crop.x / crop.y + .5)).rgb;
  if (film < .5 && src > .5 && src < 1.5) { float hi = max(c.r, max(c.g, c.b)), w = min(c.g, c.b) / max(hi, .01), m = 0.; for (float a = .4; a < 6.; a += 1.2566) { vec3 z = texture2D(V, q + vec2(cos(a), sin(a) * 1.78) * .022).rgb; m += max(z.r, max(z.g, z.b)) / 5.; } hi = mix(hi, smoothstep(m * .6, m * .6 + .5, hi), .8 * smoothstep(.95, .6, m)); /* greys split into line and gap, or they clog */ c = vec3(hi * mix(1., step(.12, dark), smoothstep(.45, .75, w)), 0., 0.); }
  return pow(max(c - .05, 0.) / .95, vec3(2.2)); }
void main() { // the machine's LED screen: round lamps, dark seams between cabinets, each cabinet a hair off. A change of picture goes cabinet by cabinet
  vec2 z = v * cells, i = floor(z), w = fwidth(z), cab = floor(i / 24.), seam = mod(i, 24.); float seen = smoothstep(.5, .3, max(w.x, w.y)), late = h(cab + 3.7);
  vec3 c = mix(P(v), P((i + .5) / cells), seen); float lamp = smoothstep(.5, .3, length(fract(z) - .5)); c *= mix(1., lamp * 1.75 + .06, seen);
  c *= (min(seam.x, seam.y) < 1. ? .55 : 1.) * (.9 + .14 * late) * (1. + .22 * kick) * smoothstep(0., .3, abs(lost - .1 - .8 * late) + step(lost, .001));
  gl_FragColor = vec4(c * gain, 1.); }`;
const HIM = `varying vec2 v; uniform sampler2D D; uniform float kick; uniform vec3 tint; float m(vec2 u) { return texture2D(D, vec2(2. + clamp(u.x, .01, .99), 1. + clamp(u.y, .01, 1.)) / vec2(3., 2.)).r; }
void main() { float a = m(v), e = 1.; for (float k = .4; k < 6.; k += 1.0472) e = min(e, m(v + vec2(cos(k), sin(k)) * .0055)); if (a < .5) discard; gl_FragColor = vec4(tint * (1. - smoothstep(.2, .7, e)) * (.75 + .6 * kick), 1.); }`; // his own outline, cut from the clip on the side screens, with a thin light edge
const CROWD = `attribute float seed; varying vec3 N, E; varying float far; uniform float beat, hype, kick;
void main() { vec3 p = position; float r = fract(seed * 7.31), t = fract(beat + (r - .5) * .16), up = smoothstep(1.72, 2., p.y);
  p.y += 4. * t * (1. - t) * hype * (.04 + .26 * seed * seed) + up * kick * .1; p.x += sin(beat * 1.5708 + seed * 6.28) * .05 * p.y * hype;
  vec4 e = viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.); N = normalize(mat3(viewMatrix) * mat3(instanceMatrix) * normal); E = e.xyz; far = -e.z; gl_Position = projectionMatrix * e; }`;
const BODY = `varying vec3 N, E; varying float far; uniform float glow, flash, film; uniform vec3 tint;
void main() { vec3 n = N / max(length(N), 1e-4); n *= sign(dot(n, -E)); float rim = pow(clamp(1. - abs(dot(n, normalize(E))), 0., 1.), 2.6) * smoothstep(-.2, .8, n.y + .35), haze = smoothstep(7., 25., far);
  gl_FragColor = vec4(mix(tint, vec3(1.), flash * film) * (rim * (.25 + .9 * glow + 2.6 * flash) * mix(.55, 1., film) + haze * haze * (.03 + .05 * glow) + flash * .05 * smoothstep(.2, 1., n.y + .5)), 1.); }`;
const BEAM = `varying vec2 v; uniform vec3 color; uniform float on; void main() { float x = abs(v.x - .5) * 2.; gl_FragColor = vec4(color * on * pow(clamp(1. - x, 0., 1.), 1.6) * pow(clamp(v.y, 0., 1.), 1.8), 1.); }`;

export async function shows({ env, lite }) {
  const s = world(BLACK, env), cam = camera(), film = src => { const v = Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true, preload: 'auto' }), t = new THREE.VideoTexture(v); return { v, t }; };
  const decks = film('media/decks.mp4'), show = film(URL.createObjectURL(await (await fetch('media/stage.mp4')).blob())), bar4 = 16 * 4 * 60 / 155 /* 16 bars. a blob, because it has to seek and not every host can */; decks.v.currentTime = 1; show.v.currentTime = 9.6; // the frames that stand still when nothing may move
  const word = S.letter('coming soon').replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1400" fill="#e10600"'), c = Object.assign(document.createElement('canvas'), { width: 1600, height: 900 }), x = c.getContext('2d'); x.fillRect(0, 0, 1600, 900);
  const pic = await new THREE.ImageLoader().loadAsync('data:image/svg+xml,' + encodeURIComponent(word)); { const w = 1400, h = w * pic.height / pic.width; x.drawImage(pic, 100, 450 - h / 2, w, h); } const sign = new THREE.CanvasTexture(c);
  const all = { V: { value: show.t }, D: { value: decks.t }, T: { value: sign }, kick: { value: 0 }, lost: { value: 0 }, time: { value: 0 }, film: { value: 0 } };
  const screen = () => { const m = mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { ...all, crop: { value: new THREE.Vector2(1, 1) }, cropD: { value: new THREE.Vector2(1, 1) }, cells: { value: new THREE.Vector2(1, 1) }, src: { value: 0 }, gain: { value: 1 } }, vertexShader: WALL, fragmentShader: SIGNAL })); s.add(m); return m; };
  const hang = (m, X, Y, w, h, turn = 0) => { m.position.set(X, Y, -16 + abs(turn) * 2.4); m.rotation.y = turn; m.scale.set(w, h, 1); const u = m.material.uniforms, a = w / h, fit = (v, r) => v.set(min(1, a / r), min(1, r / a)); fit(u.crop.value, 16 / 9); fit(u.cropD.value, 1); u.cells.value.set(w * 8, h * 8).round(); };
  const main = screen(), side = [screen(), screen()], dark = std(0x0a0a0a, .5, .6), steel = std(0x777777, .35, 1);

  // the rig: two towers and a beam, speakers hung either side, the booth, wire where the barrier goes
  const bars = [], o = new THREE.Object3D(), bar = (a, b, r = .05) => bars.push([new THREE.Vector3(...a), new THREE.Vector3(...b), r]), truss = (a, b, n, up) => { const d = i => a.map((q, k) => mix(q, b[k], i / n)); for (const [p, q] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) { const e = k => [k[0] + (up ? p : 0), k[1] + (up ? 0 : p), k[2] + q]; bar(e(a), e(b)); } for (let i = 0; i < n; i++) { const p = d(i), q = d(i + 1), g = i % 2 ? .3 : -.3; bar([p[0] + (up ? g : 0), p[1] + (up ? 0 : g), p[2] + .3], [q[0] - (up ? g : 0), q[1] - (up ? 0 : g), q[2] + .3], .03); } };
  const rig = new THREE.Group(); s.add(rig); truss([-16, 13.3, -14.6], [16, 13.3, -14.6], 32); for (const q of [-1, 1]) truss([q * 16, 0, -14.6], [q * 16, 13.3, -14.6], 13, true);
  const pipes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, bars.length); bars.forEach(([a, b, r], i) => { o.position.copy(a).add(b).multiplyScalar(.5); o.scale.set(r, r, a.distanceTo(b)); o.up.set(0, 1, .01); o.lookAt(b); o.updateMatrix(); pipes.setMatrixAt(i, o.matrix); }); pipes.frustumCulled = false; rig.add(pipes);
  const pa = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, .5, 1), dark, 20); for (let i = 0; i < 20; i++) { const k = i >> 1; o.position.set((i % 2 ? 1 : -1) * 16, 12 - k * .56, -13.4 + k * k * .012); o.rotation.set(k * .035, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pa.setMatrixAt(i, o.matrix); } pa.frustumCulled = false; rig.add(pa);
  s.add(mesh(new THREE.BoxGeometry(40, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0 }), [0, .7, -13.6]), mesh(new THREE.BoxGeometry(5.2, 1.15, 1), new THREE.MeshBasicMaterial({ color: 0 }), [0, 1.97, -12]));
  const lip = mesh(new THREE.BoxGeometry(5.2, .05, .06), new THREE.MeshBasicMaterial({ color: RED }), [0, 2.52, -11.48]); s.add(lip);
  for (const y of [.75, 1.1]) s.add(mesh(S.line([-16, y, -9.6], [16, y, -9.6], .1, { r: .035, turns: 110, step: 40, size: 6 }), chrome(.25)));

  // everybody: eight poses, close ones in detail, left = right
  const { scene: cast } = await new GLTFLoader().loadAsync('media/crowd.glb'), geoOf = n => cast.getObjectByName(n).geometry, POSE = ['idle', 'bent', 'fist', 'fistl', 'palms', 'phone', 'phone2', 'one'], R = rng(11);
  const sky = { beat: { value: 0 }, hype: { value: 1 }, kick: all.kick, glow: { value: .5 }, flash: { value: 0 }, film: all.film, tint: { value: RED } }, skin = new THREE.ShaderMaterial({ uniforms: sky, vertexShader: CROWD, fragmentShader: BODY, side: THREE.DoubleSide }), spots = new Map();
  for (let z = -8.6; z < 6.8; z += lite ? .95 : .78) { const wide = lite ? min(9, 3 + (8 - z) * .42) : 4 + (8 - z) * .95; const mid = R() < .6; for (let X = mid ? 0 : .3 + R() * .1; X < wide; X += .5 + R() * .3) { const near = z > -1, k = (near ? 'n-' : 'f-') + POSE[floor(pow(R(), .8) * 8)], p = [X, z + (R() - .5) * .5, .92 + R() * .16, (R() - .5) * .5, R()]; if (!spots.has(k)) spots.set(k, []); spots.get(k).push(p); } }
  for (const [k, list] of spots) { const g = geoOf(k).clone(), m = new THREE.InstancedMesh(g, skin, list.length * 2), seed = new Float32Array(list.length * 2); let n = 0; m.frustumCulled = false;
    for (const [X, z, h, turn, r] of list) for (const q of X ? [1, -1] : [1]) { o.position.set(q * X, 0, z); o.rotation.set(0, PI + q * turn, 0); o.scale.set(q * h, h, h); o.updateMatrix(); m.setMatrixAt(n, o.matrix); seed[n++] = r; } m.count = n; g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1)); s.add(m); }
  const dj = mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.ShaderMaterial({ uniforms: { D: all.D, kick: all.kick, tint: { value: RED } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: HIM }), [.08, 3.42, -12.7]); s.add(dj);
  // four players and a mixer, tipped to the floor so the platters read from the crowd
  const flat = c => new THREE.MeshBasicMaterial({ color: c }), blk = flat(0x050505), hot = flat(RED), wht = flat(0xffffff), platters = [];
  const unit = (X, w, d, fill) => { const g = new THREE.Group(); g.position.set(X, 2.56, -11.62); g.rotation.x = .8; g.add(mesh(new THREE.BoxGeometry(w, .13, d), blk, [0, .02, -d / 2])); const e = [[-w / 2, 0], [w / 2, 0], [w / 2, -d], [-w / 2, -d]]; e.forEach((p, i) => { const q = e[(i + 1) % 4]; g.add(mesh(new THREE.BoxGeometry(Math.abs(q[0] - p[0]) + .014, .014, Math.abs(q[1] - p[1]) + .014), hot, [(p[0] + q[0]) / 2, .09, (p[1] + q[1]) / 2])); }); fill(g, (geo, m, x, z) => { const o = mesh(geo, m, [x, .1, z]); g.add(o); return o; }); s.add(g); };
  for (const X of [-1.95, -1.22, 1.22, 1.95]) unit(X, .66, .84, (at, put) => { put(new THREE.TorusGeometry(.235, .018, 6, 48).rotateX(PI / 2), hot, 0, -.32); put(new THREE.CylinderGeometry(.09, .09, .02, 32), hot, 0, -.32); const g = new THREE.Group(); g.position.set(0, .1, -.32); g.add(mesh(new THREE.BoxGeometry(.03, .02, .12), wht, [0, .005, -.16])); platters.push(g); at.add(g); put(new THREE.BoxGeometry(.4, .02, .15), hot, 0, -.7); for (const z of [-.07, -.15]) put(new THREE.CylinderGeometry(.026, .026, .02, 16), wht, -.27, z); });
  unit(0, .56, .5, (at, put) => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .12; put(new THREE.BoxGeometry(.014, .02, .16), hot, x, -.13); put(new THREE.BoxGeometry(.06, .025, .03), wht, x, -.09 - (i % 3 ? .08 : 0)); for (const z of [-.29, -.39]) put(new THREE.CylinderGeometry(.024, .024, .02, 12), hot, x, z); } });

  // light: moving heads that snap to a new place every bar, and a row of strobes
  const wedge = new THREE.PlaneGeometry(1, 1).translate(0, -.5, 0); { const p = wedge.attributes.position; for (let i = 0; i < 4; i++) if (p.getY(i) > -.5) p.setX(i, p.getX(i) * .06); }
  const beams = []; for (let i = 0; i < (lite ? 4 : 6); i++) for (const q of [1, -1]) { const m = mesh(wedge, new THREE.ShaderMaterial({ uniforms: { color: { value: i % 3 === 1 ? new THREE.Color(1, 1, 1) : RED }, on: { value: 0 } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: BEAM, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.userData = { q, i }; beams.push(m); s.add(m); }
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, .28, .1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 12); lamps.frustumCulled = false; s.add(lamps, lamp(0xffffff, 1.5, 0, 6, 10));
  let tall = null, on = false; const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  const lay = t => { tall = t; hang(main, 0, t ? 6.6 : 7.3, t ? 9.4 : 18, t ? 8.8 : 10.1); side.forEach((m, i) => { const q = i ? 1 : -1; t ? hang(m, 0, 14, 9.4, 5.6) : hang(m, q * 12.6, 7.3, 6, 10.1, -q * .32); m.visible = !t || !i; }); rig.scale.set(t ? .36 : 1, t ? 1.32 : 1, 1); rig.position.z = t ? -.4 : 0; for (let i = 0; i < 12; i++) { o.position.set((i - 5.5) * (t ? .85 : 2.6), t ? 11.15 : 12.75, -14.2); o.rotation.set(0, 0, 0); o.scale.setScalar(t ? .7 : 1); o.updateMatrix(); lamps.setMatrixAt(i, o.matrix); } lamps.instanceMatrix.needsUpdate = true; };
  return { scene: s, cam, ink: { th: .3, hatch: .13, freq: 64 }, look(k) { all.film.value = k ? 1 : 0; }, live(k) { on = k; for (const q of [decks.v, show.v]) k ? q.paused && q.play().catch(() => 0) : q.pause(); }, update(u, f) {
    const t = f.asp < 1; if (t !== tall) lay(t);
    const L = show.v.duration || bar4, want = f.beat * 60 / 155 % bar4; if (on && !show.v.seeking && show.v.readyState > 1) { let d = want - show.v.currentTime; d -= Math.round(d / L) * L; if (abs(d) > .2) show.v.currentTime = min(want, L - .04); else show.v.playbackRate = 1 + clamp(d * 1.5, -.12, .12); } // the picture was cut to this track: keep it on the beat
    const turn = f.still ? 1 : span(u, .13, .21), out = ease(span(u, .1, .72)), b = floor(f.beat), barN = floor(b / 4), call = !f.still && u > .5 && barN % 8 === 7, burst = f.live && out > .98 && barN % 4 === 3 ? Math.exp(-(f.beat % 1) / .1) : 0; // one strobe hit a beat, 2.6 a second at most
    { const L = decks.v.duration || 1, step = 6 * 60 / 155; let d = f.beat / 6 % 1 - decks.v.currentTime / L; d -= Math.round(d); decks.v.playbackRate = out < .4 ? .3 : clamp(L / step * (1 + d * 2), .6, 1.5); } /* his two pumps take six beats */ all.kick.value = f.kick * (f.film ? 1 : out ** 3); /* the wall fills the frame early on: no red flicker that close */ all.time.value = f.still ? 0 : f.beat * 60 / 155; all.lost.value = f.still ? 0 : max(sin(PI * turn), call && f.beat % 4 < .35 ? .8 : 0); main.material.uniforms.src.value = turn < .5 ? 0 : call ? 2 : 1; side.forEach(m => { m.material.uniforms.gain.value = turn < .5 ? 0 : 1; });
    sky.beat.value = f.beat; sky.hype.value = f.still ? 0 : f.live ? 1 : .4; sky.glow.value = .35 + .65 * f.kick; sky.flash.value = burst; lamps.material.color.setScalar(.02 + 6 * burst); lip.material.color.copy(RED).multiplyScalar(.6 + 1.6 * f.kick);
    dj.position.y = 3.42 - .04 * f.kick; platters.forEach(g => { g.rotation.y = f.still ? .6 : -f.beat * 1.35; });
    for (const m of beams) { const { q, i } = m.userData, r = f.still ? .3 : sin(barN * 2.399 + i * 1.7), w = t ? .34 : 1, lit = f.still || (b + i) % 3 !== 0; m.position.set(q * (1.6 + i * 2.5) * w, t ? 11.2 : 13, -14.3); m.scale.set(t ? 2.6 : 4.5, 19, 1); m.rotation.set(-.62 - .1 * i % .3, 0, q * (.12 + .42 * r) * w); m.material.uniforms.on.value = out * (lit ? .16 + (f.film ? .6 : .3) * f.kick : .04); }
    const T = tan(20 * PI / 180), h = main.scale.y, d0 = min(h / 2, main.scale.x / 2 / f.asp) / T * .97; eye.set(0, mix(main.position.y, 2.02, ease(out)), mix(-16 + d0, t ? 11.5 : 8.6, out)); aim.set(0, mix(main.position.y, t ? 7.4 : 5.6, out), -16); cam.position.copy(eye); cam.lookAt(aim);
  } };
}

// ---------- 2. merch: the one piece on the store
export async function merch({ env }) {
  const s = world(RED, env), cam = camera(30), [photo, plate, rel] = await Promise.all([tex('media/hat.webp'), tex('media/hat-ink.webp'), new THREE.ImageLoader().loadAsync('media/hat-relief.png')]);
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d'); x.drawImage(rel, 0, 0); const px = x.getImageData(0, 0, 256, 256).data, g = new THREE.PlaneGeometry(4, 4, 120, 120), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 2) / 4, w = (p.getY(i) + 2) / 4, h = px[(min(255, floor((1 - w) * 255)) * 256 + min(255, floor(u * 255))) * 4] / 255; p.setZ(i, h * 1.0 + .7 * h * ease(span(.42 - w, 0, .35))); }
  g.computeVertexNormals(); const hat = new THREE.Group(), real = mesh(g, std(0xffffff, .85, 0, { map: photo, alphaTest: .5, envMapIntensity: .5 })), ink = mesh(g, new THREE.MeshBasicMaterial({ map: plate, alphaTest: .5 })); hat.add(real, ink);
  const rings = [2.75, 3.25].map(R => mesh(S.ring(R, { r: .04, turns: 50, step: 20, size: 9 }), std(0x333333, .3, 1), [0, 0, -.6])), back_ = spikes(40, 2.75, .05, new THREE.MeshBasicMaterial({ color: 0 })); back_.m.position.z = -.7; s.add(hat, ...rings, back_.m, lamp(0xffffff, 2.2, 0, 4, 5));
  return { scene: s, cam, ink: { th: .5, hatch: .12, freq: 50 }, look(film) { real.visible = film; ink.visible = !film; }, update(u, f) {
    const d = back(4.9, 6.9, 30, f.asp), y = f.asp < 1 ? .25 : .5; hat.rotation.y = mix(-1.0, 1.0, u) * abs(u * 2 - 1) ** .5; hat.rotation.x = .12 * sin(u * PI * 2); hat.scale.setScalar(1 + .02 * f.kick); hat.position.y = y; back_.m.position.y = y; back_.set(f, .5, .1);
    rings.forEach((r, i) => { r.position.y = y; r.rotation.z = (i ? -1 : 1) * (u * 2 + f.beat * .03); }); cam.position.set(0, 0, mix(d, d * .55, pow(span(u, .72, 1), 2))); cam.lookAt(0, 0, 0);
  } };
}

// ---------- 5. music: one speaker, and it is the play button
export async function music({ env }) {
  const s = world(BLACK, env), cam = camera(34), L = pts => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 128).rotateX(PI / 2), cone = new THREE.Group();
  const paper = std(0xb00500, .55, 0, { side: THREE.DoubleSide }), folds = []; for (let i = 0; i <= 60; i++) { const r = mix(.55, 1.62, i / 60); folds.push([r, -.62 + .62 * pow((r - .55) / 1.07, .8) + .018 * sin(i * 1.3)]); }
  const roll = []; for (let i = 0; i <= 20; i++) roll.push([1.62 + .3 * i / 20, .13 * sin(i / 20 * PI)]);
  cone.add(mesh(L(folds), paper), mesh(new THREE.SphereGeometry(.6, 64, 32, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, .55), std(0x080808, .18), [0, 0, -.6])); const hot = std(0x111111, .3, 1), surround = mesh(L(roll), std(0x101010, .45, 0, { side: THREE.DoubleSide }));
  const th = spikes(64, 2.42, .055, std(0xffffff, .3, .2, { emissive: RED, emissiveIntensity: .7 })), r1 = mesh(S.ring(2.28, { r: .04, turns: 50, step: 24, size: 7 }), chrome(.2)); s.add(cone, surround, mesh(L([[1.92, .02], [2.0, .08], [2.14, .08], [2.2, -.05]]), chrome(.25)), th.m, r1);
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * PI * 2; s.add(mesh(new THREE.CylinderGeometry(.035, .035, .06, 6).rotateX(PI / 2), hot, [2.07 * cos(a), 2.07 * sin(a), .1])); }
  s.add(lamp(0xffffff, 3, 0, 4, 5), lamp(0xffffff, 1.2, 0, -5, 3));
  return { scene: s, cam, ink: { th: .4, hatch: .42, freq: 48 }, update(u, f) {
    const d = back(6.3, 6.6, 34, f.asp); cone.position.z = f.kick * .2; surround.scale.z = 1 + f.kick * 1.4; th.set(f, .75, .06); r1.rotation.z = f.beat * .02 + u; { const k = ease(span(u, 0, .5)); cam.position.set(0, mix(-3, 0, k), mix(d * 1.6, d, k)); }; cam.lookAt(0, 0, 0);
  } };
}
