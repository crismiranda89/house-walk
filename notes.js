import * as THREE from 'three';
const SEND = false;       // only the house server takes notes; the public copy has this off
const W = 1280, H = 960, CAP = 130, FOV = 78, FAR = 1.25, LONGEST = 90, INK = '#ff5a1f';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(b); });
let LUT = null; const lut = () => LUT ||= Uint8Array.from({ length: 65536 }, (_, i) => { const v = i > 0x7c00 ? 0 : Math.min(1, THREE.DataUtils.fromHalfFloat(i)); return Math.round(255 * (v < .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); });
const store = () => new Promise((ok, no) => { const r = indexedDB.open('quest-notes', 1); r.onupgradeneeded = () => r.result.createObjectStore('n', { autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await store(); try { return await new Promise((ok, no) => { const t = d.transaction('n', mode), q = f(t.objectStore('n')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };

export function makeNotes({ renderer, scene, S, about, hide, tell }) {
  const N = { on: SEND, open: false, mic: null, left: 0, sent: 0, busy: false }, c = document.createElement('canvas'), g = c.getContext('2d'), clean = document.createElement('canvas'); c.width = clean.width = W; clean.height = H; c.height = H + CAP;
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  const wide = 2 * FAR * Math.tan(FOV * Math.PI / 360) * W / H * .72, high = wide * (H + CAP) / W, basic = o => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const board = N.board = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), basic({ map })), edge = new THREE.Mesh(new THREE.PlaneGeometry(wide + .03, high + .03), basic({ color: 0x101418 })); edge.renderOrder = 15; board.renderOrder = 16; edge.position.z = -.001; board.add(edge); board.visible = false; board.matrixAutoUpdate = false; scene.add(board);
  const cam = new THREE.PerspectiveCamera(FOV, W / H, .05, 4000); cam.matrixAutoUpdate = false; let rt = null, lines = [], pens = new Map(), rec = null, said = '', T = 0, info = null;

  function shoot(headM) {
    lut();     rt ||= new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType }); cam.matrix.copy(headM); cam.updateMatrixWorld(true);
    const off = [...hide(), board].filter(o => o.visible), was = renderer.getRenderTarget(), px = new Uint16Array(W * H * 4); off.forEach(o => { o.visible = false; }); renderer.xr.enabled = false;
    try { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); } finally { renderer.setRenderTarget(was); renderer.xr.enabled = true; off.forEach(o => { o.visible = true; }); }
    const I = new ImageData(W, H), row = W * 4; for (let y = 0; y < H; y++) for (let x = 0, i = y * row, j = (H - 1 - y) * row; x < W; x++, i += 4, j += 4) { I.data[i] = LUT[px[j]]; I.data[i + 1] = LUT[px[j + 1]]; I.data[i + 2] = LUT[px[j + 2]]; I.data[i + 3] = 255; } clean.getContext('2d').putImageData(I, 0, 0);
  }
  const line = L => { g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...L[0]); for (const p of L) g.lineTo(...p); g.stroke(); };
  const paint = () => { g.drawImage(clean, 0, 0); lines.forEach(line); said = ''; map.needsUpdate = true; };
  const caption = (a, b, part) => { if (a + b === said) return; said = a + b; g.fillStyle = '#101418'; g.fillRect(0, H, W, CAP); g.fillStyle = INK; g.fillRect(0, H, W * part, 6); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '600 36px system-ui, sans-serif'; g.fillText(a, 32, H + 42); g.font = '32px system-ui, sans-serif'; g.fillText(b, 32, H + 92); map.needsUpdate = true; };
  const M = new THREE.Matrix4(), hit = ray => { const o = V().setFromMatrixPosition(ray), d = V(0, 0, -1).transformDirection(ray); M.copy(board.matrix).invert(); const a = o.clone().applyMatrix4(M), b = d.clone().transformDirection(M), t = -a.z / b.z; if (!(t > .02 && t < 8)) return null; const x = (a.x + b.x * t) / wide + .5, y = .5 - (a.y + b.y * t) / high; return x > 0 && x < 1 && y > 0 && y < 1 ? { t, p: [Math.round(x * W), Math.round(y * (H + CAP))] } : null; };

  N.why = ''; const track = () => { const t = N.mic?.getAudioTracks()[0]; return t?.readyState === 'live' ? t : null; }; Object.defineProperty(N, 'live', { get: () => !!track() });
  N.allow = async () => { if (!SEND || track()) return; try { if (!navigator.mediaDevices) throw Error('this page needs its https address'); N.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); N.mic.getTracks().forEach(t => { t.enabled = false; }); N.why = ''; } catch (e) { N.why = e.name === 'NotAllowedError' ? 'The browser did not allow the microphone. Allow it in the site settings (the lock next to the address), then reload.' : e.name === 'NotFoundError' ? 'No microphone was found.' : `No microphone: ${e.message}`; } };
  N.granted = async () => { try { return SEND && (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch { return false; } };
  const listen = () => { rec = null; const t = track(); if (!t) { if (N.mic) N.why ||= 'The headset stopped the microphone. Start the page again.'; return; } try { t.enabled = true; const r = new MediaRecorder(N.mic, { audioBitsPerSecond: 32000 }), parts = []; r.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; r.done = new Promise(ok => { r.onstop = () => { t.enabled = false; ok(new Blob(parts, { type: r.mimeType })); }; }); r.start(1000); rec = r; } catch (e) { t.enabled = false; N.why = `Recording failed: ${e.message}`; } };
  const hush = async () => { const r = rec; rec = null; if (!r) return null; if (r.state !== 'inactive') r.stop(); return r.done; };

  N.start = headM => {
    if (!SEND || N.open) return; info = { at: Date.now(), fov: FOV, size: [W, H], ...about() }; shoot(headM); lines = []; pens.clear(); T = 0; paint(); const o = V().setFromMatrixPosition(headM), f = V(0, 0, -1).transformDirection(headM);
    board.matrix.lookAt(o, o.clone().add(f), V(0, 1, 0)).setPosition(o.add(f.multiplyScalar(FAR))); board.matrixWorldNeedsUpdate = true; board.visible = N.open = true; listen();
  };
  const shut = () => { N.open = board.visible = false; pens.clear(); };
  N.drop = () => { if (!N.open) return; shut(); hush(); };
  N.send = async () => {
    if (!N.open) return; shut(); const note = { ...info, lines, secs: Math.round(T) }, jpg = k => k.toDataURL('image/jpeg', .9).split(',')[1]; const whole = document.createElement('canvas'); whole.width = W; whole.height = H; whole.getContext('2d').drawImage(c, 0, 0); note.view = jpg(clean); note.marked = jpg(whole); const v = await hush(); if (v?.size) { note.voice = await b64(v); note.kind = v.type; }
    try { await tx('readwrite', s => s.add(note)); } catch { tell('The note could not be kept. Try again.', 5); return; } await N.flush(true);
  };
  N.flush = async (loud = false) => {
    if (!SEND || N.busy) return; N.busy = true; let bad = '';
    try { for (const k of await tx('readonly', s => s.getAllKeys())) { const n = await tx('readonly', s => s.get(k)), r = await fetch('note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(n) }); if (!r.ok) throw Error(r.status); await tx('readwrite', s => s.delete(k)); N.sent++; } } catch (e) { bad = e.message; }
    try { N.left = (await tx('readonly', s => s.count())); } catch { } N.busy = false; if (loud) tell(bad || N.left ? 'The Mac did not answer. The note is kept and goes later.' : 'Note sent to the Mac.', 4);
  };
  if (SEND) { setTimeout(N.flush, 4000); setInterval(N.flush, 30000); }

  N.step = (dt, hands, { a, b, y }) => {
    T += dt; if (b) { N.drop(); tell('Note thrown away', 3); return; } if (a) { N.send(); tell('Sending the note', 3); return; } if (rec && T > LONGEST) { const r = rec; if (r.state === 'recording') r.stop(); }
    if (y && lines.length) { lines.pop(); pens.clear(); paint(); } let drew = false;
    for (const { side, ray, down, h } of hands) { const q = hit(ray); h.at = { len: q ? q.t : 1.5, dot: !!q, hot: !!q, q: { menu: true } }; let L = pens.get(side); if (!down || !q) { pens.delete(side); continue; } if (!L) { L = [q.p]; lines.push(L); pens.set(side, L); } else if (Math.hypot(q.p[0] - L.at(-1)[0], q.p[1] - L.at(-1)[1]) > 3) L.push(q.p); else continue; g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); line(L.slice(-2)); g.restore(); drew = true; }
    if (drew) map.needsUpdate = true; const live = rec?.state === 'recording';
    caption(live ? `Recording, ${Math.floor(T)} s. Say what is wrong.` : rec ? 'The recording is full.' : N.why || 'No voice: press "Allow voice notes" on the start page.', 'Hold a trigger: draw.   A: send.   B: throw away.   Y: undo a line.', live ? Math.min(1, T / LONGEST) : 0);
  };
  return N;
}
