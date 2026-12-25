// One world per section. Each returns { scene, cam, ink, update(u, f) }: u runs 0..1 down the section (a little below 0 while it is
// being revealed), f is the frame: beat, kick 0..1, spec(k 0..1), asp, film (shaded look on), still (reduced motion).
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

// ---------- 6. shows: behind him at the decks, the crowd in front
export async function shows({ env }) {
  const s = world(BLACK, env), cam = camera(), v = Object.assign(document.createElement('video'), { src: 'media/decks.mp4', muted: true, loop: true, playsInline: true, preload: 'auto' }), t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; v.currentTime = 1; // the frame that shows when nothing may move
  const pic = mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: t })), beams = []; s.add(pic);
  for (let i = 0; i < 5; i++) for (const x of [1, -1]) { const b = mesh(new THREE.PlaneGeometry(.07, 16).translate(0, 8, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? RED : 0xffffff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }), [x * (3.4 + i * .9), -7, .4]); b.userData = { x, i }; beams.push(b); s.add(b); }
  const w = chrome(.25), strands = [-1, 1].flatMap(y => [0, 1].map(k => { const m = mesh(S.line([-10, 0, 0], [10, 0, 0], .3, { r: .04, turns: 70, step: 26, size: 8 }), w); m.userData = { y, k }; s.add(m); return m; }));
  return { scene: s, cam, ink: { th: .33, hatch: .26, freq: 64 }, live(on) { on ? v.play().catch(() => 0) : v.pause(); }, update(u, f) {
    const z = 4.5 / tan(20 * PI / 180), up = ease(span(u, -.1, .3)); cam.position.set(0, 0, mix(z * 1.02, z * .8, span(u, 0, 1))); cam.lookAt(0, 0, 0); pic.scale.setScalar(1.18 + .02 * f.kick); pic.position.y = .75;
    for (const b of beams) { const { x, i } = b.userData, a = f.still ? .1 * i : .08 * i + .2 * (1 + sin(f.beat * PI / 8 + i * 1.3)); b.rotation.z = -x * a; b.material.opacity = f.spec(i / 5) * .9 + .12; b.scale.x = .5 + 1.2 * f.spec(i / 5); }
    for (const m of strands) { const { y, k } = m.userData; m.position.set(0, y * mix(.4 + k * .9, 3.15 + k * .75, up), 1 + k * .5); m.rotation.x = y * u * 2; }
  } };
}

// ---------- 7. merch: the one piece on the store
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

export { merch as hat }; // the same piece again, second on the page

// ---------- 8. music: one speaker, and it is the play button
export async function music({ env }) {
  const s = world(BLACK, env), cam = camera(34), L = pts => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 128).rotateX(PI / 2), cone = new THREE.Group();
  const paper = std(0xb00500, .55, 0, { side: THREE.DoubleSide }), folds = []; for (let i = 0; i <= 60; i++) { const r = mix(.55, 1.62, i / 60); folds.push([r, -.62 + .62 * pow((r - .55) / 1.07, .8) + .018 * sin(i * 1.3)]); }
  const roll = []; for (let i = 0; i <= 20; i++) roll.push([1.62 + .3 * i / 20, .13 * sin(i / 20 * PI)]);
  cone.add(mesh(L(folds), paper), mesh(new THREE.SphereGeometry(.6, 64, 32, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, .55), std(0x080808, .18), [0, 0, -.6])); const hot = std(0x111111, .3, 1), surround = mesh(L(roll), std(0x101010, .45, 0, { side: THREE.DoubleSide }));
  const th = spikes(64, 2.42, .055, std(0xffffff, .3, .2, { emissive: RED, emissiveIntensity: .7 })), r1 = mesh(S.ring(2.28, { r: .04, turns: 50, step: 24, size: 7 }), chrome(.2)); s.add(cone, surround, mesh(L([[1.92, .02], [2.0, .08], [2.14, .08], [2.2, -.05]]), chrome(.25)), th.m, r1);
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * PI * 2; s.add(mesh(new THREE.CylinderGeometry(.035, .035, .06, 6).rotateX(PI / 2), hot, [2.07 * cos(a), 2.07 * sin(a), .1])); }
  s.add(lamp(0xffffff, 3, 0, 4, 5), lamp(0xffffff, 1.2, 0, -5, 3));
  return { scene: s, cam, ink: { th: .4, hatch: .42, freq: 48 }, update(u, f) {
    const d = back(6.3, 6.6, 34, f.asp); cone.position.z = f.kick * .2; surround.scale.z = 1 + f.kick * 1.4; th.set(f, .75, .06); r1.rotation.z = f.beat * .02 + u; cam.position.set(0, mix(-3, 0, ease(u)), mix(d * 1.6, d, ease(u))); cam.lookAt(0, 0, 0);
  } };
}
