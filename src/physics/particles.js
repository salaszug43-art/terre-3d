// Gouttes d'eau : gravité vers le centre + collisions entre gouttes (grille spatiale).
// Positions en km, vitesses en km/s. Rendu en InstancedMesh (une seule draw call).
import * as THREE from 'three';
import { gravityAt } from './gravity.js';
import { realToVisual } from './scaleMap.js';
import { SURFACE_KM, KILL_RADIUS_KM } from '../config/constants.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();
const SLOW = new THREE.Color('#4cc9f0');
const FAST = new THREE.Color('#ffffff');
const PROBE = new THREE.Color('#ff2e63');

export class ParticleSystem {
  constructor(scene, max = 2500, radiusKm = 45) {
    this.max = max;
    this.radiusKm = radiusKm;
    this.visRadius = 0.45;
    this.pos = new Float64Array(max * 3);
    this.vel = new Float64Array(max * 3);
    this.alive = new Uint8Array(max);
    this.free = [];
    for (let i = max - 1; i >= 0; i--) this.free.push(i);
    this.aliveCount = 0;
    this.absorbed = 0;
    this.probe = -1;
    this.probeInfo = null;
    this.grid = new Map();

    const geo = new THREE.SphereGeometry(1, 12, 8);
    this.material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.25,
      metalness: 0.1,
      emissive: '#0b3a5c',
      emissiveIntensity: 0.7,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) {
      this.mesh.setMatrixAt(i, _m);
      this.mesh.setColorAt(i, SLOW);
    }
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  get full() {
    return this.free.length === 0;
  }

  spawn(x, y, z, vx = 0, vy = 0, vz = 0) {
    if (!this.free.length) return -1;
    const i = this.free.pop();
    const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.alive[i] = 1;
    this.aliveCount++;
    return i;
  }

  kill(i) {
    if (!this.alive[i]) return;
    this.alive[i] = 0;
    this.free.push(i);
    this.aliveCount--;
    if (i === this.probe) this.probe = -1;
  }

  /** Une goutte apparaît au hasard autour de la Terre, à l'altitude donnée. */
  spawnRain(altKm) {
    const u = Math.random() * 2 - 1;
    const phi = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r = SURFACE_KM + altKm * (0.85 + Math.random() * 0.3);
    return this.spawn(s * Math.cos(phi) * r, u * r, s * Math.sin(phi) * r);
  }

  /** Sonde rouge lâchée depuis la surface, dans la partie ouverte : elle tombe à travers le centre. */
  launchProbe() {
    if (this.probe >= 0) this.kill(this.probe);
    const dir = new THREE.Vector3(0.2, 1, 0.2).normalize();
    const r = SURFACE_KM + 10;
    this.probe = this.spawn(dir.x * r, dir.y * r, dir.z * r);
    this.probeInfo = { t: 0, dir, minR: Infinity, centerTime: null, crossings: 0, side: 1 };
  }

  clear() {
    for (let i = 0; i < this.max; i++) this.kill(i);
    this.absorbed = 0;
    this.probeInfo = null;
  }

  step(dt, s) {
    const P = this.pos;
    const V = this.vel;
    const friction = s.mode === 'core' ? s.internalFriction : 0;
    const damp = Math.exp(-friction * dt);

    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) continue;
      const k = i * 3;
      let x = P[k], y = P[k + 1], z = P[k + 2];
      const r = Math.hypot(x, y, z) || 1e-6;
      const a = gravityAt(r) / 1000; // m/s² -> km/s²
      V[k] -= (a * x / r) * dt;
      V[k + 1] -= (a * y / r) * dt;
      V[k + 2] -= (a * z / r) * dt;
      if (friction > 0 && r < SURFACE_KM) {
        V[k] *= damp; V[k + 1] *= damp; V[k + 2] *= damp;
      }
      x += V[k] * dt; y += V[k + 1] * dt; z += V[k + 2] * dt;
      P[k] = x; P[k + 1] = y; P[k + 2] = z;
      const r2 = Math.hypot(x, y, z);
      if (s.mode === 'realistic' && r2 <= SURFACE_KM && i !== this.probe) {
        this.kill(i);
        this.absorbed++;
        continue;
      }
      if (r2 > KILL_RADIUS_KM) this.kill(i);
    }

    // Suivi de la sonde
    if (this.probe >= 0 && this.probeInfo) {
      const k = this.probe * 3;
      const info = this.probeInfo;
      info.t += dt;
      const r = Math.hypot(P[k], P[k + 1], P[k + 2]);
      info.minR = Math.min(info.minR, r);
      if (info.centerTime === null && r < 200) info.centerTime = info.t;
      const side = Math.sign(P[k] * info.dir.x + P[k + 1] * info.dir.y + P[k + 2] * info.dir.z) || info.side;
      if (side !== info.side) { info.crossings++; info.side = side; }
    }
  }

  /** Collisions élastiques entre gouttes (masses égales) avec une grille spatiale. */
  collide(e) {
    const P = this.pos, V = this.vel;
    const R2 = this.radiusKm * 2;
    const inv = 1 / R2;
    const grid = this.grid;
    grid.clear();
    const key = (ix, iy, iz) => Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ Math.imul(iz, 83492791);
    const cells = new Int32Array(this.max * 3);

    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) continue;
      const k = i * 3;
      const ix = Math.floor(P[k] * inv), iy = Math.floor(P[k + 1] * inv), iz = Math.floor(P[k + 2] * inv);
      cells[k] = ix; cells[k + 1] = iy; cells[k + 2] = iz;
      const h = key(ix, iy, iz);
      let arr = grid.get(h);
      if (!arr) grid.set(h, (arr = []));
      arr.push(i);
    }

    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) continue;
      const ki = i * 3;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) {
            const arr = grid.get(key(cells[ki] + dx, cells[ki + 1] + dy, cells[ki + 2] + dz));
            if (!arr) continue;
            for (const j of arr) {
              if (j <= i) continue;
              const kj = j * 3;
              const ddx = P[ki] - P[kj], ddy = P[ki + 1] - P[kj + 1], ddz = P[ki + 2] - P[kj + 2];
              const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
              if (d2 >= R2 * R2 || d2 < 1e-9) continue;
              const d = Math.sqrt(d2);
              const nx = ddx / d, ny = ddy / d, nz = ddz / d;
              const push = (R2 - d) / 2;
              P[ki] += nx * push; P[ki + 1] += ny * push; P[ki + 2] += nz * push;
              P[kj] -= nx * push; P[kj + 1] -= ny * push; P[kj + 2] -= nz * push;
              const vn = (V[ki] - V[kj]) * nx + (V[ki + 1] - V[kj + 1]) * ny + (V[ki + 2] - V[kj + 2]) * nz;
              if (vn < 0) {
                const J = (-(1 + e) * vn) / 2;
                V[ki] += J * nx; V[ki + 1] += J * ny; V[ki + 2] += J * nz;
                V[kj] -= J * nx; V[kj + 1] -= J * ny; V[kj + 2] -= J * nz;
              }
            }
          }
    }
  }

  updateMesh(xray) {
    this.material.depthTest = !xray;
    const P = this.pos, V = this.vel;
    for (let i = 0; i < this.max; i++) {
      if (!this.alive[i]) {
        _m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, _m);
        continue;
      }
      const k = i * 3;
      const r = Math.hypot(P[k], P[k + 1], P[k + 2]);
      const f = r > 0 ? realToVisual(r) / r : 0;
      _p.set(P[k] * f, P[k + 1] * f, P[k + 2] * f);
      const isProbe = i === this.probe;
      _s.setScalar(isProbe ? this.visRadius * 2.6 : this.visRadius);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
      if (isProbe) _c.copy(PROBE);
      else {
        const speed = Math.hypot(V[k], V[k + 1], V[k + 2]);
        _c.copy(SLOW).lerp(FAST, Math.min(speed / 8, 1));
      }
      this.mesh.setColorAt(i, _c);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
