// Mini-Terre coupée en quart (réutilise createEarth), attachée à la caméra en bas à gauche,
// avec un point lumineux « tu es ici » et une flèche depuis la surface pour les altitudes.
import * as THREE from 'three';
import { createEarth } from '../../scene/earth.js';
import { STATIONS } from './stations.js';

const EARTH_RADIUS_KM = 6371;
// direction du point dans la coupe visible (x < 0 et z < 0)
const DIR = new THREE.Vector3(-0.6, 0.18, -0.6).normalize();

export function createMiniEarth(camera, scale = 3.2) {
  const earth = createEarth();
  earth.group.scale.setScalar(scale / 70); // rayons visuels 0..70 → 0..scale
  earth.setCutaway(true);

  const holder = new THREE.Group();
  holder.add(earth.group);
  holder.position.set(-2.1, -1.25, -5.6); // coin bas-gauche, espace caméra
  camera.add(holder);

  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ffd166' })
  );
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  const arrow = new THREE.ArrowHelper(DIR, new THREE.Vector3(), 1, '#ffd166', 0.28, 0.14);
  holder.add(dot, halo, arrow);

  let station = STATIONS[0];

  function setStation(s) {
    station = s;
    const r = (EARTH_RADIUS_KM - s.depthKm) / EARTH_RADIUS_KM; // 1 = surface
    const pos = DIR.clone().multiplyScalar(r * scale);
    dot.position.copy(pos);
    halo.position.copy(pos);
    arrow.visible = s.depthKm < 0;
    if (s.depthKm < 0) {
      const surf = DIR.clone().multiplyScalar(scale);
      arrow.position.copy(surf);
      arrow.setDirection(DIR);
      arrow.setLength(Math.max(0.2, (r - 1) * scale), 0.28, 0.14);
    }
  }

  function update(t) {
    earth.update(t);
    const pulse = 1 + Math.sin(t * 3) * 0.25;
    halo.scale.setScalar(pulse);
    halo.material.opacity = 0.25 + Math.sin(t * 3) * 0.12;
  }

  function dispose() {
    camera.remove(holder);
  }

  setStation(STATIONS[0]);
  return { holder, setStation, update, dispose };
}
