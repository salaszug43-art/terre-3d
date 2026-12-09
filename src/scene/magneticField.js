// Lignes de champ d'un dipôle magnétique autour de la Terre (axe = Y, vers le nord).
// r = L · sin²θ, dessinées seulement à l'extérieur de la Terre solide.
import * as THREE from 'three';
import { realToVisual } from '../physics/scaleMap.js';
import { EARTH_RADIUS_KM } from '../config/constants.js';

function toVisual(x, y, z, target) {
  const r = Math.hypot(x, y, z) || 1;
  const f = realToVisual(r) / r;
  target.set(x * f, y * f, z * f);
  return target;
}

export function createMagneticField() {
  const group = new THREE.Group();
  group.name = 'Champ magnetique';
  const tmp = new THREE.Vector3();
  const colorA = new THREE.Color('#5ce1ff');
  const colorB = new THREE.Color('#c084fc');

  const shells = [9000, 13000, 18000, 25000, 34000];
  const phis = 8;

  for (const L of shells) {
    const sinEdge = Math.sqrt(EARTH_RADIUS_KM / L);
    if (sinEdge >= 1) continue;
    const thetaA = Math.asin(sinEdge);
    const thetaB = Math.PI - thetaA;
    for (let p = 0; p < phis; p++) {
      const phi = (p / phis) * Math.PI * 2;
      const steps = 64;
      const positions = [];
      const colors = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const theta = thetaA + (thetaB - thetaA) * t;
        const r = L * Math.sin(theta) ** 2;
        const x = r * Math.sin(theta) * Math.cos(phi);
        const y = r * Math.cos(theta);
        const z = r * Math.sin(theta) * Math.sin(phi);
        toVisual(x, y, z, tmp);
        positions.push(tmp.x, tmp.y, tmp.z);
        const c = colorA.clone().lerp(colorB, Math.abs(t - 0.5) * 2);
        colors.push(c.r, c.g, c.b);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      line.frustumCulled = false;
      line.renderOrder = 6;
      group.add(line);
    }
  }

  group.visible = false;
  return {
    group,
    setVisible(v) {
      group.visible = v;
    },
  };
}
