import * as THREE from 'three';
export class Panel {
  constructor() { this.c = document.createElement('canvas'); this.c.width = 768; this.c.height = 600; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(.24, .1875), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.mesh.renderOrder = 20; this.key = ''; }
  set(title, lines, bar = 0) {
    const key = [title, ...lines, Math.round(bar * 20)].join('|'); if (key === this.key) return; this.key = key; const x = this.c.getContext('2d'), W = 768, H = 600;
    x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(16,20,24,.93)'; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 34); x.fill(); x.fillStyle = '#fff'; x.font = '600 50px system-ui'; x.fillText(title, 40, 82);
    x.font = '400 35px system-ui'; x.fillStyle = '#d5dbe0'; let y = 146; for (const l of lines) { let s = ''; for (const w of l.split(' ')) { if (x.measureText(s + w).width > W - 80) { x.fillText(s, 40, y); y += 44; s = ''; } s += w + ' '; } x.fillText(s, 40, y); y += 54; }
    if (bar) { x.fillStyle = '#ffb000'; x.fillRect(40, H - 48, (W - 80) * bar, 16); } this.t.needsUpdate = true;
  }
}
