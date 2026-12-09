// Molécules d'eau H2O géantes qui se percutent (choc élastique) puis tombent vers la Terre.
import * as THREE from 'three';
import { gravityAt } from './gravity.js';
import { realToVisual } from './scaleMap.js';
import { SURFACE_KM, KILL_RADIUS_KM } from '../config/constants.js';

const MAX_MOLECULES = 20;
const _axis = new THREE.Vector3();
const _dq = new THREE.Quaternion();

export class MoleculeSystem {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.flashes = [];
    this.bonds = [];
    this.radiusKm = 220; // rayon de collision
    this.collisions = 0;
    this.matBondLink = new THREE.MeshBasicMaterial({
      color: '#9be7ff',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.geoAtom = new THREE.SphereGeometry(1, 24, 16);
    this.geoBond = new THREE.CylinderGeometry(0.25, 0.25, 1, 10);
    this.matO = new THREE.MeshStandardMaterial({ color: '#ff3b3b', roughness: 0.35, emissive: '#550000', emissiveIntensity: 0.5 });
    this.matH = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.35, emissive: '#333333', emissiveIntensity: 0.4 });
    this.matBond = new THREE.MeshStandardMaterial({ color: '#9aa4b2', roughness: 0.5 });
    this.matFlash = new THREE.MeshBasicMaterial({ color: '#9be7ff', transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    this.materials = [this.matO, this.matH, this.matBond];
  }

  makeMesh() {
    const g = new THREE.Group();
    const O = new THREE.Mesh(this.geoAtom, this.matO);
    O.scale.setScalar(1.5);
    g.add(O);
    const half = THREE.MathUtils.degToRad(104.5 / 2); // angle H-O-H de l'eau
    const L = 2.3;
    for (const sgn of [-1, 1]) {
      const p = new THREE.Vector3(Math.sin(half) * L * sgn, -Math.cos(half) * L, 0);
      const H = new THREE.Mesh(this.geoAtom, this.matH);
      H.position.copy(p);
      g.add(H);
      const bond = new THREE.Mesh(this.geoBond, this.matBond);
      bond.position.copy(p).multiplyScalar(0.5);
      bond.scale.y = L;
      bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
      g.add(bond);
    }
    g.renderOrder = 11;
    g.traverse((o) => (o.renderOrder = 11));
    return g;
  }

  add(p, v) {
    const mesh = this.makeMesh();
    this.scene.add(mesh);
    const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.004);
    this.items.push({ p: p.clone(), v: v.clone(), mesh, spin, q: new THREE.Quaternion(), cluster: null });
  }

  remove(it) {
    this.scene.remove(it.mesh);
    if (it.cluster) {
      it.cluster.members = it.cluster.members.filter((m) => m !== it);
      if (it.cluster.members.length < 2) {
        for (const m of it.cluster.members) m.cluster = null;
      }
    }
    this.bonds = this.bonds.filter((b) => {
      if (b.a === it || b.b === it) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        return false;
      }
      return true;
    });
    this.items.splice(this.items.indexOf(it), 1);
  }

  /** Nombre d'amas (groupes d'au moins 2 molécules collées). */
  get clusterCount() {
    const seen = new Set();
    let n = 0;
    for (const it of this.items) {
      if (it.cluster && it.cluster.members.length > 1 && !seen.has(it.cluster)) {
        seen.add(it.cluster);
        n++;
      }
    }
    return n;
  }

  stick(A, B) {
    if (A.cluster && A.cluster === B.cluster) return;
    const cluster = A.cluster || { members: [A] };
    A.cluster = cluster;
    const other = B.cluster;
    if (other && other !== cluster) {
      for (const m of other.members) {
        m.cluster = cluster;
        if (!cluster.members.includes(m)) cluster.members.push(m);
      }
    } else if (!cluster.members.includes(B)) {
      B.cluster = cluster;
      cluster.members.push(B);
    }
    const v = new THREE.Vector3();
    for (const m of cluster.members) v.add(m.v);
    v.multiplyScalar(1 / cluster.members.length);
    for (const m of cluster.members) m.v.copy(v);

    const link = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 8), this.matBondLink);
    link.renderOrder = 12;
    this.scene.add(link);
    this.bonds.push({ a: A, b: B, mesh: link });
    this.flash(new THREE.Vector3().addVectors(A.p, B.p).multiplyScalar(0.5));
  }

  enforceClusters() {
    const seen = new Set();
    const R = this.radiusKm * 2;
    for (const it of this.items) {
      const c = it.cluster;
      if (!c || c.members.length < 2 || seen.has(c)) continue;
      seen.add(c);
      const v = new THREE.Vector3();
      for (const m of c.members) v.add(m.v);
      v.multiplyScalar(1 / c.members.length);
      for (const m of c.members) m.v.copy(v);
      for (let a = 0; a < c.members.length; a++) {
        for (let b = a + 1; b < c.members.length; b++) {
          const A = c.members[a];
          const B = c.members[b];
          const d = new THREE.Vector3().subVectors(A.p, B.p);
          const dist = d.length() || 1e-6;
          if (dist > R * 2.2) continue;
          const n = d.multiplyScalar(1 / dist);
          const err = dist - R;
          A.p.addScaledVector(n, -err * 0.5);
          B.p.addScaledVector(n, err * 0.5);
        }
      }
    }
  }

  /** Deux molécules lancées l'une contre l'autre au-dessus de la partie ouverte de la Terre. */
  launchPair(speedKmS = 3, altKm = 6000) {
    while (this.items.length > MAX_MOLECULES - 2) this.remove(this.items[0]);
    const dir = new THREE.Vector3(0.5, 0.8, 0.5).normalize();
    const c = dir.clone().multiplyScalar(SURFACE_KM + altKm);
    const t = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const spread = 2000;
    this.add(c.clone().addScaledVector(t, -spread), t.clone().multiplyScalar(speedKmS));
    this.add(c.clone().addScaledVector(t, spread), t.clone().multiplyScalar(-speedKmS));
  }

  clear() {
    for (const it of [...this.items]) this.remove(it);
    for (const f of this.flashes) this.scene.remove(f.mesh);
    this.flashes = [];
    this.collisions = 0;
  }

  flash(posKm) {
    const mesh = new THREE.Mesh(this.geoAtom, this.matFlash.clone());
    const r = posKm.length();
    mesh.position.copy(posKm).multiplyScalar(r > 0 ? realToVisual(r) / r : 0);
    mesh.renderOrder = 12;
    this.scene.add(mesh);
    this.flashes.push({ mesh, life: 1 });
  }

  step(dt, s) {
    const R = this.radiusKm;
    const e = s.restitution;
    const damp = s.mode === 'core' ? Math.exp(-s.internalFriction * dt) : 1;

    for (const it of [...this.items]) {
      const r = it.p.length() || 1e-6;
      const a = gravityAt(r) / 1000;
      it.v.addScaledVector(it.p, (-a / r) * dt);
      if (r < SURFACE_KM) it.v.multiplyScalar(damp);
      it.p.addScaledVector(it.v, dt);

      // En mode réaliste, les molécules rebondissent sur l'océan
      if (s.mode === 'realistic') {
        const rr = it.p.length();
        const minR = SURFACE_KM + R;
        if (rr < minR) {
          const n = it.p.clone().divideScalar(rr);
          it.p.copy(n).multiplyScalar(minR);
          const vn = it.v.dot(n);
          if (vn < 0) it.v.addScaledVector(n, -(1 + e) * vn);
          it.v.multiplyScalar(0.995);
        }
      }

      // Rotation propre
      const w = it.spin.length();
      if (w > 0) {
        _axis.copy(it.spin).divideScalar(w);
        _dq.setFromAxisAngle(_axis, w * dt);
        it.q.premultiply(_dq);
      }

      if (it.p.length() > KILL_RADIUS_KM) this.remove(it);
    }

    // Chocs entre molécules (les amas déjà collés sont tenus par enforceClusters)
    const list = this.items;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j];
        if (A.cluster && A.cluster === B.cluster) continue;
        const d = new THREE.Vector3().subVectors(A.p, B.p);
        const dist = d.length();
        if (dist >= 2 * R || dist < 1e-6) continue;
        const n = d.divideScalar(dist);
        const push = (2 * R - dist) / 2;
        A.p.addScaledVector(n, push);
        B.p.addScaledVector(n, -push);
        const vn = new THREE.Vector3().subVectors(A.v, B.v).dot(n);
        if (vn < 0) {
          const impact = Math.abs(vn);
          if (s.stickyMolecules && impact >= s.stickySpeed) {
            this.collisions++;
            this.stick(A, B);
            continue;
          }
          const J = (-(1 + e) * vn) / 2;
          A.v.addScaledVector(n, J);
          B.v.addScaledVector(n, -J);
          if (impact > 0.3) {
            this.collisions++;
            this.flash(new THREE.Vector3().addVectors(A.p, B.p).multiplyScalar(0.5));
            const kick = Math.min(impact, 10) * 0.003;
            A.spin.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(kick));
            B.spin.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(kick));
          }
        }
      }
    }
    this.enforceClusters();
  }

  updateVisuals(xray, realDt) {
    for (const m of this.materials) m.depthTest = !xray;
    const up = new THREE.Vector3(0, 1, 0);
    const mid = new THREE.Vector3();
    const dir = new THREE.Vector3();
    for (const it of this.items) {
      const r = it.p.length();
      it.mesh.position.copy(it.p).multiplyScalar(r > 0 ? realToVisual(r) / r : 0);
      it.mesh.quaternion.copy(it.q);
    }
    for (const b of this.bonds) {
      const ra = b.a.p.length();
      const rb = b.b.p.length();
      const pa = b.a.p.clone().multiplyScalar(ra > 0 ? realToVisual(ra) / ra : 0);
      const pb = b.b.p.clone().multiplyScalar(rb > 0 ? realToVisual(rb) / rb : 0);
      mid.addVectors(pa, pb).multiplyScalar(0.5);
      dir.subVectors(pb, pa);
      const len = dir.length() || 1e-6;
      b.mesh.position.copy(mid);
      b.mesh.scale.set(1, len, 1);
      b.mesh.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / len));
    }
    for (const f of [...this.flashes]) {
      f.life -= realDt * 1.2;
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        f.mesh.material.dispose();
        this.flashes.splice(this.flashes.indexOf(f), 1);
        continue;
      }
      f.mesh.scale.setScalar(2 + (1 - f.life) * 10);
      f.mesh.material.opacity = f.life;
    }
  }
}
