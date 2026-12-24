'use strict';
const $ = id => document.getElementById(id), canvas = $('c'), say = t => { $('msg').textContent = t; };
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
const CELL = 8, LEAN = .3, EYE = 1.6, FACES = ['front', 'right', 'back', 'left', 'up', 'down'];
const BASE = [[0, 0, -1, 1, 0, 0, 0, 1, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 0, 1, -1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 0, -1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, 1], [0, -1, 0, 1, 0, 0, 0, 0, -1]];
const HOME = false, V = '?v=72ad2bd7';      // the public copy (spots/public.py) has HOME = false: no code, no notes to the Mac, addresses next to the page
if (!gl) { say('This browser cannot show 3D pictures. Try Chrome, Edge, Safari or the headset browser.'); throw Error('no WebGL 2'); }
let code = '', spots = [], places = [], lights = [], layouts = [], layout = '', tip = null, cur = -1, lift = 0, session = null, space = null, home = null, yaw = 0, fade = 1, going = null, aimed = -1;
const st = { frames: 0, t: 0, late: 0, head: 0, eye: 0 };

function prog(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const u = { p }; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return u;
}
const VS = `layout(location=0) in vec3 at;layout(location=1) in uvec2 cut;uniform mat4 vp;uniform mat3 base;uniform vec3 eye;out vec3 q;flat out uvec2 c;void main(){q=at*base;c=cut;gl_Position=vp*vec4(at-eye,1.);}`;
const PLACE = `in vec3 q;flat in uvec2 c;out vec4 o;uniform sampler2D pic;uniform float fade;vec2 uv(){return vec2(q.y,-q.z)/q.x*.5+.5;}`;
const plain = prog(VS, PLACE + `void main(){o=vec4(texture(pic,uv()).rgb*fade,1.);}`);
const cutout = prog(VS, PLACE + `uniform highp usampler2D sheet;uniform float size;
void main(){vec2 p=uv(),d=p*size-vec2(c.y&65535u,c.y>>16)*${CELL}.-.5;vec3 rgb=texture(pic,p).rgb;ivec2 i=ivec2(floor(d));vec2 f=d-vec2(i);uint me=(c.x>>24)&15u;ivec2 t=ivec2(c.x&255u,(c.x>>8)&65535u)*${CELL};float a=0.;
for(int k=0;k<4;k++){ivec2 e=ivec2(k&1,k>>1);vec2 w=mix(1.-f,f,vec2(e));if(texelFetch(sheet,t+clamp(i+e,0,${CELL - 1}),0).r==me)a+=w.x*w.y;}
a=clamp((a-((c.x>>28)>0u?.9:.5))/max(fwidth(a),.001)+.5,0.,1.);if(a<.05)discard;o=vec4(rgb*fade,a);}`);
const mark = prog(`uniform mat4 vp;uniform vec3 at,right,up;out vec2 a;void main(){a=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=vp*vec4(at+a.x*right+a.y*up,1.);}`,
`in vec2 a;out vec4 o;uniform float kind,on,fade;uniform sampler2D pic;
void main(){vec3 c=on>.5?vec3(1.,.78,.35):vec3(1.);
if(kind<.5){float r=length(a),w=fwidth(r),ring=smoothstep(.72-w,.72,r)*(1.-smoothstep(1.-w,1.,r)),f=(1.-smoothstep(.72-w,.72,r))*(on>.5?.45:.18);o=vec4(c,(ring*.95+f)*fade);}
else if(kind<1.5){vec4 t=texture(pic,vec2(a.x,-a.y)*.5+.5);o=vec4(t.rgb*(on>.5?c:vec3(1.)),t.a*fade);}
else o=vec4(c,.8*(1.-abs(a.x))*fade);}`);
const empty = gl.createVertexArray();
function tex(min, mag) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
const pics = [...FACES, ...FACES, ...FACES].map(() => tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR)), sheet = tex(gl.NEAREST, gl.NEAREST);      // the six pictures, the six of what is hidden, the six small soft ones behind everything
const shape = gl.createVertexArray(), points = gl.createBuffer(), order = gl.createBuffer(); let parts = [], ordered = 0;
gl.bindVertexArray(shape); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.bindBuffer(gl.ARRAY_BUFFER, points); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_INT, 20, 12); gl.bindVertexArray(null);
/** the file of rectangles -> points in the room, and which run of them belongs to which picture */
async function unfold(buf) {
  const h = new Uint32Array(buf, 0, 4), n = h[1], size = h[3], LEN = 28; if (h[0] !== 0x31534748 || buf.byteLength !== 16 + n * LEN + h[2] * CELL * CELL) throw Error('The shape of this spot does not fit.');
  const b = new Uint8Array(buf, 16), w = new Uint16Array(buf, 16), f = new Float32Array(buf, 16), u = new Uint32Array(buf, 16), out = new ArrayBuffer(n * 80), F = new Float32Array(out), U = new Uint32Array(out), runs = [];
  for (let i = 0, t = performance.now(); i < n; i++) {
    if (!(i & 4095) && performance.now() - t > 5) { await nextFrame(); t = performance.now(); }
    const p = i * LEN, face = b[p], layer = b[p + 1], s = b[p + 2], label = b[p + 3], x = w[p / 2 + 2], y = w[p / 2 + 3], tile = u[p / 4 + 2], cells = layer === 2 ? 64 : size / CELL >> layer, B = BASE[face], cut = label !== 255, last = runs[runs.length - 1];
    if (last && last.face === face && last.layer === layer && last.cut === cut) last.n++; else runs.push({ face, layer, cut, from: i, n: 1 });
    for (let k = 0; k < 4; k++) { const r = 1 / f[p / 4 + 3 + k], a = 2 * (x + (k & 1) * s) / cells - 1, c = 1 - 2 * (y + (k >> 1) * s) / cells, o = i * 20 + k * 5; for (let e = 0; e < 3; e++) F[o + e] = r * (B[e] + a * B[3 + e] + c * B[6 + e]); if (cut) { U[o + 3] = (tile | label << 24) >>> 0; U[o + 4] = (x | y << 16) >>> 0; } }
  }
  return { out, runs, n, size, sheet: new Uint8Array(buf, 16 + n * LEN), rows: h[2] / 256 * CELL };
}
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
const mul = (p, v) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += p[k * 4 + i] * v[j * 4 + k]; return o; };
const rotY = (a, v) => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]]; };
const quat = (q, v) => { const t = [2 * (q.y * v[2] - q.z * v[1]), 2 * (q.z * v[0] - q.x * v[2]), 2 * (q.x * v[1] - q.y * v[0])]; return [v[0] + q.w * t[0] + q.y * t[2] - q.z * t[1], v[1] + q.w * t[1] + q.z * t[0] - q.x * t[2], v[2] + q.w * t[2] + q.x * t[1] - q.y * t[0]]; };
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** proj: projection; f, r, u: where the eye looks, right and up; eye: its place from the middle of the pictures */
function draw(proj, f, r, u, eye) {
  const vp = mul(proj, [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, 0, 0, 0, 1]);
  if (cur < 0) return;
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(shape); gl.colorMask(true, true, true, false);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.activeTexture(gl.TEXTURE0); let now = null;
  for (const p of parts) {
    const b = BASE[p.face]; if (dot(f, b) < -.6) continue;           // behind the head
    const g = p.cut ? cutout : plain; if (g !== now) { now = g; gl.useProgram(g.p); gl.uniformMatrix4fv(g.vp, false, vp); gl.uniform3fv(g.eye, eye); gl.uniform1f(g.fade, fade); gl.uniform1i(g.pic, 0); if (p.cut) gl.uniform1i(g.sheet, 1); p.cut ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
    if (p.cut) gl.uniform1f(g.size, p.size);
    gl.bindTexture(gl.TEXTURE_2D, pics[p.face + 6 * p.layer]); gl.uniformMatrix3fv(g.base, false, b); gl.drawElements(gl.TRIANGLES, p.n * 6, gl.UNSIGNED_INT, p.from * 24);
  }
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, true);
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(empty); gl.useProgram(mark.p); gl.uniformMatrix4fv(mark.vp, false, vp); gl.uniform1f(mark.fade, fade); gl.uniform1i(mark.pic, 0);
  const quad = (kind, at, right, up, on) => { gl.uniform1f(mark.kind, kind); gl.uniform1f(mark.on, on ? 1 : 0); gl.uniform3fv(mark.at, at.map((x, i) => x - eye[i])); gl.uniform3fv(mark.right, right); gl.uniform3fv(mark.up, up); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  spots.forEach((s, i) => { if (!reach(i)) return; const at = markAt(i), side = norm(cross(norm([at[0], 0, at[2]]), [0, 1, 0]));
    quad(0, at, [.38, 0, 0], [0, 0, .38], i === aimed); gl.bindTexture(gl.TEXTURE_2D, s.sign); quad(1, [at[0], at[1] + .62, at[2]], side.map(x => x * .5), [0, .125, 0], i === aimed); });
  if (tip && session) { if (performance.now() > tip.end) tip = null; else { gl.uniform1f(mark.fade, 1); gl.bindTexture(gl.TEXTURE_2D, tip.sign); quad(1, eye.map((x, i) => x + f[i] * 2 - u[i] * .5), r.map(x => x * .4), u.map(x => x * .1), false); gl.uniform1f(mark.fade, fade); } }
  for (const a of rays) { const w = norm(cross(a.d, norm(a.o.map((x, i) => x - eye[i])))); quad(2, a.o.map((x, i) => x + a.d[i] * 1.5), w.map(x => x * .004), a.d.map(x => x * 1.4), aimed >= 0); }
}
let rays = [];
/** the circle on the floor for spot i, seen from the spot we are on: true direction, never further than 4 m; circles closer than 24 degrees are moved apart */
let marks = [], marksOf = null;
let ways = [], waysOf = null;
const reach = i => { const k = cur + '/' + layout; if (waysOf !== k) { waysOf = k; ways = places.filter(p => p !== spots[cur].spot).map(p => near(p, spots[cur].light)); } return ways.includes(i); };      // a circle leads to another place, in the same light if it was taken there, with the chosen layout
function markAt(i) {
  if (marksOf !== cur + '/' + layout) {
    const a = spots[cur].at, m = spots.map((s, k) => { const x = s.at[0] - a[0], z = s.at[2] - a[2]; return { k, w: Math.atan2(x, -z), n: Math.min(4, Math.max(1.8, Math.hypot(x, z))) }; }).filter(x => reach(x.k));
    for (let r = 0; r < 40; r++) for (const p of m) for (const q of m) if (p.k < q.k) { const d = Math.atan2(Math.sin(q.w - p.w), Math.cos(q.w - p.w)), miss = .42 - Math.abs(d); if (miss > 0) { const g = (d < 0 ? -1 : 1) * miss / 2; p.w -= g; q.w += g; } }
    marks = []; for (const x of m) marks[x.k] = [Math.sin(x.w) * x.n, lift - EYE, -Math.cos(x.w) * x.n]; marksOf = cur + '/' + layout;
  }
  return marks[i];
}
function aimAt(o, d) { let best = -1, top = Math.cos(.16); spots.forEach((s, i) => { if (!reach(i)) return; const m = markAt(i); for (const up of [0, .5]) { const c = dot(d, norm([m[0] - o[0], m[1] + up - o[1], m[2] - o[2]])); if (c > top) { top = c; best = i; } } }); return best; }

const ask = p => HOME ? fetch(p, { headers: { 'X-Code': code }, cache: 'no-store' }) : fetch('.' + p + V);
const get = async p => {                       // a busy server (5xx, 429) or a lost connection is asked again after 0.5, 1 and 2 s
  let r; for (let n = 0; ; n++) { r = await ask(p).catch(e => { if (n > 2) throw e; }); if (r && (r.ok || n > 2 || (r.status < 500 && r.status !== 429))) break; await new Promise(f => setTimeout(f, 500 << n)); }
  if (!r.ok) throw Error(r.status === 403 ? 'Wrong code.' : (HOME ? 'The Mac did not send ' : 'Could not load ') + p); return r; };
const files = {};
const load = i => files[i] ||= Promise.all([...FACES, ...FACES.map(f => f + '-behind'), 'far'].map(f => get(`/spots/${spots[i].name}/${f}.jpg`).then(r => r.blob())).concat(get(`/spots/${spots[i].name}/shape.gz`).then(r => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))).catch(e => { delete files[i]; throw e; });
const nextFrame = () => new Promise(r => session ? session.requestAnimationFrame(() => r()) : setTimeout(r, 16));
const fadeTo = async v => { const a = fade, t0 = performance.now(); for (let k = 0; k < 1;) { await nextFrame(); k = Math.min(1, (performance.now() - t0) / 180); fade = a + (v - a) * k; } };
async function go(i) {
  if (going || i === cur || i < 0) return; going = true;
  try {
    const f = await load(i), [bits, m] = await Promise.all([Promise.all([...f.slice(0, 12).map(b => createImageBitmap(b)), ...FACES.map((_, k) => createImageBitmap(f[12], 0, 256 * k, 256, 256))]), unfold(f[13])]);
    if (cur >= 0) await fadeTo(0); else fade = 0;
    parts = [];
    for (let k = 0; k < 18; k++) {                                  // one picture per headset frame, while it is black
      await nextFrame(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pics[k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bits[k]); gl.generateMipmap(gl.TEXTURE_2D); bits[k].close();
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    await nextFrame(); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 256 * CELL, m.rows, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, m.sheet); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    await nextFrame(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, points); gl.bufferData(gl.ARRAY_BUFFER, m.out, gl.STATIC_DRAW);
    if (m.n > ordered) { const ix = new Uint32Array(m.n * 6); for (let q = 0, k = 0; q < m.n; q++) { const v = q * 4; ix[k++] = v; ix[k++] = v + 2; ix[k++] = v + 1; ix[k++] = v + 1; ix[k++] = v + 2; ix[k++] = v + 3; } gl.bindVertexArray(shape); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null); ordered = m.n; }
    await nextFrame(); parts = m.runs.map(r => ({ ...r, size: m.size >> r.layer }));
    const first = cur < 0; cur = i; aimed = -1; lift = EYE - (spots[i].floor || EYE); look.eye = [0, lift, 0]; if (first) { look.yaw = spots[i].yaw; yaw = spots[i].yaw; }
    const s = spots[i]; if (choice(s.spot)) layout = s.layout;      // not every light was taken with every layout: the buttons show what you see
    const on = (row, all, v) => [...$(row).children].forEach((b, k) => { b.classList.toggle('a', all[k] === v); b.setAttribute('aria-pressed', all[k] === v); }); on('spots', places, s.spot); on('lights', lights, s.light); const has = lightsAt(s.spot); [...$('lights').children].forEach((b, k) => { b.style.display = has.length > 1 && has.includes(lights[k]) ? '' : 'none'; }); on('layouts', layouts, layout); say(name(s));
    await fadeTo(1); if (HOME || session) ahead();
  } catch (e) { say(e.message); fade = 1; }
  going = null;
}
/** loads what can be next, so going there is quick; in public only in the headset, to spare mobile data */
function ahead() { const s = spots[cur]; s && spots.forEach((o, k) => { if (o.spot === s.spot ? o.light === s.light || o.layout === s.layout : reach(k)) load(k).catch(() => {}); }); }
const name = s => s.label + (s.lightLabel ? ', ' + s.lightLabel.toLowerCase() : '') + (choice(s.spot) ? ', layout ' + s.layoutLabel : '');
const choice = spot => new Set(spots.filter(s => s.spot === spot).map(s => s.layout)).size > 1;      // terrace and pool exist with one layout only
/** a place in a light, with the chosen layout if it was taken with it */
const find = (spot, light, lay = layout) => { const all = spots.map((s, i) => i).filter(i => spots[i].spot === spot && spots[i].light === light); return all.find(i => spots[i].layout === lay) ?? all[0] ?? -1; };
/** the same, but a place that was not taken in this light opens in the first light it has */
const near = (spot, light) => { const i = find(spot, light); return i >= 0 ? i : find(spot, spots.find(s => s.spot === spot)?.light); };
const lightsAt = spot => lights.filter(l => find(spot, l) >= 0);
/** another layout, looking the same way; from a place that has only one, to the living room; in the first light it was taken in, if not in this one */
function rearrange(v) {
  if (going || cur < 0) return; const s = spots[cur], p = choice(s.spot) ? s.spot : places.find(choice), i = [s.light, ...lights].map(l => find(p, l, v)).find(k => k >= 0 && spots[k].layout === v) ?? -1; if (i < 0) return;
  layout = v; tip = { sign: spots[i].layoutSign, end: performance.now() + 2500 }; if (i !== cur) return go(i);
}
/** the same place in another light: you keep looking the same way */
function relight(light) { const i = find(spots[cur].spot, light); if (going || i < 0 || i === cur) return; tip = { sign: spots[i].lightSign, end: performance.now() + 2500 }; return go(i); }

let was = false, moved = false, snapped = false, bDown = 0;
function onXR(t, xf) {
  session.requestAnimationFrame(onXR); st.frames++; if (st.t && t - st.t > 1000 / 60) st.late++; st.t = t;
  const layer = session.renderState.baseLayer; gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const pose = xf.getViewerPose(space); if (!pose) return;
  const p = pose.transform.position, step = st.seen ? Math.min(.1, (t - st.seen) / 1000) : 0, hf = quat(pose.transform.orientation, [0, 0, -1]);
  if (!home) home = { p: [p.x, p.y, p.z], yaw: Math.atan2(-hf[0], -hf[2]) };
  st.seen = t; home.p[1] += (p.y - home.p[1]) * (1 - Math.exp(-step / 1.2));
  const a = yaw - home.yaw, rel = rotY(a, [p.x - home.p[0], p.y - home.p[1], p.z - home.p[2]]), far = Math.hypot(...rel), keep = far > LEAN ? LEAN / far : 1, body = rel.map(x => x * (1 - keep));
  const place = q => rotY(a, [q.x - home.p[0], q.y - home.p[1], q.z - home.p[2]]).map((x, i) => x - body[i] + (i === 1 ? lift : 0));
  st.head = p.y; st.eye = EYE + rel[1] - body[1];
  rays = []; aimed = -1; let bHeld = false, next = false, move = false, stick = 0;
  for (const s of session.inputSources) {
    const ip = s.targetRaySpace && xf.getPose && xf.getPose(s.targetRaySpace, space);
    if (ip) { const o = place(ip.transform.position), d = rotY(a, quat(ip.transform.orientation, [0, 0, -1])), hit = cur < 0 ? -1 : aimAt(o, d); s.hit_ = hit; rays.push({ o, d }); if (hit >= 0) aimed = hit; }
    const g = s.gamepad; if (!g) continue; if (s.handedness === 'right') stick = g.axes[2] || 0;
    const x = !!(g.buttons[4] && g.buttons[4].pressed); if (s.handedness === 'left') next ||= x; else move ||= x; bHeld ||= !!(g.buttons[5] && g.buttons[5].pressed);
  }
  if (next && !was && cur >= 0) { const l = lightsAt(spots[cur].spot); relight(l[(l.indexOf(spots[cur].light) + 1) % l.length]); } was = next;
  if (move && !moved && layouts.length > 1) rearrange(layouts[(layouts.indexOf(layout) + 1) % layouts.length]); moved = move;
  if (Math.abs(stick) > .6 && !snapped) { yaw -= Math.sign(stick) * Math.PI / 6; snapped = true; } if (Math.abs(stick) < .3) snapped = false;
  if (!bHeld) bDown = 0; else if (!bDown) bDown = t; else if (t - bDown > 600) { home = null; bDown = Infinity; }
  for (const v of pose.views) {
    const vp = layer.getViewport(v), q = v.transform.orientation; gl.viewport(vp.x, vp.y, vp.width, vp.height);
    draw(v.projectionMatrix, rotY(a, quat(q, [0, 0, -1])), rotY(a, quat(q, [1, 0, 0])), rotY(a, quat(q, [0, 1, 0])), place(v.transform.position));
  }
}
async function enter() {
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); await gl.makeXRCompatible();
    const layer = new XRWebGLLayer(session, gl, { antialias: true, framebufferScaleFactor: 1.3 }); if ('fixedFoveation' in layer) layer.fixedFoveation = 0;
    session.updateRenderState({ baseLayer: layer, depthNear: .1, depthFar: 2000 }); space = await session.requestReferenceSpace('local-floor'); home = null; yaw = look.yaw; st.t = st.seen = 0;
    session.addEventListener('select', e => { const h = e.inputSource.hit_; if (h >= 0) go(h); });
    session.addEventListener('end', () => { session = null; rays = []; look.yaw = yaw; if (going) { going = null; fade = 1; } requestAnimationFrame(flat); });
    session.requestAnimationFrame(onXR); ahead();
  } catch (e) { session = null; say('The headset did not start VR: ' + e.message); requestAnimationFrame(flat); }
}
const look = { yaw: 0, pitch: 0, eye: [0, 0, 0] }; let drag = null;
function page() {
  const w = canvas.width, h = canvas.height, f = 1 / Math.tan(35 * Math.PI / 180), cp = Math.cos(look.pitch), sp = Math.sin(look.pitch);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  draw([f * h / w, 0, 0, 0, 0, f, 0, 0, 0, 0, -1, -1, 0, 0, -.1, 0], rotY(look.yaw, [0, sp, -cp]), rotY(look.yaw, [1, 0, 0]), rotY(look.yaw, [0, cp, sp]), look.eye);
}
function flat() { if (session) return; page(); requestAnimationFrame(flat); }
canvas.onpointerdown = e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
canvas.onpointermove = e => { if (!drag) return; const k = 1.22 / canvas.clientHeight; look.yaw += (e.clientX - drag[0]) * k; look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY]; };
canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
$('vr').onclick = enter;
function label(text) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(16,20,23,.78)'; x.beginPath(); x.roundRect(4, 14, 504, 100, 50); x.fill(); x.fillStyle = '#fff'; x.font = '600 56px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66, 460);
  const t = tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); return t; }
$('go').onclick = async () => {
  code = $('code').value.trim(); say('Opening.');
  try {
    spots = await (await get('/spots/index.json')).json(); if (!spots.length) { say('No spots yet.'); return; }
    places = []; lights = []; layouts = []; const signs = {}, row = (id, all, text, act) => $(id).replaceChildren(...all.map(v => { const b = document.createElement('button'); b.textContent = text(v); b.onclick = () => act(v); return b; }));
    for (const s of spots) { s.spot ||= s.name; s.light ||= 'mist'; s.layout ||= 'one'; if (!layouts.includes(s.layout)) layouts.push(s.layout); if (s.layoutLabel) s.layoutSign = signs['=' + s.layout] ||= label(s.layoutLabel); if (!places.includes(s.spot)) places.push(s.spot); if (!lights.includes(s.light)) lights.push(s.light); s.sign = signs[s.label] ||= label(s.label); s.lightSign = signs['/' + s.light] ||= label(s.lightLabel || s.light); }
    layout = layouts[0]; if (!places.some(choice)) layouts = [];
    row('spots', places, v => spots.find(s => s.spot === v).label, v => go(near(v, cur < 0 ? lights[0] : spots[cur].light)));
    row('lights', lights.length > 1 ? lights : [], v => spots.find(s => s.light === v).lightLabel, v => cur >= 0 && relight(v));
    row('layouts', layouts, v => spots.find(s => s.layout === v).layoutLabel, rearrange);
    await start();
  } catch (e) { say(e.message); }
};
const WANT = new URLSearchParams(location.hash.slice(1)).get('spot');      // #spot=pool: the walking page links to the nearest place
async function start() {
  $('login').hidden = true; $('login').style.display = 'none'; requestAnimationFrame(flat); await go(Math.max(0, near(WANT, lights[0])));
  if (navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')) $('vr').disabled = false;
}
setInterval(() => { if (HOME && session && st.frames) { get('/note?' + new URLSearchParams({ fps: Math.round(st.frames / 5), late: st.late, head: Math.round(st.head * 100), eye: Math.round(st.eye * 100), spot: cur })).catch(() => {}); } st.frames = st.late = 0; }, 5000);
{ const c = new URLSearchParams(location.hash.slice(1)).get('code'); if (c) { history.replaceState(null, '', location.pathname + location.search); $('code').value = c; $('go').click(); } else if (!HOME) $('go').click(); }
