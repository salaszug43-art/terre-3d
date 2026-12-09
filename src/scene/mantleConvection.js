// Petites particules dans le quart ouvert : montée chaude, descente froide.
// Elles restent dans le manteau visuel (unités 3D), pas dans les km réels.
import * as THREE from 'three';
import { LAYER_BY_ID } from '../config/layers.js';

const INNER = LAYER_BY_ID.mantle.visInner;
const OUTER = LAYER_BY_ID.mantle.visOuter;
const CELLS = 6;
const PER_CELL = 80;

export function createMantleConvection() {
  const total = CELLS * PER_CELL;
  const phase = new Float32Array(total);
  const speed = new Float32Array(total);
  const phi = new Float32Array(total);
  const theta0 = new Float32Array(total);

  for (let c = 0; c < CELLS; c++) {
    for (let k = 0; k < PER_CELL; k++) {
      const i = c * PER_CELL + k;
      phase[i] = Math.random() * Math.PI * 2;
      speed[i] = 0.16 + Math.random() * 0.1;
      // Quart ouvert : x > 0 et z > 0 (la matière y a été enlevée).
      phi[i] = 0.18 + ((c + Math.random() * 0.7) / CELLS) * (Math.PI / 2 - 0.28);
      theta0[i] = 0.55 + Math.random() * 1.15;
    }
  }

  const geo = new THREE.SphereGeometry(0.42, 8, 6);
  const mat = new THREE.MeshBasicMaterial({ color: '#ff4d3a' });
  const mesh = new THREE.InstancedMesh(geo, mat, total);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;

  const color = new THREE.Color();
  const hot = new THREE.Color('#ff5a3c');
  const cold = new THREE.Color('#6a1a2a');
  const dummy = new THREE.Object3D();
  const radial = new THREE.Vector3();
  const south = new THREE.Vector3();

  const group = new THREE.Group();
  group.name = 'Convection';
  group.add(mesh);

  const mid = (INNER + OUTER) / 2;
  const amp = (OUTER - INNER) * 0.36;

  function update(dt) {
    for (let i = 0; i < total; i++) {
      phase[i] += speed[i] * dt;
      const u = phase[i];
      const rising = Math.cos(u) > 0;
      const r = mid + Math.sin(u) * amp;
      const shift = Math.cos(u) * amp * 0.85;
      const th = theta0[i];
      const ph = phi[i];
      radial.set(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
      south.set(Math.cos(th) * Math.cos(ph), -Math.sin(th), Math.cos(th) * Math.sin(ph));
      dummy.position.copy(radial).multiplyScalar(r).addScaledVector(south, shift);
      const rr = dummy.position.length() || 1;
      const clamped = Math.min(OUTER - 0.6, Math.max(INNER + 0.6, rr));
      dummy.position.multiplyScalar(clamped / rr);
      dummy.scale.setScalar(rising ? 1.15 : 0.75);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.copy(cold).lerp(hot, rising ? 1 : 0.25);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  // Première pose pour éviter un flash à l'origine.
  update(0);

  return {
    group,
    update,
    setVisible(v) {
      group.visible = v;
    },
  };
}
