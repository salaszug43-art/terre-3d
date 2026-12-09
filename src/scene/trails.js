// Courtes traînées lumineuses derrière chaque goutte et la sonde.
// Une seule géométrie de segments pour rester léger avec 2 500 gouttes.
import * as THREE from 'three';
import { realToVisual } from '../physics/scaleMap.js';

const LEN = 7;

export function createTrails(scene, max) {
  const hist = new Float32Array(max * LEN * 3);
  const count = new Uint8Array(max);
  const maxVerts = max * (LEN - 1) * 2;
  const positions = new Float32Array(maxVerts * 3);
  const colors = new Float32Array(maxVerts * 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setDrawRange(0, 0);

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, material);
  lines.frustumCulled = false;
  lines.renderOrder = 9;
  scene.add(lines);

  const drop = new THREE.Color('#7ee7ff');
  const probe = new THREE.Color('#ff5a86');

  function pushPoint(i, x, y, z) {
    const base = i * LEN;
    const n = count[i];
    if (n < LEN) {
      const o = (base + n) * 3;
      hist[o] = x;
      hist[o + 1] = y;
      hist[o + 2] = z;
      count[i] = n + 1;
      return;
    }
    hist.copyWithin(base * 3, (base + 1) * 3, (base + LEN) * 3);
    const o = (base + LEN - 1) * 3;
    hist[o] = x;
    hist[o + 1] = y;
    hist[o + 2] = z;
  }

  function update(particles, enabled, xray) {
    lines.visible = enabled;
    if (!enabled) return;
    material.depthTest = !xray;

    const P = particles.pos;
    let v = 0;
    for (let i = 0; i < particles.max; i++) {
      if (!particles.alive[i]) {
        count[i] = 0;
        continue;
      }
      const k = i * 3;
      const r = Math.hypot(P[k], P[k + 1], P[k + 2]);
      const f = r > 0 ? realToVisual(r) / r : 0;
      pushPoint(i, P[k] * f, P[k + 1] * f, P[k + 2] * f);
      const n = count[i];
      if (n < 2) continue;
      const isProbe = i === particles.probe;
      const col = isProbe ? probe : drop;
      const base = i * LEN;
      for (let s = 1; s < n; s++) {
        const a = (base + s - 1) * 3;
        const b = (base + s) * 3;
        const fade = s / (n - 1);
        const alpha = fade * (isProbe ? 1 : 0.55);
        positions[v * 3] = hist[a];
        positions[v * 3 + 1] = hist[a + 1];
        positions[v * 3 + 2] = hist[a + 2];
        colors[v * 3] = col.r * alpha;
        colors[v * 3 + 1] = col.g * alpha;
        colors[v * 3 + 2] = col.b * alpha;
        v++;
        positions[v * 3] = hist[b];
        positions[v * 3 + 1] = hist[b + 1];
        positions[v * 3 + 2] = hist[b + 2];
        colors[v * 3] = col.r * alpha;
        colors[v * 3 + 1] = col.g * alpha;
        colors[v * 3 + 2] = col.b * alpha;
        v++;
      }
    }
    geo.setDrawRange(0, v);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  return { update };
}
