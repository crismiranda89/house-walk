import * as THREE from 'three';
const ang = (x, z) => Math.atan2(-z, x), Y = new THREE.Vector3(0, 1, 0);
export function solve(cA, cB, rA, rB) {          // c = corner of the plan, r = touched point (THREE.Vector3); A also gives the height
  const hx = cB.p[0] - cA.p[0], hz = cB.p[1] - cA.p[1], rx = rB.x - rA.x, rz = rB.z - rA.z;
  const turn = ang(rx, rz) - ang(hx, hz), q = new THREE.Quaternion().setFromAxisAngle(Y, turn), a = new THREE.Vector3(cA.p[0], cA.y, cA.p[1]).applyQuaternion(q);
  return { matrix: new THREE.Matrix4().compose(rA.clone().sub(a), q, new THREE.Vector3(1, 1, 1)), off: Math.hypot(rx, rz) - Math.hypot(hx, hz), base: Math.hypot(hx, hz) };
}
export function errorAt(c, inv, r) { const p = r.clone().applyMatrix4(inv); return Math.hypot(p.x - c.p[0], p.z - c.p[1]); }
export class Touch {
  constructor() { this.p = []; }
  add(t, v) {
    this.p.push([t, v.clone()]); this.p = this.p.filter(q => t - q[0] < 1000); const m = this.p.reduce((s, q) => s.add(q[1]), new THREE.Vector3()).divideScalar(this.p.length);
    const wide = Math.max(...this.p.map(q => q[1].distanceTo(m))); if (wide > .006) { this.p = this.p.slice(-1); return { part: 0, shaky: true }; }
    const part = Math.min(1, (t - this.p[0][0]) / 900); return part >= 1 ? { part, done: m } : { part };
  }
}
