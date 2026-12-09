// Point d'entrée : assemble la scène, la physique et l'interface, puis lance la boucle d'animation.
import './style.css';
import * as THREE from 'three';
import { createScene } from './scene/createScene.js';
import { createEarth } from './scene/earth.js';
import { createChamber } from './scene/chamber.js';
import { createLabels } from './scene/labels.js';
import { createTrails } from './scene/trails.js';
import { createMagneticField } from './scene/magneticField.js';
import { ParticleSystem } from './physics/particles.js';
import { MoleculeSystem } from './physics/molecules.js';
import { createGui } from './ui/gui.js';
import { createHud } from './ui/hud.js';
import { createInfoPanel } from './ui/infoPanel.js';
import { createGravityChart } from './ui/gravityChart.js';
import { settings } from './config/settings.js';

const MAX_SUBSTEP_S = 5; // pas de temps physique max (secondes simulées)
const MAX_SUBSTEPS = 20;

const container = document.getElementById('app');
const { renderer, labelRenderer, scene, camera, controls, resetCamera } = createScene(container);

const earth = createEarth();
scene.add(earth.group);

const chamber = createChamber();
scene.add(chamber);

const info = createInfoPanel(document.getElementById('info'));
const labels = createLabels(scene, labelRenderer, (id) => info.show(id));
const particles = new ParticleSystem(scene, settings.maxDrops);
const molecules = new MoleculeSystem(scene);
const trails = createTrails(scene, settings.maxDrops);
const magnetic = createMagneticField();
scene.add(magnetic.group);
const hud = createHud(document.getElementById('hud'));
const gravityChart = createGravityChart();
let explodeT = 0;

const api = {
  setCutaway: (v) => earth.setCutaway(v),
  setLabels: (v) => labels.setVisible(v),
  setChamber: (v) => (chamber.visible = v),
  setAutoRotate: (v) => (controls.autoRotate = v),
  setOpacity: (v) => earth.setOpacity(v),
  setLayerVisible: (id, v) => earth.setLayerVisible(id, v),
  setConvection: (v) => earth.setConvectionVisible(v),
  setMagnetic: (v) => magnetic.setVisible(v),
  toggleExplode: () => {
    settings.explodeTarget = settings.explodeTarget > 0.5 ? 0 : 1;
  },
  capture: () => {
    renderer.render(scene, camera);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    a.download = `terre-3d-${stamp}.png`;
    a.href = renderer.domElement.toDataURL('image/png');
    a.click();
  },
  launchProbe: () => particles.launchProbe(),
  launchMolecules: () => molecules.launchPair(settings.moleculeSpeed, 3000),
  clearAll: () => {
    particles.clear();
    molecules.clear();
  },
  resetCamera,
};
const gui = createGui(settings, api);

// État initial
api.setCutaway(settings.cutaway);
api.setLabels(settings.showLabels);
api.setChamber(settings.showChamber);
api.setAutoRotate(settings.autoRotate);
api.setConvection(settings.showConvection);
api.setMagnetic(settings.showMagnetic);

// Clic sur une couche -> fiche d'infos (on ignore les glisser-déposer de la caméra)
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 5) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const id = earth.pick(raycaster);
  if (id) info.show(id);
});

// Raccourcis clavier
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') {
    settings.paused = !settings.paused;
    gui.controllersRecursive().forEach((c) => c.updateDisplay());
    e.preventDefault();
  }
  const k = e.key.toLowerCase();
  if (k === 'p') api.launchProbe();
  if (k === 'm') api.launchMolecules();
  if (k === 'c') api.clearAll();
});

// Boucle d'animation
const clock = new THREE.Clock();
let rainAcc = 0;
let simTime = 0;

function animate() {
  requestAnimationFrame(animate);
  const realDt = Math.min(clock.getDelta(), 0.05);

  if (!settings.paused) {
    const simDt = realDt * settings.timeScale;
    simTime += simDt;

    if (settings.rain) {
      rainAcc = Math.min(rainAcc + settings.rainRate * realDt, 50);
      while (rainAcc >= 1) {
        rainAcc -= 1;
        if (particles.spawnRain(settings.spawnAltitudeKm) < 0) {
          rainAcc = 0;
          break;
        }
      }
    }

    const sub = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(simDt / MAX_SUBSTEP_S)));
    const h = simDt / sub;
    for (let i = 0; i < sub; i++) {
      particles.step(h, settings);
      molecules.step(h, settings);
    }
    if (settings.dropCollisions) particles.collide(settings.restitution);
  }

  explodeT += (settings.explodeTarget - explodeT) * Math.min(1, realDt * 2.4);
  earth.setExplode(explodeT);
  particles.updateMesh(settings.xray);
  molecules.updateVisuals(settings.xray, realDt);
  trails.update(particles, settings.showTrails, settings.xray);
  earth.update(clock.elapsedTime, realDt);
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);

  let probeR = null;
  if (particles.probe >= 0) {
    const k = particles.probe * 3;
    probeR = Math.hypot(particles.pos[k], particles.pos[k + 1], particles.pos[k + 2]);
  }
  gravityChart.update(probeR, settings.showGravity);
  hud.update(realDt, { simTime, particles, molecules, settings });
}
animate();

// Accès depuis la console du navigateur (débogage)
window.terre = { scene, camera, earth, particles, molecules, settings, api };
