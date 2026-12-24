import { See, runs } from './see.js';
import * as THREE from 'three';
import { loadGarden, soft } from './father-garden.js';
import { makeRoof } from './roof.js';
const K = 8, D = 'data_father/', RUG = { a: ['in'], m: 1, g: 'near_g_cloth.webp', gm: .5, gs: 1.6 };
export const STYLES = [{ id: 'real', n: 'Real', k: 0 }, { id: 'story', n: 'Storybook', k: 2 }];   // k = STYLE in the shaders; 1 and 3 (comic, ink) are no longer offered (2026-12-23)
const VS = `attribute vec2 luv; attribute vec4 col, litA, nor; centroid varying vec4 vN; varying vec3 vP, vE; centroid varying vec3 vA; varying vec2 vU; centroid varying vec2 vL; centroid varying vec4 vC;
void main(){ vP=position; vec4 m=modelViewMatrix*vec4(position,1.); vE=-(transpose(mat3(modelViewMatrix))*modelViewMatrix[3].xyz); vU=uv; vL=luv; vC=col; vA=litA.rgb; vN=nor; gl_Position=projectionMatrix*m;
  float lv=floor((col.a>.5?1.-col.a:col.a)*23.2+.5); gl_Position.z+=lv*(.0001+gl_Position.w*2e-7); }`;       // faces in one plane: tools/apart.py says which one is behind, no shape moves. A level is 1 mm at 1 m, 1 cm at 10 m. Only a constant and w may be used here: anything curved (1/w) goes wrong by centimetres across big triangles that pass the viewer
const SKYF = `float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y); }
float cloud(vec3 d){ vec2 p=d.xz/(max(d.y,0.)+.22)*1.5; return (ns(p)*.6+ns(p*2.3+7.)*.28+ns(p*5.1+3.)*.12)*smoothstep(.0,.1,d.y); }
vec3 sky(vec3 d){ float h=max(d.y,0.);
#if STYLE==0
 vec3 c=mix(vec3(.80,.88,.95),vec3(.22,.45,.80),pow(h,.55)); float s=max(dot(d,normalize(vec3(-.426,.669,.609))),0.); return c+vec3(1.,.92,.78)*(pow(s,900.)*6.+pow(s,12.)*.12);
#elif STYLE==1
 return mix(vec3(.72,.86,.90),vec3(.10,.36,.66),pow(h,.6));
#elif STYLE==2
 return mix(vec3(.93,.87,.74),vec3(.40,.62,.74),pow(h,.6));
#else
 return vec3(.90,.87,.80);
#endif
}`;
const OUT = `
#if STYLE==0
 #include <tonemapping_fragment>
#endif
 #include <colorspace_fragment>`;
const FS = `centroid varying vec4 vN; varying vec3 vP,vE; centroid varying vec3 vA; varying vec2 vU; centroid varying vec2 vL; centroid varying vec4 vC; uniform float uIn; uniform float uFade,uPlain; ${SKYF}
#ifdef TEX
uniform sampler2D map;
#endif
#ifdef LM
uniform sampler2D lmA;
#endif
#ifdef ROOM
uniform sampler2D rA,rB; uniform vec3 bA,bB,bE;
#endif
#ifdef ITEM
uniform float uGlow; uniform vec3 uTint;
#endif
#if defined(NEAR) && STYLE==0
#define FINE
uniform sampler2D nMap,gMap; uniform vec4 uNr;   // how much of it is in, metres per picture, metres per grain, strength of the grain
#endif
#ifdef SOFA
float fold(vec3 p){ return ns(p.xz+p.y*vec2(.7,.4))*.6+ns(p.zy*1.7+p.x*vec2(.5,.9)+9.)*.4; }
#endif
void main(){ vec3 c=vC.rgb*vC.rgb;
#ifdef TEX
 vec4 t=texture2D(map,vU);
 #if STYLE>0
  t.rgb=texture2D(map,vU,3.5).rgb;
 #endif
 #ifdef CUT
  float cov=clamp((t.a-.5)/max(fwidth(t.a),1e-4)+.5,0.,1.); if(cov<=.05) discard;
 #endif
 c*=t.rgb;
#endif
#ifdef ITEM
 c=min(c*uTint,vec3(.9));
#endif
#ifdef RUG
 { vec2 g=vP.xz; float a=ns(g*3.)*.6+ns(g*17.)*.4, f=1.-smoothstep(1.5,5.,length(vP-vE)); c*=.80+.26*a+f*.13*(sin(g.y*520.)*.6+sin(g.x*260.+ns(g*40.)*3.)*.4); }
#endif
#if GROUND==1
 { vec2 g=vP.xz; float a=ns(g*.22)*.5+ns(g*1.3)*.3+ns(g*6.)*.2; c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.8)*mix(vec3(.30,.50,.34),vec3(.70,.86,.56),smoothstep(.2,.85,a)); }
#elif GROUND==2
 { vec2 g=vP.xz; float a=ns(g*.021)*.5+ns(g*.09)*.3+ns(g*.5)*.2, b=dot(c,vec3(.3,.55,.15)); c=mix(vec3(.055,.095,.030),vec3(.23,.26,.105),smoothstep(.3,.72,a))*(.7+1.6*b); }
#endif
#ifdef LM
 vec3 a=texture2D(lmA,vL).rgb; a*=a; vec3 l=a*a*${K}.; if(vC.a>.5) l=vec3(1.3);
#else
 vec3 l=vA*vA*${K}.;
#endif
 vec3 v=vP-vE; float d=length(v); v/=d; vec3 n=normalize(vN.xyz+vec3(0.,1e-5,0.)); l*=1.+uIn*.75; float lum=dot(l,vec3(.3,.55,.15)), hol=1., shine=1.; // eyes get used to the room
#ifdef FINE
 { // relief and grain: only close by, and only while the light says something about direction
  #ifdef TEX
  vec2 m=vU*uNr.y;
  #else
  vec3 am=abs(n); vec2 m=am.y>.7?vP.xz:am.x>am.z?vP.zy:vP.xy;
  #endif
  vec3 p1=dFdx(vP),p2=dFdy(vP); vec2 m1=dFdx(m),m2=dFdy(m); float w=uNr.x*(1.-smoothstep(5.,14.,d));
  if(w>.01){ vec3 r=textureGrad(nMap,m/uNr.y,m1/uNr.y,m2/uNr.y).rgb, g=textureGrad(gMap,m/uNr.z,m1/uNr.z,m2/uNr.z).rgb; float gw=uNr.w*(1.-smoothstep(2.5,8.,d)); vec2 s=((r.rg-.5)*2.+(g.rg-.5)*2.*gw)*w;
   vec3 a=cross(p2,n), b=cross(n,p1), T=a*m1.x+b*m2.x, B=a*m1.y+b*m2.y; float k=sign(dot(p1,a))*inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20)); vec3 n2=normalize(n+k*(T*s.x+B*s.y));
   vec3 L=normalize(mix(vec3(.25,.9,.2),vec3(-.426,.669,.609),smoothstep(.9,2.,lum))); hol=clamp((.45+max(dot(n2,L),0.))/(.45+max(dot(n,L),0.)),.45,1.6)*mix(1.,.55+.9*r.b,w); c*=1.+(g.b-.5)*1.1*gw*w; shine=1.+(g.b-.5)*.8*gw*w; n=n2; }
 }
#endif
#ifdef SOFA
 { // soft folds in the cushions, lit from the windows
  float w=1.-smoothstep(3.,7.,d); if(w>.01){ vec3 q=vP*6.5; const vec2 e=vec2(.12,0.); float f0=fold(q); vec3 g=vec3(fold(q+e.xyy),fold(q+e.yxy),fold(q+e.yyx))-f0; g-=n*dot(g,n); vec3 n2=normalize(n-g*.95*w), L=vec3(-.36,.58,.73); hol*=clamp((.6+dot(n2,L))/(.6+max(dot(n,L),-.2)),.72,1.25); n=n2; } }
#endif
 c=mix(c,vec3(.62),uPlain); l*=hol; float nv=abs(dot(n,v));
#if STYLE==0
 #ifdef ROOM
 { // shiny things show the room itself: the ray is followed to the walls of the room, then looked up in the all-around picture
  float gl=clamp(vN.w*shine,0.,1.), q=pow(1.-nv,5.); vec3 r=reflect(v,n), p=clamp(vP,bA+.01,bB-.01), t=max((bA-p)/r,(bB-p)/r), h=normalize(p+r*min(t.x,min(t.y,t.z))-bE); vec2 e=vec2(.5+atan(h.x,-h.z)*.1591549,.5-asin(clamp(h.y,-1.,1.))*.3183099);
  vec3 s=textureLod(rB,e,0.).rgb; float sh=smoothstep(.5,.85,gl); if(sh>0.) s=mix(s,textureLod(rA,e,0.).rgb,sh); s*=s; s=s*s*8.;
  #ifdef CLOTH
  c=c*l*(1.+.22*pow(1.-nv,2.5));
  #else
  c=c*l*(1.-.04)+s*(.04+.80*q*gl)*(.35+.65*gl)*smoothstep(0.,.30,lum);
  #endif
 }
 #else
 float gl=max(vN.w,0.), fr=(.03+.55*gl*pow(1.-nv,5.))*gl; c=c*l+sky(reflect(v,n))*min(lum,1.)*fr;
 #endif
 c=mix(sky(vec3(v.x,.03,v.z))*.9,c,exp(-max(d-30.,0.)/900.));
#else
 vec3 an=abs(n); vec2 q=an.y>.7?vP.xz:an.x>an.z?vP.zy:vP.xy; float px=d*.0008/max(nv,.12);
 float rim=1.-smoothstep(.8,2.2,nv/max(fwidth(nv),1e-5)); rim*=1.-smoothstep(6.,25.,d);
 float g=dot(c,vec3(.3,.55,.15)), x=1.-exp(-lum*1.5);
 #if STYLE==1
  float k=x*4., f=fract(k), s=(floor(k)+smoothstep(.36,.64,f))/4.; vec3 tone=mix(vec3(.17,.20,.36),vec3(1.10,1.05,.95),s);
  c=pow(max(mix(vec3(g),c,1.22),0.),vec3(.80))*tone*1.10;
  vec2 h=mat2(.8,-.6,.6,.8)*q/.022; float r=length(fract(h)-.5), aw=fwidth(r)+.02, dot1=1.-smoothstep(-aw,aw,r-.40*(1.-smoothstep(.10,.55,x))); c*=1.-.30*dot1*(1.-smoothstep(.002,.006,px))*step(x,.55); c=mix(c,vec3(.012,.010,.016),rim);
 #elif STYLE==2
  float w=ns(q*1.7)*.6+ns(q*6.)*.4, gr=ns(q*140.)*(1.-smoothstep(.001,.004,px)); float s=x+(w-.5)*.16; vec3 tone=mix(vec3(.34,.33,.46),vec3(1.05,1.,.90),smoothstep(.05,.95,s));
  c=pow(max(mix(vec3(g),c,1.45),0.),vec3(.78))*tone*1.06; c=mix(c,vec3(.96,.88,.72),.05+.09*w)*(1.02-.10*gr); c=mix(c,vec3(.10,.05,.03),rim*.7);
 #else
  float y=x*mix(.62,1.,smoothstep(.0,.35,g)); vec2 h=mat2(.707,-.707,.707,.707)*q; float vis=1.-smoothstep(.002,.007,px), wob=ns(q*9.)*.35;
  float l1=abs(fract(h.x/.016+wob)-.5), l2=abs(fract(h.y/.016+wob)-.5), a1=fwidth(h.x/.016)+.03, t1=.30*(1.-smoothstep(.20,.62,y)), t2=.30*(1.-smoothstep(.05,.34,y));
  float in1=(1.-smoothstep(t1-a1,t1+a1,l1))*step(.01,t1), in2=(1.-smoothstep(t2-a1,t2+a1,l2))*step(.01,t2); float kk=mix((t1+t2)*1.3,max(in1,in2),vis);
  c=mix(vec3(.90,.87,.80),c/max(g,.05)*.55,.16)*(1.-.80*kk); c=mix(c,vec3(.02),rim);
 #endif
 c=mix(sky(vec3(v.x,.03,v.z)),c,exp(-max(d-30.,0.)/500.));
#endif
#ifdef ITEM
 c=mix(c,vec3(1.,.72,.25),uGlow*(.16+.75*pow(1.-nv,2.)));
#endif
 gl_FragColor=vec4(c,1.);
 ${OUT}
 gl_FragColor*=uFade; }`;
const INKV = `attribute vec3 p1,p2; varying float vD; void main(){ vec3 e=-(transpose(mat3(modelViewMatrix))*modelViewMatrix[3].xyz), a=mix(p1,p2,position.x), w=a-e, L=p2-p1; float d=length(w), n=length(L); vec3 s=normalize(cross(L,w)+1e-6);
 float k=(STYLE==1?.0011:.0007)*max(d,.35); k=min(k,STYLE==1?.012:.007)*smoothstep(.006,.016,n/max(d,.3)); a+=s*position.y*k+L/n*(position.x*2.-1.)*k*.7; a-=w*(.0025+.0012/max(d,.3)); vD=d; gl_Position=k>1e-6?projectionMatrix*modelViewMatrix*vec4(a,1.):vec4(2.,2.,2.,1.); }`;
const INKF = `varying float vD; uniform float uFade; ${SKYF} void main(){ vec3 c=STYLE==2?vec3(.13,.07,.045):vec3(.012,.010,.016); c=mix(sky(vec3(1.,.03,0.)),c,exp(-max(vD-15.,0.)/90.)); gl_FragColor=vec4(c,1.);
 ${OUT}
 gl_FragColor*=uFade; }`;
const GLASS = `varying vec3 vP,vE; uniform float uFade; void main(){ gl_FragColor=vec4(.80,.88,.90,1.)*.09*uFade; }`;
const WATER = `varying vec3 vP,vE; uniform float uFade,uTime; ${SKYF}
void main(){ vec3 v=normalize(vP-vE); vec2 p=vP.xz; float t=uTime; vec2 g=vec2(cos(p.x*5.1+p.y*2.3+t*1.3)+.6*cos(p.x*9.7-p.y*6.1-t*1.9),cos(p.y*5.7-p.x*1.9+t*1.1)+.6*cos(p.y*11.3+p.x*4.7+t*2.1))*.022; vec3 n=normalize(vec3(g.x,1.,g.y)); float f=.03+.97*pow(1.-max(dot(-v,n),0.),5.); vec3 r=reflect(v,n); r.y=abs(r.y);
 vec3 c=mix(vec3(.05,.42,.50)*1.6,sky(r),f);
#if STYLE==1
 c=mix(vec3(.02,.40,.52),vec3(.80,.95,.95),step(.026,abs(g.x+g.y)*step(.0,g.x)+f*.02));
#elif STYLE==2
 c=mix(vec3(.22,.52,.56),sky(r),f*.8+.1);
#elif STYLE==3
 c=mix(vec3(.55,.70,.72),vec3(.90,.87,.80),smoothstep(.012,.03,abs(g.x)));
#endif
 gl_FragColor=vec4(c,1.);
 ${OUT}
 float a=(.45+.55*f)*uFade; gl_FragColor=vec4(gl_FragColor.rgb*a,a); }`;
const SKY = `varying vec3 vD; uniform float uFade; ${SKYF} void main(){ vec3 d=normalize(vD), c=sky(d);
#if STYLE==1
 float k=cloud(d); c=mix(c,vec3(.74,.86,.92),smoothstep(.50,.515,k)); c=mix(c,vec3(1.),smoothstep(.56,.575,k));
#elif STYLE==2
 c=mix(c,vec3(.97,.93,.85),smoothstep(.40,.72,cloud(d))*.85)*(.97+.05*ns(d.xz*90.+d.y*70.));
#elif STYLE==3
 float k=cloud(d); c*=1.-.45*(smoothstep(.535,.545,k)-smoothstep(.553,.563,k));
#endif
 gl_FragColor=vec4(c,1.);
 ${OUT}
 gl_FragColor*=uFade; }`;
const SKYV = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z=p.w*.99999; }`;
const tl = new THREE.TextureLoader();
async function again(f, n = 3) { for (let i = 1; ; i++) try { return await f(i); } catch (e) { if (i >= n) throw Error('a file did not arrive'); await new Promise(r => setTimeout(r, 400 * i)); } }
const get = (u, how) => again(async () => { const r = await fetch(D + u); if (!r.ok) throw Error(r.status); return r[how](); });
async function house(name) {
  const J = await get(name + '.json', 'json'); if (!J.small) return [J, await get(name + '.bin', 'arrayBuffer')]; /* a build is still running: the plain file */ const out = new ArrayBuffer(J.small.size); await unpack(name + '.small.bin', J.small.parts, out); return [J, out];
}
async function unpack(file, parts, out) {
  const raw = new Uint8Array(await again(async () => { const r = await fetch(D + file); if (!r.ok) throw Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })); let at = 0, t = performance.now();
  for (const [k, to, n, c, w, step, diff] of parts) {
    const m = n * c, O = k === 'f' ? new Float32Array(out, to, m) : k === 'b' ? new Uint8Array(out, to, m) : k[0] === 'h' ? new Uint16Array(out, to, m) : new Uint32Array(out, to, m), x = k[1] === 'x';
    for (let j = 0; j < c; j++) { let v = 0, top = 0; for (let i = 0, a = at + j * n; i < n; i++, a++) { let z = raw[a]; if (w > 1) z |= raw[a + m] << 8; if (w > 2) z |= raw[a + 2 * m] << 16; if (w > 3) z |= raw[a + 3 * m] << 24; const d = (z >>> 1) ^ -(z & 1); if (x) { v = top - d; if (v === top) top++; } else v = diff ? v + d : d; O[i * c + j] = step ? v * step : v; } }
    at += m * w; if (performance.now() - t > 40) { await new Promise(r => setTimeout(r)); t = performance.now(); }
  }
}
async function tex(f, srgb) { const t = await again(i => tl.loadAsync(D + f + (i > 1 ? `?again=${i}` : ''))); t.flipY = false; t.wrapS = t.wrapT = srgb ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; else t.generateMipmaps = false, t.minFilter = THREE.LinearFilter; t.anisotropy = srgb ? 8 : 1; return t; }
export async function loadFather(note = () => {}) {
  const U = { uFade: { value: 1 }, uPlain: { value: 0 }, uIn: { value: 0 }, uTime: { value: 0 }, lmA: { value: null } };
  const [[J, bin], near] = await Promise.all([house('scene'), get('near.json', 'json')]), FLAT = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); FLAT.needsUpdate = true; note('Loading surfaces');
  const T = {}; await Promise.all([...new Set(J.groups.map(g => g.tex).filter(Boolean))].map(async f => { T[f] = await tex(f, true); })); U.lmA.value = await tex('lmA.webp');
  const root = new THREE.Group(), parts = [], item = new THREE.Group(), GI = { uGlow: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } }; root.U = U; root.item = item; root.itemU = GI; root.add(item);
  const piece = (g, bin, own, gi = GI, into = item) => {
    const geo = new THREE.BufferGeometry(), n = g.verts, a = (A, o, c, norm) => new THREE.BufferAttribute(new A(bin, o, n * c), c, norm), lm = g.light === 'lm';
    geo.setAttribute('position', a(Float32Array, g.pos, 3)); if (g.tex) geo.setAttribute('uv', a(Float32Array, g.uv, 2)); if (lm) geo.setAttribute('luv', a(Uint16Array, g.luv, 2, true)); geo.setAttribute('col', a(Uint8Array, g.col, 4, true));
    if (!lm) geo.setAttribute('litA', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(bin, g.lit, n * 8), 8), 4, 0, true));
    geo.setAttribute('nor', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, g.lit, n * 8), 8), 4, 4, true));
    geo.setIndex(new THREE.BufferAttribute(g.wide ? new Uint32Array(bin, g.idx, g.tris * 3) : new Uint16Array(bin, g.idx, g.tris * 3), 1)); geo.computeBoundingSphere();
    const see = g.kind === 'glass' || g.kind === 'water', d = {}; if (g.tex) d.TEX = 1; if (lm) d.LM = 1; if (g.kind === 'masked') d.CUT = 1; if (g.state === 'item') d.ITEM = 1; const N = g.look === 'rug' ? RUG : !see && !g.ink && !g.nor && near[g.tex ? g.src : g.light !== 'lm' || own && g.lmap === 'things' ? '-' : '']; if (N || g.nor) d.NEAR = 1; if (own) { d.ROOM = 1; if (N && /cloth/.test(N.g)) d.CLOTH = 1; if (g.look === 'rug') d.RUG = 1; if (g.look === 'sofa' && d.CLOTH) d.SOFA = 1; }
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: g.kind === 'glass' ? GLASS : g.kind === 'water' ? WATER : FS, defines: { ...(see ? {} : d), GROUND: /p65$/.test(g.src) ? 1 : /^p8[45]$/.test(g.src) ? 2 : 0, STYLE: 0 }, uniforms: { ...U, ...(own ? { lmA: { value: own[g.lmap] }, rA: { value: own.env }, rB: { value: own.soft }, bA: { value: own.lo }, bB: { value: own.hi }, bE: { value: own.eye } } : {}), ...(g.tex ? { map: { value: T[g.tex] } } : {}), ...(d.ITEM ? gi : {}), ...(g.nor ? { nMap: { value: T[g.nor] }, gMap: { value: FLAT }, uNr: { value: new THREE.Vector4(1, 1, 1, 0) } } : N ? { nMap: { value: FLAT }, gMap: { value: FLAT }, uNr: { value: new THREE.Vector4(0, N.m, N.gm || 1, N.gs || 0) } } : {}) }, side: THREE.DoubleSide });
    if (see) Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }); else m.blending = THREE.NoBlending; if (d.CUT) soft(m);
    const o = new THREE.Mesh(geo, m); o.renderOrder = g.kind === 'glass' ? 4 : g.kind === 'water' ? 3 : d.CUT ? 2.5 : 1; o.userData = g; o.full = geo.index; o.near = N || null; (d.ITEM ? into : root).add(o); return o;
  };
  const later = g => !!J.small?.more && /^hi\.(front|pool)$/.test(g.state); for (const g of J.groups) if (!later(g)) parts.push(piece(g, bin));
  const shade = (into, flat = false, low = null) => {
    const b = new THREE.Box3(); for (const o of into.children) if (!o.userData.ink) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox); } const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    if (flat) return b; const big = Math.max(s.x, s.z) > 1.1, w = big ? s.x + .7 : s.x * 1.9, d = big ? s.z + .7 : s.z * 1.9;   // a big piece: an even shadow under all of it, soft at the edge
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uFade; uniform vec2 uBox; void main(){ float r=length(vU), k=pow(1.-smoothstep(0.,1.,r),1.4); if(uBox.x>0.){ vec2 q=abs(vU)*uBox-(uBox-.62); k=1.-smoothstep(0.,1.,(length(max(q,0.))+min(max(q.x,q.y),0.))/.58); } gl_FragColor=vec4(0.,0.,0.,.52*k*uFade); }', uniforms: { uFade: U.uFade, uBox: { value: big ? new THREE.Vector2(w / 2, d / 2) : new THREE.Vector2() } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    m.position.set(c.x, (low ?? b.min.y) + .022, c.z); m.renderOrder = 2.5; m.userData = { state: 'shadow' }; into.add(m); return b;
  }; shade(item);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ vertexShader: SKYV, fragmentShader: SKY, defines: { STYLE: 0 }, uniforms: U, side: THREE.BackSide, blending: THREE.NoBlending, depthWrite: false })); sky.renderOrder = 2; sky.frustumCulled = false; root.add(sky);
  const quad = new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]);
  const lines = k => {
    const geo = new THREE.InstancedBufferGeometry(); let e = new Float32Array(bin, k.at, k.n * 6);
    if (k.r > 1000) {   // lines of the land and the neighbours: the ones that look longest from the house first, so indoors the small ones can stay out
      const L = new Float32Array(k.n); for (let i = 0, j = 0; i < k.n; i++, j += 6) L[i] = Math.hypot(e[j] - e[j + 3], e[j + 1] - e[j + 4], e[j + 2] - e[j + 5]) / Math.max(3, Math.hypot(e[j] - 9, e[j + 2] + 4));
      const q = new Float32Array(e.length); [...L.keys()].sort((m, n) => L[n] - L[m]).forEach((i, j) => q.set(e.subarray(i * 6, i * 6 + 6), j * 6)); e = q;
    }
    const b = new THREE.InstancedInterleavedBuffer(e, 6); geo.setAttribute('position', new THREE.BufferAttribute(quad, 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.setAttribute('p1', new THREE.InterleavedBufferAttribute(b, 3, 0)); geo.setAttribute('p2', new THREE.InterleavedBufferAttribute(b, 3, 3)); geo.instanceCount = k.n; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...k.c), k.r);
    const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: INKV, fragmentShader: INKF, defines: { STYLE: 2 }, uniforms: U, side: THREE.DoubleSide, blending: THREE.NoBlending })); o.renderOrder = 1; o.userData = { state: k.state, ink: true, some: k.r > 1000 ? k.n : 0 }; (k.state === 'item' ? item : root).add(o); parts.push(o); return o;
  }; for (const k of J.ink || []) if (!later(k)) lines(k);
  const garden = await loadGarden({ get, tex, U, SKYF, OUT }); root.add(garden); root.garden = garden; const roof = makeRoof({ U, SKYF, OUT }); root.add(roof); root.roof = roof;
  const all = [...parts, sky, ...garden.all, ...roof.all], made = new Map(all.map(o => [o, { [o.userData.ink ? 1 : 0]: o.material }])); root.style = 0; let where = 'in', ex = 5, ez = -2;
  root.setStyle = i => { root.style = i; for (const o of all) { if (o.userData.ink && !i) continue; const M = made.get(o); if (!M[i]) { const a = Object.values(M)[0], m = M[i] = a.clone(); m.uniforms = a.uniforms; m.defines = { ...a.defines, STYLE: STYLES[i].k }; } o.material = M[i]; } root.near(where); };
  root.near = (area, x = ex, z = ez, y = 1.6) => { where = area; ex = x; ez = z; roof.look(area !== 'in', x, y, z); garden.look(x, z, area || 'in'); for (const p of parts) { const [v, a] = p.userData.state.split('.'); if (p.userData.some) p.geometry.instanceCount = Math.round(p.userData.some * (area === 'in' ? .4 : .6)); p.visible = (!p.userData.ink || root.style > 0) && (!a || (v === 'hi') === (a === area && (a === 'in' || root.full))); }
    const R = J.living, L = root.living, k = L.now ? .25 : 0, inside = !!R && L.on && root.style === 0 && area === 'in' && x > R.lo[0] - k && x < R.hi[0] + k && z > R.lo[2] - k && z < R.hi[2] + k; if (inside && !L.job) L.job = bring(); L.now = inside && !!L.parts; U.uIn.value = L.now ? 1 : 0;
    if (L.parts) for (const p of L.parts) p.visible = L.now; L.place.visible = L.now;
    if (R) for (const p of parts) if (p.userData.keep) { const [s, n] = p.userData.keep; if (L.now) { p.visible = n > 0; p.geometry.setDrawRange(s * 3, n * 3); } else p.geometry.setDrawRange(0, Infinity); }
    if (see && root.style === 0) { root.pieces(); see.apply(where, L.now, x, y, z, list); } else if (see && see.key) see.apply('', false, x, y, z, list); };
  let see = null, list = null, had = -1; root.pieces = () => { const L = root.living.parts || [], n = parts.length + L.length * 1000; if (n === had) return list; had = n; const by = new Map(parts.filter(p => !p.userData.ink).map(p => [p.userData, p])), P = { solid: [], whole: [], house: J.groups, set: L.map(o => o.userData) }; let at = 0;
    for (const g of J.groups) if (g.state !== 'item') { const o = by.get(g); if (g.kind === 'opaque') { if (o) P.solid.push([o, at]); at += runs(g.tris); } else P.whole.push(o || null); } for (const o of L) { P.solid.push([o, at]); at += runs(o.userData.tris); } P.whole.push(...garden.all); return list = P; };
  const eyes = async () => { try { const r = await fetch(D + 'see.bin'); if (!r.ok) return; const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), s = new See(h, b.subarray(4 + n)), set = await get('living.json', 'json'); if (s.fits(J.groups, set.groups)) root.see = see = s; else console.warn('see.bin is older than the house: run see-bake.js'); } catch (e) { console.warn('drawing everything:', e.message); } }; eyes();
  root.living = { on: true, now: false, parts: null, job: null, items: {}, place: new THREE.Group(), lo: J.living?.lo, hi: J.living?.hi }; root.living.place.visible = false; root.add(root.living.place);
  const bring = async () => { try {
    const [[Q, b], ...P] = await Promise.all([house('living'), ...['room', 'things', 'env', 'soft'].map(n => tex(`living_${n}.webp`))]), v = a => new THREE.Vector3(...a), own = { room: P[0], things: P[1], env: P[2], soft: P[3], lo: v(J.living.lo), hi: v(J.living.hi), eye: v(J.living.eye) }; P[2].wrapS = P[3].wrapS = THREE.RepeatWrapping;
    const L = Q.groups.map(g => piece(g, b, own)); for (const o of L) if (o.near) users.push(user(o));
    for (const [id, G] of Object.entries(Q.pieces || {})) { const g = new THREE.Group(), u = { uGlow: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } }; g.matrixAutoUpdate = false; for (const k of G) { const o = piece(k, b, own, u, g); if (o.near) users.push(user(o)); } const B = shade(g, /^(rug|.light)$/.test(id), 0); root.living.place.add(g); root.living.items[id] = { g, u, size: B.getSize(new THREE.Vector3()), c: new THREE.Vector3((B.min.x + B.max.x) / 2, B.min.y, (B.min.z + B.max.z) / 2) }; }
    root.living.parts = L; want = ''; root.near(where);
  } catch (e) { root.living.job = null; root.living.on = false; console.warn('the living room set did not arrive', e.message); } };
  const files = {}; root.swap = async id => {
    const f = files[id] ||= (async () => { const r = await house('swap_' + id); await Promise.all([...new Set(r[0].groups.flatMap(g => [g.tex, g.nor]).filter(Boolean))].map(async n => { if (!T[n]) { const t = await tex(n, true); if (n.endsWith('_n.webp')) t.colorSpace = THREE.NoColorSpace; T[n] = t; } })); return r; })(); let r; try { r = await f; } catch (e) { delete files[id]; throw e; }
    const g = new THREE.Group(), u = { uGlow: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } }; g.matrixAutoUpdate = false; for (const k of r[0].groups) piece(k, r[1], null, u, g); const b = shade(g, /^(rug|hang)_/.test(id)); for (const o of g.children) if (o.userData.state === 'item') { all.push(o); made.set(o, { 0: o.material }); } root.setStyle(root.style); return { g, u, size: b.getSize(new THREE.Vector3()), c: new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2) };
  };
  root.doors = async () => { const [J, b] = await house('doors'), leaves = new Map(); for (const k of J.groups) { let g = leaves.get(k.leaf); if (!g) { g = new THREE.Group(); g.matrixAutoUpdate = false; g.userData.u = { uGlow: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } }; leaves.set(k.leaf, g); } const o = piece(k, b, null, g.userData.u, g); all.push(o); made.set(o, { 0: o.material }); } root.setStyle(root.style); return { J, leaves }; };
  const fine = new Map(), user = o => ({ u: o.material.uniforms, q: o.near, first: o.userData.tex ? T[o.userData.tex] : null }), users = parts.filter(o => o.near).map(user); let want = '', job = 0; root.fine = { on: true, get ready() { return job === 0; }, get count() { return [...fine.values()].filter(t => t.isTexture).length; } };
  const fineFor = async key => {
    want = key; const mine = ++fine.turn, L = key ? users.filter(k => k.q.a.includes(key)) : [], need = new Set(L.flatMap(k => [k.q.s, k.q.n, k.q.g].filter(Boolean)));
    for (const k of users) if (!L.includes(k)) { k.u.uNr.value.x = 0; k.u.nMap.value = k.u.gMap.value = FLAT; if (k.first) k.u.map.value = k.first; }
    for (const [f, t] of fine) if (!need.has(f)) { t.dispose?.(); fine.delete(f); }
    job++; try { for (const f of need) { if (!fine.has(f)) { const t = await tex(f, true); if (fine.turn !== mine) { t.dispose(); return; } if (f[5] !== 's') t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; fine.set(f, t); } for (const k of L) { if (k.q.s === f) k.u.map.value = fine.get(f); if (k.q.n === f) k.u.nMap.value = fine.get(f); if (k.q.g === f) k.u.gMap.value = fine.get(f); if ((!k.q.n || fine.has(k.q.n)) && (!k.q.g || fine.has(k.q.g))) k.on = mine; } } } catch (e) { console.warn('sharper surfaces did not arrive', e.message); } finally { job--; }
  }; fine.turn = 0;
  root.tick = dt => { const key = root.style === 0 && root.fine.on && where ? where : ''; if (key !== want) fineFor(key); for (const k of users) if (k.on === fine.turn && key && k.u.uNr.value.x < 1) k.u.uNr.value.x = Math.min(1, k.u.uNr.value.x + dt * 1.5); };
  root.full = !J.small?.more; root.more = async () => { if (root.full) return; try {
    await unpack('scene.more.bin', J.small?.more, bin); const L = []; for (const g of J.groups) if (later(g)) { const o = piece(g, bin); parts.push(o); L.push(o); if (o.near) users.push(user(o)); await new Promise(r => setTimeout(r)); } for (const k of J.ink || []) if (later(k)) L.push(lines(k));
    for (const o of L) { all.push(o); made.set(o, { [o.userData.ink ? 1 : 0]: o.material }); } root.full = true; want = null; root.setStyle(root.style);
  } catch (e) { console.warn('the near shapes outside did not arrive', e.message); } };
  root.near('in'); setTimeout(() => { root.ready = root.more(); }, 300); return root;
}
