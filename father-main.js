import * as THREE from 'three';
import { loadFather, STYLES } from './father-view.js';
import { loadWalk } from './father-walk.js';
import { CORNERS, PLACES, area } from './father-places.js';
import { Panel } from './panel.js';
import { makeFlat } from './father-flat.js';
import { solve, errorAt, Touch } from './align.js';
import { Hand } from './hands.js';
import { Grab } from './grab.js';
import { makePerf, SHARP, best } from './perf.js';
import { makeNotes } from './notes.js';
import { loadDoors } from './doors.js';
import { loadCar } from './car.js';
import { makeReal } from './realism.js';
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), FAKE = false, STORE = 'quest-father-line-up-1', SPEED = 1.5, FAST = 3.2, TURN = Math.PI / 6;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), corner = id => CORNERS.find(c => c.id === +id), UP = V(0, 1, 0), say = t => { $('msg').textContent = t; };
const walk = await loadWalk();
let fake = null; if (FAKE) fake = null;

for (const [id, d] of [['cA', 1], ['cB', 2], ['cC', 3]]) { for (const c of CORNERS) $(id).add(new Option(`${c.id}. ${c.n}`, c.id)); $(id).value = d; }
fetch('data_father/plan.json').then(r => r.json()).then(P => {
  const line = (L, c, w) => `<path d="${L.map(l => `M${l[0]} ${l[1]}L${l[2]} ${l[3]}`).join('')}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  $('plan').setAttribute('viewBox', '-1.4 -9.6 21.2 11.4'); $('plan').innerHTML = line(P.item, '#c4c0b6', .03) + line(P.wall, '#3b4248', .07) + CORNERS.map(c => { const o = c.id > 3 ? .4 : 0, x = c.p[0] + (c.p[0] > 9 ? o : -o), y = c.p[1] + (c.p[1] < -4 ? -o : o); return `<circle cx="${x}" cy="${y}" r=".42" fill="#1d2226"/><text x="${x}" y="${y + .19}" text-anchor="middle" font-size=".56" font-weight="700" font-family="system-ui" fill="#fff">${c.id}</text>`; }).join('') +
    '<g font-family="system-ui" font-size=".6" fill="#565d63"><text x="-1.2" y="1.5">Pool this way</text><text x="8" y="1.5">Front</text></g>';
});
$('sim').onclick = () => { location.search = '?fake'; };

const renderer = new THREE.WebGLRenderer({ antialias: !FAKE, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0, 0); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; renderer.xr.enabled = true; renderer.xr.setFramebufferScaleFactor(1); renderer.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .05, 4000), frameG = new THREE.Group(); frameG.matrixAutoUpdate = false; frameG.visible = false; scene.add(frameG);
const panel = new Panel(); scene.add(panel.mesh); panel.mesh.matrixAutoUpdate = false;
const balls = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.005, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff7a00, depthTest: false, transparent: true, toneMapped: false })); m.renderOrder = 15; m.visible = false; scene.add(m); return m; });
const HANDS = { left: new Hand('left'), right: new Hand('right') }; for (const h of Object.values(HANDS)) scene.add(h.mesh);
const laser = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0014, .0018, 1, 6).translate(0, .5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })), d = m.dot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.matrixAutoUpdate = false; m.visible = d.visible = false; m.renderOrder = 19; d.renderOrder = 20; scene.add(m, d); return m; }, BEAMS = { left: laser(), right: laser() }, beam = BEAMS.right;
let home = null, sound = null, grab = null, perf = null, doors = null, real = null, car = null;
const S = { step: 'A', free: false, H: new THREE.Matrix4(), inv: new THREE.Matrix4(), J: new THREE.Matrix4(), moved: false, from: V(), base: 0, dy: 0, lift: 0, fit: false, high: 0, stand: null, still: 0, speed: 0, last: null, fade: 0, vis: 0, area: 'in', place: 0, turned: false, show: true, pts: {}, anchors: [], note: '', noteT: 0, held: new Set(), block: new Set(), edge: [], grip: new Map(), lost: false, touch: new Touch(), v: V() };
perf = makePerf({ renderer, S, PLACES, STYLES, home: () => home, quiet: FAKE && !Q.has('log') }); scene.add(perf.mesh);
const setH = M => { S.H.copy(M); S.inv.copy(M).invert(); }, tell = (t, s = 5) => { S.note = t; S.noteT = s; };
const notes = makeNotes({ renderer, scene, S, tell, hide: () => [panel.mesh, perf.mesh, ...balls, ...Object.values(BEAMS).flatMap(b => [b, b.dot]), ...Object.values(HANDS).map(h => h.mesh)],
  about: () => { const f = V(0, 0, -1).transformDirection(S.eyeM), n = v => +v.toFixed(3); return { eye: S.v.toArray().map(n), yaw: n(Math.atan2(-f.x, -f.z)), pitch: n(Math.asin(f.y)), area: S.area, style: STYLES[home.style].id, living: !!home.living.now, light: S.light || 0, moved: S.moved, scale: perf.want, last: perf.last, furniture: grab.spots.map(s => ({ id: s.id, empty: !!s.empty, x: n(s.p.x), z: n(s.p.z), yaw: n(s.p.yaw) })) }; } });
const beep = (f = 660, s = .12) => { if (!sound) return; const o = sound.createOscillator(), g = sound.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.18, sound.currentTime); g.gain.exponentialRampToValueAtTime(.001, sound.currentTime + s); o.connect(g).connect(sound.destination); o.start(); o.stop(sound.currentTime + s); };
const buzz = (i, p, ms) => { try { i.gamepad?.hapticActuators?.[0]?.pulse?.(p, ms)?.catch?.(() => {}); } catch { } };
const backToReal = () => { S.J.identity(); S.moved = false; S.dy = S.lift = 0; S.fit = false; S.stand = null; S.vis = 0; };
const realign = () => { S.step = S.free ? 'here' : 'A'; S.pts = {}; S.err = null; backToReal(); S.touch = new Touch(); for (const a of S.anchors) try { a.anchor?.delete(); } catch { } S.anchors = []; if (!S.free) localStorage.removeItem(STORE); frameG.visible = false; };
const yawOf = m => { const f = V(0, 0, -1).transformDirection(m); return Math.atan2(-f.x, -f.z); };
const turnAbout = (p, a) => new THREE.Matrix4().makeTranslation(p.x, 0, p.z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-p.x, 0, -p.z));

async function pin(frame, ref, key, at) {
  if (!frame.createAnchor) return; const rec = { key, home: at.clone().applyMatrix4(S.inv), anchor: null }; S.anchors.push(rec);
  try { rec.anchor = await frame.createAnchor(new XRRigidTransform({ x: at.x, y: at.y, z: at.z }), ref); if (!S.free && rec.anchor.requestPersistentHandle) { rec.handle = await rec.anchor.requestPersistentHandle(); const all = S.anchors.filter(a => a.handle); if (all.length === 2) localStorage.setItem(STORE, JSON.stringify(all.map(a => ({ key: a.key, handle: a.handle, home: a.home.toArray() })))); } } catch (e) { console.warn('anchor', e.message); }
}
async function restore(session) {
  const J = JSON.parse(localStorage.getItem(STORE) || 'null'); if (S.free || !J || !session.restorePersistentAnchor) return;
  try { const list = await Promise.all(J.map(async j => ({ key: j.key, handle: j.handle, home: V(...j.home), anchor: await session.restorePersistentAnchor(j.handle) }))); if (S.step === 'A') { S.anchors = list; S.step = 'restoring'; S.t0 = performance.now(); } } catch (e) { console.warn('restore', e.message); }
}
function follow(frame, ref, head, dt, snap) {
  const live = []; for (const a of S.anchors) { const p = a.anchor && frame.trackedAnchors?.has(a.anchor) !== false && frame.getPose(a.anchor.anchorSpace, ref); if (p) live.push({ ...a, at: V(p.transform.position.x, p.transform.position.y, p.transform.position.z) }); }
  if (!S.anchors.some(a => a.anchor)) return 'none'; if (live.length < 2) return 'few'; const c = a => ({ p: [a.home.x, a.home.z], y: a.home.y }), W = solve(c(live[0]), c(live[1]), live[0].at, live[1].at).matrix, [tp, tq, cp, cq, s] = [V(), new THREE.Quaternion(), V(), new THREE.Quaternion(), V()];
  W.decompose(tp, tq, s); S.H.decompose(cp, cq, s); const jump = head.clone().applyMatrix4(S.inv).applyMatrix4(W).distanceTo(head) > .1 || tq.angleTo(cq) > .035;
  if (snap || jump) { setH(W); if (jump && !snap) { S.vis = 0; beep(300, .3); tell('The headset moved its map. The house was put back on the walls.', 6); } } else { const k = Math.min(1, dt * 2); cp.lerp(tp, k); cq.slerp(tq, k); setH(new THREE.Matrix4().compose(cp, cq, V(1, 1, 1))); } return 'ok';
}
const stick = v => Math.abs(v) < .15 ? 0 : Math.sign(v) * (Math.abs(v) - .15) / .85;
const start0 = head => { if (!S.moved) { const r = head.clone().applyMatrix4(S.inv); S.base = S.free ? 0 : walk.floor(r.x, r.z) ?? 0; S.moved = true; } S.from.copy(head); };
const EYE = 'quest-father-eye', LOW = .9, TALL = 2.3, RISE = .6;
function raise(to, eye) { const d = THREE.MathUtils.clamp(to, LOW, TALL) - eye; S.lift += d; S.J.premultiply(new THREE.Matrix4().makeTranslation(0, d, 0)); return d; }
function fitHeight(head) { if (S.fit) return; S.fit = true; const eye = head.clone().applyMatrix4(S.inv).y - S.base, kept = +localStorage.getItem(EYE); if (kept || eye < 1.45 || eye > 2) raise(kept || 1.65, eye + S.lift); }
function goTo(head, headM, x, z, yaw) {
  start0(head); const r = head.clone().applyMatrix4(S.inv), a = yaw === undefined ? 0 : yaw - yawOf(S.inv.clone().multiply(headM)), J = turnAbout(r, a); S.dy = (walk.floor(x, z) ?? 0) - S.base;
  S.J.makeTranslation(x - r.x, S.dy + S.lift, z - r.z).multiply(J); fitHeight(head); S.vis = 0;
}

let last = 0; const m4 = new THREE.Matrix4();
function tick(t, frame) { if (!frame) return; perf.in(t, frame); try { draw(t, frame); } finally { perf.out(); } }
function draw(t, frame) {
  const dt = Math.min(.1, Math.max(.001, (t - last) / 1000)); last = t; renderer.info.reset();
  const session = frame.session, ref = renderer.xr.getReferenceSpace(), vp = frame.getViewerPose(ref), src = [...session.inputSources], hands = []; balls.forEach(b => { b.visible = false; });
  S.lost = !vp || vp.emulatedPosition || session.visibilityState === 'hidden'; if (!vp) { grab?.drop(); S.vis = 0; frameG.visible = false; renderer.render(scene, cam); return; }
  const headM = new THREE.Matrix4().fromArray(vp.transform.matrix), head = V().setFromMatrixPosition(headM); let left = null;
  src.forEach((i, n) => { const p = frame.getPose(i.targetRaySpace, ref); if (!p) return; m4.fromArray(p.transform.matrix); const tip = V(0, 0, i.hand ? 0 : -.05).applyMatrix4(m4); if (i.hand && frame.getJointPose) { const j = frame.getJointPose(i.hand.get('index-finger-tip'), ref); if (j) tip.set(j.transform.position.x, j.transform.position.y, j.transform.position.z); } hands.push({ i, tip }); if (balls[n] && ['A', 'B', 'check'].includes(S.step)) { balls[n].visible = true; balls[n].position.copy(tip); } const h = hands.at(-1); h.ray = m4.clone(); h.grip = h.ray; const gp = i.gripSpace && frame.getPose(i.gripSpace, ref); if (gp) h.grip = new THREE.Matrix4().fromArray(gp.transform.matrix); if (i.handedness === 'left') left = m4.clone(); });
  let press = S.edge.length > 0, note = false, a = false, b = false, x = false, y = false, redo = 0, fast = false, tall = false; S.edge.length = 0; const L = [0, 0], R = [0, 0];
  const chair = !!grab && (grab.on || !!grab.hold); let push = 0, spin = 0;
  for (const h of hands) {
    const { i } = h;    const B = i.gamepad?.buttons || [], A = i.gamepad?.axes || [], k = i.handedness, was = S.grip.get(k) || {}, now = { a: !!B[4]?.pressed, b: !!B[5]?.pressed, g: B[1]?.pressed ? (was.g || 0) + dt : 0, t: !!B[0]?.pressed, n: k === 'right' && !!B[3]?.pressed, q: i.hand ? S.held.has(i) : !!B[1]?.pressed, c: !!B[1]?.pressed && (was.c || chair) };
    if (now.n && !was.n) note = true; h.down = i.hand ? S.held.has(i) : now.t; h.pull = !i.hand && now.t && !was.t; h.squeeze = now.q; h.fresh = now.q && !was.q;
    if (now.a && !was.a) k === 'left' ? x = true : a = true; if (now.b && !was.b) k === 'left' ? y = true : b = true; if (now.c || grab?.hold) now.g = 0; if (now.g > 2 && (was.g || 0) <= 2) realign(); redo = Math.max(redo, now.g); S.grip.set(k, now);
    const T = k === 'left' ? L : R; T[0] = stick(A[2] || 0); T[1] = stick(A[3] || 0); if (k === 'left') { fast = !!B[3]?.pressed; if (!now.t) S.leftUsed = false; tall = !i.hand && now.t && !S.leftUsed; }
  }
  let title = '', text = [], bar = 0;
  if (S.step === 'here') { if (S.lost) { renderer.render(scene, cam); return; } const p = PLACES[+$('place').value || 0]; setH(new THREE.Matrix4().makeTranslation(head.x, 0, head.z).multiply(new THREE.Matrix4().makeRotationY(yawOf(headM) - p.yaw)).multiply(new THREE.Matrix4().makeTranslation(-p.x, 0, -p.z))); S.place = +$('place').value || 0; S.step = 'ready'; goTo(head, headM, p.x, p.z, p.yaw); const e = yawOf(headM); pin(frame, ref, 'A', head.clone().setY(0)); pin(frame, ref, 'B', V(head.x - Math.sin(e) * 1.5, 0, head.z - Math.cos(e) * 1.5)); press = false; }
  else if (['A', 'B', 'check'].includes(S.step)) {
    const id = S.step === 'A' ? 'cA' : S.step === 'B' ? 'cB' : 'cC', c = corner($(id).value), h = hands.find(h => S.held.has(h.i) && !S.block.has(h.i));
    title = S.step === 'check' ? `Check: corner ${c.id}` : `${S.step === 'A' ? 1 : 2} of 2: corner ${c.id}`; text = [c.n, `Put the orange ball on ${c.how}. Hold the trigger and keep still.`]; if (S.step === 'check') text.push('Or press A to go on without the check.');
    if (h) {
      const r = S.touch.add(t, h.tip); bar = r.part || .02; if (r.shaky) text[1] = 'Keep the ball still on the corner.';
      if (r.done) {
        S.block.add(h.i); S.touch = new Touch(); beep(990); buzz(h.i, .5, 80);
        if (S.step === 'A') { S.pts.A = r.done; S.step = 'B'; }
        else if (S.step === 'B') {
          const q = solve(corner($('cA').value), c, S.pts.A, r.done); S.off = q.off; S.baseLen = q.base; S.pts.B = r.done;
          if (Math.abs(q.off) > .25) { realign(); tell(`Those corners are ${Math.round(Math.abs(q.off) * 100)} cm ${q.off > 0 ? 'further apart' : 'closer'} than in the drawings. Try again, or leave and use "Start anywhere".`, 14); }
          else { setH(q.matrix); S.step = 'check'; pin(frame, ref, 'A', S.pts.A); pin(frame, ref, 'B', S.pts.B); }
        } else { S.err = errorAt(c, S.inv, r.done); S.step = 'checked'; }
      }
    } else S.touch = new Touch();
    if (S.step === 'check' && a) { S.step = 'ready'; a = false; }
  } else if (S.step === 'checked') { const e = S.err * 100; title = `Off by ${e.toFixed(1)} cm here`; text = [e <= 5 ? 'Good. Press the trigger to start.' : 'The real house differs from the drawings here. Press the trigger to go on, or hold the side button for 2 seconds to line up again.', `Between the first two corners: ${((S.baseLen + S.off) * 100).toFixed(0)} cm here, ${(S.baseLen * 100).toFixed(0)} cm in the drawings.`]; if (press || a) { S.step = 'ready'; a = false; } }
  else if (S.step === 'restoring') { title = 'Finding the last line-up'; text = ['Look around slowly.', 'Hold the side button for 2 seconds to line up again instead.']; if (follow(frame, ref, head, dt, true) === 'ok') { S.step = 'ready'; tell('Found the last line-up. Hold the side button for 2 seconds if it looks wrong.', 8); } else if (performance.now() - S.t0 > 20000) realign(); }
  if (S.step === 'ready') {
    if (perf.test) { const g = perf.step(dt, { a, b, go: i => { const p = PLACES[S.place = i]; goTo(head, headM, p.x, p.z, p.yaw); } }); a = b = x = y = tall = false; L[0] = L[1] = R[0] = R[1] = 0; if (g) ({ title, text, bar } = g); }
    if (note && notes.on && !notes.open && !perf.test && S.drawn && !S.lost) { grab?.close(); grab?.drop(); S.eyeM = new THREE.Matrix4().multiplyMatrices(S.J, S.inv).multiply(headM); notes.start(headM); beep(990); a = b = y = false; }
    if (notes.open) { notes.step(dt, hands.map(h => ({ side: h.i.handedness, ray: h.ray, down: h.down, h })), { a, b, y }); a = b = x = y = tall = false; L[0] = L[1] = R[0] = R[1] = 0; }
    const f = follow(frame, ref, head, dt, false); if (f === 'few') { S.fewT = (S.fewT || 0) + dt; if (S.fewT > 2) S.lost = true; } else S.fewT = 0;
    if (car?.xr({ hands, L, a, b, head, headM, dt, busy: notes.open || !!perf.test || chair })) { a = b = tall = false; L[0] = L[1] = R[0] = R[1] = 0; }
    if (chair && a) { const n = grab.next(); if (n) { tell(n, 2); beep(880); } a = false; } if (chair && b) { grab.back(); grab.close(); tell('It is back in its place', 3); beep(440); b = false; }
    if (grab?.hold || ['move', 'rotate'].includes(grab?.mode)) { spin = R[0]; push = -R[1]; R[0] = 0; }
    if (a) { S.place = S.moved ? (S.place + 1) % PLACES.length : 0; const p = PLACES[S.place]; goTo(head, headM, p.x, p.z, p.yaw); tell(p.n, 3); beep(880); }
    if (b) { if (S.free) { const p = PLACES[S.place = 0]; goTo(head, headM, p.x, p.z, p.yaw); } else backToReal(); beep(440); tell(S.free ? PLACES[0].n : 'Back on the real walls', 3); } if (x) { if (!S.show) S.show = true; else if (!perf.on) perf.on = true; else S.show = perf.on = false; } if (y) { setStyle((home.style + 1) % STYLES.length); S.vis = 0; beep(740); tell(STYLES[home.style].n, 3); }
    if (tall && Math.abs(L[1]) > .2 && !S.lost) { if (S.moved) { raise(S.high - L[1] * RISE * dt, S.high); S.fit = true; S.keep = true; } else tell('On the real walls your height is your own. Walk by stick first, then set it.', 3); }
    if (S.keep && !tall) { S.keep = false; localStorage.setItem(EYE, S.high.toFixed(2)); }
    const want = tall ? 0 : Math.hypot(L[0], L[1]);
    if (want > 0 && !S.lost) {
      start0(head); const pv = head.clone().applyMatrix4(S.inv).applyMatrix4(S.J), yaw = yawOf(S.J.clone().multiply(S.inv).multiply(headM)), v = (fast ? FAST : SPEED) * Math.min(1, want) / want * dt, dx = (L[0] * Math.cos(yaw) + L[1] * Math.sin(yaw)) * v, dz = (-L[0] * Math.sin(yaw) + L[1] * Math.cos(yaw)) * v, [nx, nz] = walk.step(pv.x, pv.z, dx, dz);
      S.J.premultiply(m4.makeTranslation(nx - pv.x, 0, nz - pv.z)); S.stand = null;
    }
    if (Math.abs(R[0]) > .5) { if (!S.turned) { S.turned = true; start0(head); const pv = head.clone().applyMatrix4(S.inv).applyMatrix4(S.J); S.J.premultiply(turnAbout(pv, -Math.sign(R[0]) * TURN)); } } else if (Math.abs(R[0]) < .2) S.turned = false;
    S.v.copy(head).applyMatrix4(S.inv).applyMatrix4(S.J);
    if (S.moved && !car?.on) { const y = walk.floor(S.v.x, S.v.z); if (y !== null) { const d = y - S.base - S.dy, s = Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * 10, .15) * dt); S.dy += s; S.J.premultiply(m4.makeTranslation(0, s, 0)); S.v.y += s; } }
    S.high = S.v.y - S.base - S.dy;
    const sp = S.last ? Math.hypot(head.x - S.last.x, head.z - S.last.z) / dt : 0; S.speed += (Math.min(sp, 3) - S.speed) * Math.min(1, dt / .25); S.last = head.clone(); let to = 1;
    if (S.moved) { const d = Math.hypot(head.x - S.from.x, head.z - S.from.z); to = 1 - THREE.MathUtils.smoothstep(d, .45, .75); if (to < .5) { title = 'You walked'; text = ['Showing the real room. Push the stick to go on from here.']; } }
    else { S.stand ||= head.clone(); const d = Math.hypot(head.x - S.stand.x, head.z - S.stand.z); if (S.speed < .12) S.still += dt; else S.still = 0; if (S.still > .6) S.stand.copy(head); to = d > .35 || S.speed > .35 ? .4 : 1; }
    S.fade = to < S.fade ? Math.max(to, S.fade - dt * 4) : Math.min(to, S.fade + dt * 1.5); if (S.lost) { S.fade = S.vis = 0; title = 'Position lost'; text = ['Showing the real room. Stand still and look around slowly.']; }
    if (grab && !car?.on && !perf.test && !notes.open && !S.lost && S.fade > .5 && S.drawn) {
      const K = new THREE.Matrix4().multiplyMatrices(S.J, S.inv), own = hands.some(h => h.i.hand), ev = grab.step(hands.map(h => { const m = K.clone().multiply(h.ray); return h.at = { side: h.i.handedness, bare: !!h.i.hand, o: V().setFromMatrixPosition(m), d: V(0, 0, -1).transformDirection(m), g: V().setFromMatrixPosition(h.grip).applyMatrix4(K), pull: h.pull, squeeze: h.squeeze, fresh: h.fresh }; }), dt, spin, -push);
      for (const e of ev) { beep(e === 'left' ? 440 : e === 'dropped' ? 550 : 760, .07); for (const h of hands) if (e !== 'left' && (h.squeeze || h.pull)) buzz(h.i, .4, 40); } for (const h of hands) if (h.at.used && h.i.handedness === 'left') { S.leftUsed = true; tall = false; }
      if (!title && !tall && grab.hold) { title = `Moving: ${grab.cur.name}`; text = ['Move your hand. With both hands squeezed, turn them like a wheel to turn it.', 'Right stick: turn it, or bring it closer.']; }
      else if (!title && !tall && grab.mode === 'move') { title = 'Move'; text = ['Point the laser at the floor. The piece follows it.', own ? 'Pinch: put it down.' : 'Right stick: turn it. Trigger: put it down.']; }
      else if (!title && !tall && grab.mode === 'rotate') { title = 'Rotate'; text = ['Turn both hands as if they hold a wheel.', own ? 'Pinch: done.' : 'Trigger: done.']; }
      else if (!title && !tall && grab.on) { title = grab.cur.name; text = [own ? 'Point at a button and pinch.' : 'Point at a button and pull the trigger.', 'Click somewhere else to close the menu.']; }
      else if (!title && !tall && grab.seen) { title = grab.seen.name; text = [own ? 'Pinch: use it.' : 'Trigger: use it.']; if (grab.seen.how) text = [`${own ? 'Pinch' : 'Trigger'}: ${grab.seen.how}.`]; }
      else if (!title && !tall && grab.near) { title = grab.near.name; text = [own ? 'Pinch: open its menu. Keep pinching: move it.' : 'Trigger: open its menu.', ...(own ? [] : ['Side button: pick it up right away.'])]; }
      car?.point(hands);
    } else if (grab) { grab.drop(); grab.near = null; }
    if (!title && car?.on) { title = car.title; text = car.text; } else if (!title && !tall && car?.near) { title = car.title; text = ['Trigger or pinch: sit in it and drive.']; }
    if (!title && tall && S.moved) { title = `Eye height ${S.high.toFixed(2)} m`; text = ['Push the left stick up or down. It is kept for next time.']; }
    if (!title) { title = S.moved ? 'Moving by joystick' : 'On the real walls'; text = ['Left stick: walk (press it in: faster). Right stick: turn.', 'Hold the left trigger and push the left stick up or down: your height.', 'Laser on furniture: its menu. On a door: open or close.', S.moved ? `A: next place. B: ${S.free ? 'living room' : 'back to the real place'}.` : 'A: jump to a place. Walk slowly: you see the real room through it.', 'Y: style. X: measurements, then hide this. Side button, 2 s: start again.', ...(notes.on ? ['Press the right stick in: note about what you see.'] : [])]; }
  }
  if (S.noteT > 0) { S.noteT -= dt; text = [S.note, ...text.slice(0, 1)]; } if (redo > .3) bar = Math.min(1, redo / 2);
  S.vis = Math.min(1, S.vis + dt * 4); const o = S.fade * S.vis; grab?.show(S.v, o); frameG.visible = !!home && S.step === 'ready' && o > .002; S.drawn = frameG.visible;
  if (frameG.visible) { frameG.matrix.copy(S.H).multiply(m4.copy(S.J).invert()); frameG.matrixWorldNeedsUpdate = true; S.area = area(S.v.x, S.v.z, S.area); home.near(S.light > 1 ? null : S.area, S.v.x, S.v.z, S.v.y); perf.hide(); doors?.tick(dt, S.v); home.fine.on = !S.light; home.tick(dt); home.U.uFade.value = o; home.U.uTime.value = t / 1000 % 1000; }
  for (const b of Object.values(BEAMS)) b.visible = b.dot.visible = false; for (const h of Object.values(HANDS)) h.mesh.visible = false;
  if (S.drawn && o > .5) for (const h of hands) {
    const M = HANDS[h.i.handedness]; if (!M) continue; const B = h.i.gamepad?.buttons || [];
    if (h.i.hand && frame.getJointPose) M.track(n => { const s = h.i.hand.get(n), p = s && frame.getJointPose(s, ref); return p ? new THREE.Matrix4().fromArray(p.transform.matrix) : null; });
    else M.pose(h.grip, .12 + .75 * (B[0]?.value || +!!B[0]?.pressed), .34 + .6 * (B[1]?.value || +!!B[1]?.pressed), B.slice(3).some(b => b?.touched || b?.pressed) ? .7 : .25, dt);
    const w = h.at; if (w && S.step === 'ready' && w.len > .12) { const b = BEAMS[h.i.handedness], hot = w.hot || grab.hold; b.visible = true; b.matrix.copy(h.ray).multiply(new THREE.Matrix4().makeTranslation(0, 0, -.06)).multiply(new THREE.Matrix4().makeScale(1, 1, w.len - .06)); b.matrixWorldNeedsUpdate = true; b.dot.visible = w.dot; b.dot.position.set(0, 0, -w.len).applyMatrix4(h.ray); b.dot.scale.setScalar(Math.max(.006, w.len * .0055)); for (const m of [b.material, b.dot.material]) { m.color.setHex(hot ? 0xffb840 : 0xdfefff); m.opacity = (hot ? .95 : .45) * o; } b.material.depthTest = b.dot.material.depthTest = !w.q?.menu; }
  }
  panel.mesh.visible = !notes.open && (S.show || S.step !== 'ready' || S.noteT > 0 || S.lost || (S.moved && S.fade < .5)); panel.set(title, text, bar);
  if (left) panel.mesh.matrix.multiplyMatrices(left, m4.makeRotationX(-.7).setPosition(0, .10, -.02)); else panel.mesh.matrix.multiplyMatrices(headM, m4.makeTranslation(0, -.22, -.7)); panel.mesh.matrixWorldNeedsUpdate = true;
  perf.mesh.visible = perf.on && !perf.test && !notes.open; perf.mesh.matrix.copy(panel.mesh.matrix).multiply(m4.makeTranslation(0, .175, 0)); perf.mesh.matrixWorldNeedsUpdate = true; perf.draw(t);
  if (S.drawn) car?.tick(dt, S.v); if (S.drawn) real?.tick(S.v); renderer.render(scene, cam); S.calls = renderer.info.render.calls; S.tris = renderer.info.render.triangles; S.ms = (S.ms || 14) + (dt * 1000 - (S.ms || 14)) * .02;
  if (!FAKE && S.drawn && !perf.test && !notes.open) perf.adapt(dt);
}

const LOOK = 'quest-father-style'; for (const s of STYLES) $('style').add(new Option(s.n, s.id));
function setStyle(i) { home?.setStyle(i); $('style').value = STYLES[i].id; localStorage.setItem(LOOK, STYLES[i].id); }
$('style').value = STYLES.find(s => s.id === (Q.get('style') || localStorage.getItem(LOOK)))?.id || 'real'; $('style').onchange = () => setStyle($('style').selectedIndex);

const CLEAR = 'quest-father-sharp'; for (const [k, n] of SHARP) $('sharp').add(new Option(n, k)); $('sharp').value = localStorage.getItem(CLEAR) || 'auto'; perf.choice = $('sharp').value ||= 'auto'; $('sharp').onchange = () => { perf.choice = $('sharp').value; localStorage.setItem(CLEAR, perf.choice); };

async function start(free, test = false) {
  S.free = !!free; if (!free && Math.hypot(...[0, 1].map(k => corner($('cA').value).p[k] - corner($('cB').value).p[k])) < 2.2) return say('Pick two corners that are further apart.');
  try {
    perf.ask(test); sound ||= new (window.AudioContext || window.webkitAudioContext)();
    const session = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['anchors', 'hand-tracking'] });
    const k = localStorage.getItem(STORE); say(''); S.held.clear(); S.edge.length = 0; realign(); if (k) localStorage.setItem(STORE, k);
    session.addEventListener('selectstart', e => { S.held.add(e.inputSource); S.edge.push(1); }); session.addEventListener('selectend', e => { S.held.delete(e.inputSource); S.block.delete(e.inputSource); }); session.addEventListener('end', () => { say(`Session ended. Picture time: ${S.ms?.toFixed(0)} ms${S.light ? `, made lighter ${S.light}x` : ''}. Sharpness kept from the test: ${best()}.`); S.held.clear(); notes.send(); perf.end(); });
    renderer.xr.setReferenceSpaceType('local-floor'); await renderer.xr.setSession(session); if (test) { setStyle(0); S.show = true; } await perf.begin(session, test);
    renderer.xr.getReferenceSpace().addEventListener('reset', () => { if (S.free || !S.anchors.some(a => a.anchor)) { realign(); tell('The headset was re-centred.', 6); } });
    renderer.setAnimationLoop(tick); restore(session);
  } catch (e) { say('Could not start: ' + e.message); }
}
$('notes').hidden = !notes.on; const micShow = () => { const on = notes.live; $('mic').disabled = on; $('mic').textContent = on ? 'Voice notes are on' : 'Allow voice notes'; $('micwhy').textContent = on ? '' : notes.why; }, mic = async () => { await notes.allow(); micShow(); return notes.live; }; $('mic').onclick = mic; if (!FAKE) notes.granted().then(ok => ok && mic());
let asked = false; const begin = async (free, test) => { if (notes.on && !FAKE && !notes.live && !asked) { asked = true; say('The browser asks for the microphone, for notes. Yes or no, both are fine.'); await mic(); say(''); if (navigator.userActivation && !navigator.userActivation.isActive) return say('Press Start again.'); } return start(free, test); };
for (const [i, p] of PLACES.entries()) $('place').add(new Option(p.n, i));
let ok = false, mode = '', flat = null; const gate = () => { $('any').disabled = $('limit').disabled = !(mode && home && $('safe').checked); $('go').disabled = !(ok && home && $('safe').checked); $('walk').disabled = !flat; }; $('walk').onclick = () => { say(''); flat.start($('place').selectedIndex); }; $('go').onclick = () => begin(false); $('any').onclick = () => begin(true); $('limit').onclick = () => begin(true, true); $('safe').onchange = gate;
say('Loading the house'); window.app = { S, perf, notes, panel, renderer, cam, start, realign, goTo, walk, scene, THREE, PLACES, STYLES, setStyle, HANDS, beam, BEAMS, get home() { return home; }, get grab() { return grab; }, get doors() { return doors; }, get car() { return car; } };
const can = m => navigator.xr ? navigator.xr.isSessionSupported(m).catch(() => false) : false; ok = !!await can('immersive-ar'); mode = ok ? 'immersive-ar' : await can('immersive-vr') ? 'immersive-vr' : ''; document.body.classList.toggle('noxr', !mode); document.body.classList.toggle('noreal', !ok); try { home = await loadFather(say); frameG.add(home); if (!Q.has('plain')) window.app.real = real = makeReal({ renderer, home }); grab = new Grab(home, walk); frameG.add(grab.group); try { doors = await loadDoors(home, walk); frameG.add(doors.group); (grab.extra ||= []).push(doors); } catch (e) { console.warn('the doors did not arrive', e.message); } try { car = await loadCar({ home, walk, S, scene, goTo, beep, renderer }); frameG.add(car.group); } catch (e) { console.warn('the car did not arrive', e.message); } setStyle($('style').selectedIndex); flat = makeFlat({ S, home, renderer, scene, cam, frameG, panel, walk, PLACES, area, setStyle, grab, car, doors }); window.app.flat = flat; say(''); flat.resume(); } catch (e) { say(`The house did not load (${e.message}). Reload this page.`); throw e; } gate();
if (!window.isSecureContext) say('A headset needs the https address of this page.');
if (fake) {
  document.body.classList.add('sim'); await fake.stage($('stage'), renderer, window.app); await start(!Q.has('corners')); const ax = () => { const k = c => fake.keys.has(c) ? 1 : 0; fake.inputs[0].gamepad.axes[2] = k('ArrowRight') - k('ArrowLeft'); fake.inputs[0].gamepad.axes[3] = k('ArrowDown') - k('ArrowUp'); fake.inputs[1].gamepad.axes[2] = k('KeyE') - k('KeyQ'); };
  if (!Q.has('manual')) { addEventListener('keydown', e => { if (e.code === 'KeyN') fake.button(4); if (e.code.startsWith('Arrow')) e.preventDefault(); ax(); }); addEventListener('keyup', ax); fake.run(); } window.fakeReady = true;
}
