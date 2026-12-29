import { flightTower } from './towers.js';
// The opening film, drawn live. The picture depends only on the time: renderAt(4.2) is always the same frame.
import { THREE, ASP, clamp, lerp, seg, smooth, outExpo, outCubic, inCubic, outBack, on, hash, rng, ray, floorDepth, load, card, resetCard, stones, strokes, makePost, inkSky, makeTitle, birds, tex } from './engine.js';
import { makeTransitions, seconds, seen } from './transitions.js';
import { ribbon } from './ribbon.js';
import { OPENING } from './cues.ts';
import { BEGINNING, FLIGHTS, LANDING, LAST } from './files.ts';

const AT = Object.fromEntries(Object.entries(OPENING).map(([name, ms]) => [name, ms / 1000]));
/** Lets the page draw two pictures of its own. The film is loaded again while the end of a game is on the screen, and nobody may notice. */
const pause = () => new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r))); setTimeout(r, 150); /* a hidden page draws nothing */ });

/** Loads and prepares everything. `gl` is the canvas's own WebGL context. Resolves when the first play will be as smooth as the second. With `early` it may begin before the drawings of its later shots are here. */
export async function openFilm(canvas, gl, { width, height, shrink, hurry = () => false, early = false }) {
const breath = () => hurry() ? new Promise(r => setTimeout(r)) : pause();
const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, ASP, .1, 4000), post = makePost(renderer, width, height), cuts = makeTransitions(renderer), V = (x, y, z) => new THREE.Vector3(x, y, z);
const { drawn, reliefs } = load([...BEGINNING, ...LANDING, ...FLIGHTS, ...LAST], shrink), drawings = { ...tex }, here = new Set(); let gone = false;
const send = async names => { for (const name of names) { await drawn.get(name); await breath(); if (gone) return; renderer.initTexture(drawings[name]); here.add(name); } };
const beginning = send(BEGINNING); beginning.catch(() => { /* told below */ });
const flights = beginning.then(() => send(LANDING)).then(() => send(FLIGHTS)), rest = flights.then(() => send(LAST)); rest.catch(() => { /* `has` says what is missing */ });
if (!early) await rest;
await Promise.all([reliefs, document.fonts.load('100px Big')]);

// ---------- one world, one size ----------
// The runner and the platform are drawn at size 1. The towers and the giant are the same drawings, 6 times farther away and 6 times bigger:
// from the face-off camera nothing changes, but a roof is now really 30 steps wide (57 units; a step is 1.7, the runner stands 3.9 tall).
const FAR = 6;
const el = (px, py, cx, cy, rx, ry) => { const q = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2; return q >= 1 ? 0 : Math.sqrt(1 - q); };
const giantDepth = (px, py) => { const ridge = Math.max(el(px, py, 330, 330, 420, 250), el(px, py, 1340, 330, 420, 250)); const sky = smooth(seg(py, 210, 20)) * smooth(clamp(Math.abs(px - 845) / 420 - .3)); return 62 + 24 * sky - 9 * ridge - 9 * Math.pow(el(px, py, 845, 150, 290, 330), 1.1) - 7 * el(px, py, 845, 470, 330, 200) - 10 * smooth(seg(py, 560, 900)); };
const ROOF = 4.07, FLOOR = 3.0;
const towerDepth = (cornerA, cornerB) => (px, py) => { const front = 24 + 7 * smooth(clamp((cornerA - px) / 170)) + 7 * smooth(clamp((px - cornerB) / 170)); const r = Math.min(floorDepth(py, ROOF), 32.6); return py < 690 ? Math.max(front, r) : front; };
const platDepth = (px, py) => Math.min(floorDepth(py, FLOOR), 11.4) + 1.2 * smooth(clamp(Math.abs(px - 800) / 330 - .75) * 4);

const C = {}; const add = (k, m) => { C[k] = m; scene.add(m); return m; };
add('P1', card('P1', { ext: [-.75, -1.0, 1.75, 1.3], nx: 200, ny: 120, order: 0, pivot: [836, 470, 62], depth: giantDepth }));
await breath();
add('smA', card('smokeA', { d: 42, map: { s: 2.6, ox: -40, oy: 330 }, order: 1 })); add('smB', card('smokeB', { d: 40, map: { s: 1.9, ox: 860, oy: 440 }, order: 1 }));
add('smC', card('smokeB', { d: 17, map: { s: 1.7, ox: -120, oy: 700 }, order: 3.5 })); add('smD', card('smokeA', { d: 16, map: { s: 2.6, ox: 1050, oy: 620 }, order: 3.5 }));
await breath();
add('handL', card('handL', { d: 31, puff: 4.5, pivot: [330, 200], order: 2 })); add('handR', card('handR', { d: 31, puff: 4.5, pivot: [1330, 200], order: 2 }));
await breath();
add('towerL', card('towerL', { d: 24, depth: towerDepth(150, 388), pivot: [310, 800], order: 3 })); add('towerR', card('towerR', { d: 24, depth: towerDepth(1245, 1530), pivot: [1375, 800], order: 3 }));
add('plat', card('platform', { depth: platDepth, d: 9, pivot: [800, 900], order: 4 }));
await breath();
const columns = 136, rows = 81;
add('crouch', card('crouch', { rect: {x:456,y:535,w:680,h:406}, d: 10.6, puff: .12, pivot: [820, 880, 10.6], order: 5, nx: columns, ny: rows }));
const scarf = ribbon(); scene.add(scarf);
const knot = 19 * (columns + 1) + 91;
add('hood', card('hoodcut', { d: 10, puff: 3.4, map: { s: 3, ox: 836 - 431 * 3, oy: 470.5 - 278 * 3 }, pivot: [431, 278], order: 5, nx: 110, ny: 118 }));
for (const t of Object.values(drawings)) delete t.userData.z; // the reliefs are bent, nobody asks for the heights again
C.crouch.userData.defaults.uStill.set(.27, .36); C.handL.userData.defaults.uGaps.set(.12, .28, .55, .84); C.handR.userData.defaults.uGaps.set(.165, .45, .725, .885);

await breath();
const sky = inkSky(); scene.add(sky);
const rocksB = stones(130, 11); rocksB.renderOrder = 4.6; scene.add(rocksB);
const rocksF = stones(46, 29); rocksF.renderOrder = 4.7; scene.add(rocksF);
const flock = birds(34, 3); flock.renderOrder = 6.2; scene.add(flock);
const R = rng(4.2);
const white = [.95, .95, .94], black = [.02, .02, .02];
const field = (n, dir, spread, w, len) => { const s = strokes(Array.from({ length: n }, (_, i) => ({ o: [(R() - .5) * spread[0], (R() - .5) * spread[1], (R() - .5) * spread[2]], dir, len: len * (.4 + 1.2 * R()), w: w * (.3 + 1.7 * R() * R()), speed: .7 + .7 * R(), col: i % 3 == 0 ? black : white }))); s.renderOrder = 7; scene.add(s); return s; };
const wind1 = field(60, [-1, .10, .12], [40, 11, 9], .017, 2.6), rush = field(110, [0, .10, 1], [150, 80, 200], .16, 40);
const spout = strokes(Array.from({ length: 110 }, (_, i) => { const a = Math.PI * R(), side = (i % 2 ? 1 : -1); return { o: [side * (36 + 100 * R()), 0, (R() - .5) * 60], dir: [Math.cos(a) * .55 + side * .25, .5 + Math.sin(a), (R() - .3) * .5], len: 60 + 190 * R() * R(), w: .7 + 2.6 * R() * R(), delay: R() * .22, speed: R(), col: i % 4 ? white : black }; })); spout.renderOrder = 1.5; wind1.renderOrder = 3.8; /* behind the runner and his face */ spout.u.uMode.value = 1; scene.add(spout);
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ blending: THREE.AdditiveBlending, depthTest: false, transparent: true, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,110,10,1)'); q.addColorStop(.25, 'rgba(255,80,0,.38)'); q.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })() })); glow.renderOrder = .5; scene.add(glow);
const floorL = flightTower(-1, FAR, ROOF), floorR = flightTower(1, FAR, ROOF);
scene.add(floorL, floorR);
await breath();
const props = { scarf, floorL, floorR, rocksB, rocksF, flock, wind1, rush, spout, glow };
await breath();
const words = document.createElement('canvas'); words.width = 2048; words.height = 256; { const g = words.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 256); g.fillStyle = '#fff'; g.font = '224px Big'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Truth or lie?', 1024, 136, 2000); }
const title = makeTitle(words);

// ---------- helpers ----------
let CALM = false, sink = 1;
const show = (...n) => n.forEach(k => { (C[k] || props[k]).visible = true; });
const far = (...n) => n.forEach(k => { const m = C[k]; m.position.multiplyScalar(FAR); m.scale.multiplyScalar(FAR); m.u.uWS.value = FAR; });
const look = (p, l, fov = 40, roll = 0) => { cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(l); cam.rotateZ(roll); cam.fov = fov; };
const shake = (t, a, fps = 24) => { if (CALM) return; a *= .32; const k = Math.floor(t * fps); cam.rotateX((hash(k) - .5) * a); cam.rotateY((hash(k + 9.1) - .5) * a); cam.rotateZ((hash(k + 4.7) - .5) * a * .8); };
const wind = (m, t, amp, ax, ay, r0, r1, freq = 8, spd = 7) => { m.u.uTime.value = on(t, 12); m.u.uAmp.value = amp; m.u.uAnchor.value.set(ax, ay); m.u.uWindR.value.set(r0, r1); m.u.uFreq.value = freq; m.u.uSpd.value = spd; };
const shadow = (x, y, size, k, ...n) => n.forEach(m => C[m].u.uSh.value.set(x, y, size, k));
const runner = (t, amp = 1) => {
  show('plat', 'crouch');
  const body = C.crouch;
  wind(body, t, .10 * amp, .66, .36, .34, .80, 8, 8.5);
  body.position.y -= .07;
  body.u.uSquash.value.set(.03 + .03 * Math.sin(t * 5), 0);
  // The band is outside the fluttering hem. Follow its actual vertex,
  // including the card shader's compression about the planted feet.
  scarf.position.fromBufferAttribute(body.geometry.attributes.position, knot);
  scarf.position.y -= (1 - 19 / rows) * body.u.uSquash.value.x;
  body.localToWorld(scarf.position);
  scarf.quaternion.identity();
  scarf.stream(t, 1.85, .136, -.035, 1);
};
const mist = (t, k = 1) => { for (const [n, v, o] of [['smA', .5, .75], ['smB', -.6, .8], ['smC', .35, .55], ['smD', -.3, .5]]) { const m = C[n]; m.visible = true; m.position.x += v * t * .5 - v * 2; m.u.uOp.value = o * k; m.u.uTime.value = t; m.u.uAmp.value = .25; m.u.uWindR.value.set(0, .5); m.u.uFreq.value = 5; m.u.uSpd.value = .9; } far('smA', 'smB', 'smC', 'smD'); };
const EYE = ray(925, 158, giantDepth(925, 158) - 1), EYEL = EYE.clone().sub(ray(836, 470, 62));
/** The giant. rise: 0 = out of sight below, 1 = the drawing exactly. */
const giant = (t, rise, handUp = rise, over = 0) => {
  show('P1', 'handL', 'handR'); const b = Math.sin(t * 2.4 - .6), g = C.P1; g.u.uBreath.value = b * 1.7; wind(g, t, .50, .505, .17, .16, .45, 9, 3.2); g.u.uTime.value = t; g.position.y += -40 * (1 - rise) + over;
  if (rise < 1) g.u.uRise.value.set(lerp(.8, 1.15, rise) + 2.4 * smooth(seg(rise, .55, .97)), 1, 0, 1); else sky.u.uExp.value = .42; // storm through the ragged upper edge
  for (const [k, s] of [['handL', 0], ['handR', 1.4]]) { const m = C[k]; m.u.uTime.value = t + s; m.u.uFinger.value = .28; m.position.y += .35 * Math.sin(t * 2.4 - .9 - s * .3) - 26 * (1 - handUp) + over * .6; m.u.uLit.value = .35; m.u.uL.value.set(0, .8, .7); }
  far('P1', 'handL', 'handR');
};
const eyeGlow = (t, k) => { if (k <= 0) return; show('glow'); glow.position.copy(EYEL).multiply(C.P1.scale).add(C.P1.position); const f = .92 + .08 * Math.sin(t * 5.3); glow.scale.setScalar(11 * f * FAR * k); glow.material.opacity = .72 * f * k; };

// ---------- shots. q = seconds since the shot's own start (a little below 0 while the cut before it is still moving) ----------
function hood(q) { // black, then a shadow slides off a face; the eye snaps open and looks at you
  show('hood', 'wind1'); const h = C.hood, u = h.u, lit = smooth(seg(q, -.35, .8)), e = seg(q, 1.62, 1.74);
  sky.u.uExp.value = .55 * lit; sky.u.uBack.value.set(-.5, .25, -1, .25 * lit);
  const open = q < 1.62 ? .10 : q < 1.74 ? lerp(.15, 1.4, outCubic(e)) : lerp(1.4, 1.0, outExpo(seg(q, 1.78, 2.0))); u.uEye.value.set(open, seg(q, 1.55, 1.60), 0, 1);
  const eb = q < 1.62 ? 0 : 1; wind(h, q, .16 + .10 * eb * Math.exp(-(q - 1.62) * 3), .60, .42, .30, .75, 7, 6.5); h.u.uExp.value = 1.0; u.uLit.value = .55; u.uL.value.set(lerp(-.9, .5, lit), .55, .65);
  shadow(lerp(1, 27, Math.pow(seg(q, -.62, 1.05), 1.5)), 5.5, 34, .97, 'hood');
  const snap = outExpo(seg(q, 1.62, 1.9)), creep = q * .22; const down = inCubic(seg(q, 2.45, 2.95));
  look(V(lerp(-3.1, -.6, smooth(seg(q, 0, 1.6))) + .9 * snap, lerp(-2.6, -1.0, smooth(seg(q, 0, 1.6))) + .5 * snap, 3.2 - creep - 4.6 * snap), V(lerp(-1.6, -1.1, snap), lerp(.1, .15, snap) - 9 * down, -10), 40, lerp(.09, -.07, snap)); shake(q, .03 * Math.exp(-Math.max(0, q - 1.62) * 7) * eb);
  wind1.u.uT.value = q * .5; wind1.u.uBase.value.set(0, 0, -5); wind1.u.uOp.value = .75 * seg(q, .3, 1.0); post.u.uVig.value = .7;
}
function platform(q) { // tight on the hand and the breaking stone, then up and back: a fighter on a tiny island in the air
  sky.u.uExp.value = .9; sky.u.uBack.value.set(.12, .10, -1, .6); runner(q, 1.2); mist(q, .8); const up = outExpo(seg(q, .95, 1.75)) * smooth(seg(q, .95, 1.10)), k = seg(q, 0, 2.4);
  shadow(lerp(-34, 30, seg(q, .55, 2.5)), -4, 24, .85, 'plat', 'crouch');
  const c = q > .62 ? .05 * Math.exp(-(q - .62) * 8) : 0; C.plat.rotation.z = -.012 * seg(q, .62, .7);
  look(V(lerp(2.5 - .25 * q, -1.75, up), lerp(-2.45, -1.75, up), lerp(-7.0 - .12 * q, -4.4 + .35 * k, up)), V(lerp(.35, .30, up), lerp(-2.15, -1.12, up), -9.8), lerp(44, 42, up), lerp(-.16, .09 - .03 * k, up)); shake(q, c); if (!CALM) cam.rotateX(.6 * Math.pow(1 - seg(q, -.19, .26), 3));
  show('rocksB', 'rocksF'); const drop = q - .62; rocksB.place((i, r) => { if (i > 46 || drop < r[0] * .5) return null; const f = drop - r[0] * .5, s = i % 2 ? 1 : -1; return { p: [s > 0 ? 2.3 + r[1] * 1.0 + f * .7 * r[2] : -2.9 - r[1] - f * .5, -2.9 + 1.1 * f * r[3] - 5.5 * f * f, -8.9 + (r[4] - .4) * 1.6 + f * .4], r: [f * 6 * (r[5] - .5) + r[6] * 6, f * 5, 0], s: .03 + .16 * r[7] * r[7] * r[7] }; });
  rocksF.place((i, r) => { if (i > 16 || r[2] > .4 && r[5] > .5) return null; const f = q * .35 + r[0]; return { p: [-5 + 10 * r[1], -3.4 + 1.9 * (f % 1) * 1.6, -9.4 + r[2] * 2], r: [r[3] * 6 + q * .8, q * .6 + r[4] * 6, 0], s: (.015 + .05 * r[5] * r[5]) * smooth(clamp(Math.sin((f % 1) * Math.PI) * 3)) }; });
  show('wind1'); wind1.u.uT.value = q * .5; wind1.u.uBase.value.set(0, 1, -17); wind1.u.uOp.value = .7; post.u.uBot.value = .25; post.u.uVig.value = .55;
}
function tower(q, side) { // tiny and far, then we fly at it and stop low over a huge floor: the same flight, mirrored, for LEFT and RIGHT
  const fl = side < 0 ? 'floorL' : 'floorR'; show(fl, 'flock', 'rush', 'smA', 'smB'); sky.u.uExp.value = 1.05; sky.u.uBack.value.set(side * .42, .16, -1, .9);
  props[fl].u.near.value = smooth(seg(q, .18, .42)); C.smA.position.set(side * 26 + q * .3, -7, -58); C.smB.position.set(side * 6 - q * .3, -7.5, -50); far('smA', 'smB');
  const e = outExpo(seg(q, .16, 1.16)), k = clamp((q + .2) / 2), p = V(side * lerp(3.5, 9.1 + .3 * k, e), lerp(-.4, -3.12 + .08 * k, e) + .5 * Math.sin(e * Math.PI), lerp(-3, -22.35 - .9 * k, e)), l = V(side * lerp(10.6, 11.6, e), lerp(-4.2, -3.62, e), -30);
  look(p.multiplyScalar(FAR), l.multiplyScalar(FAR), lerp(44, 66, e), side * lerp(.34, -.07 - .03 * k, e)); shake(q, .035 * Math.exp(-Math.max(0, q) * 5)); if (!CALM) cam.rotateY(side < 0 ? -.75 * inCubic(seg(q, 1.52, 1.99)) : .75 * Math.pow(1 - seg(q, -.19, .24), 3)); // the head turns from one tower to the other
 
  const s = [side * lerp(24, 7, smooth(seg(q, .55, 1.95))), -5, 12, .82]; props[fl].u.uSh.value.set(...s);
  rush.u.uT.value = q * 5; rush.u.uSpan.value = 200; rush.u.uBase.value.copy(cam.position).add(V(0, 0, -60)); rush.u.uOp.value = 1 - smooth(seg(q, .35, .75));
  const f = Math.max(0, q - .30); flock.place((i, r) => f <= 0 ? null : { p: [side * (62 + 74 * r[0]) - side * f * (8 + 34 * r[1]), -26 + f * (16 + 32 * r[2]), -236 + 34 * r[3] + f * (4 + 20 * r[4])], s: .85 + .75 * r[5], flap: Math.sin(on(q, 24) * (30 + 12 * r[6]) + r[7] * 6) * 1.1, yaw: -side * (1.2 - r[0]) });
  // the runner's own cloth stays in the corner of our eye, so the orange never leaves
  cam.updateMatrixWorld();
  const hw = 5.2 * Math.tan(cam.fov * Math.PI / 360) * ASP;
  scarf.position.set(hw + .12, -.29 * hw, -5.2).applyMatrix4(cam.matrixWorld);
  scarf.quaternion.copy(cam.quaternion); scarf.rotateY(Math.PI);
  scarf.stream(q, 2.7, .13, .09, 1);

}
const RISE = AT.giantRises - AT.rushIn, HIT = AT.hit - AT.rushIn;
function rise(q) { // still. then it comes up behind everything
  const k = seg(q, RISE, HIT), r = k <= 0 ? 0 : 1 - Math.pow(1 - k, 2.2), z = Math.max(0, q - HIT), over = z > 0 ? 3.2 * Math.exp(-z * 6) * Math.cos(z * 13) : 3.2 * inCubic(k);
  const tense = seg(q, .2, RISE), hold = smooth(seg(z, .1, 1.5)); sky.u.uExp.value = 1; sky.u.uBack.value.set(0, .20, -1, lerp(.8, 1.0, tense) * (1 - .6 * r)); show('towerL', 'towerR'); runner(q, 1 + 1.4 * r * Math.exp(-z * 2)); mist(q, lerp(1, .45, r) + .55 * r * hold);
  if (k > 0) { const hk = seg(q, RISE + .10, HIT + .12); giant(q, r, 1 - Math.pow(1 - hk, 2.4), over); eyeGlow(q, outBack(seg(q, HIT + 3 / 24, HIT + .30), 2.2)); }
  far('towerL', 'towerR'); for (const n of ['towerL', 'towerR', 'plat', 'crouch']) C[n].u.uExp.value = 1;
  const kick = z > 0 ? Math.exp(-z * 7) : 0; look(V(lerp(-.5, .1, seg(q, 0, 2.9)), lerp(-1.25, -1.0, tense) - .7 * r + 1.5 * hold, lerp(-2.4, -2.9, tense) + 1.4 * r + 1.35 * hold), V(0, lerp(-1.2, 1.0, r) - 1.1 * hold, -24), lerp(lerp(40, 38, tense), 27, r) + 13 * hold, .05 * tense * (1 - r)); shake(q, .002 * tense * (k > 0 ? 0 : 1)); if (z > 0 && !CALM) cam.rotateX(.016 * kick * Math.cos(z * 26)); // one jolt up and down, dying out: a random shake makes dense drawing flicker
  show('rocksB', 'rocksF'); const a0 = q - .35; rocksB.place((i, r2) => { if (i > 80) return null; const a = Math.max(0, a0 - r2[0] * .7), b = Math.max(0, q - RISE - .1); const y = .5 * a * a * (1 + r2[1]) + b * (3 + 9 * r2[2]) - 5 * b * b; return { p: [(r2[3] - .5) * 7.5 * (1 + b) + Math.sign(r2[3] - .5) * 2.2 * smooth(clamp(b * 2.5)), -3.0 + y, -7.6 - 3.2 * r2[4] + b * 2 * r2[5]], r: [r2[6] * 6 + a * 2 + b * 6, r2[7] * 6 + a * 3, 0], s: (.02 + .13 * r2[8] ** 3) * (1 - seg(z, 0, .16)) }; }); rocksF.place(() => null);
  if (k > 0) { show('spout'); spout.u.uT.value = (q - RISE) * .62; spout.u.uKeep.value = 0; spout.u.uOp.value = 1 - seg(z, .0, .22); spout.u.uBase.value.set(0, -64, -262); }
  post.u.uBot.value = .3; post.u.uVig.value = .5;
  if (k > 0 && k < 1) post.u.uDir.value.set(0, -.018 * Math.sin(k * Math.PI)); if (!CALM && q >= HIT && q < HIT + 3 / 24) { post.u.uInk.value = 1; post.u.uTh.value = .54; } else if (z > 0 && z < .4) post.u.uRad.value.set(.5, .72, .05 * (1 - z / .4));
}
function arena(t) { // the still face-off, exactly as drawn
  show('towerL', 'towerR'); runner(t); mist(t * .2 + 2.4); giant(t, 1); eyeGlow(t, 1); far('towerL', 'towerR'); look(V(.10 * Math.sin(t * .5), .04 * Math.sin(t * .37), -.12 + .10 * Math.cos(t * .3)), V(0, 0, -24), 40); post.u.uBot.value = .3;
}
function name(q) { // the same picture sinks into the dark and the title is painted over it
  arena(q); const d = .20; scarf.material.uniforms.light.value = 1 - (1 - d) * .4 /* orange keeps more of its light, as in the drawings */; for (const m of Object.values(C)) m.u.uExp.value *= d; sky.u.uExp.value *= d; post.u.uVig.value = .7; sink = 1 - smooth(seg(q, 1.72, 2.12)); const S1 = 33 / 24; const T = on(q, 48) - .10;
  title.u.uT.value = clamp(T / S1) * 1.05; title.u.uS.value = seg(q, .10 + S1 + .08, .10 + S1 + .42); const g = q > 1.5 ? 1 + .012 * (q - 1.5) : 1; const hit = [0, 3.9, 8.2, 11.2, 14.6, 18, 20.4, 22.1, 24, 28.6, 30.8].reduce((a, f) => { const z = T - f / 24; return a + (z > 0 ? Math.exp(-z * 22) : 0); }, 0);
  title.u.uK.value = g; title.u.uShake.value.set(CALM ? 0 : (hash(Math.floor(q * 24)) - .5) * .002 * Math.min(1, hit), CALM ? 0 : -.0015 * Math.min(1, hit)); return title;
}

// ---------- the running order. `cut` is the transition INTO the shot, centred on its start ----------
const SHOTS = [
  { id: 'hood', at: 0, run: hood, calm: 1.9 },
  { id: 'platform', at: AT.whipDown, run: platform, cut: 'T1', opt: { dir: [0, -1], seed: 3, soft: .75 }, calm: 1.75 },
  { id: 'left tower', at: AT.clothPasses, run: q => tower(q, -1), cut: 'T3', opt: { dir: [-1, 0], seed: 5, cloth: [.72, .24, .04] }, calm: .72 },
  { id: 'right tower', at: AT.whipAcross, run: q => tower(q, 1), cut: 'T1', opt: { dir: [1, 0], seed: 9, soft: .75 }, calm: .72 },
  { id: 'giant', at: AT.rushIn, run: rise, cut: 'T5', opt: { focus: [.5, .42], seed: 2, soft: .85 }, calm: HIT + 1.1 },
  { id: 'title', at: AT.title, run: name, cut: 'T2', opt: { dir: [1, 0], seed: 6 }, calm: 2 },
  { id: 'face-off', at: AT.faceOff, run: arena, cut: 'T4', opt: { seed: 4 }, calm: 0 },
];
const rt = () => new THREE.WebGLRenderTarget(width, height, { depthBuffer: false }), picA = rt(), picB = rt();
// Pull the highlights down as the camera crosses dense hatching, then let
// the paper return on the hold. Both sides of a cut use the same exposure.
function exposure(t) {
  const dip = (start, end, depth) => depth * smooth(seg(t, start - .32, start)) * (1 - smooth(seg(t, end, end + .48)));
  return 1 - Math.max(
    dip(AT.eyeOpens, AT.eyeOpens + .23, .29),
    dip(AT.whipDown - .2, AT.stoneCracks + .53, .37),
    dip(AT.clothPasses - .24, AT.clothPasses + .42, .40),
    dip(AT.whipAcross - .25, AT.whipAcross + .42, .40),
    dip(AT.rushIn - .24, AT.rushIn + .25, .35),
    dip(AT.giantRises, AT.hit + .42, .49),
    dip(AT.paperTears, AT.faceOff + .27, .48),
  );
}
function drawShot(s, t, target) {
  if (CALM) t = s.at;
  for (const m of Object.values(C)) { m.visible = false; resetCard(m); m.quaternion.identity(); } for (const p of Object.values(props)) p.visible = false; for (const s2 of [wind1, rush, spout]) s2.u.uOp.value = 1;
  sky.visible = true; sky.u.uExp.value = 1; sky.u.uBack.value.set(0, .1, -1, 0); sky.u.uTime.value = on(t, 12); post.reset(); post.u.uTime.value = on(t, 12); title.u.uTime.value = on(t, 12);
  sink = 1; const q = t - s.at, over = s.run(CALM ? s.calm : q);
  if (!CALM) post.u.uFade.value = exposure(t) * sink;
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.draw(scene, cam, target, over || null);
}
function renderAt(t, calm) {
  CALM = calm; t = Math.max(0, t); const L = s => s.cut ? seconds(s.cut, CALM) / 2 : 0; let i = SHOTS.length - 1; while (i > 0 && t < SHOTS[i].at - L(SHOTS[i])) i--;
  const s = SHOTS[i], h = L(s); if (h && t < s.at + h) { const p = (t - s.at + h) / (2 * h), [a, b] = seen(s.cut, p, CALM); if (a) drawShot(SHOTS[i - 1], t, picA); if (b) drawShot(s, t, picB); cuts.draw(s.cut, picA.texture, picB.texture, p, { ...s.opt, calm: CALM }); } else drawShot(s, t, null);
}
// A warm-up draws every shot, once every shader has been compiled in the background and the first drawings are here. It takes a breath after each frame, so the page stays alive meanwhile.
await Promise.all([renderer.compileAsync(scene, cam), post.compile(), renderer.compileAsync(title, cam), cuts.compile(), beginning]);
for (const s of SHOTS) for (const d of [0, .5, 1.6]) { await breath(); renderAt(s.at + d, false); }
const FROM = [[AT.whipDown, LANDING], [AT.clothPasses, FLIGHTS], [AT.rushIn, ['handR']], [AT.title, ['title']]];
return {
  renderAt, flights,
  has: t => FROM.every(([from, names]) => t < from - .5 || names.every(name => here.has(name))),
  resize(w, h) { renderer.setSize(w, h, false); post.resize(w, h); picA.setSize(w, h); picB.setSize(w, h); },
  dispose() { gone = true; for (const name of Object.keys(tex)) if (tex[name] === drawings[name]) delete tex[name]; },
};
}
