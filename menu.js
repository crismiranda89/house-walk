import * as THREE from 'three';
const B = 224, HEAD = 84, PAD = 14, STEP = 7.2 * Math.PI / 180, LEAST = 4;   // dots per button, dots of the title row, gap, how wide a button looks (radians), narrowest menu in buttons
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), P2 = Math.PI * 2;
const tip = (g, x, y, a, s = 13) => { g.moveTo(x + Math.cos(a + 2.45) * s * 1.4, y + Math.sin(a + 2.45) * s * 1.4); g.lineTo(x, y); g.lineTo(x + Math.cos(a - 2.45) * s * 1.4, y + Math.sin(a - 2.45) * s * 1.4); };
const ICON = {
  move: g => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = Math.cos(a) * 40, y = Math.sin(a) * 40; g.moveTo(0, 0); g.lineTo(x, y); tip(g, x, y, a); } },
  rotate: g => { g.arc(0, 0, 33, -.4, Math.PI - .75); tip(g, Math.cos(Math.PI - .75) * 33, Math.sin(Math.PI - .75) * 33, Math.PI * 1.5 - .85); g.moveTo(Math.cos(Math.PI - .4) * 33, Math.sin(Math.PI - .4) * 33); g.arc(0, 0, 33, Math.PI - .4, P2 - .75); tip(g, Math.cos(P2 - .75) * 33, Math.sin(P2 - .75) * 33, Math.PI / 2 - .85); },
  colour: g => { g.moveTo(0, -40); g.bezierCurveTo(14, -18, 29, -4, 29, 13); g.arc(0, 13, 29, 0, Math.PI); g.bezierCurveTo(-29, -4, -14, -18, 0, -40); g.moveTo(-15, 14); g.arc(0, 14, 15, Math.PI, Math.PI / 2, true); },
  swap: g => { g.moveTo(-36, -15); g.lineTo(36, -15); tip(g, 36, -15, 0); g.moveTo(36, 17); g.lineTo(-36, 17); tip(g, -36, 17, Math.PI); },
  home: g => { g.moveTo(-38, 0); g.lineTo(0, -34); g.lineTo(38, 0); g.moveTo(-26, -8); g.lineTo(-26, 34); g.lineTo(26, 34); g.lineTo(26, -8); },
  remove: g => { g.moveTo(-32, -22); g.lineTo(32, -22); g.moveTo(-12, -22); g.lineTo(-12, -35); g.lineTo(12, -35); g.lineTo(12, -22); g.moveTo(-24, -22); g.lineTo(-20, 36); g.lineTo(20, 36); g.lineTo(24, -22); g.moveTo(-7, -7); g.lineTo(-6, 21); g.moveTo(7, -7); g.lineTo(6, 21); },
  close: g => { g.moveTo(-26, -26); g.lineTo(26, 26); g.moveTo(26, -26); g.lineTo(-26, 26); }, back: g => { g.moveTo(36, 0); g.lineTo(-34, 0); tip(g, -34, 0, Math.PI); }, done: g => { g.moveTo(-34, 2); g.lineTo(-10, 26); g.lineTo(36, -24); },
  chair: g => { g.moveTo(-22, -40); g.lineTo(-22, 38); g.moveTo(-22, 4); g.lineTo(24, 4); g.lineTo(24, 38); g.moveTo(-22, -28); g.lineTo(-22, -28); g.roundRect(-22, -4, 46, 9, 3); },
  sofa: g => { g.roundRect(-22, -32, 44, 34, 8); g.roundRect(-38, -8, 16, 34, 6); g.roundRect(22, -8, 16, 34, 6); g.moveTo(-22, 8); g.lineTo(22, 8); g.moveTo(-22, 26); g.lineTo(22, 26); g.moveTo(-28, 26); g.lineTo(-28, 37); g.moveTo(28, 26); g.lineTo(28, 37); },
  plant: g => { g.moveTo(-20, 10); g.lineTo(20, 10); g.lineTo(14, 38); g.lineTo(-14, 38); g.closePath(); for (const [x, y, c] of [[-30, -18, -8], [0, -40, 0], [30, -18, 8]]) { g.moveTo(0, 10); g.quadraticCurveTo(c, y + 4, x, y); } },
  table: g => { g.ellipse(0, -8, 34, 10, 0, 0, P2); g.moveTo(-26, 0); g.lineTo(-20, 38); g.moveTo(26, 0); g.lineTo(20, 38); g.moveTo(0, 3); g.lineTo(0, 38); },
  stool: g => { g.roundRect(-22, -14, 44, 9, 4); g.moveTo(-15, -5); g.lineTo(-22, 39); g.moveTo(15, -5); g.lineTo(22, 39); g.moveTo(-19, 20); g.lineTo(19, 20); g.moveTo(-18, -38); g.quadraticCurveTo(0, -28, 18, -38); },
  rug: g => { g.roundRect(-32, -22, 64, 44, 4); g.moveTo(-20, 0); g.lineTo(0, -12); g.lineTo(20, 0); g.lineTo(0, 12); g.closePath(); for (const x of [-38, 38]) for (const y of [-16, 0, 16]) { g.moveTo(x, y); g.lineTo(x * .87, y); } },
  lamp: g => { g.moveTo(-13, -38); g.lineTo(13, -38); g.lineTo(23, -10); g.lineTo(-23, -10); g.closePath(); g.moveTo(0, -10); g.lineTo(0, 36); g.moveTo(-15, 37); g.lineTo(15, 37); },
  pendant: g => { g.moveTo(0, -40); g.lineTo(0, -12); g.moveTo(-28, 16); g.bezierCurveTo(-26, -22, 26, -22, 28, 16); g.closePath(); g.moveTo(-9, 26); g.quadraticCurveTo(0, 34, 9, 26); },
  unit: g => { g.roundRect(-38, -14, 76, 36, 4); g.moveTo(0, -14); g.lineTo(0, 22); g.moveTo(-28, 22); g.lineTo(-28, 34); g.moveTo(28, 22); g.lineTo(28, 34); g.moveTo(-8, 2); g.lineTo(-8, 6); g.moveTo(8, 2); g.lineTo(8, 6); },
  vase: g => { g.moveTo(-12, -38); g.lineTo(12, -38); g.bezierCurveTo(4, -18, 28, -10, 26, 10); g.bezierCurveTo(24, 26, 16, 34, 12, 38); g.lineTo(-12, 38); g.bezierCurveTo(-16, 34, -24, 26, -26, 10); g.bezierCurveTo(-28, -10, -4, -18, -12, -38); },
};
export class Menu {
  constructor() {
    this.c = document.createElement('canvas'); this.mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.renderOrder = 18; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.open = false; this.key = ''; this.hot = []; this.items = []; this.title = ''; this.view = null; this.at = new THREE.Vector3(); this.r = 1; this.yaw = 0; this.y = 0; this.k = 1; this.n = LEAST;
  }
  get wide() { return this.n * STEP * this.k; } get high() { return (HEAD + B) / B * STEP * this.k * this.r; }
  show(title, items) { this.title = title; this.items = items; this.hot = []; this.n = Math.max(LEAST, items.length); this.open = true; this.draw(); }
  hide() { this.open = false; this.mesh.visible = false; this.hot = []; }
  heat(L) { const k = L.join(); if (k !== this.hot.join()) { this.hot = L; this.draw(); } }
  draw() {
    const { c, items, n } = this, key = [this.title, n, this.hot, ...items.map(i => i.n + i.on)].join('|'); if (key === this.key) return; this.key = key; const W = n * B, H = HEAD + B, x = c.getContext('2d');
    if (c.width !== W || !this.mat.map) { c.width = W; c.height = H; this.mat.map?.dispose(); const t = this.mat.map = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.mat.needsUpdate = true; this.shape(); }
    x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(16,20,24,.93)'; x.beginPath(); x.roundRect(3, 3, W - 6, H - 6, 40); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    let s = 42; do x.font = `600 ${s}px system-ui, sans-serif`; while (x.measureText(this.title).width > W - 60 && --s > 20); x.fillText(this.title, W / 2, HEAD / 2 + 8);
    items.forEach((it, i) => {
      const l = (n - items.length) / 2 * B + i * B, hot = this.hot.includes(i), m = l + B / 2; x.fillStyle = hot ? '#ffb840' : it.on ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.10)'; x.beginPath(); x.roundRect(l + PAD / 2 + 4, HEAD + 2, B - PAD - 8, B - PAD - 6, 28); x.fill(); const ink = hot ? '#14181c' : '#fff';
      if (it.dab) { x.fillStyle = it.dab; x.beginPath(); x.arc(m, HEAD + 78, 48, 0, P2); x.fill(); x.lineWidth = 5; x.strokeStyle = ink; x.stroke(); } else { x.save(); x.translate(m, HEAD + 80); x.scale(1.15, 1.15); x.lineWidth = 7; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = ink; x.beginPath(); ICON[it.i](x); x.stroke(); x.restore(); }
      x.fillStyle = ink; let f = 36; do x.font = `600 ${f}px system-ui, sans-serif`; while (x.measureText(it.n).width > B - 40 && --f > 18); x.fillText(it.n, m, HEAD + 170);
    }); this.mat.map.needsUpdate = true;
  }
  shape() { const N = 40, w = this.n * STEP, h = (HEAD + B) / B * STEP, p = [], u = [], ix = []; for (let i = 0; i <= N; i++) for (const v of [0, 1]) { const a = (i / N - .5) * w; p.push(Math.sin(a), v * h, -Math.cos(a)); u.push(i / N, v); if (i < N && !v) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const g = this.mesh.geometry; g.dispose(); const q = this.mesh.geometry = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); this.w0 = w; }
  place(eye, p, top) {
    const d = Math.hypot(p.x - eye.x, p.z - eye.z), V = this.view, w = this.n * STEP; this.k = V ? Math.min(1.25, V.h * .92 / w) : 1; this.at.copy(eye); this.r = THREE.MathUtils.clamp(d, 1, 3.5); this.yaw = d > .05 ? Math.atan2(eye.x - p.x, eye.z - p.z) : this.yaw;
    let e = Math.atan2(top + .1 - eye.y, Math.max(d, .3)); const tall = (HEAD + B) / B * STEP * this.k; e = V ? THREE.MathUtils.clamp(e, V.pitch - V.v * .30, V.pitch + V.v * .36 - tall) : THREE.MathUtils.clamp(e, -.5, .12);
    if (V) { const m = Math.max(0, (V.h * .96 - w * this.k) / 2); this.yaw = V.yaw + THREE.MathUtils.clamp(wrap(this.yaw - V.yaw), -m, m); }
    this.y = eye.y + Math.tan(e) * this.r; const M = this.mesh; M.position.set(eye.x, this.y, eye.z); M.rotation.set(0, this.yaw, 0); M.scale.set(this.r, this.r * this.k, this.r); if (this.k !== this.bent) { this.bent = this.k; const g = M.geometry.attributes.position, N = g.count / 2 - 1; for (let i = 0; i < g.count; i++) { const a = ((i >> 1) / N - .5) * w * this.k; g.setX(i, Math.sin(a)); g.setZ(i, -Math.cos(a)); } g.needsUpdate = true; }
  }
  hit(o, d) {
    if (!this.open || !this.mesh.visible) return null; const x = o.x - this.at.x, z = o.z - this.at.z, a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, c = x * x + z * z - this.r * this.r, q = b * b - a * c; if (a < 1e-6 || q < 0) return null;
    for (const t of [(-b - Math.sqrt(q)) / a, (-b + Math.sqrt(q)) / a]) { if (t < .02) continue; const y = (o.y + d.y * t - this.y) / this.high, s = -wrap(Math.atan2(-(x + d.x * t), -(z + d.z * t)) - this.yaw) / this.wide + .5; if (y < 0 || y > 1 || s < 0 || s > 1) continue; const i = Math.floor(s * this.n - (this.n - this.items.length) / 2); return { t, i: y < B / (HEAD + B) && i >= 0 && i < this.items.length ? i : -1 }; }
    return null;
  }
}
