import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), REACH = 6, SECS = { swing: .9, slide: 1.3 }, ease = k => k * k * (3 - 2 * k);
export async function loadDoors(home, walk) {
  const { J, leaves } = await home.doors(), W = J.walls, grid = new Uint8Array(W.nx * W.nz); { let at = 0, on = W.first; for (const n of W.run) { if (on) grid.fill(1, at, at + n); at += n; on = !on; } }
  const wall = (x, z) => { const i = Math.floor((x - W.x0) / W.s), j = Math.floor((z - W.z0) / W.s); return i >= 0 && j >= 0 && i < W.nx && j < W.nz && grid[j * W.nx + i] === 1; };
  const clear = (x, z, a, b, spare = .2) => { const l = Math.hypot(a - x, b - z), n = Math.ceil(Math.max(0, l - spare) / .035); for (let i = 1; i < n; i++) { const k = i * .035 / l; if (wall(x + (a - x) * k, z + (b - z) * k)) return false; } return true; };
  const group = new THREE.Group(), list = J.doors.map(d => ({ n: d.n, kind: d.kind, k: 1, open: true, leaves: d.leaves.map(l => ({ ...l, g: leaves.get(l.leaf), inv: new THREE.Matrix4(), lo: V(...l.lo), hi: V(...l.hi) })) })); for (const d of list) for (const l of d.leaves) group.add(l.g);
  const pose = d => { const e = ease(d.k); for (const l of d.leaves) { const m = l.g.matrix; if (l.turn) m.makeRotationY(l.turn * e).setPosition(l.at[0], 0, l.at[1]); else m.makeTranslation(l.at[0] + l.move[0] * e, 0, l.at[1] + l.move[1] * e); l.g.matrixWorldNeedsUpdate = true; l.inv.copy(m).invert(); l.c = V((l.lo.x + l.hi.x) / 2, 1.05, (l.lo.z + l.hi.z) / 2).applyMatrix4(m); l.ends = [[l.lo.x, l.lo.z], [l.hi.x, l.lo.z], [l.lo.x, l.hi.z], [l.hi.x, l.hi.z]].map(([x, z]) => V(x, 0, z).applyMatrix4(m)); } };
  list.forEach(pose); const box = new THREE.Box3(), ray = new THREE.Ray(), p = V(), a = V(), b = V();
  const D = { group, list, near: null, wall, clear,
    look(o, d) { let best = null; for (const q of list) for (const l of q.leaves) { if (l.c.distanceTo(o) > REACH + 2) continue; ray.origin.copy(o).applyMatrix4(l.inv); ray.direction.copy(d).transformDirection(l.inv); a.copy(l.lo).addScalar(-.02); b.copy(l.hi).addScalar(.02); if (!ray.intersectBox(box.set(a, b), p)) continue; const t = p.distanceTo(ray.origin); if (t < REACH && (!best || t < best.t) && clear(o.x, o.z, o.x + d.x * t, o.z + d.z * t)) best = { t, door: q, name: q.n, how: q.open ? 'close it' : 'open it' }; } return best; },
    set(q, open) { if (q.open === open) return; q.open = open; }, click(q) { D.set(q.door, !q.door.open); },
    tick(dt, eye) {
      for (const q of list) {
        const to = +q.open; if (q.k !== to) { const s = dt / SECS[q.kind]; q.k = q.k < to ? Math.min(to, q.k + s) : Math.max(to, q.k - s); pose(q); }
        for (const l of q.leaves) { const far = l.c.distanceTo(eye); l.g.visible = far < 2.5 || far < 30 && (l.ends.some(e => clear(eye.x, eye.z, e.x, e.z)) || clear(eye.x, eye.z, l.c.x, l.c.z)); const w = D.near?.door === q ? .30 : 0; l.g.userData.u.uGlow.value += (w - l.g.userData.u.uGlow.value) * Math.min(1, dt * 12); }
      }
    } };
  walk.tests.push((x, z) => { for (const q of list) if (q.k === 0 || q.k === 1) for (const l of q.leaves) { if (Math.abs(l.c.x - x) > 1.2 || Math.abs(l.c.z - z) > 1.2) continue; p.set(x, 1, z).applyMatrix4(l.inv); if (p.x > l.lo.x - .03 && p.x < l.hi.x + .03 && p.z > l.lo.z - .03 && p.z < l.hi.z + .03) return true; } return false; });
  return D;
}
