// 꾸미기 화면. 첫 화면의 #dressUp 단추로 열고, 빙글 도는 캐릭터를 보며 고른다
import * as THREE from 'three';
import { character } from './view.js';
import { PARTS, savedLook } from './look.js';

export function initDress(getChar, onDone) {
  const $ = (id) => document.getElementById(id), el = document.createElement('div'); el.id = 'dress'; el.hidden = true;
  el.innerHTML = '<section class="card"><h1>꾸미기</h1><canvas aria-label="내 캐릭터"></canvas><div class="parts"></div><button class="go">다 했어요</button></section>'; document.body.append(el);
  let r, scene, cam, man, look, turn = 0, last = 0;
  const canvas = el.querySelector('canvas');
  const buttons = PARTS.map((p, k) => {
    const h = document.createElement('h2'), row = document.createElement('div'); h.textContent = p.name; row.className = 'opts'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', p.name); el.querySelector('.parts').append(h, row);
    return p.items.map((o, i) => {
      const b = document.createElement('button'); b.setAttribute('aria-label', o.name); b.title = o.name; if (o.icon) b.textContent = o.icon; else b.style.background = '#' + o.color.toString(16).padStart(6, '0');
      b.onclick = () => { look[k] = i; localStorage.setItem('ppung.look', JSON.stringify(look)); wear(); }; row.append(b); return b;
    });
  });
  function wear() { scene.remove(man); man = character(getChar(), look); scene.add(man); buttons.forEach((row, k) => row.forEach((b, i) => b.setAttribute('aria-pressed', look[k] === i))); }
  function frame(now) {
    if (el.hidden) return; requestAnimationFrame(frame);
    turn += Math.min(0.1, (now - last) / 1000 || 0); last = now; man.rotation.y = -Math.PI / 2 + Math.sin(turn * 0.9) * 1.1; // 앞모습을 중심으로 좌우로
    const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * r.getPixelRatio())) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    r.render(scene, cam);
  }
  $('dressUp').onclick = () => {
    if (!r) {
      r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2));
      scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xffffff, 0xb9d3e6, 2.4)); const sun = new THREE.DirectionalLight(0xfff2d6, 2); sun.position.set(3, 6, 6); scene.add(sun);
      cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50); cam.position.set(0, 2.2, 7.4); cam.lookAt(0, 1.5, 0);
    }
    look = savedLook(); turn = 0; $('menu').hidden = true; el.hidden = false; wear(); requestAnimationFrame(frame);
  };
  el.querySelector('.go').onclick = () => { el.hidden = true; $('menu').hidden = false; onDone(); };
}
