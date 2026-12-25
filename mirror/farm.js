// 알바생들이 거울을 닦는 작은 장면. 게임 화면과 따로 그린다.
import * as THREE from 'three';
import { IDS, boxes } from './chars.js';

const SHOWN = 6; // 화면에 보이는 알바생 수 한계 (버는 돈은 전부 계산된다)
const lam = (color, o) => new THREE.MeshLambertMaterial({ color, ...o });
const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c)); m.position.set(x, y, z); return m; };

export class Farm {
  constructor(canvas) {
    this.canvas = canvas; this.t = 0; this.speed = 1; this.men = []; this.odd = false; this.size = '';
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const S = (this.scene = new THREE.Scene()); S.background = new THREE.Color(0xcbbcf5);
    this.cam = new THREE.PerspectiveCamera(25, 1, 0.1, 90);
    S.add(new THREE.HemisphereLight(0xffffff, 0x9d8fd0, 2.4)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-3, 8, 7); S.add(sun);
    S.add(box(60, 1, 20, 0x8a74cf, 0, -0.5, 0));
  }
  // alba = [알바생, 시급, 빠른 손, 팁] 단계
  set(alba) {
    this.speed = Math.min(3, 1 + 0.2 * alba[2]);
    const n = Math.min(SHOWN, alba[0]); if (n === this.men.length) return;
    for (const m of this.men) this.scene.remove(m.g); this.men = []; this.size = '';
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), man = new THREE.Group(), swing = []; g.position.x = (i - (n - 1) / 2) * 2.7;
      g.add(box(2.3, 3.7, 0.15, 0xffcf4a, 0, 1.85, -1.3), box(2, 3.4, 0.1, 0xbfeaff, 0, 1.85, -1.2));
      for (const x of [-0.45, 0.1]) { const s = box(0.14, 2.6, 0.02, 0xffffff, x, 1.9, -1.13); s.rotation.z = -0.4; g.add(s); }
      for (const b of boxes(IDS[i % IDS.length])) { const m = box(b[3], b[4], b[5], b[6], b[0], b[1], b[2]); if (b[7]) swing.push([m, b[7]]); man.add(m); }
      const arm = new THREE.Group(); arm.position.set(0.1, 1.05, 0.62); arm.add(box(0.9, 0.28, 0.28, boxes(IDS[i % IDS.length])[1][6], 0.4, 0, 0), box(0.18, 0.5, 0.5, 0xffe14d, 0.9, 0, 0));
      swing.find((s) => s[0].position.z > 0.5)[0].visible = false; man.add(arm); man.rotation.y = Math.PI * 0.62; g.add(man); // 거울 쪽을 비스듬히
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 16), lam(0xffc21a, { emissive: 0x7a5200 })); coin.rotation.x = Math.PI / 2; g.add(coin);
      this.scene.add(g); this.men.push({ g, man, arm, coin, at: i * 0.37 });
    }
  }
  draw(dt) {
    this.t += dt;
    if ((this.odd = !this.odd) || !this.men.length) return; // 두 번에 한 번만 그려서 가볍게
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    if (this.size !== w + 'x' + h) {
      this.size = w + 'x' + h; this.r.setSize(w, h, false);
      const H = Math.max(5, (this.men.length * 2.7 * h) / w); // 모두 보이게
      this.cam.aspect = w / h; this.cam.position.set(0, 3.2, H / 2 / Math.tan((12.5 * Math.PI) / 180)); this.cam.lookAt(0, 2.05, 0); this.cam.updateProjectionMatrix();
    }
    for (const m of this.men) {
      const t = this.t * this.speed, p = (t * 0.22 + m.at) % 1;
      m.arm.rotation.z = 0.5 + Math.sin(t * 7 + m.at * 9) * 0.55; m.man.position.set(Math.sin(t * 1.3 + m.at * 9) * 0.35, Math.abs(Math.sin(t * 5 + m.at)) * 0.06, 0);
      m.coin.visible = p < 0.25; m.coin.position.set(0.5, 3 + p * 5, 0.4); m.coin.rotation.z = this.t * 6;
    }
    this.r.render(this.scene, this.cam);
  }
}
