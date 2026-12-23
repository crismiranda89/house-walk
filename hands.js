import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NAMES = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger', 'thumb'];
const BASE = [V(.030, -.010, -.031), V(.033, -.013, -.0095), V(.031, -.008, .0115), V(.026, .000, .0305)], LEN = [[.043, .026, .021], [.047, .030, .022], [.043, .028, .022], [.034, .021, .019]], RAD = [.0098, .0100, .0095, .0084], SPREAD = [-.07, 0, .06, .14];
const THUMB = [V(.018, .052, -.026), V(.006, .022, -.050), V(-.003, -.008, -.060), V(-.008, -.033, -.063)];
const CHAIN = BASE.map((b, f) => { const d = V(0, -Math.cos(SPREAD[f]), Math.sin(SPREAD[f])), p = [b.clone()]; for (const l of LEN[f]) p.push(p.at(-1).clone().addScaledVector(d, l)); return p; }).concat([THUMB]);
const ROUND = [];   // a, b, radius at a, radius at b, bone
CHAIN.forEach((p, f) => { for (let k = 0; k < 3; k++) { const r = f < 4 ? RAD[f] : .0118, s = [1.05, .95, .84, .74]; ROUND.push([p[k], p[k + 1], r * s[k], r * s[k + 1], 1 + f * 3 + k]); } });
const WRIST = V(.026, .086, .000); for (const [f, r] of [[0, .0135], [1, .0135], [2, .0132], [3, .0125]]) ROUND.push([WRIST.clone().add(V(0, 0, (f - 1.5) * .010)), BASE[f], .0165, r, 0]);
ROUND.push([V(.022, .070, -.008), THUMB[1], .017, .0135, 0], [V(.026, .080, .002), V(.027, .128, .002), .0225, .0235, 0], [V(.016, .030, .022), V(.018, .065, .016), .0135, .015, 0]);
const near = (p, [a, b, ra, rb]) => { const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * bx + (p.y - a.y) * by + (p.z - a.z) * bz) / (bx * bx + by * by + bz * bz))); return Math.hypot(p.x - a.x - bx * t, p.y - a.y - by * t, p.z - a.z - bz * t) - ra - (rb - ra) * t; };
function field(p) { let d = 1; for (const c of ROUND) { const e = near(p, c), k = c[4] ? .0045 : .012, h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * .25; } return Math.max(d, p.y - .118); }
let shape = null;
function skin() {   // one closed surface around all the round pieces (surface nets), with the bones each point follows
  if (shape) return shape; const s = .0028, o = V(-.034, -.135, -.088), N = [36, 94, 54], [nx, ny, nz] = N, G = new Float32Array(nx * ny * nz), p = V(), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[id(i, j, k)] = field(p.set(o.x + i * s, o.y + j * s, o.z + k * s));
  const at = new Int32Array(G.length).fill(-1), P = [], nor = [], bi = [], bw = [], ix = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; let m = 0; for (let q = 0; q < 8; q++) { c.push(G[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); if (c[q] < 0) m++; } if (!m || m === 8) continue;
    let n = 0; const a = V(); for (const [u, v] of E) if (c[u] < 0 !== c[v] < 0) { const t = c[u] / (c[u] - c[v]); a.x += (u & 1) + ((v & 1) - (u & 1)) * t; a.y += (u >> 1 & 1) + ((v >> 1 & 1) - (u >> 1 & 1)) * t; a.z += (u >> 2) + ((v >> 2) - (u >> 2)) * t; n++; }
    a.multiplyScalar(1 / n); a.set(o.x + (i + a.x) * s, o.y + (j + a.y) * s, o.z + (k + a.z) * s); at[id(i, j, k)] = P.length / 3; P.push(a.x, a.y, a.z);
    const h = .0015, g = V(field(V(a.x + h, a.y, a.z)) - field(V(a.x - h, a.y, a.z)), field(V(a.x, a.y + h, a.z)) - field(V(a.x, a.y - h, a.z)), field(V(a.x, a.y, a.z + h)) - field(V(a.x, a.y, a.z - h))).normalize(); nor.push(g.x, g.y, g.z);
    const w = new Map(); for (const c of ROUND) { const e = Math.exp(-Math.max(0, near(a, c) + .001) / .0022); w.set(c[4], Math.max(w.get(c[4]) || 0, e)); } const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((x, y) => x + y[1], 0) || 1; while (top.length < 4) top.push([0, 0]); for (const [b, v] of top) { bi.push(b); bw.push(v / sum); }
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = G[id(i, j, k)] < 0; const quad = (q, A, B, C, D) => { if (a !== G[q] < 0) a ? ix.push(A, B, C, A, C, D) : ix.push(A, C, B, A, D, C); };
    quad(id(i + 1, j, k), at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)]); quad(id(i, j + 1, k), at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)]); quad(id(i, j, k + 1), at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)]); }
  return shape = { P, nor, bi, bw, ix };
}
function ball(cols) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(50, 38, 4, 64, 64, 66); cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export class Hand {
  constructor(side) {
    const q = side === 'left' ? -1 : 1, D = skin(), g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); this.side = side; this.q = q;
    g.setAttribute('position', F(D.P.map((v, i) => i % 3 ? v : v * q), 3)); g.setAttribute('normal', F(D.nor.map((v, i) => i % 3 ? v : v * q), 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(D.bi, 4)); g.setAttribute('skinWeight', F(D.bw, 4)); const ix = D.ix.slice(); if (q < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix);
    const m = new THREE.MeshMatcapMaterial({ matcap: ball(['#fbf3ea', '#e6d6c8', '#b9a698', '#7d6e68', '#5a4f50']), toneMapped: false }); this.mesh = new THREE.SkinnedMesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
    const fl = p => V(p.x * q, p.y, p.z); this.chain = CHAIN.map(c => c.map(fl)); const root = new THREE.Bone(); this.bones = [root];
    this.chain.forEach((c, f) => { let up = root, from = V(); for (let k = 0; k < 3; k++) { const b = new THREE.Bone(); b.position.copy(c[k]).sub(from); up.add(b); this.bones[1 + f * 3 + k] = b; up = b; from = c[k]; } }); root.updateMatrixWorld(true); this.mesh.add(root); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones)); this.now = [.2, .3, .3, .3, .2];
  }
  pose(M, index, rest, thumb, dt = 1) {
    this.mesh.matrix.copy(M); const want = [index, rest, rest, rest * .97, thumb], k = Math.min(1, dt * 18), Z = V(0, 0, -this.q);
    want.forEach((w, f) => { const c = this.now[f] += (w - this.now[f]) * k, A = f < 4 ? [1.25, 1.55, .95] : [.45, .65, .75]; for (let j = 0; j < 3; j++) this.bones[1 + f * 3 + j].quaternion.setFromAxisAngle(f < 4 ? Z : V(.35, .25 * this.q, -.9 * this.q).normalize(), c * A[j]); });
    this.mesh.matrixWorldNeedsUpdate = true; this.mesh.visible = true;
  }
  track(get) {
    const parts = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'], w = get('wrist'), k = get('middle-finger-phalanx-proximal'); if (!w || !k) return false; const q = this.q, turn = new THREE.Matrix4().makeBasis(V(0, q, 0), V(0, 0, 1), V(q, 0, 0)), put = (j, at) => j.clone().multiply(turn).multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    const R = put(k, this.chain[1][0]); R.extractRotation(w.clone().multiply(turn)); const a = this.chain[1][0].clone().applyMatrix4(R), at = V().setFromMatrixPosition(k); R.setPosition(at.sub(a)); this.mesh.matrix.copy(R); const inv = R.clone().invert(); let up;
    NAMES.forEach((n, f) => { up = new THREE.Matrix4(); for (let j = 0; j < 3; j++) { const J = get(`${n}-${f < 4 ? parts[j + 1] : [parts[0], parts[1], parts[3]][j]}`); if (!J) return; const L = inv.clone().multiply(J).multiply(turn), b = this.bones[1 + f * 3 + j], l = up.clone().invert().multiply(L); l.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1); up = L; } }); this.mesh.matrixWorldNeedsUpdate = true; this.mesh.visible = true; return true;
  }
}
