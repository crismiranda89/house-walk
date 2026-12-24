import * as THREE from 'three';
const $ = id => document.getElementById(id), WALK = 2.1, RUN = 5, EYE = 1.62;
export function makeFlat({ S, home, renderer, scene, cam, frameG, panel, walk, PLACES, area, setStyle, grab, car, doors, done }) {
  const el = $('flat'), pad = $('pad'), knob = $('knob'), keys = new Set(), touch = matchMedia('(pointer: coarse)').matches; if (touch) el.classList.add('touch');
  const F = { on: false, x: 0, z: 0, y: 0, yaw: 0, pitch: 0, stick: [0, 0], fps: 0, ratio: Math.min(devicePixelRatio || 1, touch ? 1.25 : 2), slow: 0, light: touch ? 1 : 0, place: 0 }, eye = new THREE.Vector3();
  let last = 0, look = null, thumb = null, size = '';
  const sharp = () => { renderer.setPixelRatio(F.ratio); size = ''; };
  const fit = () => { const w = el.clientWidth, h = el.clientHeight, k = w + 'x' + h; if (k === size || !w || !h) return; size = k; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 80 : 65; cam.updateProjectionMatrix(); };
  const go = i => { const p = PLACES[F.place = (i + PLACES.length) % PLACES.length]; F.x = p.x; F.z = p.z; F.yaw = p.yaw; F.pitch = p.pitch || 0; F.y = walk.floor(p.x, p.z) ?? 0; $('fplace').value = F.place; };
  const ray = new THREE.Raycaster(), aim = e => { const q = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2), cam); return ray.ray; }, over = e => { if (!grab) return null; const r = aim(e); return grab.look(r.origin, r.direction, S.area === 'in'); };
  let press = null; const usable = q => !!q && !(q.menu && q.i < 0), hover = q => { if (!grab) return; grab.near = q?.s || null; grab.hover([q]); grab.menu.heat(q?.menu && q.i >= 0 ? [q.i] : []); renderer.domElement.style.cursor = usable(q) ? 'pointer' : ''; };
  const lighter = () => { if (F.ratio > .8) { F.ratio = Math.max(.75, F.ratio * .8); sharp(); } else if (F.light < 2) F.light++; };
  function step(dt, t) {
    const k = (...c) => c.some(c => keys.has(c)) ? 1 : 0; let a = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + F.stick[0], b = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + F.stick[1]; const m = Math.hypot(a, b);
    const seat = car?.flat(dt, keys, F, cam);
    if (m > .05 && !seat) { const v = (k('ShiftLeft', 'ShiftRight') ? RUN : touch ? 2.6 : WALK) * Math.min(1, m) / m * dt, c = Math.cos(F.yaw), s = Math.sin(F.yaw); [F.x, F.z] = walk.step(F.x, F.z, (a * c + b * s) * v, (-a * s + b * c) * v); }
    const y = walk.floor(F.x, F.z); if (y !== null && !seat) F.y += (y - F.y) * Math.min(1, dt * 12);
    fit(); if (!seat) { cam.position.set(F.x, F.y + EYE, F.z); cam.rotation.set(F.pitch, F.yaw, 0, 'YXZ'); } cam.updateMatrixWorld(); car?.tick(dt, cam.position); doors?.tick(dt, cam.position);
    S.area = area(F.x, F.z, S.area); home.garden.scale1 = F.light > 1 ? .3 : F.light ? .5 : 1; home.near(F.light > 1 ? null : S.area, F.x, F.z, F.y + EYE); home.fine.on = !F.light; home.tick(dt); home.U.uFade.value = 1; if (grab) { if (S.area !== 'in' && grab.on) grab.close(); const v = cam.fov * Math.PI / 180; grab.menu.view = { yaw: F.yaw, pitch: F.pitch, v, h: 2 * Math.atan(Math.tan(v / 2) * cam.aspect) }; grab.show(cam.position); grab.shine(dt); } home.U.uTime.value = t / 1000 % 1000;
    renderer.info.reset(); renderer.render(scene, cam); S.calls = renderer.info.render.calls; S.tris = renderer.info.render.triangles;
  }
  function tick(t) {
    const ms = t - last, dt = Math.min(.1, Math.max(.001, ms / 1000)); last = t; step(dt, t);
    if (ms < 250) { F.ms = (F.ms || 16) + (ms - (F.ms || 16)) * .05; F.slow = F.ms > 26 ? F.slow + dt : 0; if (F.slow > 1.5) { lighter(); F.slow = 0; F.ms = 16; } }
  }
  const calm = () => { keys.clear(); press = null; grab?.drop(); look = thumb = null; F.stick = [0, 0]; knob.style.transform = ''; };
  const stop = () => { if (!F.on) return; F.on = false; if (grab) { grab.close(); hover(null); grab.flat = false; grab.menu.view = null; for (const s of grab.spots) if (s.glow) s.glow.value = 0; } renderer.setAnimationLoop(null); calm(); el.hidden = true; document.body.classList.remove('flat'); home.garden.scale1 = 1; frameG.visible = false; done?.(); };
  const start = i => { F.on = true; if (grab) { grab.close(); grab.flat = true; } el.hidden = false; document.body.classList.add('flat'); el.prepend(renderer.domElement); frameG.matrix.identity(); frameG.matrixWorldNeedsUpdate = true; frameG.visible = true; panel.mesh.visible = false; S.area = 'in'; sharp(); go(i); last = performance.now(); $('fstyle').value = home.style; renderer.setAnimationLoop(tick); el.focus({ preventScroll: true }); };
  for (const [i, p] of PLACES.entries()) $('fplace').add(new Option(p.n, i));
  for (const o of $('style').options) $('fstyle').add(new Option(o.text, $('fstyle').length));
  $('fplace').onchange = e => { go(+e.target.value); el.focus(); }; $('fstyle').onchange = e => { setStyle(+e.target.value); el.focus(); }; $('fclose').onclick = stop;
  const BACK = 'house-walk-back'; $('f360').onclick = () => { try { sessionStorage.setItem(BACK, JSON.stringify([F.place, F.x, F.z, F.yaw, F.pitch])); } catch {} $('f360').hash = 'spot=' + ({ in: 'living', pool: 'pool' }[S.area] || 'terrace'); };
  const resume = () => { let b = null; try { b = JSON.parse(sessionStorage.getItem(BACK)); sessionStorage.removeItem(BACK); } catch {} if (!b || !/\/360\/([?#]|$)/.test(document.referrer) || !b.every(Number.isFinite)) return; const y = walk.floor(b[1], b[2]); start(b[0]); if (y !== null) { [, F.x, F.z, F.yaw, F.pitch] = b; F.y = y; } };
  addEventListener('keydown', e => { if (!F.on || e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'SELECT') return; if (/^(Arrow|Key[WASD]$|Shift)/.test(e.code)) { keys.add(e.code); e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyN') go(F.place + 1); if (e.code === 'KeyY') { const n = $('fstyle').length, i = (home.style + 1) % n; setStyle(i); $('fstyle').value = i; } if (e.code === 'Escape') { if (grab?.on) grab.close(); else stop(); } });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', calm); document.addEventListener('visibilitychange', () => { if (document.hidden) calm(); });
  const push = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } F.stick = [x, y]; knob.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
  pad.addEventListener('pointerdown', e => { thumb = e.pointerId; pad.setPointerCapture(thumb); push(e); e.preventDefault(); }); pad.addEventListener('pointermove', e => { if (e.pointerId === thumb) push(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) { pad.addEventListener(n, e => { if (e.pointerId === thumb) { thumb = null; F.stick = [0, 0]; knob.style.transform = ''; } }); el.addEventListener(n, e => { if (look?.id === e.pointerId) look = null; if (press?.id === e.pointerId) { const p = press; press = null; if (p.far) grab.drop(); else if (n === 'pointerup') { grab.click(p.q); hover(e.pointerType === 'mouse' ? over(e) : null); } if (p.far && grab.mode === 'move') grab.close(); } }); }
  el.addEventListener('pointerdown', e => {
    if (e.target !== renderer.domElement || look || press) return; const q = over(e), mode = grab?.mode, own = mode === 'move' || mode === 'rotate';
    if (own || q || mode) press = { id: e.pointerId, q, x: e.clientX, y: e.clientY, far: false }; else look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { } el.focus({ preventScroll: true });
  });
  el.addEventListener('pointermove', e => {
    if (press?.id === e.pointerId) {
      const p = press, dx = e.clientX - p.x; if (!p.far && Math.hypot(dx, e.clientY - p.y) < 7) return;
      if (!p.far) { p.far = true; const piece = p.q?.s && !p.q.s.empty && !p.q.s.still ? p.q.s : null; p.does = grab.mode === 'rotate' ? 'turn' : grab.mode === 'move' ? 'move' : piece ? 'move' : 'look'; if (p.does === 'move') { const s = grab.mode === 'move' ? grab.cur : piece; if (grab.mode !== 'move') grab.close(); const r = aim({ clientX: p.x, clientY: p.y }); grab.take(s, r.origin, r.direction); } if (p.does === 'look') { press = null; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; } }
      if (p.does === 'turn') { grab.turn(dx * .01); p.x = e.clientX; } else { const r = aim(e); grab.drag(r.origin, r.direction); } return;
    }
    if (look?.id !== e.pointerId) { if (!look && e.pointerType === 'mouse') hover(e.target === renderer.domElement ? over(e) : null); return; }
    const k = touch ? .005 : .0032; F.yaw += (e.clientX - look.x) * k; F.pitch = Math.max(-1.4, Math.min(1.4, F.pitch + (e.clientY - look.y) * k)); look.x = e.clientX; look.y = e.clientY;
  });
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (F.on) { stop(); $('msg').textContent = 'The graphics stopped on this device. Reload the page to try again.'; } });
  return { F, start, stop, go, step, keys, lighter, resume };
}
