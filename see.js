import * as THREE from 'three';
export const RUN = 16, CELL = 1.5, SLACK = .25, LOW = .75, HIGH = 2.05, NX = 13, NZ = 6, Z0 = -8.4;       // RUN: triangles that go together
export const sign = groups => groups.map(g => [g.tris, g.idx, ...(g.keep || [])].join('.')).join(',');
export const runs = tris => Math.ceil(tris / RUN);
export const cellAt = (x, z) => { const i = Math.floor(x / CELL + .2), j = Math.floor((z - Z0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };       // first cell starts .3 m outside the wall
export const box = c => { const i = c % NX, j = (c - i) / NX; return [(i - .2) * CELL, Z0 + j * CELL, (i + .8) * CELL, Z0 + (j + 1) * CELL]; };
export class See {
  constructor(head, bits) { this.J = head; this.bits = bits; this.on = true; this.cell = -1; this.key = ''; this.sets = new Map(); this.todo = []; this.turn = 0; this.tris = 0; }
  fits(house, set) { return this.J.house === sign(house) && this.J.set === sign(set); }
  row(set, c) { const n = this.J.rows.indexOf((set ? 'L' : 'H') + c); return n < 0 ? null : this.bits.subarray(n * this.J.wide, (n + 1) * this.J.wide); }
  static mid(o) { return o.runMid ||= (() => { const I = o.full.array, P = o.geometry.attributes.position.array, n = I.length / 3, k = runs(n), M = new Float32Array(k * 3); for (let r = 0; r < k; r++) { let x = 0, y = 0, z = 0, e = Math.min(n, (r + 1) * RUN) * 3, a = r * RUN * 3, m = e - a; for (let i = a; i < e; i++) { const p = I[i] * 3; x += P[p]; y += P[p + 1]; z += P[p + 2]; } M[r * 3] = x / m; M[r * 3 + 1] = y / m; M[r * 3 + 2] = z / m; } return M; })(); }
  build(o, at, row, set, c) {
    const [x0, z0, x1, z1] = box(c), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, g = o.userData, full = o.full.array, M = See.mid(o), n = g.tris, a = set && g.keep ? g.keep[0] : 0, b = set && g.keep ? a + g.keep[1] : n, L = [];
    for (let r = 0, k = runs(n); r < k; r++) if (row[at + r >> 3] >> (at + r & 7) & 1 && (r + 1) * RUN > a && r * RUN < b) L.push([Math.min(40, Math.hypot(M[r * 3] - cx, M[r * 3 + 1] - 1.5, M[r * 3 + 2] - cz) | 0), r]);
    if (!L.length) return { n: 0, near: 99 }; L.sort((p, q) => p[0] - q[0] || p[1] - q[1]); let m = 0; for (const [, r] of L) m += Math.min(b, (r + 1) * RUN) - Math.max(a, r * RUN);
    const out = new full.constructor(m * 3); let t = 0; for (const [, r] of L) { const s = full.subarray(Math.max(a, r * RUN) * 3, Math.min(b, (r + 1) * RUN) * 3); out.set(s, t); t += s.length; }
    return { n: m, near: L[L.length >> 1][0] + L[0][0], index: new THREE.BufferAttribute(out, 1) };
  }
  *make(key, set, c, P) { const row = this.row(set, c); if (!row) return null; const R = { parts: new Map(), hide: [] }; for (const [o, at] of P.solid) { if (at < this.J.first || set) R.parts.set(o, this.build(o, at, row, set, c)); yield; } P.whole.forEach((o, i) => { const at = this.J.whole + i; if (o && !(row[at >> 3] >> (at & 7) & 1)) R.hide.push(o); }); [...R.parts].filter(p => p[1].n).sort((p, q) => p[1].near - q[1].near).forEach((p, i) => { p[1].order = .5 + i * .001; }); this.sets.set(key, R); return R; }
  apply(area, set, x, y, z, P) {
    let c = -1; if (this.on && area === 'in' && y > LOW && y < HIGH) { c = this.cell; if (c >= 0) { const b = box(c); if (x < b[0] - SLACK || z < b[1] - SLACK || x > b[2] + SLACK || z > b[3] + SLACK) c = -1; } if (c < 0) c = cellAt(x, z); }
    this.cell = c; const key = c < 0 ? '' : (set ? 'L' : 'H') + c; let R = key && this.sets.get(key);
    if (key && !R) { const g = this.make(key, set, c, P); let s; do s = g.next(); while (!s.done); R = s.value; }
    if (key !== this.key || this.last !== P) { this.key = R ? key : ''; this.last = P; for (const [o] of P.solid) { const k = R && R.parts.get(o); o.geometry.setIndex(k?.index || o.full); o.renderOrder = k?.order || 1; } this.todo = []; if (R) { const i = c % NX, j = (c - i) / NX; for (let d = 0; d < 9; d++) { const a = i + d % 3 - 1, b = j + (d / 3 | 0) - 1, q = (set ? 'L' : 'H') + (b * NX + a); if (d !== 4 && a >= 0 && b >= 0 && a < NX && b < NZ && !this.sets.has(q) && this.J.rows.includes(q)) this.todo.push(() => this.make(q, set, b * NX + a, P)); } } }
    if (R) { let t = 0; for (const [o, k] of R.parts) if (!k.n) o.visible = false; else if (o.visible) { o.geometry.setDrawRange(0, Infinity); t += k.n; } for (const o of R.hide) o.visible = false; this.tris = t; }
    if (this.job || this.todo.length) { this.job ||= this.todo.shift()(); const t = performance.now(); do if (this.job.next().done) { this.job = null; break; } while (performance.now() - t < .6); }
  }
}
