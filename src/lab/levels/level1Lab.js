// NIVEAU 1 — La Terre réduite à 1 mètre, dans un labo, avec sa propre gravité miniature.
import * as THREE from 'three';
import { createEarth } from '../../scene/earth.js';
import { createLabels } from '../../scene/labels.js';
import { addLabRoom, makeRuler, makeHuman, textLabel } from '../labUtils.js';
import {
  kmToM, fmtLen, fmtKm, fmtNum, modelGravity, MODEL_RADIUS_M, MODEL_MASS_KG, MODEL_SURFACE_G, fallTimeFrom, scaleTableHtml,
} from '../scaleData.js';

const R = MODEL_RADIUS_M;
const EARTH_Y = 1.32; // centre de la maquette (posée sur un socle)
const MAX = 400;
const DROP_R = 0.008; // rayon visuel d'une goutte (8 mm)

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

function formatDuration(sec) {
  if (sec < 60) return `${fmtNum(sec, 1)} s`;
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  return h ? `${h} h ${m} min` : `${m} min ${String(s).padStart(2, '0')} s`;
}

export function createLevel1(ctx) {
  const scene = new THREE.Scene();
  addLabRoom(scene);

  // Socle
  const metal = new THREE.MeshStandardMaterial({ color: '#5b6577', metalness: 0.7, roughness: 0.35 });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 0.8, 48), metal);
  pedestal.position.y = 0.4;
  scene.add(pedestal);
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 16, 64), metal);
  cradle.rotation.x = Math.PI / 2;
  cradle.position.y = 0.84;
  scene.add(cradle);

  // La Terre de 1 m, aux VRAIES proportions (rien d'exagéré)
  const holder = new THREE.Group();
  holder.position.y = EARTH_Y;
  scene.add(holder);
  const radius = (L) => [kmToM(L.realInner), kmToM(L.realOuter)];
  const earth = createEarth({ radius });
  holder.add(earth.group);
  createLabels(holder, null, (id) => ctx.info.show(id), {
    radius,
    scale: R / 64.2,
    text: (L) =>
      L.id === 'innerCore'
        ? `rayon ${fmtLen(kmToM(L.realOuter))} (vrai : ${fmtKm(L.realOuter)})`
        : `${fmtLen(kmToM(L.realOuter - L.realInner))} (vrai : ${fmtKm(L.realOuter - L.realInner)})`,
  });

  // Règle de 1 m et humain pour comparer
  const ruler = makeRuler(1, { step: 0.05, labelEvery: 0.5, unit: (v) => (v === 1 ? '1 m' : v === 0 ? '0' : '50 cm') });
  ruler.position.set(-0.62, EARTH_Y - 0.5, 0.25);
  scene.add(ruler);
  const human = makeHuman(1.75);
  human.position.set(1.2, 0, -2.0);
  scene.add(human);
  const humanTag = textLabel('<b>Toi</b> · 1,75 m');
  humanTag.position.set(1.2, 1.9, -2.0);
  scene.add(humanTag);
  const title = textLabel('<b>La Terre ÷ 12 742 000</b><br>diamètre 1 m · masse ≈ ' + fmtNum(MODEL_MASS_KG / 1000, 1) + ' t', 'lab-tag big');
  title.position.set(0, EARTH_Y + 0.72, 0);
  scene.add(title);

  // Lune à l'échelle : diamètre 27 cm, à 30 m du centre de la maquette.
  const MOON_R = 0.135;
  const MOON_D = 30;
  const moonPivot = new THREE.Group();
  moonPivot.position.set(MOON_D, EARTH_Y, 0);
  scene.add(moonPivot);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(MOON_R, 48, 32),
    new THREE.MeshStandardMaterial({ color: '#c5c6c8', roughness: 0.96, metalness: 0.02 }),
  );
  moonPivot.add(moon);
  const craterMat = new THREE.MeshStandardMaterial({ color: '#9a9da3', roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const crater = new THREE.Mesh(new THREE.SphereGeometry(0.012 + (i % 3) * 0.008, 12, 8), craterMat);
    crater.position.setFromSphericalCoords(MOON_R * 0.92, 0.6 + i * 0.35, i * 1.7);
    moonPivot.add(crater);
  }
  const moonTag = textLabel('<b>Lune</b><br>27 cm de diamètre<br>à 30 m d’ici');
  moonTag.position.set(0, 0.35, 0);
  moonPivot.add(moonTag);
  scene.add(new THREE.PointLight('#fff6e8', 8, 12).translateX(MOON_D).translateY(EARTH_Y + 0.4));

  // Gouttes d'eau (InstancedMesh). Positions relatives au centre de la maquette.
  const pos = new Float64Array(MAX * 3);
  const vel = new Float64Array(MAX * 3);
  const state = new Uint8Array(MAX); // 0 libre, 1 en vol, 2 posée sur la Terre, 3 au sol
  const dropMat = new THREE.MeshStandardMaterial({ color: '#4cc9f0', roughness: 0.1, metalness: 0.1, emissive: '#0b3a5c', emissiveIntensity: 0.6 });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), dropMat, MAX);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.frustumCulled = false;
  _m.makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) drops.setMatrixAt(i, _m);
  holder.add(drops);

  const settings = { mode: 'space', timeScale: 600, cut: true };
  let simTime = 0;
  const fall10 = fallTimeFrom(0.1);

  function dropMany(n = 40) {
    let made = 0;
    for (let i = 0; i < MAX && made < n; i++) {
      if (state[i]) continue;
      const d = new THREE.Vector3().randomDirection();
      if (d.y < -0.3) d.y = -d.y; // plutôt au-dessus pour qu'on les voie
      const r = R + 0.05 + Math.random() * 0.2;
      pos.set([d.x * r, d.y * r, d.z * r], i * 3);
      vel.set([0, 0, 0], i * 3);
      state[i] = 1;
      made++;
    }
    simTime = 0;
  }

  const api = {
    drop: () => dropMany(40),
    clear: () => { state.fill(0); simTime = 0; },
    loupe: () => ctx.flyTo(new THREE.Vector3(0.3, EARTH_Y + 0.46, 0.07), new THREE.Vector3(0.25, EARTH_Y + 0.433, 0)),
    view: () => ctx.flyTo(new THREE.Vector3(1.9, 1.75, 2.6), new THREE.Vector3(-0.1, 1.15, 0)),
    moon: () => ctx.flyTo(new THREE.Vector3(MOON_D - 0.15, EARTH_Y + 0.25, 1.15), new THREE.Vector3(MOON_D, EARTH_Y, 0), 2.4),
  };

  function update(dt) {
    earth.update(performance.now() / 1000);
    const space = settings.mode === 'space';
    const simDt = space ? dt * settings.timeScale : dt;
    const hMax = space ? 2 : 0.004;
    const n = Math.min(300, Math.max(1, Math.ceil(simDt / hMax)));
    const h = simDt / n;
    let flying = 0;
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < MAX; i++) {
        if (state[i] !== 1) continue;
        const j = i * 3;
        const r = Math.hypot(pos[j], pos[j + 1], pos[j + 2]);
        const g = modelGravity(r);
        vel[j] -= (g * pos[j] / r) * h;
        vel[j + 1] -= (g * pos[j + 1] / r) * h;
        vel[j + 2] -= (g * pos[j + 2] / r) * h;
        if (!space) vel[j + 1] -= 9.81 * h; // la gravité de la vraie Terre écrase tout
        pos[j] += vel[j] * h; pos[j + 1] += vel[j + 1] * h; pos[j + 2] += vel[j + 2] * h;

        const r2 = Math.hypot(pos[j], pos[j + 1], pos[j + 2]);
        if (r2 <= R + DROP_R) {
          const nx = pos[j] / r2, ny = pos[j + 1] / r2, nz = pos[j + 2] / r2;
          if (space) {
            // en apesanteur, la goutte se pose sur la maquette et y reste
            const rr = R + DROP_R * 0.6;
            pos.set([nx * rr, ny * rr, nz * rr], j);
            vel.set([0, 0, 0], j);
            state[i] = 2;
            continue;
          }
          const rr = R + DROP_R;
          pos.set([nx * rr, ny * rr, nz * rr], j);
          const vn = vel[j] * nx + vel[j + 1] * ny + vel[j + 2] * nz;
          if (vn < 0) {
            vel[j] -= 1.3 * vn * nx; vel[j + 1] -= 1.3 * vn * ny; vel[j + 2] -= 1.3 * vn * nz;
          }
        }
        if (!space && pos[j + 1] + EARTH_Y <= DROP_R) {
          pos[j + 1] = DROP_R - EARTH_Y;
          if (Math.abs(vel[j + 1]) < 0.4) { vel.set([0, 0, 0], j); state[i] = 3; }
          else { vel[j + 1] = -vel[j + 1] * 0.25; vel[j] *= 0.6; vel[j + 2] *= 0.6; }
        }
        if (r2 > 8) state[i] = 0;
      }
    }
    let anyFlying = false;
    for (let i = 0; i < MAX; i++) {
      if (!state[i]) { _m.makeScale(0, 0, 0); drops.setMatrixAt(i, _m); continue; }
      if (state[i] === 1) { flying++; anyFlying = true; }
      _p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      _s.set(DROP_R, state[i] === 1 ? DROP_R : DROP_R * 0.6, DROP_R);
      _m.compose(_p, _q, _s);
      drops.setMatrixAt(i, _m);
    }
    drops.instanceMatrix.needsUpdate = true;
    if (anyFlying) simTime += simDt;
    level.stats = { flying };
  }

  function liveHtml() {
    let onEarth = 0, onFloor = 0, flying = 0;
    for (let i = 0; i < MAX; i++) { if (state[i] === 1) flying++; if (state[i] === 2) onEarth++; if (state[i] === 3) onFloor++; }
    return `
      <div class="row"><span>Gouttes en vol</span><b>${flying}</b></div>
      <div class="row"><span>Posées sur la maquette</span><b>${onEarth}</b></div>
      <div class="row"><span>Tombées par terre</span><b>${onFloor}</b></div>
      <div class="row"><span>Temps réel écoulé</span><b>${formatDuration(simTime)}</b></div>`;
  }

  const level = {
    scene,
    title: 'Niveau 1 · La Terre de 1 mètre',
    zoom: 'Échelle 1 : 12 742 000 · 1 mm = 12,7 km',
    view: { pos: [1.9, 1.75, 2.6], target: [-0.1, 1.15, 0], near: 0.001, far: 160, min: 0.01, max: 55 },
    infoHtml: () => `
      <p>Toute la Terre divisée par <b>12 742 000</b> pour tenir dans <b>1 mètre</b>. Ici, <b>rien n’est exagéré</b> :
      la croûte n’est qu’une peau de 2,7 mm et l’océan une pellicule de 0,3 mm. Utilise <b>🔍 Loupe</b> pour la voir.</p>
      <h3>La gravité en petit</h3>
      <p>Avec les mêmes matériaux, la maquette pèserait <b>≈ ${fmtNum(MODEL_MASS_KG / 1000, 1)} tonnes</b>, mais sa gravité ne serait que de
      <b>${MODEL_SURFACE_G.toExponential(1).replace('e-7', ' × 10⁻⁷')} m/s²</b> (≈ 13 millions de fois moins que la vraie Terre).</p>
      <p>Une goutte lâchée à 10 cm mettrait <b>${formatDuration(fall10)}</b> à tomber dessus, et seulement en
      <b>apesanteur</b> (station spatiale). Dans un labo sur Terre, elle tombe par terre. Essaie les deux modes !</p>
      <p>La Lune, à la même échelle, est une sphère de <b>27 cm</b> posée à <b>30 m</b> d’ici.
      Le bouton <b>Aller voir la Lune</b> fait voler la caméra jusqu’à elle.</p>
      ${scaleTableHtml()}`,
    liveHtml,
    buildGui(gui) {
      gui.add(settings, 'mode', { 'En apesanteur (station spatiale)': 'space', 'Dans un labo sur Terre': 'earthLab' }).name('Où est le labo ?');
      gui.add(settings, 'timeScale', 1, 5000, 1).name('Accélérer le temps ×');
      gui.add(api, 'drop').name('💧 Lâcher 40 gouttes');
      gui.add(api, 'loupe').name('🔍 Loupe sur la croûte');
      gui.add(api, 'view').name('🎥 Vue d’ensemble');
      gui.add(api, 'moon').name('🌙 Aller voir la Lune');
      gui.add(api, 'clear').name('🧹 Vider');
      gui.add(settings, 'cut').name('Coupe (quart ouvert)').onChange((v) => earth.setCutaway(v));
    },
    enter() {
      if (![...state].some((s) => s)) dropMany(40);
    },
    update,
    onClick(raycaster) {
      const id = earth.pick(raycaster);
      if (id) ctx.info.show(id);
    },
    stats: {},
  };
  return level;
}
