// La chambre de collision 3D : décor (AtomSim) + collision vedette (corps rigides,
// Born-Mayer + Coulomb écranté) + les phénomènes de chaque station + les réactions scriptées.
// Unités : Å, ps, u. « Modèle simplifié » : les réactions sont des événements scriptés.
import * as THREE from 'three';
import { SPECIES, MOLECULES, vRms } from '../atoms/species.js';
import { AtomSim } from '../atoms/atomSim.js';
import { textLabel } from '../labUtils.js';
import { STATIONS, stationTempK } from './stations.js';
import { A_REP, RHO, CUT, H_STEP, coulomb } from './forces.js';
import { findRule } from './reactions.js';
import { PhotonPool } from './photons.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);

const TRAIL_MAX = 600;
const CATION_KEYS = new Set(['Na1', 'Mg2', 'Ca2', 'K1', 'Hp']); // les H₂O tournent leur O vers ces ions
const ANION_KEYS = new Set(['Cl1', 'SO4', 'HCO3', 'OHm']); // … et leurs H vers ceux-là

// --- construction des corps de la collision vedette (repris de l'ancien niveau 5) ---

function buildMeshesFor(type, group) {
  const list = MOLECULES[type] ? MOLECULES[type].atoms : [[type, 0, 0, 0]];
  const atoms = list.map(([sp, x, y, z]) => ({ sp: SPECIES[sp], off: new THREE.Vector3(x, y, z) }));
  const mass = atoms.reduce((s, a) => s + a.sp.mass, 0);
  const com = atoms.reduce((v, a) => v.addScaledVector(a.off, a.sp.mass), new THREE.Vector3()).divideScalar(mass);
  for (const a of atoms) a.off.sub(com);
  const I = atoms.reduce((s, a) => s + a.sp.mass * a.off.lengthSq(), 0);
  const meshes = atoms.map((a) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(a.sp.vis * 1.15, 32, 20),
      new THREE.MeshStandardMaterial({ color: a.sp.color, roughness: 0.3, metalness: a.sp.metal })
    );
    group.add(m);
    return m;
  });
  if (atoms.length > 1) {
    const bondMat = new THREE.MeshStandardMaterial({ color: '#9aa4b2', roughness: 0.5 });
    for (let i = 1; i < atoms.length; i++) {
      const from = atoms[0].off;
      const to = atoms[i].off;
      const len = from.distanceTo(to);
      const bond = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, len, 10), bondMat);
      bond.position.copy(from).add(to).multiplyScalar(0.5);
      bond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      group.add(bond);
    }
  }
  return { atoms, mass, I, meshes };
}

function makeBody(type, color, withTrail = true) {
  const group = new THREE.Group();
  const built = buildMeshesFor(type, group);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_MAX * 3), 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 }));
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, color, 0.6, 0.35);
  return {
    type, ...built,
    group, trail, trailN: 0, arrow, withTrail,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(),
    F: new THREE.Vector3(), tau: new THREE.Vector3(),
  };
}

/** Change la molécule d'un corps vedette (réaction) en gardant position et vitesse. */
function morphBody(b, type) {
  b.type = type;
  while (b.group.children.length) {
    const c = b.group.children.pop();
    if (c.geometry) c.geometry.dispose();
    if (c.material) c.material.dispose();
    b.group.remove(c);
  }
  const built = buildMeshesFor(type, b.group);
  b.atoms = built.atoms; b.mass = built.mass; b.I = built.I; b.meshes = built.meshes;
  b.w.multiplyScalar(0.2);
  b.group.scale.setScalar(0.6); // petit « pop » visuel de transformation
}

function makePlate() {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(7, 4.5, 0.5),
    new THREE.MeshStandardMaterial({ color: '#8f9aa8', roughness: 0.35, metalness: 0.7 })
  );
  group.add(mesh);
  // trace d'impact (érosion) sur la face avant
  const scorch = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 20),
    new THREE.MeshBasicMaterial({ color: '#1a1d24', transparent: true, opacity: 0 })
  );
  scorch.position.set(-0.26, 0, 0);
  scorch.rotation.y = -Math.PI / 2;
  group.add(scorch);
  return {
    type: 'plate', isPlate: true, atoms: [], mass: 1e12, I: 0, meshes: [mesh],
    group, trail: null, trailN: 0, arrow: null, withTrail: false,
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(),
    F: new THREE.Vector3(), tau: new THREE.Vector3(), scorch, scorchT: 0,
  };
}

/** Fragment libre (produit de réaction) : petite molécule ou sphère qui s'éloigne puis disparaît. */
function spawnFragment(scene, type, pos, vel, life = 3) {
  const group = new THREE.Group();
  const mol = MOLECULES[type];
  const list = mol ? mol.atoms : [[type, 0, 0, 0]];
  for (const [sp, x, y, z] of list) {
    const s = SPECIES[sp];
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(s.vis, 16, 12),
      new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.3, metalness: s.metal })
    );
    m.position.set(x, y, z);
    group.add(m);
  }
  group.position.copy(pos);
  scene.add(group);
  return { mesh: group, pos, vel: vel.clone(), life, type };
}

// --- génération du décor à partir des données de la station ---

function buildDecorBodies(station) {
  const cfg = station.scene;
  const free = new Set(cfg.free || []);
  const counts = cfg.counts;
  const types = Object.keys(counts);
  const total = types.reduce((s, t) => s + counts[t], 0);
  const order = [];
  for (const t of types) for (let i = 0; i < counts[t]; i++) order.push(t);
  // ordre aléatoire stable pour un placement varié
  const rng = mulberry32(station.id.length * 2654435761);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const bodies = [];
  if (cfg.kind === 'gas') {
    for (const t of order) {
      let p = null;
      for (let tries = 0; tries < 60 && !p; tries++) {
        const cand = V(rand(-0.5, 0.5), rand(-0.5, 0.5), rand(-0.5, 0.5)).multiplyScalar(cfg.box - 8);
        if (!bodies.some((b) => b.pos.distanceTo(cand) < cfg.spacing)) p = cand;
      }
      bodies.push({ type: t, pos: p || V(0, 0, 0), randomOrient: true });
    }
  } else {
    const n = Math.max(2, Math.ceil(Math.cbrt(total)), Math.floor(cfg.box / cfg.spacing));
    const a = cfg.box / n;
    const off = ((n - 1) * a) / 2;
    let k = 0;
    for (let i = 0; i < n && k < order.length; i++)
      for (let j = 0; j < n && k < order.length; j++)
        for (let m = 0; m < n && k < order.length; m++) {
          const t = order[k++];
          const liquid = cfg.kind === 'liquid';
          const lattice = cfg.kind === 'crystallize' ? (j * a - off) < 0 : !liquid;
          bodies.push({
            type: t,
            pos: V(i * a - off, j * a - off, m * a - off).addScalar(rand(-0.15, 0.15)),
            lattice,
            free: free.has(t) && !liquid,
            randomOrient: liquid,
          });
        }
  }
  return bodies;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- la chambre ---

export function createChamber(scene, { onLog = () => {} } = {}) {
  const root = new THREE.Group();
  scene.add(root);

  // décor de la chambre
  const grid = new THREE.GridHelper(40, 40, '#1b6ca8', '#0d2a40');
  grid.position.y = -16;
  root.add(grid);
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(10, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
  ruler.position.set(-10, -15, 4);
  root.add(ruler);
  const rulerTag = textLabel('10 Å = 1 nm', 'lab-tag');
  rulerTag.position.set(-10, -15.8, 4);
  root.add(rulerTag);

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#9be7ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  root.add(flash);

  const sim = new AtomSim(root);
  const photons = new PhotonPool(root);
  const fragments = [];

  const settings = {
    stationIndex: 0,
    pair: 'main', // 'main' | 'alt'
    speed: 640, // m/s (affiché)
    impact: 1.0,
    ps: 0.4, // ps simulées par seconde réelle
    auto: true,
    arrows: true,
    trails: true,
    tempFactor: 1,
    pressureFactor: 1,
    aurora: true,
  };

  let A = null, B = null;
  let t = 0, E0 = 1, flashed = false, endTimer = 0, maxForce = 0;
  let wave = null; // onde de phonon en cours {origin, t}
  let station = STATIONS[0];
  let pheno = null; // état du phénomène en cours
  let crystalTimer = 0, meltTimer = 0, creepTimer = 0, auroraTimer = 0, co2Timer = 0;

  function log(line) {
    onLog(`${fmtPs(t)} ps — ${line}`);
  }
  function fmtPs(v) {
    return v.toLocaleString('fr-CH', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }

  function clearBodies() {
    for (const b of [A, B]) {
      if (!b) continue;
      root.remove(b.group);
      if (b.trail) root.remove(b.trail);
      if (b.arrow) root.remove(b.arrow);
    }
    A = B = null;
  }

  function featuredDef() {
    const f = station.featured;
    return settings.pair === 'alt' && f.alt ? f.alt : f;
  }

  function launch() {
    clearBodies();
    const f = featuredDef();
    const box = station.scene.box;
    const T = stationTempK(station, settings.tempFactor);
    const solid = ['lattice', 'crystallize'].includes(station.scene.kind);
    if (f.b === 'plate') {
      A = makeBody(f.a, '#4cc9f0');
      B = makePlate();
      B.pos.set(box * 0.5 + 4, 0, 0);
      const v = (f.speed_m_s || 7700) / 100; // Å/ps
      A.pos.set(-box * 0.5 - 8, settings.impact / 2, 0);
      A.vel.set(v, 0, 0);
      root.add(B.group, A.group, A.trail, A.arrow);
      settings.speed = f.speed_m_s || 7700;
    } else if (f.b === 'photonUV') {
      // la vedette est une molécule O₃ qui attend son photon (lancé par le phénomène ozone)
      A = makeBody(f.a, '#4cc9f0');
      B = makeBody('O2', '#ff9f1c');
      A.pos.set(0, 0, 0);
      B.pos.set(14, 6, 0);
      const vA = vRms(T, A.mass);
      A.vel.set(vA * 0.3, 0, 0);
      B.vel.set(0, 0, -vRms(T, B.mass) * 0.3);
      root.add(A.group, B.group, A.trail, B.trail, A.arrow, B.arrow);
      settings.speed = Math.round(vA * 100);
    } else {
      A = makeBody(f.a, '#4cc9f0');
      B = makeBody(f.b, '#ff9f1c');
      const mA = A.mass, mB = B.mass;
      const vA = f.speedFromT ? vRms(T, mA) : (f.speed_m_s || 640) / 100;
      const vB = f.speedFromT ? vRms(T, mB) : (f.speed_m_s || 640) / 100;
      const y = solid ? box * 0.5 + 6 : 0;
      if (solid) {
        // dans un solide : un projectile frappe un atome posé à la surface du cristal
        A.pos.set(-box * 0.5 - 8, y + settings.impact / 2, 0);
        A.vel.set(vA, 0, 0);
        B.pos.set(box * 0.5 - 3, y, 0);
        B.vel.set(0, 0, 0);
        settings.speed = Math.round(vA * 100);
      } else {
        A.pos.set(-box * 0.5 - 8, settings.impact / 2, 0);
        B.pos.set(box * 0.5 + 8, -settings.impact / 2, 0);
        A.vel.set(vA, 0, 0);
        B.vel.set(-vB, 0, 0);
        settings.speed = Math.round(Math.max(vA, vB) * 100);
      }
      root.add(A.group, B.group, A.trail, B.trail, A.arrow, B.arrow);
    }
    t = 0; flashed = false; endTimer = 0; maxForce = 0; wave = null;
    E0 = energy().total || 1;
    root.userData.oz = null;
    syncBodies();
  }

  function atomWorld(b, a, out) {
    return out.copy(a.off).applyQuaternion(b.q).add(b.pos);
  }

  const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _f = new THREE.Vector3();

  function forces() {
    A.F.set(0, 0, 0); B.F.set(0, 0, 0); A.tau.set(0, 0, 0); B.tau.set(0, 0, 0);
    let U = 0, fmax = 0;
    const inWater = station.id === 'ocean';
    for (const a of A.atoms) {
      atomWorld(A, a, _pa);
      for (const c of B.atoms) {
        atomWorld(B, c, _pb);
        _d.subVectors(_pa, _pb);
        const d = _d.length();
        if (d < 1e-9) continue;
        const dmin = (a.sp.vdw + c.sp.vdw) * 0.9;
        let F = 0;
        if (d < dmin + CUT) {
          F += A_REP * Math.exp((dmin - d) / RHO);
          U += A_REP * RHO * Math.exp((dmin - d) / RHO);
        }
        // Coulomb écranté entre ions (et la cible O²⁻ du manteau)
        if (d < 8) {
          const aq = a.sp.charge || (A.type === 'O2m' ? -2 : 0);
          const cq = c.sp.charge || (B.type === 'O2m' ? -2 : 0);
          if (aq && cq) F += coulomb(aq, cq, d, inWater);
        }
        fmax = Math.max(fmax, Math.abs(F));
        if (F !== 0) {
          _f.copy(_d).divideScalar(d).multiplyScalar(F);
          A.F.add(_f);
          B.F.sub(_f);
          A.tau.add(_r.subVectors(_pa, A.pos).cross(_f));
          B.tau.sub(_r.subVectors(_pb, B.pos).cross(_f));
        }
      }
    }
    // plaque de la station spatiale : mur répulsif
    if (B.isPlate) {
      for (const a of A.atoms) {
        atomWorld(A, a, _pa);
        const d = B.pos.x - _pa.x;
        const dmin = a.sp.vdw * 0.9;
        if (d < dmin + CUT) {
          const F = A_REP * Math.exp((dmin - d) / RHO);
          U += A_REP * RHO * Math.exp((dmin - d) / RHO);
          fmax = Math.max(fmax, F);
          A.F.x -= F;
          A.tau.add(_r.subVectors(_pa, A.pos).cross(_f.set(-F, 0, 0)));
        }
      }
    }
    return { U, fmax };
  }

  function energy() {
    if (!A && !B) return { K: 0, R: 0, U: 0, total: 0 };
    let K = 0, R = 0;
    for (const b of [A, B]) {
      if (b.isPlate) continue;
      K += 0.5 * b.mass * b.vel.lengthSq();
      if (b.I > 0) R += 0.5 * b.I * b.w.lengthSq();
    }
    const { U } = forces();
    return { K, R, U, total: K + R + U };
  }

  const _ax = new THREE.Vector3(), _dq = new THREE.Quaternion();
  function integrate(h) {
    const { fmax } = forces();
    maxForce = Math.max(maxForce, fmax);
    if (!flashed && fmax > 150) {
      flashed = true;
      flash.position.copy(A.pos).add(B.pos).multiplyScalar(0.5);
      flash.material.opacity = 1;
      flash.scale.setScalar(0.5);
      onImpact();
    }
    for (const b of [A, B]) {
      if (b.isPlate) continue;
      b.vel.addScaledVector(b.F, h / b.mass);
      b.pos.addScaledVector(b.vel, h);
      if (b.I > 0) {
        b.w.addScaledVector(b.tau, h / b.I);
        const wl = b.w.length();
        if (wl > 1e-9) {
          _ax.copy(b.w).divideScalar(wl);
          _dq.setFromAxisAngle(_ax, wl * h);
          b.q.premultiply(_dq);
        }
      }
    }
    t += h;
  }

  function onImpact() {
    // réaction éventuelle entre les deux vedettes
    const f = featuredDef();
    if (f.b === 'photonUV') return; // le photon est traité par le phénomène ozone
    const rule = findRule([A.type, B.type]);
    if (rule && Math.random() < rule.probability) {
      applyRuleToFeatured(rule);
      return;
    }
    // dans un solide, le choc lance une onde de vibration (phonon) dans le cristal
    if (['lattice', 'crystallize'].includes(station.scene.kind)) {
      const impact = A.pos.clone().add(B.pos).multiplyScalar(0.5);
      wave = { origin: impact, t: 0 };
      if (station.phenomenon === 'phonon') log('choc : l’énergie part en vibration dans le cristal (onde de phonon)');
    }
    if (station.id === 'orbit' && B.isPlate) {
      B.scorchT = 1;
      log('atome O à 7,7 km/s (≈ 5 eV) : la surface de la station s’use un peu');
      for (let i = 0; i < 3; i++) {
        fragments.push(spawnFragment(root, 'Fe', A.pos.clone().add(V(0, rand(-0.3, 0.3), 0)), V(rand(-2, 2), rand(2, 5), rand(-2, 2)), 1.2));
      }
    }
  }

  function applyRuleToFeatured(rule) {
    log(rule.log);
    const [p1, p2] = rule.products;
    // la vedette A devient le premier produit, le second part en fragment
    if (p1 !== 'clay' && p1 !== 'Na1aq' && p1 !== 'Cl1aq') morphBody(A, p1);
    if (p2 && !p2.startsWith('photon')) {
      const dir = A.vel.clone().normalize();
      if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
      fragments.push(spawnFragment(root, p2, A.pos.clone().addScaledVector(dir, 2), dir.multiplyScalar(Math.max(2, A.vel.length() * 0.6)), 3.5));
    }
  }

  function syncBodies() {
    for (const b of [A, B]) {
      if (!b) continue;
      b.atoms.forEach((a, i) => b.meshes[i].position.copy(a.off));
      b.group.position.copy(b.pos);
      b.group.quaternion.copy(b.q);
      if (b.group.scale.x < 1) b.group.scale.multiplyScalar(1 + Math.min(1, 0.08));
      if (b.trail) {
        const arr = b.trail.geometry.attributes.position;
        if (b.trailN < TRAIL_MAX) {
          arr.setXYZ(b.trailN++, b.pos.x, b.pos.y, b.pos.z);
          b.trail.geometry.setDrawRange(0, b.trailN);
          arr.needsUpdate = true;
        }
      }
      if (b.arrow) {
        const sp = b.vel.length();
        b.arrow.visible = settings.arrows && sp > 0.05;
        b.arrow.position.copy(b.pos);
        if (sp > 0.05) {
          b.arrow.setDirection(b.vel.clone().divideScalar(sp));
          b.arrow.setLength(Math.min(1 + sp * 0.45, 9), 0.6, 0.35);
        }
      }
    }
  }

  // --- phénomènes ---

  const PHENO = {
    // onde de vibration (phonon) qui traverse le cristal — déclenchée à l'impact
    phonon(dt) {
      if (!wave) return;
      wave.t += dt * settings.ps;
      const v = 14; // Å/ps — vitesse du son (ordre de grandeur, modèle simplifié)
      for (const b of sim.bodies) {
        const dist = b.pos.distanceTo(wave.origin);
        const tArr = dist / v;
        const env = Math.exp(-(((wave.t - tArr) / 0.55) ** 2));
        if (env > 0.02) {
          b.heat = Math.max(b.heat, env);
          const dir = b.pos.clone().sub(wave.origin).normalize();
          b.vel.addScaledVector(dir, env * 14 * dt * settings.ps * 10);
        }
      }
      if (wave.t > (sim.box / v) + 2.5) wave = null;
    },
    // cristallisation à la frontière noyau interne / externe
    crystallization(dt) {
      crystalTimer += dt;
      if (crystalTimer < 1.6) return;
      crystalTimer = 0;
      const liquidBodies = sim.bodies.filter((b) => !b.home && b.pos.y < 1.5);
      if (!liquidBodies.length) return;
      const b = liquidBodies[Math.floor(Math.random() * liquidBodies.length)];
      if (SPECIES[b.atoms[0].key].mass < 40) {
        // éléments légers (S, O, Si, C) : rejetés, ils montent
        b.drift.set(0, 1.6, 0);
        b.tint = '#ffe94a';
      } else {
        sim.capture(b);
        b.heat = 1; // éclair blanc de la cristallisation
        log('Fe du liquide se fige dans le cristal : le noyau interne grandit');
      }
    },
    // géodynamo : courant de fer + électrons + champ magnétique
    geodynamo(dt) {
      const box = sim.box;
      const tNow = t;
      const dir = new THREE.Vector3();
      for (const b of sim.bodies) {
        // courant lent du liquide autour de l'axe y
        const R = Math.hypot(b.pos.x, b.pos.z) || 1;
        dir.set(-b.pos.z / R, 0, b.pos.x / R).multiplyScalar(1.2);
        b.vel.addScaledVector(dir, dt * settings.ps * 0.06);
      }
      // électrons qui filent dans le métal (cercles rapides)
      const elec = root.userData.electrons || (root.userData.electrons = buildElectrons(root));
      const w = 0.9 + Math.sin(tNow * 0.2) * 0.3;
      elec.forEach((e, i) => {
        e.ang += dt * settings.ps * w * (1 + (i % 3) * 0.3);
        e.mesh.position.set(Math.cos(e.ang) * e.R, e.y + Math.sin(tNow * 0.7 + i) * 0.8, Math.sin(e.ang) * e.R);
      });
      // flèche de champ magnétique qui grandit au bord
      const B = root.userData.bField || (root.userData.bField = buildBField(root, box));
      const s = 0.5 + Math.sin(tNow * 0.35) * 0.25;
      B.arrow.scale.set(s, s, s);
      B.arrow.visible = true;
      B.field.opacity = 0.12 + s * 0.2;
    },
    // fluage : une rangée d'atomes glisse d'un cran (dislocation)
    creep(dt) {
      creepTimer += dt;
      if (creepTimer < 8) return;
      creepTimer = 0;
      // toute la rangée y ≈ 0 (dislocations réelles : une rangée entière glisse)
      const row = sim.bodies.filter((b) => b.home && Math.abs(b.pos.y) < 0.5);
      if (row.length < 4) return;
      const shift = sim.box / 5;
      for (const b of row.slice(0, 8)) {
        b.slideTarget = b.home.x + shift;
        b.slideStart = b.home.x;
        b.tint = '#ffdd55';
      }
      log('une rangée d’atomes glisse d’un cran : le cristal se déforme sans casser');
    },
    // l'eau cachée : les groupes OH vibrent dans le cristal
    hiddenWater(dt) {
      for (const b of sim.bodies) {
        if (b.type !== 'OH') continue;
        b.tint = '#ffffff';
        b.heat = 0.35 + Math.sin(t * 6 + b.pos.x) * 0.25;
      }
    },
    // fusion partielle : une goutte de magma naît et monte
    partialMelt(dt) {
      meltTimer += dt;
      if (meltTimer < 7) return;
      meltTimer = 0;
      const cands = sim.bodies.filter((b) => b.home && b.pos.y > 1);
      if (!cands.length) return;
      const seed = cands[Math.floor(Math.random() * cands.length)];
      const idx = sim.bodiesNear(seed.pos, 3.4);
      sim.setMeltCluster(idx, V(0, 1.5, 0));
      log('la pression baisse : un petit coin de roche fond — une goutte de magma naît');
      setTimeout(() => {
        for (const i of idx) {
          const b = sim.bodies[i];
          if (b && b.free) {
            sim.capture(b);
            b.drift.set(0, 0, 0);
          }
        }
        log('la goutte refroidit et recristallise');
      }, 7000);
    },
    // altération : l'eau et le CO₂ arrachent des ions au feldspath
    weathering(dt) {
      if (!flashed || pheno === 'weathering-done') return;
      pheno = 'weathering-done';
      log('feldspath + CO₂ + H₂O → argile + K⁺ + HCO₃⁻ + silice dissoute');
      const feld = sim.bodies.find((b) => b.type === 'KAlSi3O8');
      if (feld) feld.tint = '#b0855a';
      const p = A.pos.clone().add(B.pos).multiplyScalar(0.5);
      fragments.push(spawnFragment(root, 'K1', p.clone().add(V(0.5, 0.5, 0)), V(1.5, 1.5, 0.8), 4));
      fragments.push(spawnFragment(root, 'HCO3', p.clone().add(V(-0.5, 0.2, 0)), V(-1, 1.2, -0.5), 4));
      fragments.push(spawnFragment(root, 'SiO2', p.clone().add(V(0, -0.4, 0.3)), V(0.3, 0.6, 1.4), 4));
    },
    // océan : liaisons hydrogène + coquilles d'hydratation + cycle du CO₂
    ocean(dt) {
      updateHBonds(dt);
      updateHydrationShells(dt);
      co2Timer += dt;
      if (co2Timer >= 6) {
        co2Timer = 0;
        const co2 = sim.bodies.find((b) => b.type === 'CO2');
        if (co2 && co2.tint !== '#c8b8a0') {
          co2.tint = '#c8b8a0';
          log('CO₂ + H₂O → H₂CO₃ : le CO₂ entre dans l’eau');
          setTimeout(() => {
            if (co2.tint === '#c8b8a0') {
              co2.tint = null;
              fragments.push(spawnFragment(root, 'Hp', co2.pos.clone().add(V(0.6, 0.4, 0)), V(1.6, 0.8, 0.5), 3));
              fragments.push(spawnFragment(root, 'HCO3', co2.pos.clone().add(V(-0.6, -0.3, 0)), V(-1.2, 0.6, -0.4), 3));
              log('H₂CO₃ → H⁺ + HCO₃⁻ : l’océan s’acidifie un tout petit peu');
            }
          }, 2500);
        }
      }
    },
    // couche d'ozone : le photon UV casse O₃, puis O + O₂ reforment O₃ (cycle)
    ozone(dt) {
      if (!A || !B) return;
      const st = root.userData.oz || (root.userData.oz = { cur: A, phase: 'wait', timer: 0, photon: null, frag: null, other: null });
      st.timer += dt;
      if (st.phase === 'wait' && st.timer > 1) {
        st.phase = 'fly';
        const start = V(st.cur.pos.x, sim.box * 0.42, 6);
        const dir = st.cur.pos.clone().sub(start).normalize();
        st.photon = photons.spawn('photonUV', start, dir, 55, 30);
        st.timer = 0;
      } else if (st.phase === 'fly') {
        const ph = st.photon;
        if (!ph || !ph.line.visible) {
          st.phase = 'wait';
          st.timer = 0;
          return;
        }
        // seuil > vitesse×dtPs max (55 Å/ps × 0,15 ps ≈ 8 Å) pour ne pas sauter par-dessus la cible
        if (ph.pos.distanceTo(st.cur.pos) < 10) {
          ph.life = 0;
          st.other = st.cur === A ? B : A;
          morphBody(st.cur, 'O2');
          st.frag = spawnFragment(
            root, 'O',
            st.cur.pos.clone().add(V(0.6, 0.5, 0)),
            st.other.pos.clone().sub(st.cur.pos).normalize().multiplyScalar(3.5),
            10
          );
          st.phase = 'merge';
          st.timer = 0;
          log('photon UV absorbé : O₃ → O₂ + O');
        }
      } else if (st.phase === 'merge') {
        const frag = st.frag;
        if (!frag || frag.life <= 0) {
          st.phase = 'wait';
          st.timer = 0;
          return;
        }
        const dir = st.other.pos.clone().sub(frag.pos).normalize();
        frag.vel.lerp(dir.multiplyScalar(3.5), 0.08);
        frag.pos.addScaledVector(frag.vel, dt * settings.ps);
        if (frag.pos.distanceTo(st.other.pos) < 2.5) {
          frag.life = 0;
          morphBody(st.other, 'O3');
          st.cur = st.other;
          st.phase = 'wait';
          st.timer = 0;
          log('O + O₂ (+ une 3ᵉ molécule) → O₃ : l’ozone renaît');
        }
      }
    },
    // orbite : aurore (électrons du Soleil + atomes → photons) + érosion
    aurora(dt) {
      if (B.isPlate && B.scorchT > 0) {
        B.scorchT = Math.max(0, B.scorchT - dt * 0.8);
        const s = 0.3 + (1 - B.scorchT) * 1.1;
        B.scorch.scale.setScalar(s);
        B.scorch.material.opacity = 0.75 * B.scorchT;
      }
      if (!settings.aurora) return;
      auroraTimer += dt;
      if (auroraTimer < 4.5) return;
      auroraTimer = 0;
      const candidates = sim.bodies.filter((b) => b.type === 'O' || b.type === 'N2');
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      if (!target) return;
      // électron venu du Soleil qui traverse la chambre (décor, vitesse stylisée)
      const e = spawnFragment(root, 'e', V(sim.box * 0.5 + 4, target.pos.y + rand(-1, 1), 0), V(0, 0, 0), 30);
      const list = root.userData.auroraElectrons || (root.userData.auroraElectrons = []);
      list.push({ frag: e, target, t: 0, need: e.pos.distanceTo(target.pos), gone: 0 });
      log('un électron arrive du Soleil (vent solaire)');
    },
  };

  function buildElectrons(parent) {
    const list = [];
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#9be7ff' })
      );
      parent.add(mesh);
      list.push({ mesh, R: rand(5, 10), y: rand(-7, 7), ang: rand(0, Math.PI * 2) });
    }
    return list;
  }

  function buildBField(parent, box) {
    const group = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: '#4fc3ff', transparent: true, opacity: 0.2 });
    for (let k = 0; k < 4; k++) {
      const pts = [];
      const R = box * 0.3 * (1 + k * 0.3);
      for (let i = 0; i <= 40; i++) {
        const th = -Math.PI * 0.45 + (Math.PI * 0.9 * i) / 40;
        const r = R * Math.max(0.15, Math.sin(th) ** 2);
        pts.push(new THREE.Vector3(r * Math.sin(th), r * Math.cos(th) * 1.6 + (k - 1.5) * 2, 0));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
      group.add(line);
    }
    const arrow = new THREE.ArrowHelper(V(0, 1, 0), V(box * 0.62, -box * 0.3, 0), box * 0.5, '#4fc3ff', 1.5, 1);
    group.add(arrow);
    parent.add(group);
    return { arrow, field: mat };
  }

  // liaisons hydrogène : traits pointillés H···O < 2,5 Å, qui se font et se défont
  const hbLines = buildHBondLines(root);
  const _hw = new THREE.Vector3();
  function buildHBondLines(parent) {
    const maxSeg = 220;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSeg * 6), 3));
    const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#bfe3ff', transparent: true, opacity: 0.3, depthWrite: false }));
    line.frustumCulled = false;
    parent.add(line);
    return { line, maxSeg, count: 0 };
  }
  const _tmpO = new THREE.Vector3();
  function updateHBonds(dt) {
    const pos = hbLines.line.geometry.attributes.position;
    let seg = 0;
    const bodies = sim.bodies;
    for (let i = 0; i < bodies.length && seg < hbLines.maxSeg; i++) {
      const bi = bodies[i];
      if (bi.type !== 'H2O') continue;
      for (let j = i + 1; j < bodies.length && seg < hbLines.maxSeg; j++) {
        const bj = bodies[j];
        if (bj.type !== 'H2O') continue;
        if (bi.pos.distanceToSquared(bj.pos) > 13) continue;
        // H de i vers O de j, et H de j vers O de i
        for (const [bh, bo] of [[bi, bj], [bj, bi]]) {
          const o = bh.atoms[0].off.clone().applyQuaternion(bh.q).add(bh.pos); // O local
          _tmpO.copy(bo.atoms[0].off).applyQuaternion(bo.q).add(bo.pos);
          for (let a = 1; a < bh.atoms.length && seg < hbLines.maxSeg; a++) {
            _hw.copy(bh.atoms[a].off).applyQuaternion(bh.q).add(bh.pos);
            if (_hw.distanceToSquared(_tmpO) < 6.25) {
              pos.setXYZ(seg * 2, _hw.x, _hw.y, _hw.z);
              pos.setXYZ(seg * 2 + 1, _tmpO.x, _tmpO.y, _tmpO.z);
              seg++;
            }
          }
        }
      }
    }
    hbLines.count = seg;
    hbLines.line.geometry.setDrawRange(0, seg * 2);
    pos.needsUpdate = true;
    hbLines.line.visible = seg > 0;
  }

  // coquilles d'hydratation : les H₂O s'orientent (O vers cations, H vers anions) et se rapprochent
  const _dir = new THREE.Vector3();
  const _qT = new THREE.Quaternion();
  const _up = new THREE.Vector3();
  function updateHydrationShells(dt) {
    const ions = sim.bodies.filter((b) => CATION_KEYS.has(b.type) || ANION_KEYS.has(b.type));
    if (!ions.length) return;
    for (const ion of ions) {
      const isCat = CATION_KEYS.has(ion.type);
      for (const b of sim.bodies) {
        if (b.type !== 'H2O' || b.free) continue;
        _dir.subVectors(ion.pos, b.pos);
        const d = _dir.length();
        if (d > 5) continue;
        _dir.divideScalar(d);
        // attirer doucement l'eau vers l'ion
        b.vel.addScaledVector(_dir, 5 * dt * settings.ps * (1 - d / 5));
        // orienter : O (local −y) vers le cation, H (local +y) vers l'anion
        _up.set(0, isCat ? -1 : 1, 0);
        _qT.setFromUnitVectors(_up, _dir);
        b.q.slerp(_qT, Math.min(1, dt * 4));
      }
    }
  }

  // --- API publique ---

  function loadStation(index) {
    settings.stationIndex = index;
    station = STATIONS[index];
    const cfg = station.scene;
    sim.build({
      kind: cfg.kind,
      box: cfg.box,
      T: stationTempK(station, settings.tempFactor),
      glow: cfg.kind === 'liquid' ? 0.3 : 0,
      heat: true,
      bodies: buildDecorBodies(station),
    });
    // géodynamo : champ magnétique et électrons uniquement dans le noyau externe
    const elec = root.userData.electrons;
    if (elec) elec.forEach((e) => (e.mesh.visible = station.id === 'outerCore'));
    const bf = root.userData.bField;
    if (bf) {
      bf.arrow.visible = station.id === 'outerCore';
      bf.field.opacity = station.id === 'outerCore' ? 0.2 : 0;
    }
    hbLines.line.visible = station.id === 'ocean';
    settings.ps = station.defaultPsPerSecond;
    settings.pair = 'main';
    settings.tempFactor = 1;
    settings.pressureFactor = 1;
    wave = null;
    pheno = null;
    crystalTimer = meltTimer = creepTimer = auroraTimer = co2Timer = 0;
    root.userData.oz = null;
    root.userData.auroraElectrons = null;
    launch();
  }

  function update(dt) {
    if (!A) return;
    const dtPs = dt * settings.ps;
    const n = Math.min(400, Math.max(1, Math.ceil(dtPs / H_STEP)));
    for (let i = 0; i < n; i++) integrate(dtPs / n);
    syncBodies();

    // décor : la pression × peut faire fondre les stations solides (comme le niveau 4)
    if (station.scene.kind === 'lattice' && settings.pressureFactor < 0.45) {
      if (!sim.melted) {
        sim.setMelted(true);
        log('la pression baisse trop : le cristal fond !');
      }
    } else if (sim.melted) {
      sim.setMelted(false);
      log('la pression remonte : le cristal se reforme');
    }

    sim.step(dtPs);
    sim.render();

    // refroidissement de la teinte de chaleur (phonon, fluage)
    for (const b of sim.bodies) {
      if (b.heat > 0) b.heat = Math.max(0, b.heat - dt * 0.8);
      if (b.slideTarget !== undefined) {
        b.home.x += (b.slideTarget - b.home.x) * Math.min(1, dt * 2.2);
        if (Math.abs(b.home.x - b.slideTarget) < 0.02) {
          b.home.x = b.slideTarget;
          delete b.slideTarget;
          b.tint = null;
        }
      }
    }

    // phénomène de la station
    if (station.phenomenon && PHENO[station.phenomenon]) PHENO[station.phenomenon](dt);

    // électrons d'aurore : ils filent vers l'atome à vitesse visible, puis l'excitent à l'arrivée
    const ael = root.userData.auroraElectrons || [];
    for (let i = ael.length - 1; i >= 0; i--) {
      const ae = ael[i];
      ae.t += dt;
      const step = dt * 55;
      const dir = ae.target.pos.clone().sub(ae.frag.pos).normalize();
      ae.frag.pos.addScaledVector(dir, step);
      ae.frag.mesh.position.copy(ae.frag.pos);
      ae.gone += step;
      if (ae.gone >= ae.need || ae.frag.pos.distanceTo(ae.target.pos) < 2.2) {
        ae.frag.life = 0;
        const kind = ae.target.type === 'N2' ? 'photon428' : Math.random() < 0.7 ? 'photon557' : 'photon630';
        photons.spawn(kind, ae.target.pos.clone(), V(rand(-0.4, 0.4), 1, rand(-0.4, 0.4)), 30, 2.5);
        log(`${kind === 'photon557' ? 'photon vert 557,7 nm' : kind === 'photon630' ? 'photon rouge 630 nm' : 'photon bleu 427,8 nm'} : une aurore !`);
        ael.splice(i, 1);
      }
    }

    photons.update(dtPs);

    // fragments libres
    for (let i = fragments.length - 1; i >= 0; i--) {
      const fr = fragments[i];
      fr.life -= dt;
      fr.pos.addScaledVector(fr.vel, dtPs);
      fr.mesh.position.copy(fr.pos);
      if (fr.life <= 0) {
        root.remove(fr.mesh);
        fr.mesh.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        fragments.splice(i, 1);
      }
    }

    if (flash.material.opacity > 0) {
      flash.material.opacity = Math.max(0, flash.material.opacity - dt * 1.5);
      flash.scale.multiplyScalar(1 + dt * 3);
    }

    // relancer tout seul quand les corps sont partis
    if (A.pos.distanceTo(B.pos) > 40 || A.pos.length() > 45) {
      endTimer += dt;
      if (settings.auto && endTimer > 1.2) launch();
    } else {
      endTimer = 0;
    }
  }

  function stats() {
    const e = energy();
    const s = sim.stats();
    let lambdaM = null, nuHz = null, vMean = null;
    if (station.n_per_m3) {
      // vitesse moyenne de l'espèce dominante de la station (N₂ pour l'air)
      const dom = station.composition[0].sp;
      const mass = MOLECULES[dom] ? MOLECULES[dom].atoms.reduce((a, [x]) => a + SPECIES[x].mass, 0) : SPECIES[dom].mass;
      vMean = Math.sqrt((8 * 8314.46 * stationTempK(station, settings.tempFactor)) / (Math.PI * mass));
      lambdaM = 1 / (Math.SQRT2 * Math.PI * (station.collisionDiam_Å * 1e-10) ** 2 * station.n_per_m3);
      nuHz = vMean / lambdaM;
    }
    return {
      ps: t,
      energyPct: A ? (e.total / (E0 || 1)) * 100 : 100,
      flashed,
      decorSpeed: s.meanSpeed,
      decorT: s.T,
      count: s.count,
      vMeanMS: vMean,
      lambdaNM: lambdaM ? lambdaM * 1e9 : null,
      nuHz,
    };
  }

  const api = {
    get group() { return root; },
    get sim() { return sim; },
    get settings() { return settings; },
    get station() { return station; },
    loadStation,
    launch,
    stats,
    update,
    setPair(p) { settings.pair = p; launch(); },
    setTempFactor(f) {
      settings.tempFactor = f;
      sim.T = stationTempK(station, f);
    },
    setPressureFactor(f) { settings.pressureFactor = f; },
    get debug() {
      return {
        A: A?.type ?? null,
        B: B ? (B.isPlate ? 'plate' : B.type) : null,
        pheno,
        wave: !!wave,
        timers: { creepTimer, co2Timer, auroraTimer, crystalTimer, meltTimer },
        aurora: settings.aurora,
        electron: (root.userData.auroraElectrons || []).length,
        oz: root.userData.oz ? root.userData.oz.phase : null,
      };
    },
    dispose() {
      clearBodies();
      sim.disposeMeshes();
      root.remove(grid, ruler, rulerTag, flash, hbLines.line);
    },
  };
  return api;
}
