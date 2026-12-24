import * as THREE from 'three';
const SEND = false;       // only the house server takes logs; the public copy has this off
const KEPT = 'quest-father-log', BEST = 'quest-father-best', NOSCALE = 'quest-father-noscale', MAXLOG = 400000, FOV = .7;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null, top = (a, p) => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : null;
const CAN = 'quest-father-can';
export const SHARP = [['auto', 'Automatic (from the test)'], ['1', 'Normal'], ['1.25', 'Sharper'], ['1.5', 'Sharpest']];
const TEST = { scales: [1, 1.25, 1.5], rates: [72, 90, 120], places: ['Living room', 'Kitchen', 'Front terrace', 'Pool', 'Front of the house'], parts: ['all', 'no garden', 'no roof', 'no glass or water', 'simple living room'] };
export const best = () => { const b = +localStorage.getItem(BEST); return b >= 1 && b <= 1.5 ? b : 1; };

export function makePerf({ renderer, S, PLACES, STYLES, home, quiet }) {
  const gl = renderer.getContext(), T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), P = { on: false, test: null, rate: 72, made: 1, want: 1, last: null, sent: 0 }, pool = [], waiting = []; let session = null, id = '', was = 0, c0 = 0, open = null, W = null, since = 0, sendT = 0, busy = false, wait = 10, views = [], errors = 0;
  let Q = []; try { Q = JSON.parse(localStorage.getItem(KEPT) || '[]'); } catch { } const send = SEND && !quiet;
  const keep = () => { if (send) try { while (Q.length && JSON.stringify(Q).length > MAXLOG) Q.splice(0, Math.ceil(Q.length / 10)); localStorage.setItem(KEPT, JSON.stringify(Q)); } catch { } };
  const log = P.log = (k, o = {}) => { if (send) Q.push({ k, id, at: Date.now(), ...o }); };
  P.flush = async (bye = false) => {
    if (!send || !Q.length) return; keep(); if (busy) return; busy = true; const part = Q.slice(0, bye ? 80 : 400);
    try { const r = await fetch('log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(part), keepalive: bye }); if (!r.ok) throw Error(r.status); Q.splice(0, part.length); P.sent += part.length; wait = 10; keep(); } catch { wait = Math.min(120, wait * 2); } finally { busy = false; }
  };
  addEventListener('error', e => { if (errors++ < 20) log('error', { m: String(e.message).slice(0, 300), w: `${String(e.filename).split('/').pop()}:${e.lineno}` }); }); addEventListener('unhandledrejection', e => { if (errors++ < 20) log('error', { m: String(e.reason?.message || e.reason).slice(0, 300) }); });
  addEventListener('pagehide', () => { keep(); P.flush(true); }); if (Q.length) setTimeout(() => P.flush(), 3000);

  const fresh = () => ({ dt: [], cpu: [], gpu: [], late: 0, t: 0 }), ring = new Float32Array(120); let ri = 0; W = fresh();
  const sum = w => { const i = avg(w.dt); return i ? { fps: r1(1000 / i), p95: r1(top(w.dt, .95)), late: w.late, n: w.dt.length, cpu: r2(avg(w.cpu) || 0), cpu95: r2(top(w.cpu, .95) || 0), gpu: w.gpu.length ? r2(avg(w.gpu)) : null } : null; };
  const pixels = () => { const v = renderer.xr.getCamera().cameras[0]?.viewport; return v ? [Math.round(v.z), Math.round(v.w)] : null; }, where = () => ({ x: r1(S.v.x), z: r1(S.v.z), area: S.area, style: STYLES[home()?.style || 0].id, living: !!home()?.living.now });
  P.in = (t, frame) => {
    c0 = performance.now(); const d = t - was; was = t; if (d > 0 && d < 500 && S.drawn) { W.dt.push(d); W.t += d; if (d > 1500 / P.rate) W.late++; ring[ri++ % 120] = d; }
    views = frame.getViewerPose(renderer.xr.getReferenceSpace())?.views || []; P.can = !!views[0]?.requestViewportScale; if (P.can && !P.knew) { P.knew = true; try { localStorage.setItem(CAN, '1'); } catch { } } if (P.can) for (const v of views) v.requestViewportScale(Math.min(1, P.want / P.made));
    if (T) { for (let q; (q = waiting[0]) && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);) { waiting.shift(); if (!gl.getParameter(T.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; if (ms > 0 && ms < 500 && q.w === W) W.gpu.push(ms); } pool.push(q); } if (waiting.length < 8 && S.drawn) { open = pool.pop() || gl.createQuery(); open.w = W; gl.beginQuery(T.TIME_ELAPSED_EXT, open); } }
  };
  P.out = () => {
    if (open) { gl.endQuery(T.TIME_ELAPSED_EXT); waiting.push(open); open = null; } if (S.drawn) W.cpu.push(performance.now() - c0);
    if (P.test) return; if (W.t > 2000) { P.last = { ...sum(W), rate: P.rate, px: pixels(), scale: r2(P.want), edge: P.edge, light: S.light || 0, calls: S.calls, tris: S.tris, ...where() }; log('sec', P.last); W = fresh(); }
    if (c0 - sendT > wait * 1000) { sendT = c0; P.flush(); }
  };
  const setRate = async r => { try { if ([...(session?.supportedFrameRates || [])].includes(r)) { await session.updateTargetFrameRate(r); P.rate = r; } } catch (e) { log('note', { m: 'rate ' + r + ': ' + e.message }); } };
  const auto = () => P.choice === 'auto' || !P.choice;
  P.ask = test => { P.made = test ? (localStorage.getItem(NOSCALE) ? TEST.scales[(+localStorage.getItem(NOSCALE) || 0) % 3] : 1.5) : auto() ? (localStorage.getItem(CAN) ? 1.5 : best()) : +P.choice; renderer.xr.setFramebufferScaleFactor(P.made); P.want = !test && auto() ? best() : P.made; };
  P.begin = async (s, test) => {
    session = s; id = Date.now().toString(36); W = fresh(); was = 0; P.test = null; P.last = null; S.light = 0; S.slow = 0; P.new(); const own = gl.getExtension('WEBGL_debug_renderer_info'); renderer.xr.setFoveation(FOV); P.rate = s.frameRate || 72; await setRate(72);
    log('start', { agent: navigator.userAgent, gpu: own ? gl.getParameter(own.UNMASKED_RENDERER_WEBGL) : '', rates: [...(s.supportedFrameRates || [])], rate: P.rate, made: P.made, gpuTimer: !!T, layers: typeof XRWebGLBinding !== 'undefined' && 'createProjectionLayer' in XRWebGLBinding.prototype, test: !!test });
    if (test) P.test = { place: -1, phase: 'wait', T: 0, got: [], parts: [], skip: {} };
  };
  P.end = () => { if (!session) return; if (open) { gl.endQuery(T.TIME_ELAPSED_EXT); pool.push(open); open = null; } log('end', { light: S.light || 0, stopped: !!P.test }); P.test = null; session = null; show(null); P.flush(true); };
  let w1 = null, bad = 0, good = 0, cap = {}; P.new = () => { w1 = { t: 0, n: 0, late: 0 }; bad = good = 0; cap = {}; P.edge = 0; };
  const edge = n => { P.edge = n; renderer.xr.setFoveation(Math.max(0, FOV - .35 * n)); };      // at full sharpness: finer edges of the view, two steps
  P.adapt = dt => {
    if (!P.can) { S.slow = S.ms > 18 ? (S.slow || 0) + dt : 0; if (S.slow > 3) { S.slow = 0; P.lighter(); } return; }
    if (dt <= 0 || dt > .5) { w1 = { t: 0, n: 0, late: 0 }; bad = good = 0; return; } w1.t += dt; w1.n++; if (dt > 1.5 / P.rate) w1.late++; if (w1.t < 1) return;
    const share = w1.late / w1.n, now = performance.now(), c = cap[S.area]; w1 = { t: 0, n: 0, late: 0 }; bad = share > .08 ? bad + 1 : 0; good = share < .02 ? good + 1 : 0;
    if (bad >= 2) { bad = 0; if (P.want > .8) { if (P.edge) edge(P.edge - 1); else P.want = r2(Math.max(.8, P.want - .1)); cap[S.area] = { v: P.want, e: P.edge, till: now + 9e4 }; log('lighter', { scale: P.want, edge: P.edge, ...where() }); } else if ((S.slow = (S.slow || 0) + 1) > 1) { S.slow = 0; P.lighter(); } }
    else if (good >= 5) { good = 0; S.slow = 0; const held = c && c.till > now, max = held ? Math.min(P.made, c.v) : P.made; if (P.want < max - .01) P.want = r2(Math.min(max, P.want + .1)); else if (P.want >= 1.3 && P.edge < (held ? c.e : 2)) edge(P.edge + 1); else return; log('sharper', { scale: P.want, edge: P.edge, ...where() }); }
  };
  P.lighter = () => { if (P.can && P.want > .85) { P.want = Math.max(.8, P.want - .15); log('lighter', { scale: r2(P.want), ...where() }); return; } if ((S.light || 0) >= 2) return; S.light = (S.light || 0) + 1; if (S.light === 1) renderer.xr.setFoveation(1); log('lighter', { light: S.light, ...where() }); };

  const show = part => { const h = home(); if (!h) return; h.garden.visible = part !== 'no garden'; h.roof.visible = part !== 'no roof'; h.living.on = part !== 'simple living room'; };
  P.hide = () => { const p = P.test?.part; if (p === 'no glass or water') for (const o of home().children) if (['glass', 'water'].includes(o.userData.kind)) o.visible = false; };
  const rungs = () => { const have = [...(session.supportedFrameRates || [])], rates = TEST.rates.filter(r => have.includes(r)), sc = P.can ? TEST.scales : [P.made]; return (rates.length ? rates : [P.rate]).flatMap(r => (r === 120 ? sc.slice(0, 1) : sc).map(s => ({ rate: r, scale: s }))); };
  const steady = g => g && g.late <= g.n * .03 && g.fps >= g.rate * .97, next = X => {
    for (X.i++; X.i < X.list.length && X.skip[X.list[X.i].rate]; X.i++); if (X.i < X.list.length) { const g = X.list[X.i]; P.want = g.scale; if (g.rate !== P.rate) setRate(g.rate); X.part = 'all'; X.phase = 'settle'; X.T = 0; return; }
    X.j++; if (X.j < TEST.parts.length) { X.part = TEST.parts[X.j]; show(X.part); if (X.j === 0) { P.want = P.can ? 1.5 : P.made; const r = X.list.at(-1).rate; if (r !== P.rate) setRate(r); } X.phase = 'settle'; X.T = 0; return; }
    show(null); X.part = null; X.phase = 'wait'; X.place++;
  };
  const finish = X => {
    show(null); X.phase = 'done'; const res = TEST.places.map(n => { const o = { n }; for (const r of TEST.rates) { const g = X.got.filter(g => g.place === n && g.rate === r); if (g.length) o[r] = Math.max(0, ...g.filter(steady).map(g => g.scale)); } return o; }), low = r => Math.min(...res.map(o => o[r] ?? 0)), b = low(P.can ? 72 : X.list[0].rate);
    if (P.can) { localStorage.removeItem(NOSCALE); localStorage.setItem(BEST, String(b || 1)); } else { localStorage.setItem(NOSCALE, String((+localStorage.getItem(NOSCALE) || 0) + 1)); if (b >= P.made) localStorage.setItem(BEST, String(Math.max(b, best()))); else if (best() >= P.made) localStorage.removeItem(BEST); }
    const name = s => s ? { 1: 'normal', 1.25: 'sharper', 1.5: 'sharpest' }[s] || s : 'not steady'; X.res = res; X.b = b; const more = P.can ? '' : 'This browser cannot change sharpness while running: run the test again for the next step.';
    X.text = [`At 72 pictures a second: ${name(low(72))}.`, ...[90, 120].filter(r => res.some(o => r in o)).map(r => `At ${r}: ${name(low(r))}.`), more || (b ? 'This is used from now on.' : 'Normal sharpness stays.'), 'A: go on.']; log('test', { res, can: P.can, made: P.made, best: b }); setRate(72); P.want = P.can ? Math.min(P.made, best()) : P.made; W = fresh(); P.flush();
  };
  P.step = (dt, { a, b, go }) => {
    const X = P.test, n = TEST.places.length; if (b && X.phase !== 'done') { log('note', { m: 'test stopped' }); show(null); setRate(72); P.want = Math.min(P.made, best()); P.test = null; W = fresh(); return null; } if (X.phase === 'done') { if (a) { P.test = null; W = fresh(); return null; } return { title: 'Test done', text: X.text, bar: 0 }; }
    if (X.place < 0) { X.place = 0; X.at = -1; X.list = rungs(); } if (X.place >= n) { finish(X); return { title: 'Test done', text: X.text, bar: 0 }; }
    if (X.at !== X.place) { X.at = X.place; X.phase = 'load'; X.T = 0; X.i = -1; X.j = -1; X.skip = {}; X.part = null; P.want = X.list[0].scale; go(PLACES.findIndex(p => p.n === TEST.places[X.place])); }
    if (!S.drawn || S.fade < .9) { X.T = 0; W = fresh(); } else X.T += dt; const h = home(), here = TEST.places[X.place], inner = X.part && X.j >= 0;
    if (X.phase === 'load') { if (X.T > 1.5 && h.full && h.fine.ready && (!h.living.job || h.living.parts || !h.living.on) || X.T > 10) next(X); }
    else if (X.phase === 'settle') { if (X.T > (inner ? .5 : .8)) { X.phase = 'measure'; X.T = 0; W = fresh(); } }
    else if (X.phase === 'measure' && X.T > (inner ? 1.2 : 2)) { const g = { place: here, part: X.part, scale: P.want, made: P.made, ...sum(W), rate: P.rate, asked: inner ? P.rate : X.list[X.i].rate, px: pixels(), calls: S.calls, tris: S.tris, ...where() }; log('step', g); if (inner) X.parts.push(g); else { X.got.push(g); if (!steady(g) && g.scale) X.skip[X.list[X.i].rate] = 1; } next(X); }
    const all = X.list.length + TEST.parts.length; return { title: `Test: ${here}`, text: ['Stand still and look straight ahead.', `Place ${X.place + 1} of ${n}. B: stop the test.`], bar: Math.min(1, (X.place + Math.max(0, X.i + Math.max(0, X.j)) / all) / n) || .01 };
  };

  const c = document.createElement('canvas'); c.width = 640; c.height = 400; const tx = new THREE.CanvasTexture(c), x = c.getContext('2d'); tx.colorSpace = THREE.SRGBColorSpace; P.mesh = new THREE.Mesh(new THREE.PlaneGeometry(.24, .15), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); P.mesh.renderOrder = 20; P.mesh.matrixAutoUpdate = false; P.mesh.visible = false;
  P.draw = now => {
    if (!P.mesh.visible || now - since < 500) return; since = now; const L = P.last, lim = 1000 / P.rate, k = 110 / (lim * 2); x.clearRect(0, 0, 640, 400); x.fillStyle = 'rgba(16,20,24,.93)'; x.beginPath(); x.roundRect(4, 4, 632, 392, 28); x.fill(); x.fillStyle = '#fff'; x.font = '600 44px system-ui'; x.fillText(L ? `${Math.round(L.fps)} of ${P.rate} pictures a second` : 'Measuring', 30, 62);
    x.font = '400 29px system-ui'; x.fillStyle = '#d5dbe0'; if (L) [`Time: ${L.p95} ms of ${r1(lim)}. Late: ${L.late} of ${L.n}`, `Page work ${L.cpu} ms. Graphics ${L.gpu === null ? 'not given' : L.gpu + ' ms'}`, `${Math.round(L.tris / 1000)}k triangles, ${L.calls} draws, ${L.px?.join(' x ') || ''}`, `Sharpness ${L.scale}${L.light ? `, made lighter ${L.light}x` : ''}, ${L.living ? 'living room set' : L.area}`].forEach((l, i) => x.fillText(l, 30, 108 + i * 40));
    for (let i = 0; i < 120; i++) { const d = ring[(ri + i) % 120]; if (!d) continue; const h = Math.min(118, d * k); x.fillStyle = d > lim * 1.5 ? '#ff6a4d' : '#6cc7a1'; x.fillRect(30 + i * 4.84, 378 - h, 3.6, h); } x.fillStyle = '#ffb000'; x.fillRect(30, 378 - lim * k, 580, 2); tx.needsUpdate = true;
  };
  return P;
}
