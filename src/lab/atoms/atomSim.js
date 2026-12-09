// Mini moteur de dynamique moléculaire (visuel mais avec de vraies vitesses thermiques).
// Unités : Å (distance), ps (temps), u (masse). 1 Å/ps = 100 m/s.
//  - 'lattice' : atomes retenus autour de leur place dans un cristal (ressort + agitation thermique)
//  - 'liquid'  : corps serrés qui se repoussent et glissent les uns contre les autres
//  - 'gas'     : molécules libres, chocs élastiques
import * as THREE from 'three';
import { SPECIES, MOLECULES, kTm } from './species.js';

function gauss() {
  let u = 0;
  while (!u) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _qi = new THREE.Quaternion();
const _axis = new THREE.Vector3();

const GAMMA = 4; // frottement du thermostat (1/ps)
const OMEGA0 = 30; // pulsation de vibration dans le cristal (rad/ps) ≈ 5 THz

export class AtomSim {
  constructor(parent) {
    this.group = new THREE.Group();
    parent.add(this.group);
    this.bodies = [];
    this.meshes = [];
    this.geo = new THREE.SphereGeometry(1, 18, 12);
    this.boxLines = null;
    this.box = 20;
    this.boxTarget = 20;
    this.kind = 'lattice';
    this.T = 300;
    this.melted = false;
  }

  /**
   * @param {{box:number, kind:string, T:number, glow?:number, heat?:boolean,
   *   bodies:Array<{type:string, pos:THREE.Vector3, lattice?:boolean, free?:boolean, randomOrient?:boolean}>}} cfg
   */
  build(cfg) {
    this.disposeMeshes();
    this.box = this.boxTarget = cfg.box;
    this.kind = cfg.kind;
    this.T = cfg.T;
    this.melted = false;
    this.heatOn = !!cfg.heat;

    this.bodies = cfg.bodies.map((b) => {
      const mol = MOLECULES[b.type];
      const atoms = mol
        ? mol.atoms.map(([sp, x, y, z]) => ({ sp: SPECIES[sp], key: sp, off: new THREE.Vector3(x, y, z) }))
        : [{ sp: SPECIES[b.type], key: b.type, off: new THREE.Vector3() }];
      const mass = atoms.reduce((a, at) => a + at.sp.mass, 0);
      let I = atoms.reduce((a, at) => a + at.sp.mass * at.off.lengthSq(), 0);
      const q = new THREE.Quaternion();
      if (b.randomOrient) q.setFromAxisAngle(new THREE.Vector3().randomDirection(), Math.random() * Math.PI * 2);
      const s = Math.sqrt(kTm(this.T, mass));
      const vel = new THREE.Vector3(gauss() * s, gauss() * s, gauss() * s);
      const w = new THREE.Vector3();
      if (I > 0) {
        const sw = Math.sqrt(kTm(this.T, I));
        w.set(gauss() * sw, gauss() * sw, gauss() * sw);
      }
      // dans un cristal, on part déjà "chaud" : petits décalages thermiques autour de la place
      const pos = b.pos.clone();
      if (b.lattice) {
        const d = s / OMEGA0;
        pos.x += gauss() * d; pos.y += gauss() * d; pos.z += gauss() * d;
      }
      return {
        type: b.type,
        atoms, mass, I, q, vel, w,
        pos,
        // free : corps détaché du réseau (eau des pores, magma) — pas de ressort
        home: b.lattice && !b.free ? b.pos.clone() : null,
        homeQ: q.clone(),
        free: !!b.free,
        melted: false,
        tint: null,
        heat: 0,
        drift: new THREE.Vector3(),
        rc: mol ? mol.rc : SPECIES[b.type].rc,
        acc: new THREE.Vector3(),
      };
    });

    // Un InstancedMesh par espèce chimique
    const counts = {};
    for (const b of this.bodies) for (const a of b.atoms) counts[a.key] = (counts[a.key] || 0) + 1;
    const glow = cfg.glow ?? 0;
    this.meshByKey = {};
    for (const key in counts) {
      const sp = SPECIES[key];
      const mat = new THREE.MeshStandardMaterial({
        color: sp.color,
        roughness: 0.3,
        metalness: sp.metal,
        emissive: glow > 0 && sp.metal > 0.2 ? '#ff6a00' : '#000000',
        emissiveIntensity: glow,
      });
      const mesh = new THREE.InstancedMesh(this.geo, mat, counts[key]);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      if (this.heatOn) {
        // couleur par instance : teinte de chaleur (phonon) ou de fusion (magma)
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(counts[key] * 3), 3);
      }
      this.group.add(mesh);
      this.meshes.push(mesh);
      this.meshByKey[key] = mesh;
    }

    // Boîte de simulation
    this.boxLines = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: '#4fd1ff', transparent: true, opacity: 0.5 })
    );
    this.group.add(this.boxLines);
    this.render();
  }

  disposeMeshes() {
    for (const m of this.meshes) { this.group.remove(m); m.material.dispose(); m.dispose(); }
    this.meshes = [];
    if (this.boxLines) { this.group.remove(this.boxLines); this.boxLines.geometry.dispose(); }
  }

  /** Libère le cristal (plus de pression) : les atomes deviennent liquides. */
  setMelted(v) {
    this.melted = v;
    this.boxTarget = v ? this.box * 1.12 : this.box / 1.12;
    if (!v) {
      // on recristallise : retour vers les places d'origine
      for (const b of this.bodies) if (b.home) b.q.copy(b.homeQ);
    }
  }

  get effectiveKind() {
    if (this.kind === 'lattice' && this.melted) return 'liquid';
    return this.kind;
  }

  /** Corps d'un groupe (pour les phénomènes) : renvoie les indices des corps proches d'un point. */
  bodiesNear(point, radius) {
    return this.bodies.map((b, i) => (b.pos.distanceTo(point) <= radius ? i : -1)).filter((i) => i >= 0);
  }

  /** Le cristal capture un corps (cristallisation) : il se fige à sa place actuelle. */
  capture(b) {
    b.home = b.pos.clone();
    b.homeQ = b.q.clone();
    b.free = false;
    b.melted = false;
    b.tint = null;
    b.heat = 0;
  }

  /** Fusion d'un groupe de corps : ils quittent le réseau (magma) et dérivent vers drift. */
  setMeltCluster(indices, drift = new THREE.Vector3(0, 1, 0)) {
    for (const i of indices) {
      const b = this.bodies[i];
      if (!b) continue;
      b.free = true;
      b.melted = true;
      b.home = null;
      b.tint = '#ff8a3c';
      b.drift.copy(drift);
    }
  }

  step(dtFrame) {
    // la boîte grandit doucement si on enlève la pression
    if (Math.abs(this.box - this.boxTarget) > 1e-3) this.box += (this.boxTarget - this.box) * Math.min(1, dtFrame * 20);
    const kind = this.effectiveKind;
    const kT = (8314.46 * this.T) / 1e4; // u·Å²/ps²
    const kRep = (3 * kT) / 0.1; // raideur pour que le chevauchement typique soit ~0,3 Å
    const mMin = Math.min(...this.bodies.map((b) => b.mass));
    let dtMax;
    if (kind === 'lattice') dtMax = 0.1 / OMEGA0;
    else if (kind === 'liquid' || kind === 'crystallize') dtMax = 0.15 / Math.sqrt(kRep / mMin);
    else dtMax = 0.02;
    const n = Math.min(40, Math.max(1, Math.ceil(dtFrame / dtMax)));
    const h = dtFrame / n;
    for (let i = 0; i < n; i++) {
      if (kind === 'lattice') this.stepLattice(h);
      else if (kind === 'liquid') this.stepLiquid(h, kRep);
      else if (kind === 'crystallize') this.stepCrystallize(h, kRep);
      else this.stepGas(h);
    }
  }

  langevin(b, h) {
    const s = Math.sqrt(2 * GAMMA * kTm(this.T, b.mass) * h);
    b.vel.x += -GAMMA * b.vel.x * h + s * gauss();
    b.vel.y += -GAMMA * b.vel.y * h + s * gauss();
    b.vel.z += -GAMMA * b.vel.z * h + s * gauss();
    if (b.I > 0) {
      const sw = Math.sqrt(2 * GAMMA * kTm(this.T, b.I) * h);
      b.w.x += -GAMMA * b.w.x * h + sw * gauss();
      b.w.y += -GAMMA * b.w.y * h + sw * gauss();
      b.w.z += -GAMMA * b.w.z * h + sw * gauss();
    }
  }

  rotate(b, h) {
    const wl = b.w.length();
    if (wl < 1e-9) return;
    _axis.copy(b.w).divideScalar(wl);
    _q1.setFromAxisAngle(_axis, wl * h);
    b.q.premultiply(_q1);
  }

  stepLattice(h) {
    const w2 = OMEGA0 * OMEGA0;
    const half = this.box / 2;
    for (const b of this.bodies) {
      if (b.free) {
        // corps détaché du réseau (eau des pores, magma) : dérive + murs
        b.vel.addScaledVector(b.drift, h);
        this.langevin(b, h);
        b.pos.addScaledVector(b.vel, h);
        for (const ax of ['x', 'y', 'z']) {
          const lim = half - b.rc;
          if (b.pos[ax] > lim && b.vel[ax] > 0) b.vel[ax] *= -1;
          if (b.pos[ax] < -lim && b.vel[ax] < 0) b.vel[ax] *= -1;
        }
      } else {
        b.vel.addScaledVector(_v.subVectors(b.pos, b.home), -w2 * h);
        this.langevin(b, h);
        b.pos.addScaledVector(b.vel, h);
      }
      if (b.I > 0) {
        // petite libration autour de l'orientation du cristal
        _qi.copy(b.q).invert().premultiply(b.homeQ);
        const angle = 2 * Math.acos(Math.min(1, Math.abs(_qi.w)));
        if (angle > 1e-4) {
          _axis.set(_qi.x, _qi.y, _qi.z).normalize().multiplyScalar(Math.sign(_qi.w) * angle * w2 * h);
          b.w.add(_axis);
        }
        this.rotate(b, h);
      }
    }
  }

  /** Cristallisation (frontière noyau interne/externe) : liquide + corps figés sur leur place. */
  stepCrystallize(h, kRep) {
    const B = this.bodies;
    const half = this.box / 2;
    const w2 = OMEGA0 * OMEGA0;
    for (const b of B) b.acc.set(0, 0, 0);
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      for (let j = i + 1; j < B.length; j++) {
        const c = B[j];
        const dx = a.pos.x - c.pos.x, dy = a.pos.y - c.pos.y, dz = a.pos.z - c.pos.z;
        const dmin = a.rc + c.rc;
        if (Math.abs(dx) > dmin || Math.abs(dy) > dmin || Math.abs(dz) > dmin) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= dmin * dmin || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        const f = (kRep * (dmin - d)) / d;
        a.acc.x += (f * dx) / a.mass; a.acc.y += (f * dy) / a.mass; a.acc.z += (f * dz) / a.mass;
        c.acc.x -= (f * dx) / c.mass; c.acc.y -= (f * dy) / c.mass; c.acc.z -= (f * dz) / c.mass;
      }
    }
    for (const b of B) {
      for (const ax of ['x', 'y', 'z']) {
        const lim = half - b.rc * 0.6;
        if (b.pos[ax] > lim) b.acc[ax] -= (kRep * (b.pos[ax] - lim)) / b.mass;
        if (b.pos[ax] < -lim) b.acc[ax] -= (kRep * (b.pos[ax] + lim)) / b.mass;
      }
      if (b.home) {
        // figé dans le cristal : ressort vers la place + fort amortissement
        b.vel.addScaledVector(_v.subVectors(b.pos, b.home), -w2 * h);
        b.vel.multiplyScalar(Math.max(0, 1 - 14 * h));
        b.acc.set(0, 0, 0);
        if (b.I > 0) {
          b.w.multiplyScalar(Math.max(0, 1 - 14 * h));
          _qi.copy(b.q).invert().premultiply(b.homeQ);
          const angle = 2 * Math.acos(Math.min(1, Math.abs(_qi.w)));
          if (angle > 1e-4) {
            _axis.set(_qi.x, _qi.y, _qi.z).normalize().multiplyScalar(Math.sign(_qi.w) * angle * w2 * h);
            b.w.add(_axis);
          }
        }
      } else {
        b.vel.addScaledVector(b.acc, h);
        this.langevin(b, h);
      }
      b.pos.addScaledVector(b.vel, h);
      this.rotate(b, h);
    }
  }

  stepLiquid(h, kRep) {
    const B = this.bodies;
    const half = this.box / 2;
    for (const b of B) b.acc.set(0, 0, 0);
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      for (let j = i + 1; j < B.length; j++) {
        const c = B[j];
        const dx = a.pos.x - c.pos.x, dy = a.pos.y - c.pos.y, dz = a.pos.z - c.pos.z;
        const dmin = a.rc + c.rc;
        if (Math.abs(dx) > dmin || Math.abs(dy) > dmin || Math.abs(dz) > dmin) continue;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= dmin * dmin || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        const f = (kRep * (dmin - d)) / d;
        a.acc.x += (f * dx) / a.mass; a.acc.y += (f * dy) / a.mass; a.acc.z += (f * dz) / a.mass;
        c.acc.x -= (f * dx) / c.mass; c.acc.y -= (f * dy) / c.mass; c.acc.z -= (f * dz) / c.mass;
      }
    }
    for (const b of B) {
      // murs de la boîte
      for (const ax of ['x', 'y', 'z']) {
        const lim = half - b.rc * 0.6;
        if (b.pos[ax] > lim) b.acc[ax] -= (kRep * (b.pos[ax] - lim)) / b.mass;
        if (b.pos[ax] < -lim) b.acc[ax] -= (kRep * (b.pos[ax] + lim)) / b.mass;
      }
      b.vel.addScaledVector(b.acc, h);
      this.langevin(b, h);
      b.pos.addScaledVector(b.vel, h);
      this.rotate(b, h);
    }
  }

  stepGas(h) {
    const B = this.bodies;
    const half = this.box / 2;
    for (const b of B) {
      b.pos.addScaledVector(b.vel, h);
      for (const ax of ['x', 'y', 'z']) {
        const lim = half - b.rc;
        if (b.pos[ax] > lim && b.vel[ax] > 0) b.vel[ax] *= -1;
        if (b.pos[ax] < -lim && b.vel[ax] < 0) b.vel[ax] *= -1;
      }
      this.rotate(b, h);
    }
    for (let i = 0; i < B.length; i++)
      for (let j = i + 1; j < B.length; j++) {
        const a = B[i], c = B[j];
        _v.subVectors(a.pos, c.pos);
        const d = _v.length();
        if (d >= a.rc + c.rc || d < 1e-6) continue;
        _v.divideScalar(d);
        const vn = _s.subVectors(a.vel, c.vel).dot(_v);
        if (vn >= 0) continue;
        const J = (-2 * vn) / (1 / a.mass + 1 / c.mass);
        a.vel.addScaledVector(_v, J / a.mass);
        c.vel.addScaledVector(_v, -J / c.mass);
      }
  }

  render() {
    const idx = {};
    const _c = new THREE.Color();
    const heatC = new THREE.Color('#ffdd55');
    for (const b of this.bodies)
      for (const a of b.atoms) {
        const mesh = this.meshByKey[a.key];
        const i = (idx[a.key] = (idx[a.key] ?? -1) + 1);
        _v.copy(a.off).applyQuaternion(b.q).add(b.pos);
        _s.setScalar(a.sp.vis);
        _m.compose(_v, _qi.identity(), _s);
        mesh.setMatrixAt(i, _m);
        if (mesh.instanceColor) {
          _c.set(b.tint || a.sp.color);
          if (b.heat > 0) _c.lerp(heatC, Math.min(1, b.heat));
          mesh.setColorAt(i, _c);
        }
      }
    for (const m of this.meshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (this.boxLines) this.boxLines.scale.setScalar(this.box);
  }

  /** Vitesse moyenne (m/s) et température mesurée (K). */
  stats() {
    let sv = 0, smv2 = 0;
    for (const b of this.bodies) {
      const v2 = b.vel.lengthSq();
      sv += Math.sqrt(v2);
      smv2 += b.mass * v2;
    }
    const N = this.bodies.length || 1;
    return { meanSpeed: (sv / N) * 100, T: (smv2 / N) * 1e4 / (3 * 8314.46), count: this.bodies.reduce((a, b) => a + b.atoms.length, 0) };
  }
}
