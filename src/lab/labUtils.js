// Briques communes du laboratoire : salle, règle, silhouette humaine, étiquettes texte.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export function textLabel(html, className = 'lab-tag') {
  const div = document.createElement('div');
  div.className = className;
  div.innerHTML = html;
  const obj = new CSS2DObject(div);
  return obj;
}

/** Salle de labo : sol quadrillé, deux murs, lumières. */
export function addLabRoom(scene, { size = 10, wallColor = '#121826' } = {}) {
  scene.background = new THREE.Color('#0b0f18');
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color: '#1a2130', roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const grid = new THREE.GridHelper(size, size * 4, '#2c4a6e', '#1d2a3c');
  grid.position.y = 0.001;
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.95 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(size, 4), wallMat);
  back.position.set(0, 2, -size / 2 + 2);
  scene.add(back);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(size, 4), wallMat);
  side.rotation.y = Math.PI / 2;
  side.position.set(-size / 2 + 2, 2, 0);
  scene.add(side);

  scene.add(new THREE.AmbientLight('#ffffff', 0.45));
  scene.add(new THREE.HemisphereLight('#cfe2ff', '#1a1208', 0.6));
  const key = new THREE.DirectionalLight('#fff3e0', 2.2);
  key.position.set(3, 5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#7aa7ff', 0.6);
  rim.position.set(-3, 2, -2);
  scene.add(rim);
}

/** Paillasse (table de labo). */
export function makeBench(width = 1.4, depth = 0.6, height = 0.9) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.04, depth),
    new THREE.MeshStandardMaterial({ color: '#e9edf3', roughness: 0.4 })
  );
  top.position.y = height - 0.02;
  g.add(top);
  const legMat = new THREE.MeshStandardMaterial({ color: '#4a5568', metalness: 0.6, roughness: 0.4 });
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, height - 0.04, 0.04), legMat);
      leg.position.set((x * (width - 0.1)) / 2, (height - 0.04) / 2, (z * (depth - 0.1)) / 2);
      g.add(leg);
    }
  return g;
}

/** Règle verticale graduée. length en mètres, base en y=0 du groupe. */
export function makeRuler(length, { step = 0.1, labelEvery = 0.5, unit = (v) => `${Math.round(v * 100)} cm`, width = 0.03 } = {}) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(width, length, 0.004),
    new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.5 })
  );
  bar.position.y = length / 2;
  g.add(bar);
  const tickMat = new THREE.MeshBasicMaterial({ color: '#1b1b1b' });
  const n = Math.round(length / step);
  for (let i = 0; i <= n; i++) {
    const y = i * step;
    const major = Math.abs(y / labelEvery - Math.round(y / labelEvery)) < 1e-6;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(width * (major ? 0.8 : 0.45), length / 400 + 0.0008, 0.006), tickMat);
    tick.position.set(-width * (major ? 0.1 : 0.275), y, 0.002);
    g.add(tick);
    if (major) {
      const lbl = textLabel(unit(y), 'lab-ruler');
      lbl.position.set(width * 0.7, y, 0);
      lbl.center.set(0, 0.5);
      g.add(lbl);
    }
  }
  return g;
}

/** Silhouette humaine simple pour comparer les tailles. */
export function makeHuman(height = 1.75) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#8fa3c0', roughness: 0.7 });
  const headR = height * 0.065;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(height * 0.1, height * 0.62, 8, 16), mat);
  body.position.y = height * 0.1 + (height * 0.62) / 2 + 0.02;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(headR, 24, 16), mat);
  head.position.y = height - headR;
  g.add(head);
  return g;
}
