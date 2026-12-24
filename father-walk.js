export async function loadWalk() {
  const [J, b] = await Promise.all([fetch('data_father/walk.json').then(r => r.json()), fetch('data_father/walk.bin').then(r => r.arrayBuffer())]), n = J.nx * J.nz, H = new Int16Array(b, 0, n), B = new Uint8Array(b, n * 2, n);
  const at = (x, z) => { const i = Math.floor((x - J.x0) / J.s), j = Math.floor((z - J.z0) / J.s); return i < 0 || j < 0 || i >= J.nx || j >= J.nz ? -1 : j * J.nx + i; };
  const floor = (x, z) => { const k = at(x, z); return k < 0 || H[k] === -32768 ? null : H[k] / 1000; };
  const cleared = (x, z) => { let c = false; for (const o of me.open.values()) { const m = o.away ? .05 : 0; if (Math.abs(x - o.x) < o.w + m && Math.abs(z - o.z) < o.d + m) { if (!o.away) return false; c = true; } } return c; };   // the floor where a piece of furniture stood that is somewhere else now
  const wall = (x, z) => { const k = at(x, z), n = k < 0 || B[k] > 0 && !cleared(x, z); if (!n) for (const e of me.extras.values()) if (e && Math.hypot(x - e.x, z - e.z) < e.r) return true; if (!n) for (const f of me.tests) if (f(x, z)) return true; return n; }, R = .2, ring = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6) * R, Math.sin(i * Math.PI / 6) * R]);
  const hits = (x, z) => ring.reduce((s, [a, b]) => s + wall(x + a, z + b), +wall(x, z));
  const free = (x, z, fx, fz) => { const y = floor(x, z), y0 = floor(fx, fz); if (y === null) return false; if (y0 !== null && Math.abs(y - y0) > .42) return false; const h = hits(x, z); return !h || h < hits(fx, fz); };   // out of a wall is always allowed
  const step = (x, z, dx, dz) => { for (let n = Math.ceil(Math.hypot(dx, dz) / .04), i = 0, a = dx / n, b = dz / n; i < n; i++) { if (free(x + a, z + b, x, z)) { x += a; z += b; } else if (free(x + a, z, x, z)) x += a; else if (free(x, z + b, x, z)) z += b; else break; } return [x, z]; };
  const gap = (x, z, max = .8) => { let d = max; for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const e = Math.hypot(i, j) * J.s; if (e < d && wall(x + i * J.s, z + j * J.s)) d = e; } return d; };
  const me = { J, floor, wall, hits, free, step, gap, extras: new Map(), open: new Map(), tests: [] }; return me;   // extras: the pieces that can be moved, round things nobody walks through; tests: the same for doors
}
