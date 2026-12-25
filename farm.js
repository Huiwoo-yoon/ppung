// 알바생들이 고구마를 캐서 가게로 나르는 작은 장면. 게임 화면과 따로 그린다.
import * as THREE from 'three';
import { CHARS, character, mesh, box, brick, lam } from './view.js';

const SHOWN = 8; // 화면에 보이는 알바생 수 한계 (버는 돈은 전부 계산된다)
const H = 5.4;   // 화면 세로에 담는 높이

function potato(size) { const m = mesh(new THREE.SphereGeometry(size, 10, 8), lam(0xb0427a)); m.scale.set(1.6, 0.9, 0.9); return m; }

export class Farm {
  constructor(canvas) {
    this.canvas = canvas; this.t = 0; this.speed = 1; this.men = []; this.odd = false; this.size = '';
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    const S = (this.scene = new THREE.Scene()); S.background = new THREE.Color(0xbfeaff);
    this.cam = new THREE.PerspectiveCamera(25, 1, 0.1, 80);
    S.add(new THREE.HemisphereLight(0xffffff, 0xa9c58f, 2.2));
    const sun = new THREE.DirectionalLight(0xfff2d6, 2); sun.position.set(-4, 9, 7); S.add(sun);
    S.add(box(60, 1, 30, 0x6cc65a, 0, -0.5, -6));

    this.field = new THREE.Group(); S.add(this.field);
    this.field.add(box(3, 0.12, 5, 0x8a5a34, 0, 0.03, -0.6));
    for (let x = -1; x <= 1; x++) for (let z = -2; z <= 1; z++) {
      this.field.add(mesh(new THREE.SphereGeometry(0.34, 8, 6), lam(0x6f4526), x, 0.05, z), mesh(new THREE.ConeGeometry(0.2, 0.5, 5), lam(0x3fae3f), x, 0.5, z));
    }
    this.stall = new THREE.Group(); S.add(this.stall);
    this.stall.add(brick(1.2, 1.1, 4, 0xc9793b, 0, 0.55, -0.6), brick(1.4, 0.15, 4.2, 0xe9b36c, 0, 1.15, -0.6));
    for (const z of [-2.5, 1.3]) this.stall.add(box(0.16, 3.2, 0.16, 0x9a6234, 0.4, 1.6, z));
    for (let i = 0; i < 6; i++) { const b = brick(1.9, 0.18, 0.72, i % 2 ? 0xffffff : 0xe5484d, 0.1, 3.2, -2.4 + i * 0.72, 0.72); b.rotation.z = 0.2; this.stall.add(b); }
    for (let i = 0; i < 7; i++) { const p = potato(0.24); p.position.set((i % 2) * 0.4 - 0.2, 1.4, -2 + i * 0.45); this.stall.add(p); }
  }

  // alba = [알바생, 시급, 빠른 손, 팁] 단계
  set(alba) {
    this.speed = Math.min(3, 1 + 0.2 * alba[2]);
    const n = Math.min(SHOWN, alba[0]);
    while (this.men.length > n) this.scene.remove(this.men.pop().g);
    while (this.men.length < n) {
      const i = this.men.length, ids = Object.keys(CHARS), id = ids[i % ids.length], g = character(id);
      const load = potato(0.32); load.position.set(1, 1.1, 0);
      const coin = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16), lam(0xffc21a, { emissive: 0x7a5200 })); coin.rotation.x = Math.PI / 2; coin.position.set(0.9, 2.6, 0);
      const puff = mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshLambertMaterial({ color: CHARS[id].puff, transparent: true, opacity: 0.8 })); puff.position.set(-1, 0.5, 0);
      g.add(load, coin, puff); this.scene.add(g);
      this.men.push({ g, load, coin, puff, z: 0.9 - (i % 4) * 0.95, at: (i * 0.618) % 1 });
    }
  }

  draw(dt) {
    this.t += dt;
    if ((this.odd = !this.odd) || !this.men.length) return; // 두 번에 한 번만 그려서 가볍게
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    if (this.size !== w + 'x' + h) {
      this.size = w + 'x' + h; this.r.setSize(w, h, false);
      const d = H / 2 / Math.tan((12.5 * Math.PI) / 180);
      this.cam.aspect = w / h; this.cam.position.set(0, 4.2, d); this.cam.lookAt(0, 1.5, 0); this.cam.updateProjectionMatrix();
      this.half = Math.min(9, (H * w) / h / 2 - 1.4); // 밭과 가게는 창의 양 끝에
      this.field.position.x = -this.half; this.stall.position.x = this.half;
    }
    const from = -this.half + 0.6, to = this.half - 2;
    for (const m of this.men) {
      const p = (this.t * 0.16 * this.speed + m.at) % 1, u = m.g.userData;
      const go = p < 0.25 ? 0 : p < 0.55 ? (p - 0.25) / 0.3 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      const digging = p < 0.25, walking = (p >= 0.25 && p < 0.55) || p >= 0.7, back = p >= 0.7;
      const step = Math.sin(this.t * 11 * this.speed);
      m.g.position.set(from + (to - from) * go, 0.57 + (walking ? Math.abs(step) * 0.12 : 0), m.z);
      m.g.rotation.set(0, back || digging ? Math.PI : 0, digging ? -0.35 - Math.abs(step) * 0.3 : 0);
      u.legs.forEach((l, j) => (l.rotation.z = Math.PI / 2 + (walking ? step * (j ? 0.6 : -0.6) : 0)));
      m.load.visible = p >= 0.25 && p < 0.58;
      const c = (p - 0.58) / 0.14; m.coin.visible = c > 0 && c < 1; m.coin.position.y = 2.5 + c * 0.9; m.coin.rotation.z = this.t * 6;
      // 캐다가 힘주면 우리처럼 뿡!
      const f = (p - 0.12) / 0.12; m.puff.visible = f > 0 && f < 1; m.puff.scale.setScalar(0.4 + f * 1.1); m.puff.position.x = -0.8 - f * 0.9; u.butt.scale.setScalar(m.puff.visible ? 1.35 : 1);
    }
    this.r.render(this.scene, this.cam);
  }
}
