import * as THREE from 'three';
import * as W from './scenes.js';
import { letter, height } from './shapes.js';
const { clamp, mix } = W, $ = q => document.querySelector(q), root = document.documentElement;
console.assert(height(0, 0) < height(.5, .5) && height(0, 0, 'heart') < height(.9, 0, 'heart') + .03, 'pill grooves');

// ---------- words that stay
document.querySelectorAll('.ink').forEach(e => { const t = e.textContent; e.innerHTML = letter(t) + `<span>${t}</span>`; });

// ---------- sections: height in screens, where the menu lands (0..1), and the shape the next one opens through
const PLAN = [['eye', 2.6, 0, 0, 3.2], ['hat', 2.6, .5, 1, 17], ['car', 4.4, .5, 2, 2], ['pills', 3.4, .45, 3, 2], ['shows', 2.6, .42, 0, 3.2], ['merch', 2.6, .5, 6, 2.2], ['music', 2.2, 1, 0, 1]];
const OPEN = .7, els = PLAN.map(([n]) => $('#s-' + n)), links = [...document.querySelectorAll('nav a')], stop = links.map(a => els.findIndex(e => '#' + e.id === a.hash)), calm = matchMedia('(prefers-reduced-motion: reduce)');
let vh = 1, tops = [];
els.forEach((e, i) => { e.style.height = PLAN[i][1] * 100 + 'lvh'; });
const measure = () => { vh = innerHeight; tops = els.map(e => e.offsetTop); tops.push(root.scrollHeight); };
const goto = (i, smooth = true) => { const h = tops[i + 1] - tops[i] - (i === els.length - 1 ? vh : 0); scrollTo({ top: tops[i] + h * PLAN[i][2], behavior: smooth && !calm.matches ? 'smooth' : 'instant' }); };
links.forEach((a, i) => { a.onclick = e => { e.preventDefault(); history.replaceState(null, '', a.hash); goto(stop[i]); }; });
els.forEach((s, i) => s.addEventListener('focusin', () => { if (!s.classList.contains('on')) goto(i, false); }));

// ---------- the beat: the track when it plays, the same tempo in silence when it does not
const track = $('#track'), sound = $('#sound'), play = $('#play'); let map = { bpm: 155, phase: .15 }, an, bins;
const audible = () => !track.paused && track.readyState > 2;
async function toggleSound() {
  if (!track.paused) return track.pause();
  if (!an) { const c = new AudioContext(), n = c.createMediaElementSource(track); an = c.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .6; bins = new Uint8Array(an.frequencyBinCount); n.connect(an); an.connect(c.destination); an.ctx = c; }
  an.ctx.resume(); await track.play().catch(e => console.warn('sound', e.message));
}
sound.onclick = play.onclick = toggleSound;
track.onplay = track.onpause = () => { for (const b of [sound, play]) b.setAttribute('aria-pressed', !track.paused); play.setAttribute('aria-label', track.paused ? 'Play bass attack' : 'Pause'); kickLoop(); };
const f = { beat: 0, kick: 0, asp: 1, film: false, still: false, spec: k => {
  if (f.still) return .35 + .3 * Math.sin(k * 40) ** 2;
  if (audible() && bins) return (bins[Math.floor(2 * 220 ** k)] / 255) ** 1.6;
  return (.75 * Math.exp(-k * 1.5) * f.kick + .3 * Math.abs(Math.sin(k * 31 + Math.floor(f.beat * 2) * 1.7))) * .9;
} };

// ---------- print: threshold to red or black, or the shaded look, and the shape that opens onto the next world
const FRAG = `precision highp float; varying vec2 v; uniform sampler2D A, B; uniform vec4 kA, kB; uniform vec2 px; uniform float open, shape, film, kick, inv, time, grain;
const vec3 RED = vec3(.8824, .0235, 0.);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 ink(sampler2D t, vec2 uv, vec4 k, vec2 p) {
  vec3 c = texture2D(t, uv).rgb; float l = pow(clamp(max(dot(c, vec3(.25, .65, .1)), c.r * .86), 0., 1.), 1. / 2.2);
  float ring = abs(fract(length(p) * k.z * .5) - .5) * 2., d = l - k.x - (ring - .5) * k.y + kick * .03, w = clamp(fwidth(d) * .75, .003, .14);
  return RED * mix(smoothstep(-w, w, d), smoothstep(w, -w, d), inv);
}
vec3 shade(sampler2D t, vec2 uv, vec2 p) {
  vec2 o = p * .0016 * (.4 + kick); vec3 c = vec3(texture2D(t, uv + o).r, texture2D(t, uv).g, texture2D(t, uv - o).b), g = vec3(0.);
  for (float i = 3.; i < 6.; i++) { vec2 e = exp2(i) / px; for (float a = .4; a < 6.; a += 1.0472) g += textureLod(t, uv + vec2(cos(a), sin(a)) * e * 1.3, i).rgb / 6.; } c += g * (.035 + .03 * kick);
  float lum = dot(c, vec3(.3, .6, .1)), m = max(c.g, c.b), red = smoothstep(.68, .93, (c.r - m) / max(c.r, 1e-3)); c = mix(vec3(lum), vec3(c.r, c.r * .012, c.r * .004), red); // only black, white and red
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)) * (1. - .28 * dot(p, p) * .4); return c + (hash(uv * 900. + time) - .5) * .07 * grain;
}
float gate(vec2 p, float s) { vec2 a = abs(p), q = p / s;
  if (shape < .5) return (max(length(q - vec2(0., .75)), length(q + vec2(0., .75))) - 1.25) * s;
  if (shape < 1.5) return (a.x / .12 + a.y / 1.6 - s) * .11;
  if (shape < 2.5) return length(vec2(a.x - .5, p.y)) - s;
  if (shape < 3.5) return max(min(a.x, a.y) - s * .55, max(a.x, a.y) - s * 4.);
  if (shape < 5.5) return (sqrt(a.x) + sqrt(a.y) - sqrt(s)) * .5;
  return length(p) - s; }
void main() {
  vec2 p = (v - .5) * 2. * vec2(px.x / px.y, 1.); vec2 uv = (v - .5) * (1. - .014 * kick) + .5; bool b = false;
  if (open > 0.) { float d = gate(p, open), e = d / .05; b = d < 0. || (e < 5. && fract(e) > .45 + e * .11); }
  bool F = length(p) < film * 2.6; if (film > 0. && film < 1. && abs(length(p) - film * 2.6) < .03) { gl_FragColor = vec4(RED, 1.); return; }
  vec3 iA = ink(A, uv, kA, p), iB = ink(B, uv, kB, p); gl_FragColor = vec4(F ? (b ? shade(B, uv, p) : shade(A, uv, p)) : (b ? iB : iA), 1.);
}`;

let R, U, quad, eyeCam, rt = [], worlds = [], want = 0, at = 0, filmTo = 0, q = 1, last = 0, slow = [], raf = 0, dirty = 3; const lite = Math.min(innerWidth, innerHeight) < 700;
const seen = { fps: 0, at: 0, world: '' }; window.__v2 = seen; // read by check.py

function size() {
  measure(); const c = R.domElement, w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio, lite ? 1.75 : 2) * q; R.setPixelRatio(dpr); R.setSize(w, h, false); f.asp = w / h; U.px.value.set(w * dpr, h * dpr);
  rt.forEach(t => t.setSize(Math.round(w * dpr), Math.round(h * dpr))); dirty = 3; kickLoop();
}
function place() { // scroll -> section, how far down it, how far the next one is open
  const y = scrollY; let i = tops.findIndex((t, k) => y < tops[k + 1]); if (i < 0) i = PLAN.length - 1;
  const lastOne = i === PLAN.length - 1; return i + clamp((y - tops[i]) / (tops[i + 1] - tops[i] - (lastOne ? vh : 0)), 0, lastOne ? 1 : .99999);
}
function draw(i, u, target) { const w = worlds[i]; R.setRenderTarget(target); if (!w) { R.setClearColor(0, 1); R.clear(); return; } w.cam.aspect = f.asp; w.cam.updateProjectionMatrix(); w.update(u, f); R.render(w.scene, w.cam); }
const K = (v, i) => { const k = worlds[i]?.ink; k ? v.set(k.th, k.hatch, k.freq, 0) : v.set(.5, 0, 1, 0); };

function frame(now) {
  raf = 0; const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; f.still = calm.matches; const live = audible();
  const t = live ? track.currentTime : now / 1000; f.beat = f.still ? 0 : Math.max(0, (t - map.phase) * map.bpm / 60); let e = .7;
  if (live) { an.getByteFrequencyData(bins); const fb = map.four_bar; if (fb) { const k = clamp(Math.floor((t - map.phase) / (map.bar_s * 4)), 0, fb.length - 1); e = fb[k][1]; } }
  f.kick = f.still ? 0 : e * Math.exp(-(f.beat % 1) / .2);
  want = place(); at = f.still || Math.abs(want - at) > 2.5 ? want : at + (want - at) * (1 - Math.exp(-dt * 9)); if (Math.abs(want - at) < 1e-5) at = want;
  const i = Math.min(PLAN.length - 1, Math.floor(at)), u = at - i, zone = OPEN / PLAN[i][1], open = i < PLAN.length - 1 ? clamp((u - 1 + zone) / zone) : 0, j = i + 1;
  U.film.value = f.still ? filmTo : clamp(U.film.value + Math.sign(filmTo - U.film.value) * Math.min(dt * 1.6, Math.abs(filmTo - U.film.value))); f.film = filmTo === 1;
  worlds.forEach((w, k) => w?.live?.(!f.still && !document.hidden && (k === i || (open && k === j)))); worlds.forEach(w => w?.look?.(f.film));
  draw(i, u, rt[0]); K(U.kA.value, i); if (open) { draw(j, (open - 1) * OPEN / PLAN[j][1], rt[1]); K(U.kB.value, j); }
  U.open.value = open ? Math.max(1e-4, PLAN[i][4] * open ** 2.4) : 0; U.shape.value = PLAN[i][3]; U.kick.value = f.kick; U.time.value = f.still ? 0 : now % 1000 / 1000;
  U.inv.value = live && worlds[i]?.flips && f.beat % 8 < 1 ? 1 : 0; // one flip every eight beats: far under three flashes a second
  R.setRenderTarget(null); R.render(quad, eyeCam);
  const front = open > .5 ? j : i; if (seen.front !== front) { seen.front = front; seen.world = PLAN[front][0]; const lit = stop.findLastIndex(k => k <= front); links.forEach((a, k) => k === lit ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  els.forEach((s, k) => s.classList.toggle('on', k === front && (k === PLAN.length - 1 ? u > .55 : k !== i || open < .12) && (k !== j || u > .9 ? k === i : true)));
  seen.at = at; slow.push(dt); if (slow.length >= 45) { const a = slow.sort((a, b) => a - b)[22]; seen.fps = Math.round(1 / a); slow = []; if (a > .024 && q > .5 && !f.still && !document.hidden && now > 6000) { q *= .82; seen.q = q; size(); } } // too slow: fewer pixels, never fewer frames
  if (dirty) dirty--; if (!f.still || dirty || at !== want || U.film.value !== filmTo) kickLoop();
}
function kickLoop() { if (!raf && R) raf = requestAnimationFrame(frame); }

async function start() {
  R = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance' }); R.debug.checkShaderErrors = location.hash === '#debug';
  rt = [0, 1].map(() => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  U = Object.fromEntries(Object.entries({ A: rt[0].texture, B: rt[1].texture, kA: new THREE.Vector4(), kB: new THREE.Vector4(), px: new THREE.Vector2(1, 1), open: 0, shape: 0, film: 0, kick: 0, inv: 0, time: 0, grain: 1 }).map(([k, value]) => [k, { value }]));
  quad = new THREE.Scene(); eyeCam = new THREE.Camera(); const tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, depthTest: false })); tri.frustumCulled = false; quad.add(tri);
  const ctx = { env: W.studio(R), lite }; addEventListener('resize', size); addEventListener('scroll', () => { dirty = 3; kickLoop(); }, { passive: true }); calm.addEventListener('change', () => { dirty = 3; kickLoop(); }); size(); at = place();
  $('#mode').onclick = e => { filmTo = 1 - filmTo; e.currentTarget.setAttribute('aria-pressed', filmTo === 1); kickLoop(); };
  fetch('media/beatmap.json').then(r => r.json()).then(m => { map = m; });
  const first = Math.floor(at), order = [first, ...PLAN.keys()].filter((v, i, a) => a.indexOf(v) === i); // what is on screen first, then the rest, one at a time
  for (const i of order) { try { const w = await W[PLAN[i][0]](ctx); await w.ready; w.look?.(f.film); await R.compileAsync(w.scene, w.cam); worlds[i] = w; dirty = 3; kickLoop(); } catch (e) { console.error(PLAN[i][0], e); } }
  seen.ready = true;
}
if (location.hash) { const i = els.findIndex(e => '#' + e.id === location.hash); if (i >= 0) { history.scrollRestoration = 'manual'; requestAnimationFrame(() => { measure(); goto(i, false); }); } }
start().catch(e => { console.warn('no 3d', e.message); root.classList.add('flat'); });
