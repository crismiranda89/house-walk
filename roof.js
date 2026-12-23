import * as THREE from 'three';
import { END, EYE } from './father-garden.js';
const V = (...a) => new THREE.Vector3(...a), SUN = V(-.426, .669, .609).normalize(), W = .225, E = .35, X0 = -1.5, X1 = 19.82, Z0 = -9.69, Z1 = 1.5, H0 = 2.81, H1 = 4.84, HALF = (Z1 - Z0) / 2, UP = (H1 - H0) / HALF;
const VSR = `attribute vec3 nor, at, ax, bx; attribute vec2 ao; attribute vec4 rnd; varying vec3 vW,vN,vP; varying vec2 vQ,vA; varying vec4 vR; varying vec3 vS;
void main(){ ${EYE} vec3 h=normalize(cross(ax,bx)); if(h.y<0.) h=-h; vec3 p=position; p.x+=rnd.w*p.y*.05; vec3 a=normalize(ax),b=normalize(bx); vP=at+ax*p.x+bx*p.y+h*p.z; vN=a*nor.x+b*nor.y+h*nor.z; vS=vec3(dot(SUN,a),dot(SUN,b),dot(SUN,h)); vQ=position.xy; vA=ao; vR=rnd; vW=vP-eye; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
const FSR = `varying vec3 vW,vN,vP; varying vec2 vQ,vA; varying vec4 vR; varying vec3 vS;
void main(){ float d=length(vW); vec3 v=vW/d, n=normalize(vN); if(vR.z<4.){ vec4 e=vec4(${Z1.toFixed(3)}-vP.z,vP.z-(${Z0.toFixed(3)}),${X1.toFixed(3)}-vP.x,vP.x-(${X0.toFixed(3)})); int f=int(vR.z+.5); float s=e[f], o=f<2?min(e.z,e.w):min(e.x,e.y); if(s>o+.03) discard; }
 float far=smoothstep(8.,45.,d), a=ns(vP.xz*vec2(31.,29.)+vR.x*50.), b=ns(vP.xz*170.), moss=ns(vP.xz*1.1+3.)*.6+ns(vP.xz*4.7)*.4, k=vR.x;
 vec3 c=mix(vec3(.33,.130,.066),vec3(.56,.270,.150),k); c=mix(c,vec3(.44,.32,.22),step(.86,vR.y)*.7); c*=mix(.80+.34*a,.97,far)*mix(.90+.2*b,1.,smoothstep(3.,14.,d)); c=mix(c,vec3(.085,.075,.055),smoothstep(.52,.80,moss)*(.30+.35*(1.-vA.x))); c=mix(c,vec3(.36,.35,.27),smoothstep(.72,.80,ns(vP.xz*23.))*smoothstep(.5,.7,moss)*.5*(1.-far));
 float cut=vS.y>0.?smoothstep(-.012,.012,(${E.toFixed(3)}-vQ.y)-.03*vS.y/max(vS.z,.1)):1.; if(vR.z>3.5) cut=1.; cut=mix(cut,.88,far);
 float sun=max(dot(n,SUN),0.)*cut*smoothstep(.10,.45,vA.x), sk=mix(vA.x,.72,far*.6)*(.55+.45*n.y);
#if STYLE==0
 vec3 l=3.02*sun*vec3(1.08,1.,.88)+sk*vec3(.80,.94,1.14)*1.05; c*=l; float fr=.05*pow(1.-abs(dot(n,v)),3.); c+=sky(reflect(v,n))*fr*sk; c=mix(sky(vec3(v.x,.03,v.z))*.9,c,exp(-max(d-30.,0.)/900.));
#else
 float e=(1.-smoothstep(.0,.05,vQ.y+.012))*(1.-smoothstep(14.,38.,d)); c=fin(c*1.15,1.1*sk+1.5*sun,clamp(.25+sun*1.0,0.,1.),d,v,(abs(n.y)>.7?vP.xz:vP.xy)*40.,e*.8);
#endif
 gl_FragColor=vec4(c,1.);`;
function tile() {
  const P = [], N = [], A = [], I = [], S = 10, prof = t => t < .56 ? [-.014 * Math.sin(t / .56 * Math.PI), .50 + .25 * Math.abs(t / .28 - 1)] : [.050 * Math.sin((t - .56) / .44 * Math.PI), .55 + .45 * Math.sin((t - .56) / .44 * Math.PI)], ts = [0, .14, .28, .42, .56, .612, .69, .78, .87, .948, 1.02];
  for (let i = 0; i <= S; i++) { const t = ts[i], [h, o] = prof(Math.min(t, 1)), e = .01, sl = (prof(Math.min(t + e, 1))[0] - prof(Math.max(t - e, 0))[0]) / (Math.min(t + e, 1) - Math.max(t - e, 0)) / W, n = V(-sl, 0, 1).normalize(), x = (t - .5) * W, low = .036, high = .012; for (const [y, z, m, q] of [[0, h + low, n, o], [E + .03, h + high, n, o * .72], [0, h + low, V(0, -1, .15).normalize(), o * .85], [.004, h + low - .024, V(0, -1, .1).normalize(), .12]]) { P.push(x, y, z); N.push(m.x, m.y, m.z); A.push(q, 0); } if (i < S) { const a = i * 4; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 2, a + 3, a + 6, a + 3, a + 7, a + 6); } }
  return { P, N, A, I };
}
function cap(L) {   // half-round piece for the ridges, wider at the end that lies over the next one
  const P = [], N = [], A = [], I = [], S = 9; for (let i = 0; i <= S; i++) { const w = -.18 + i / S * (Math.PI + .36), c = Math.cos(w), s = Math.sin(w), o = .35 + .65 * Math.max(0, s); for (const [y, r, n, q] of [[0, .128, V(c, 0, s), o], [L + .04, .112, V(c, 0, s), o * .85], [0, .128, V(0, -1, .1), o], [.003, .106, V(0, -1, 0), .15]]) { P.push(c * r, y, s * r); N.push(n.x, n.y, n.z); A.push(q, 0); } if (i < S) { const a = i * 4; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4, a + 2, a + 6, a + 3, a + 3, a + 6, a + 7); } }
  const k = P.length / 3; for (let i = 0; i <= S; i++) { const w = -.18 + i / S * (Math.PI + .36); P.push(Math.cos(w) * .108, .02, Math.sin(w) * .108); N.push(0, -1, .1); A.push(.45, 0); if (i > 1) I.push(k, k + i - 1, k + i); }   // mortar closes the end
  return { P, N, A, I };
}
export function makeRoof({ U, SKYF, OUT }) {
  const G = new THREE.Group(), all = []; let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, mat = () => new THREE.ShaderMaterial({ vertexShader: '#define SUN vec3(' + SUN.toArray().map(v => v.toFixed(4)) + ')\n' + VSR, fragmentShader: '#define SUN vec3(' + SUN.toArray().map(v => v.toFixed(4)) + ')\nuniform float uFade;' + SKYF + END + FSR + OUT + '\n gl_FragColor*=uFade; }', defines: { STYLE: 0 }, uniforms: U, side: THREE.DoubleSide, blending: THREE.NoBlending });
  const m = mat(), add = (T, list, test) => { const g = new THREE.InstancedBufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n), D = new Float32Array(list.flat()), b = new THREE.InstancedInterleavedBuffer(D, 13); g.setAttribute('position', f(T.P, 3)); g.setAttribute('nor', f(T.N, 3)); g.setAttribute('ao', f(T.A, 2)); g.setIndex(T.I); [['at', 3, 0], ['ax', 3, 3], ['bx', 3, 6], ['rnd', 4, 9]].forEach(([n, s, o]) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, s, o))); g.instanceCount = list.length; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; o.userData = { name: 'roof', state: 'roof', test }; G.add(o); all.push(o); };
  const T = tile(), len = Math.hypot(HALF, H1 - H0), rows = Math.ceil(len / E), nl = 1 / Math.hypot(1, UP);
  for (const [f, o, a, u, L] of [[0, V(X0, H0, Z1), V(1, 0, 0), V(0, 0, -1), X1 - X0], [1, V(X1, H0, Z0), V(-1, 0, 0), V(0, 0, 1), X1 - X0], [2, V(X1, H0, Z1), V(0, 0, -1), V(-1, 0, 0), Z1 - Z0], [3, V(X0, H0, Z0), V(0, 0, 1), V(1, 0, 0), Z1 - Z0]]) {
    const b = V(u.x, UP, u.z).normalize(), n = V(-u.x * UP, 1, -u.z * UP).normalize(), list = [], cols = Math.round(L / W), w = L / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const s = r * E - .07, x = (c + .5) * w, in0 = Math.max(0, s) * nl; if (x < in0 - W || x > L - in0 + W) continue; const p = o.clone().addScaledVector(a, x + (R() - .5) * .006).addScaledVector(b, s + (R() - .5) * .012).addScaledVector(n, .022 + R() * .004), t = b.clone().addScaledVector(n, (R() - .5) * .016).normalize(); list.push([...p, ...a, ...t, .15 + R() * .85, R(), f, (R() - .5) * .5]); }
    add(T, list, (x, y, z) => n.x * (x - o.x) + n.y * (y - o.y) + n.z * (z - o.z) > 0);
  }
  const line = [], L = .38, run = (p, q) => { const d = q.clone().sub(p), N = Math.round(d.length() / L), b = d.clone().normalize(), a = V(b.z, 0, -b.x).normalize(); for (let i = 0; i < N; i++) line.push([...p.clone().addScaledVector(d, i / N), ...a, ...b, .2 + R() * .8, R(), 5, (R() - .5) * .3]); };
  const r0 = V(X0 + HALF, H1 - .03, Z0 + HALF), r1 = V(X1 - HALF, H1 - .03, Z0 + HALF); for (const [x, z, e] of [[X0, Z1, r0], [X0, Z0, r0], [X1, Z1, r1], [X1, Z0, r1]]) run(V(x, H0 + .005, z), e.clone().setY(H1 - .02)); run(r0.clone().setX(r0.x - .1).setY(H1 - .01), r1.clone().setX(r1.x + .1).setY(H1 - .01));
  add(cap(L), line, () => true); G.all = all; G.look = (on, x, y, z) => { for (const o of all) o.visible = on && o.userData.test(x, y, z); }; return G;
}
