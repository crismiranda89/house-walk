import * as THREE from 'three';
const KEEP = 'quest-father-chair', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const LOOKS = [{ n: 'As it is', c: [1, 1, 1] }, { n: 'Dark wood', c: [.36, .24, .17] }, { n: 'Black', c: [.09, .09, .10] }, { n: 'Green', c: [.30, .58, .36] }, { n: 'White', c: [2.1, 2.3, 2.6] }];
export class Grab {
  constructor(root, meshes, walk, glow, tint) {
    this.walk = walk; this.glow = glow; this.tint = tint; this.root = root; const b = new THREE.Box3(); for (const m of meshes) if (m.userData.state === 'item' && !m.userData.ink) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); } const c = b.getCenter(V()); this.size = b.getSize(V()); this.c = V(c.x, b.min.y, c.z); this.box = new THREE.Box3(V(-this.size.x / 2, 0, -this.size.z / 2), V(this.size.x / 2, this.size.y, this.size.z / 2)).expandByScalar(.06);
    this.home = { x: c.x, y: b.min.y, z: c.z, yaw: 0, look: 0 }; this.p = { ...this.home }; root.matrixAutoUpdate = false; this.on = false; this.aim = -1; this.hold = null; try { const k = JSON.parse(localStorage.getItem(KEEP)); if (k && [k.x, k.z, k.yaw].every(Number.isFinite) && walk.floor(k.x, k.z) !== null) this.p = { ...this.home, ...k, y: walk.floor(k.x, k.z), look: (k.look | 0) % LOOKS.length }; } catch { } this.put();
  }
  put() { const p = this.p; this.root.matrix.makeRotationY(p.yaw).setPosition(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeTranslation(-this.c.x, -this.c.y, -this.c.z)); this.root.matrixWorldNeedsUpdate = true; this.tint.value.setRGB(...LOOKS[p.look].c); this.walk.extra = { x: p.x, z: p.z, r: .24 }; }
  save() { const { x, z, yaw, look } = this.p; localStorage.setItem(KEEP, JSON.stringify({ x, z, yaw, look })); }
  back() { this.p = { ...this.home }; this.hold = null; this.put(); localStorage.removeItem(KEEP); }
  next() { this.p.look = (this.p.look + 1) % LOOKS.length; this.put(); this.save(); return LOOKS[this.p.look].n; }
  hit(o, d) { const q = new THREE.Matrix4().makeRotationY(-this.p.yaw), a = V(o.x - this.p.x, o.y - this.p.y, o.z - this.p.z).applyMatrix4(q), r = new THREE.Ray(a, d.clone().applyMatrix4(q)), h = this.box.containsPoint(a) ? a : r.intersectBox(this.box, V()); return h ? h.distanceTo(a) : -1; }
  move(x, z) { const p = this.p, W = this.walk; W.extra = null; [p.x, p.z] = W.step(p.x, p.z, x - p.x, z - p.z); p.y = W.floor(p.x, p.z) ?? p.y; }
  step(hands, dt, turn = 0, push = 0) {
    const ev = []; let aim = -1; for (const h of hands) { h.hit = this.hit(h.o, h.d); if (h.hit > 7) h.hit = -1; if (h.g.distanceTo(V(this.p.x, this.p.y + this.size.y * .55, this.p.z)) < .55) h.hit = Math.max(h.hit, .01); if (h.hit >= 0) aim = aim < 0 ? h.hit : Math.min(aim, h.hit); }
    this.aim = aim; for (const h of hands) if (h.pull && h.side !== 'left') { if (h.hit >= 0) { this.on = !this.on || !!this.hold; ev.push(this.on ? 'chosen' : 'left'); } else if (this.on && !this.hold) { this.on = false; ev.push('left'); } }
    const q = hands.filter(h => h.squeeze); if (!this.on && q.some(h => h.hit >= 0 && h.fresh)) { this.on = true; ev.push('chosen'); }
    const key = this.on && q.length ? q.map(h => h.side).join() : ''; if (key !== (this.hold?.key || '')) { if (this.hold && !key) { this.save(); ev.push('dropped'); } this.hold = null; if (key) { ev.push('held'); const p = this.p; if (q.length > 1) { const [a, b] = q; this.hold = { key, a: Math.atan2(b.g.x - a.g.x, b.g.z - a.g.z), m: a.g.clone().add(b.g).multiplyScalar(.5), yaw: p.yaw, x: p.x, z: p.z, k: THREE.MathUtils.clamp(Math.hypot(p.x - (a.g.x + b.g.x) / 2, p.z - (a.g.z + b.g.z) / 2) / .55, 1, 4) }; } else { const h = q[0], f = Math.hypot(h.d.x, h.d.z), r = Math.hypot(p.x - h.g.x, p.z - h.g.z) / Math.max(f, .35); this.hold = { key, r, dx: p.x - h.g.x - h.d.x * r, dz: p.z - h.g.z - h.d.z * r }; } } }
    const H = this.hold; if (H) {
      if (q.length > 1) { const [a, b] = q, m = a.g.clone().add(b.g).multiplyScalar(.5), len = Math.hypot(b.g.x - a.g.x, b.g.z - a.g.z); if (len > .06) this.p.yaw = wrap(H.yaw + wrap(Math.atan2(b.g.x - a.g.x, b.g.z - a.g.z) - H.a)); this.move(H.x + (m.x - H.m.x) * H.k, H.z + (m.z - H.m.z) * H.k); }
      else { const h = q[0]; H.r = THREE.MathUtils.clamp(H.r - push * dt * 1.5, .2, 8); this.p.yaw = wrap(this.p.yaw - turn * dt * 2); this.move(h.g.x + h.d.x * H.r + H.dx, h.g.z + h.d.z * H.r + H.dz); }
      this.put();
    }
    const want = this.hold ? .55 : this.on ? .8 : aim >= 0 ? .4 : 0; this.glow.value += (want - this.glow.value) * Math.min(1, dt * 12); return ev;
  }
}
