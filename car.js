import * as THREE from 'three';
import { EYE as EYEF, END } from './father-garden.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), clamp = THREE.MathUtils.clamp, PI = Math.PI, Y = V(0, 1, 0), X = V(1, 0, 0);
export const PARK = { x: 3, z: -6.55, yaw: PI / 2 }, TOP = 5.5, BACK = 2, REACH = 7;
const SPOT = [.2, 5, -7.7, -5.4];                      // where the baked car stood in the walk map: open ground now
const HOUSE = (x, z) => x > -.05 && x < 18.35 && z < .02 && z > -8.22 && !(x < 5.12 && z < -5.02);
const SKYF = `float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }
const vec3 SUN=vec3(-.4276,.6716,.6113);
vec3 sky(vec3 d){ float h=max(d.y,0.);
#if STYLE==0
 vec3 c=mix(vec3(.80,.88,.95),vec3(.22,.45,.80),pow(h,.55)); float s=max(dot(d,SUN),0.); return c+vec3(1.,.92,.78)*(pow(s,900.)*6.+pow(s,12.)*.12);
#else
 return mix(vec3(.93,.87,.74),vec3(.40,.62,.74),pow(h,.6));
#endif
}`;
const VS = `attribute vec4 nn,cc,ll; attribute vec2 uu; uniform mat4 uM; uniform float uK; varying vec3 vP,vE,vN; varying vec4 vC; varying vec3 vL; varying vec2 vU; flat varying float vT;
void main(){ vec3 p=position*uK; ${EYEF} vP=(uM*vec4(p,1.)).xyz; vE=(uM*vec4(eye,1.)).xyz; vN=mat3(uM)*nn.xyz; vC=cc; vL=vec3(ll.x,nn.w,ll.z); vT=floor(ll.y*255.+.5); vU=uu; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const FS = `precision highp sampler2DArray; varying vec3 vP,vE,vN; varying vec4 vC; varying vec3 vL; varying vec2 vU; flat varying float vT; uniform sampler2DArray tex; uniform sampler2D grid,pic,num; uniform vec4 uG; uniform float uFade,uSeat;
${SKYF}
${END}
void main(){ vec3 e=vP-vE; float d=length(e); vec3 v=e/d, n=normalize(vN); if(dot(n,v)>0.) n=-n; vec2 g=texture2D(grid,(vP.xz-uG.xy)/uG.zw).rg;
#ifdef SCREEN
 vec2 q=fract(vU); vec2 s=vT<.5?q*vec2(1.,.5):vT<1.5?q*vec2(.5,.25)+vec2(0.,.5):q*vec2(.5,.25)+vec2(.5,.5); vec3 c=pow(texture2D(pic,s).rgb,vec3(2.2))*1.25; if(vT<.5){ vec2 b=(q-vec2(.459,.804))/vec2(.072,.042); if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.) c+=texture2D(num,b).r; } vec3 f=reflect(v,n); float fr=.03+.3*pow(1.-abs(dot(n,v)),5.); c+=sky(vec3(f.x,abs(f.y),f.z))*fr*.4*g.y; gl_FragColor=vec4(c,1.);
#else
 vec3 r=reflect(v,n); float fr=pow(1.-abs(dot(n,v)),5.);
 #ifdef GLASS
  float a=mix(.42,.05,uSeat), F=(.05+.75*fr)*mix(1.,.35,uSeat); vec3 c=mix(vec3(.20,.22,.19),sky(normalize(vec3(r.x,max(r.y,.02),r.z))),smoothstep(-.08,.10,r.y))*F*mix(.35,1.,g.y); gl_FragColor=vec4(c,min(1.,a+F));
 #else
  vec4 t=texture(tex,vec3(vU,min(vT,31.))); if(vT>200.) t=vec4(1.); float alpha=t.a;
  #ifdef DECAL
   if(alpha<.03) discard;
  #endif
  vec3 c=vC.rgb*vC.rgb*pow(t.rgb,vec3(2.2)); float a=vL.x*vL.x*1.44, gl=vL.y, me=vC.a, in_=1.-step(.5,vL.z), amb=a*g.y, sun=max(dot(n,SUN),0.)*g.x*smoothstep(.10,.42,a), up=.5+.5*n.y, cab=uSeat*max(in_,step(d,2.));
  if(cab>0.){ c=mix(c,c*.86+vec3(.035,.033,.031),cab); a=max(a,.16); amb=mix(amb,(.22+.78*a)*mix(.62,1.,g.y)*(.5+.5*up+.35*abs(dot(n,v))),cab); }
  #if STYLE==0
   float lift=mix(1.,2.1,cab); vec3 l=amb*mix(mix(vec3(.80,.84,.86),vec3(.86,.98,1.14),up),vec3(1.03,1.,.965),cab)*1.15*lift+vec3(2.5,2.32,2.02)*sun; vec3 b=mix(vec3(.22,.24,.20)*(.35+.65*g.y),sky(r),smoothstep(-.10*(2.-gl),.12*(2.-gl),r.y)); float oc=clamp(a*1.5,0.,1.)*mix(.30,1.,g.y); vec3 F=mix(vec3(.04),c,me); F+=(1.-F)*fr*.8; c=c*(1.-me*.8)*l+b*F*oc*gl*gl*1.35; c=mix(sky(vec3(v.x,.03,v.z))*.9,c,exp(-max(d-30.,0.)/900.));
  #else
   c=mix(c,vec3(.55,.62,.62),me*.4); c=fin(c,(amb*1.6+sun*2.)*mix(1.,1.7,cab)+.05,clamp(up*.5+sun*.8,0.,1.),d,v,vP.xz+vP.y,0.); c+=gl*gl*smoothstep(.965,.985,dot(r,SUN))*g.x*.5;
  #endif
  gl_FragColor=vec4(c,1.);
 #endif
#endif
#if STYLE==0
 #include <tonemapping_fragment>
#endif
 #include <colorspace_fragment>
#ifdef DECAL
 gl_FragColor*=alpha;
#endif
 gl_FragColor*=uFade; }`;
const image = async (f, w, h) => { const b = await (await fetch('data_father/' + f)).blob(), i = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (!w) return i; const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };
const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

export async function loadCar({ home, walk, S, scene, goTo, beep = () => {}, renderer }) {
  const get = (f, k) => fetch('data_father/' + f).then(r => { if (!r.ok) throw Error(f); return r[k](); });
  const [J, bin, px, pic, wb, GJ, gb] = await Promise.all([get('car.json', 'json'), fetch('data_father/car.bin').then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), image('car.webp', 1), image('car_screen.webp'), get('walk.bin', 'arrayBuffer'), get('garden.json', 'json'), get('garden.bin', 'arrayBuffer')]);
  const W = walk.J, H = new Int16Array(wb, 0, W.nx * W.nz), B = new Uint8Array(wb.slice(W.nx * W.nz * 2)), cell = (x, z) => { const i = Math.floor((x - W.x0) / W.s), j = Math.floor((z - W.z0) / W.s); return i < 1 || j < 1 || i >= W.nx - 1 || j >= W.nz - 1 ? -1 : j * W.nx + i; }, spot = (x, z) => x > SPOT[0] && x < SPOT[1] && z > SPOT[2] && z < SPOT[3];
  { const [o, [n]] = GJ.trees, T = new Float32Array(gb, o, n * 7); for (let k = 0; k < n; k++) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (Math.hypot(a, b) * W.s < .3) { const c = cell(T[k * 7] + a * W.s, T[k * 7 + 2] + b * W.s); if (c >= 0) B[c] = 1; } }
  const bad = (x, z) => { if (spot(x, z)) return false; const k = cell(x, z); return k < 0 || B[k] > 0 || H[k] === -32768 || HOUSE(x, z); }, ground = (x, z) => { if (spot(x, z)) return -.02; const k = cell(x, z); return k < 0 || H[k] === -32768 ? null : H[k] / 1000; };
  const edge = [], HW = .99, F0 = -3.9, F1 = 1.05; for (let i = 0; i <= 14; i++) { const x = -HW + i * HW / 7; edge.push([x, F0], [x, F1]); } for (let i = 1; i < 34; i++) { const z = F0 + i * (F1 - F0) / 34; edge.push([-HW, z], [HW, z]); }
  const feet = [[-.8, -J.base], [.8, -J.base], [-.8, 0], [.8, 0]], place = (p, a, b) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + a * c + b * s, p.z - a * s + b * c]; };
  const stand = p => { const h = feet.map(f => ground(...place(p, ...f))); return h.includes(null) ? null : h; };
  const hits = (p, was) => { const h = stand(p); if (!h) return 99; let n = 0; for (let i = 0; i < 4; i++) if (was && Math.abs(h[i] - was[i]) > .13) n += 9; const f = (h[0] + h[1]) / 2, r = (h[2] + h[3]) / 2, t = (h[1] + h[3] - h[0] - h[2]) / 3.2; if (Math.abs(f - r) / J.base > .46 || Math.abs(t) > .3) n += 9; for (const [a, b] of edge) { const [x, z] = place(p, a, b); if (bad(x, z)) { n++; continue; } const y = ground(x, z) - (r + (f - r) * -b / J.base + t * a); const end = b < -J.base - .3 || b > .3; if (y > (end ? .38 : .2) || y < (end ? -.6 : -.3)) n++; } return n; };
  const along = (p, d, k) => { const a = p.yaw + d * k / 2; return { x: p.x - Math.sin(a) * d, z: p.z - Math.cos(a) * d, yaw: p.yaw + d * k }; };
  const lay = J.layers, tex = new THREE.DataArrayTexture(new Uint8Array(px.buffer), 512, 512, lay); Object.assign(tex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  const shot = new THREE.Texture(pic); Object.assign(shot, { flipY: false, anisotropy: 4, needsUpdate: true }); const nc = document.createElement('canvas'); nc.width = 128; nc.height = 64; const nx = nc.getContext('2d'), num = new THREE.CanvasTexture(nc); num.flipY = true; let shown = -1;
  const digits = k => { if (k === shown) return; shown = k; nx.fillStyle = '#000'; nx.fillRect(0, 0, 128, 64); nx.fillStyle = '#fff'; nx.font = '600 58px system-ui,sans-serif'; nx.textAlign = 'center'; nx.textBaseline = 'middle'; nx.fillText(k, 64, 34); num.needsUpdate = true; };
  const L = J.light, gt = new THREE.DataTexture(new Uint8Array(bin, L.at, L.nx * L.nz * 2), L.nx, L.nz, THREE.RGFormat); gt.minFilter = gt.magFilter = THREE.LinearFilter; gt.unpackAlignment = 1; gt.needsUpdate = true;
  const U = { uFade: home.U.uFade, uK: { value: J.k }, tex: { value: tex }, grid: { value: gt }, pic: { value: shot }, num: { value: num }, uG: { value: new THREE.Vector4(W.x0, W.z0, L.nx * L.s, L.nz * L.s) }, uSeat: { value: 0 } }, mats = [];
  const group = new THREE.Group(), body = new THREE.Group(); group.name = 'car'; group.add(body); group.matrixAutoUpdate = body.matrixAutoUpdate = false;
  const material = (kind, uM) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: { STYLE: 0, ...(kind === 'solid' ? {} : { [kind.toUpperCase()]: '' }) }, uniforms: { ...U, uM }, side: THREE.DoubleSide, ...(kind === 'glass' ? over : kind === 'decal' ? { ...over, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 } : { blending: THREE.NoBlending }) }); mats.push(m); return m; };
  const geos = J.parts.map(p => { const g = new THREE.BufferGeometry(), n = p.n, b = new Uint8Array(bin, p.at, n * 28), take = (o, s) => { const a = new Uint8Array(n * s); for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) a[i * s + k] = b[i * 28 + o + k]; return a.buffer; }; const at = (k, A, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(A, s, norm)); at('position', new Int16Array(take(0, 8)), 4, true); at('nn', new Int8Array(take(8, 4)), 4, true); at('cc', new Uint8Array(take(12, 4)), 4, true); at('ll', new Uint8Array(take(16, 4)), 4, true); at('uu', new Float32Array(take(20, 8)), 2); g.setIndex(new THREE.BufferAttribute(p.wide ? new Uint32Array(bin.slice(p.idx, p.idx + p.tris * 12)) : new Uint16Array(bin.slice(p.idx, p.idx + p.tris * 6)), 1)); g.boundingSphere = new THREE.Sphere(V(0, .7, -1.42), 2.95); return g; });
  const parts = [], movers = []; const put = (set, uM, m) => J.parts.forEach((p, i) => { if (p.set !== set) return; const o = new THREE.Mesh(geos[i], material(p.kind, uM)); o.matrixAutoUpdate = false; if (m) o.matrix = m; o.renderOrder = p.kind === 'glass' ? 4 : p.kind === 'decal' ? 1.5 : 1; o.userData = { name: 'car', set, kind: p.kind }; body.add(o); parts.push(o); });
  const uBody = { value: M4() }; for (const s of ['far', 'both', 'in', 'lo']) put(s, uBody); const mover = set => { const o = { m: M4(), u: { value: M4() } }; movers.push(o); put(set, o.u, o.m); return o; }, wheel = mover('steer'), HUB = V(...J.hub), AX = V(0, .202, .979).normalize(), CL = V(-.81, J.r, -J.base), wheels = [[-.81, -J.base], [.817, -J.base], [-.81, 0], [.817, 0]].map(([x, z]) => Object.assign(mover('wheel'), { x, z, back: M4().makeTranslation(-CL.x, -CL.y, -CL.z).premultiply(M4().makeRotationY(x > 0 ? PI : 0)) }));
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(3, 6).rotateX(-PI / 2).translate(0, .014, -1.42), new THREE.ShaderMaterial({ uniforms: { uFade: U.uFade }, vertexShader: 'varying vec2 q; void main(){ q=(uv-.5)*vec2(3.,6.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform float uFade; void main(){ vec2 a=abs(q)-vec2(.62,2.05); float d=length(max(a,0.))+min(max(a.x,a.y),0.); gl_FragColor=vec4(0.,0.,0.,.72*(1.-smoothstep(-.25,.72,d))*uFade); }', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); blob.matrixAutoUpdate = false; blob.renderOrder = 2.5; body.add(blob);
  const uV = { value: 0 }, ring = new THREE.Mesh(new THREE.PlaneGeometry(12, 12, 1, 1).translate(0, 0, -1), new THREE.ShaderMaterial({ uniforms: { uV }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform float uV; void main(){ gl_FragColor=vec4(0.,0.,0.,uV*smoothstep(28.,46.,degrees(atan(length(q))))); }', transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); ring.frustumCulled = false; ring.renderOrder = 99; ring.visible = false; scene.add(ring);

  const D = { ...PARK, y: 0, pitch: 0, roll: 0, v: 0, a: 0, steer: 0, far: 0, stop: false, rate: 0 }, M = M4(), seat = M4(), mine = M4(), EYE = V(...J.eye); let wait = 0, leaving = 0, hot = false, armed = [false, false];
  const settle = k => { const h = stand(D); if (!h) return; const f = (h[0] + h[1]) / 2, r = (h[2] + h[3]) / 2, t = (h[1] + h[3] - h[0] - h[2]) / 3.2; D.y += (r - D.y) * k; D.pitch += (Math.atan((f - r) / J.base) - D.pitch) * k; D.roll += (Math.atan(t) - D.roll) * k; };
  const pose = () => { M.makeRotationFromEuler(new THREE.Euler(D.pitch, D.yaw, D.roll, 'YXZ')).setPosition(D.x, D.y, D.z); body.matrix.copy(M); body.matrixWorldNeedsUpdate = true; uBody.value.copy(M); wheel.m.makeTranslation(-HUB.x, -HUB.y, -HUB.z).premultiply(M4().makeRotationAxis(AX, D.steer * 4.6)).premultiply(M4().makeTranslation(HUB.x, HUB.y, HUB.z)); for (const w of wheels) w.m.copy(w.back).premultiply(M4().makeRotationX(-D.far / J.r)).premultiply(M4().makeRotationY(w.z ? D.steer : 0)).premultiply(M4().makeTranslation(w.x, J.r, w.z)); for (const w of movers) w.u.value.multiplyMatrices(M, w.m); };
  const block = on => { for (let i = 0; i < 5; i++) { const [x, z] = place(D, 0, .15 - i * .8); walk.extras.set('car' + i, on ? { x, z, r: .98 } : null); } };
  function drive(dt, go, stop, turn) {
    let want = go * TOP, slow = 3.2; if (stop > .05) { if (D.v > .12) { want = 0; slow = 1.2 + 2.6 * stop; wait = .35; } else if ((wait -= dt) <= 0) want = -BACK * stop; else want = 0; } else { wait = 0; if (go < .05) { want = 0; slow = D.v > 0 ? 1.1 : 1.8; } }
    const max = Math.min(.58, Math.atan(.45 * J.base / Math.max(.3, Math.abs(D.v)))), to = -turn * max; D.steer += clamp(to - D.steer, -1 * dt, 1 * dt); const k = Math.tan(D.steer) / J.base;
    const s = Math.sign(D.v || want), was = stand(D), now = hits(D); let free = 99; D.stop = false; if (s && was) { const long = D.v * D.v / 3 + 1.1; let h = was; for (let d = .12; d <= long + .12; d += .12) { const q = along(D, d * s, k), hh = stand(q); if (hits(q, h) > now) { let a = d - .12, b = d; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (hits(along(D, m * s, k), h) > now) b = m; else a = m; } free = a; break; } h = hh; } if (free < 99) { const go = Math.max(0, free - .1), top = go < .02 ? 0 : Math.min(Math.sqrt(3 * go), go * 1.6 + .04); if (Math.abs(want) > top) { D.stop = free < .16; want = s * top; slow = Math.max(slow, 2.8); } } }
    const aim = clamp((want - D.v) * (free < 99 ? 5 : 2.6), D.v < 0 || want < 0 ? -1.5 : -slow, D.v < 0 ? slow : 1.5); D.a += clamp(aim - D.a, -9 * dt, 9 * dt); let v = D.v + D.a * dt; if (want === 0 && (Math.sign(v) !== Math.sign(D.v) || Math.abs(v) < .015)) { v = 0; D.a = 0; }
    if (free < 99) { const top = Math.sqrt(6.4 * Math.max(0, free - .03)); if (Math.abs(v) > top && v * s > 0) { v = s * top; D.a = 0; } }
    const x = v * dt; if (x) { const q = along(D, x, k), n = hits(q, was); if (n && n > now) { v = 0; D.a = 0; } else { D.x = q.x; D.z = q.z; D.yaw = q.yaw; D.far += x; } } D.v = v; D.rate = v * k; settle(Math.min(1, dt * 9));
    uV.value += (clamp(Math.abs(D.rate) / .42, 0, 1) * .92 * clamp(Math.abs(D.v) / 1.2, 0, 1) - uV.value) * Math.min(1, dt * 4);
  }
  const boxes = [new THREE.Box3(V(-1, .15, -3.88), V(1, .98, 1.04)), new THREE.Box3(V(-.76, .9, -2.5), V(.76, 1.42, .8))], inv = M4(), r0 = new THREE.Ray(), hit = V();
  const ray = (o, d) => { inv.copy(M).invert(); r0.origin.copy(o).applyMatrix4(inv); r0.direction.copy(d).transformDirection(inv); let l = Infinity; for (const b of boxes) if (r0.intersectBox(b, hit)) l = Math.min(l, hit.distanceTo(r0.origin)); if (l > REACH) return null; for (let k = .1; k < l - .1; k += .1) { const x = o.x + d.x * k, z = o.z + d.z * k, c = cell(x, z); if (!spot(x, z) && c >= 0 && B[c] && o.y + d.y * k < (H[c] === -32768 ? 9 : H[c] / 1000 + 2.4)) return null; } return l; };
  const say = (t, s = 4) => { S.note = t; S.noteT = s; };
  const way = () => { block(true); for (const [a, b] of [[-1.55, -1.3], [1.55, -1.3], [-1.55, .1], [1.55, .1], [-1.55, -2.7], [1.55, -2.7], [0, 1.75], [0, -4.6]]) { const [x, z] = place(D, a, b), y = walk.floor(x, z); if (y !== null && !HOUSE(x, z) && !walk.hits(x, z) && Math.abs(y - D.y) < .5) return [x, z]; } return null; };
  const me = { group, D, on: null, ray, drive, hits, place, J, title: 'Porsche Taycan', text: ['Right trigger: go. Left trigger: brake, then back up.', 'Left stick: steer.', 'B: get out. A: sit straight again.'], near: false, uV, mats, parts, credit: J.credit,
    xr(c) {
      if (me.on && (me.on !== 'xr' || !S.J.equals(mine))) me.drop();       // someone else moved the person: a next place, a new session
      if (!me.on) {
        me.near = false; const K = M4().multiplyMatrices(S.J, S.inv); let sit = false; for (const h of c.hands) { h.car = null; if (c.busy || S.area === 'in' || !S.drawn) continue; const m = K.clone().multiply(h.ray); h.car = ray(V().setFromMatrixPosition(m), V(0, 0, -1).transformDirection(m)); if (h.car !== null) { me.near = true; if (h.pull) { h.pull = false; sit = true; if (h.i.handedness === 'left') S.leftUsed = true; } } }
        if (!sit) return false; goTo(c.head, c.headM, D.x, D.z, D.yaw); me.on = 'xr'; armed = [false, false]; block(false); me.seat(c.head, c.headM); say('Right trigger: go. Left trigger: brake. Left stick: steer. B: get out.', 9); beep(760);
      }
      const T = [0, 0]; for (const h of c.hands) { h.car = null; const k = h.i.handedness === 'right' ? 1 : 0, v = h.i.hand ? +!!h.down : h.i.gamepad?.buttons[0]?.value || +!!h.i.gamepad?.buttons[0]?.pressed; if (v < .05) armed[k] = true; T[k] = armed[k] ? v : 0; if (h.i.hand && h.pull && !k) c.b = true; }
      if (c.a) { me.seat(c.head, c.headM); beep(880); } if (c.b) leaving = 1; const calm = c.busy || S.lost || leaving;
      drive(c.dt, calm ? 0 : T[1], calm ? +(D.v > .12) : T[0], calm ? 0 : c.L[0]); if (D.stop !== hot) { hot = D.stop; if (hot) say('Something is in the way. Steer, or back up.', 2.5); }
      if (leaving && Math.abs(D.v) < .1) { leaving = 0; D.v = D.a = 0; const w = way(); if (w) { me.drop(); goTo(c.head, c.headM, ...w, D.yaw); beep(440); return true; } block(false); say('No room to get out here. Drive on a little.', 4); }
      pose(); S.J.multiplyMatrices(M, seat); mine.copy(S.J); return true;
    },
    seat(head, headM) { const h = head.clone().applyMatrix4(S.inv), f = V(0, 0, -1).transformDirection(M4().multiplyMatrices(S.inv, headM)), y = Math.atan2(-f.x, -f.z); seat.makeTranslation(-h.x, -h.y, -h.z).premultiply(M4().makeRotationY(-y)).premultiply(M4().makeTranslation(EYE.x, EYE.y, EYE.z)); S.from.copy(head); S.vis = 0; },
    point(hands) { for (const h of hands) if (h.at && h.car != null && !(h.at.len < h.car)) { h.at.len = h.car; h.at.hot = h.at.dot = true; } },
    drop() { me.on = null; leaving = 0; D.v = D.a = D.rate = 0; uV.value = 0; hot = false; block(true); bar.hidden = true; },
    flat(dt, keys, F, cam) {
      if (me.on && (me.on !== 'flat' || F.x !== me.fx || F.z !== me.fz)) me.drop(); if (!me.on) return false;
      const k = (...c) => c.some(c => keys.has(c)) ? 1 : 0, sy = F.stick[1], calm = leaving, go = Math.max(k('KeyW', 'ArrowUp'), sy < -.15 ? -sy : 0), st = Math.max(k('KeyS', 'ArrowDown'), sy > .15 ? sy : 0); drive(dt, calm ? 0 : go, calm ? +(D.v > .12) : st, calm ? 0 : clamp(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + F.stick[0], -1, 1)); note.textContent = D.stop ? 'Something is in the way. Steer, or back up.' : 'W or up: go. S or down: brake, then back up. A and D: steer. E: get out.';
      if (leaving && Math.abs(D.v) < .1) { leaving = 0; D.v = D.a = 0; const w = way(); if (w) { me.drop(); [F.x, F.z] = w; F.y = walk.floor(...w) ?? 0; F.yaw += D.yaw; F.pitch = 0; pose(); return false; } block(false); note.textContent = 'No room to get out here. Drive on a little.'; }
      pose(); F.yaw = clamp(F.yaw, -2.6, 2.6); cam.position.copy(EYE).applyMatrix4(M); cam.quaternion.setFromRotationMatrix(M).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(F.pitch, F.yaw, 0, 'YXZ'))); me.fx = F.x = cam.position.x; me.fz = F.z = cam.position.z; F.y = cam.position.y - 1.62; return true;
    },
    enterFlat(F) { me.on = 'flat'; me.fx = F.x; me.fz = F.z; F.yaw = 0; F.pitch = -.08; block(false); bar.hidden = false; },
    leave() { if (me.on) leaving = 1; },
    tick(dt, eye) {
      if (!me.on && D.a !== 0) D.a = 0; const sit = !!me.on, d = Math.hypot(eye.x - D.x + Math.sin(D.yaw) * 1.4, eye.z - D.z + Math.cos(D.yaw) * 1.4), near = sit || (S.area !== 'in' && d < (me.close ? 17 : 15)); me.close = near; U.uSeat.value = +sit; digits(Math.round(Math.abs(D.v) * 3.6)); ring.visible = me.on === 'xr' && uV.value > .01 && home.U.uFade.value > .5;
      for (const o of parts) { const { set, kind } = o.userData; o.visible = set === 'lo' ? !near : set === 'in' ? sit : set === 'far' ? near && !(sit && kind === 'decal') : near; }
      const k = home.style ? 2 : 0; for (const m of mats) if (m.defines.STYLE !== k) { m.defines.STYLE = k; m.needsUpdate = true; }
    } };
  const el = document.getElementById('flat'), bar = document.createElement('div'), note = document.createElement('span'), out = document.createElement('button'); bar.id = 'carbar'; bar.hidden = true; bar.style.cssText = 'position:absolute;left:50%;top:68px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;max-width:92%;padding:8px 10px 8px 16px;border-radius:12px;background:rgba(18,22,26,.78);color:#f2f4f5;font:15px system-ui,sans-serif'; out.textContent = 'Get out'; out.type = 'button'; bar.append(note, out); const st = document.createElement('style'); st.textContent = '#carbar[hidden]{display:none!important}#carbar button{flex:none;padding:7px 14px;border:0;border-radius:8px;background:#f2f4f5;color:#14181b;font:600 15px system-ui,sans-serif;cursor:pointer}'; el?.append(st, bar); out.onclick = () => { me.leave(); el.focus({ preventScroll: true }); };
  const rc = new THREE.Raycaster(), look = (e, app) => { const q = el.getBoundingClientRect(); rc.setFromCamera(new THREE.Vector2((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2), app.cam); return ray(rc.ray.origin, rc.ray.direction); }, can = app => app?.flat?.F.on && !me.on && S.area !== 'in' && !app.grab?.on; let down = null;
  addEventListener('pointerdown', e => { down = e.target === renderer.domElement ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; }, true);
  addEventListener('pointerup', e => { const p = down, app = window.app; down = null; if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 7 && can(app) && look(e, app) !== null) { me.enterFlat(app.flat.F); renderer.domElement.style.cursor = ''; } });
  addEventListener('pointermove', e => { const app = window.app; if (e.pointerType === 'mouse' && !e.buttons && e.target === renderer.domElement && can(app) && look(e, app) !== null) renderer.domElement.style.cursor = 'pointer'; });
  addEventListener('keydown', e => { if (me.on !== 'flat' || !window.app?.flat?.F.on) return; if (e.code === 'KeyE' || e.code === 'Escape') { me.leave(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  settle(1); pose(); block(true); digits(0); return me;
}
