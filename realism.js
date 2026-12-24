import * as THREE from 'three';
export const N = 256, COLS = 6, TOP = 2.46;
export const ROOMS = [['living', .32, -4.67, 9.04, -.32, 3.4, -2.5], ['entrance', 5.28, -6.05, 8.45, -4.67], ['corridor', 8.45, -6.05, 13.3, -4.95, 11, -5.5], ['bed1', 9.28, -4.6, 12.04, -.32], ['bed2', 12.28, -4.6, 15.04, -.32], ['suite', 15.28, -4.8, 18, -.32], ['laundry', 6.32, -7.87, 9.04, -6.2], ['bath1', 9.28, -7.87, 12.04, -6.2, 11, -7], ['bath2', 12.28, -7.87, 15.04, -6.2, 14, -7], ['office', 15.28, -7.87, 18, -4.95], ['vestibule', 13.3, -6.05, 15.28, -4.95]].map(([n, x0, z0, x1, z1, x, z]) => ({ n, lo: new THREE.Vector3(x0, 0, z0), hi: new THREE.Vector3(x1, TOP, z1), eye: new THREE.Vector3(x ?? (x0 + x1) / 2, 1.35, z ?? (z0 + z1) / 2) }));
const HEAD = `uniform samplerCube uCube; uniform vec3 cA,cB,cE; uniform vec4 uRe; uniform sampler2D uMir; uniform vec4 uMa; uniform vec3 uMb,uMl,uMr;   // uRe: room picture, relief light, floor shine, spare. uMa: x0,y0,x1,y1 of the mirror. uMb: its z, on
vec3 roomDir(vec3 p,vec3 r){ p=clamp(p,cA+.01,cB-.01); vec3 t=max((cA-p)/r,(cB-p)/r); return p+r*min(t.x,min(t.y,t.z))-cE; }
vec3 roomAt(vec3 d,float lod){ vec3 s=textureLod(uCube,d,lod).rgb; s*=s; return s*s*8.; }
bool inside(){ return uRe.x>0.&&vP.x>.2&&vP.x<18.12&&vP.z>-7.99&&vP.z<-.2&&vP.y<2.5&&vP.y>-.05; }
`;
const OLD = 'c=c*l+sky(reflect(v,n))*min(lum,1.)*fr;', LIT = 'hol=clamp((.45+max(dot(n2,L),0.))/(.45+max(dot(n,L),0.)),.45,1.6)';
const NEW = `if(!inside()) ${OLD} else {
  if(vN.w>.95){ // a mirror
   if(uMb.y>0.&&abs(vP.z-uMb.x)<.03&&vP.x>uMa.x-.01&&vP.x<uMa.z+.01){ vec2 e=vec2((uMa.z-vP.x)/(uMa.z-uMa.x),(vP.y-uMa.y)/(uMa.w-uMa.y)); e=clamp(e,.002,.998); e.x=e.x*.5+(distance(vE,uMl)<=distance(vE,uMr)+1e-4?0.:.5); c=textureLod(uMir,e,0.).rgb*.92; }
   else c=roomAt(roomDir(vP,reflect(v,n)),0.)*.92;
  } else {
   if(n.y>.8&&vP.y<.06) gl=max(gl,uRe.z); gl=min(gl*shine,1.);
   if(gl>.02){ float q=pow(1.-nv,5.); vec3 s=roomAt(roomDir(vP,reflect(v,n)),(1.-gl)*5.); c=c*l*.96+s*(.04+.80*q*gl)*(.35+.65*gl)*smoothstep(0.,.3,lum); } else c*=l;
  } }`;
export function makeReal({ renderer, home, url = 'data_realism/probes.webp', size = 512, reach = 4.5, every = 1 }) {
  const black = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; })); black.needsUpdate = true;
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1), t = new THREE.WebGLRenderTarget(size * 2, size, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: false }), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const u = { uCube: { value: black }, cA: { value: V() }, cB: { value: V(1, 1, 1) }, cE: { value: V() }, uRe: { value: new THREE.Vector4(0, 1, .42, 0) }, uMir: { value: t.texture }, uMa: { value: new THREE.Vector4() }, uMb: { value: V() }, uMl: { value: V() }, uMr: { value: V() } };
  const R = { u, on: true, mirrorsOn: true, relief: false, room: null, mirrors: [], calls: 0, tris: 0, passes: 0, target: t, ready: null }, done = new WeakSet(), cubes = new Map(); let seen = -1, img = null, n = 0;
  const patch = () => { let k = 0; home.traverse(() => k++); if (k === seen) return; seen = k; home.traverse(o => {
    const m = o.material; if (!m?.fragmentShader || done.has(m)) return; done.add(m); if (!m.fragmentShader.includes(OLD)) return;
    if (!m.fragmentShader.includes(LIT)) console.warn('realism: the relief line changed'); m.fragmentShader = m.fragmentShader.replace('void main(){ vec3 c=vC', HEAD + 'void main(){ vec3 c=vC').replace(OLD, NEW).replace(LIT, `hol=uRe.y>0.&&inside()?clamp((.02+dot(roomAt(n2,5.),vec3(.33)))/(.02+dot(roomAt(n,5.),vec3(.33))),.5,1.6):clamp((.45+max(dot(n2,L),0.))/(.45+max(dot(n,L),0.)),.45,1.6)`);
    Object.assign(m.uniforms, u); m.needsUpdate = true; if (!o.userData.gloss) { o.userData.gloss = 1; find(o); } }); };
  const find = o => { const G = o.geometry.attributes, a = G.nor; if (!a || o.userData.tex) return; const p = G.position, by = []; for (let i = 0; i < a.count; i++) if (a.getW(i) > .95 && Math.abs(a.getZ(i)) > .9) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = Math.sign(a.getZ(i)); let b = by.find(b => b.s === s && Math.abs(b.z - z) < .01 && x > b.x0 - 1.2 && x < b.x1 + 1.2); if (!b) by.push(b = { s, z, x0: x, x1: x, y0: y, y1: y }); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); } for (const b of by) if (b.x1 - b.x0 > .3 && b.y1 - b.y0 > .3 && b.s > 0 && !R.mirrors.some(m => Math.abs(m.x0 - b.x0) + Math.abs(m.z - b.z) < .02)) R.mirrors.push(b); };
  R.ready = (async () => { try { img = await createImageBitmap(await (await fetch(url)).blob()); } catch (e) { console.warn('no room pictures', e.message); } })();
  const cube = i => { let c = cubes.get(i); if (c || !img) return c; const L = []; for (let f = 0; f < 6; f++) { const k = document.createElement('canvas'); k.width = k.height = N; k.getContext('2d').drawImage(img, f * N, i * N, N, N, 0, 0, N, N); L.push(k); } c = new THREE.CubeTexture(L); c.generateMipmaps = true; c.minFilter = THREE.LinearMipmapLinearFilter; c.colorSpace = THREE.NoColorSpace; c.needsUpdate = true; cubes.set(i, c); return c; };
  const cam = new THREE.PerspectiveCamera(), inv = new THREE.Matrix4(), M = new THREE.Matrix4(), E = [V(), V()], F = new THREE.Frustum(), B = new THREE.Box3(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  R.tick = (v, eyes = null) => {
    patch(); R.calls = R.tris = R.passes = 0; const real = R.on && home.style === 0; let i = -1;
    if (real && img) { const k = R.room === null ? 0 : .12, c = ROOMS[R.room]; if (c && v.x > c.lo.x - k && v.x < c.hi.x + k && v.z > c.lo.z - k && v.z < c.hi.z + k) i = R.room; else { i = ROOMS.findIndex(r => v.x > r.lo.x - .13 && v.x < r.hi.x + .13 && v.z > r.lo.z - .13 && v.z < r.hi.z + .13); if (i < 0) i = R.room ?? 0; }
      if (i !== R.room || u.uCube.value === black) { const q = ROOMS[i]; R.room = i; u.uCube.value = cube(i); u.cA.value.copy(q.lo); u.cB.value.copy(q.hi); u.cE.value.copy(q.eye); } }
    u.uRe.value.x = i >= 0 ? 1 : 0; u.uRe.value.y = R.relief ? 1 : 0; u.uMb.value.y = 0; if (!real || !R.mirrorsOn || i < 0) return;
    const X = eyes || (renderer.xr.isPresenting ? renderer.xr.getCamera().cameras : null); if (!X?.length) return; home.parent?.updateMatrixWorld(); inv.copy(home.matrixWorld).invert(); for (let e = 0; e < 2; e++) E[e].setFromMatrixPosition((X[e] || X[0]).matrixWorld).applyMatrix4(inv);
    let best = null, near = reach; for (const m of R.mirrors) { const a = (E[0].z - m.z) * m.s, d = Math.hypot(Math.max(m.x0 - E[0].x, 0, E[0].x - m.x1), a); if (a < .05 || d > near) continue; B.min.set(m.x0, m.y0, m.z - .01); B.max.set(m.x1, m.y1, m.z + .01); if (!X.slice(0, 2).some(c => F.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(home.matrixWorld)).intersectsBox(B))) continue; near = d; best = m; } if (!best) { R.last = null; return; }
    u.uMa.value.set(best.x0, best.y0, best.x1, best.y1); u.uMb.value.set(best.z, 1, 0); if (R.last === best && n++ % every) return; R.last = best; u.uMl.value.copy(E[0]); u.uMr.value.copy(E[1]);
    const keep = renderer.getRenderTarget(), xr = renderer.xr.enabled, c0 = renderer.info.render.calls, t0 = renderer.info.render.triangles; renderer.xr.enabled = false; u.uMb.value.y = 0; u.uMir.value = none;
    for (let e = 0; e < (X.length > 1 ? 2 : 1); e++) { const p = E[e], d = Math.max(p.z - best.z, .06), nr = d + .004, k = nr / d; cam.projectionMatrix.makePerspective((p.x - best.x1) * k, (p.x - best.x0) * k, (best.y1 - p.y) * k, (best.y0 - p.y) * k, nr, 300, cam.coordinateSystem, cam.reversedDepth); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      cam.matrixWorld.copy(home.matrixWorld).multiply(M.makeRotationY(Math.PI).setPosition(p.x, p.y, 2 * best.z - p.z)); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); t.viewport.set(e * size, 0, size, size); t.scissor.copy(t.viewport); t.scissorTest = true; renderer.setRenderTarget(t); renderer.clear(); renderer.render(home, cam); R.passes++; }
    renderer.setRenderTarget(keep); renderer.xr.enabled = xr; u.uMb.value.y = 1; u.uMir.value = t.texture; R.calls = renderer.info.render.calls - c0; R.tris = renderer.info.render.triangles - t0;
  };
  R.memory = () => ({ rooms: cubes.size * +(N * N * 6 * 4 * 1.333 / 1e6).toFixed(2), mirror: +(size * 2 * size * 8 / 1e6).toFixed(1) });
  patch(); return R;
}
