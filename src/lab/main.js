// Page "Laboratoire" : la Terre en petit, en 6 niveaux de zoom.
import '../style.css';
import './lab.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import GUI from 'lil-gui';
import { createInfoPanel } from '../ui/infoPanel.js';
import { createLevel1 } from './levels/level1Lab.js';
import { createLevel2 } from './levels/level2Core.js';
import { createLevel3 } from './levels/level3Samples.js';
import { createLevel4 } from './levels/level4Atoms.js';
import { createLevel5 } from './levels/level5Collision.js';
import { createLevel6 } from './levels/level6Nucleus.js';

const LEVELS = [
  { id: 1, label: 'Labo 1 m', scale: '1 m', create: createLevel1 },
  { id: 2, label: 'Carotte', scale: '50 cm', create: createLevel2 },
  { id: 3, label: 'Échantillons', scale: '1 cm³', create: createLevel3 },
  { id: 4, label: 'Atomes', scale: '2 nm', create: createLevel4 },
  { id: 5, label: 'Collision', scale: '3 nm', create: createLevel5 },
  { id: 6, label: 'Noyau', scale: '×100 000', create: createLevel6 },
];

// Rendu
const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.domElement.style.touchAction = 'none';
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
Object.assign(labelRenderer.domElement.style, { position: 'absolute', top: '0', left: '0', pointerEvents: 'none' });
container.appendChild(labelRenderer.domElement);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.01, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

// Interface
const panel = document.getElementById('lab-panel');
const nav = document.getElementById('lab-nav');
const fade = document.getElementById('fade');
const info = createInfoPanel(document.getElementById('info'));
let gui = null;
let current = null;
let currentId = 0;
const cache = {};
let fly = null;

nav.innerHTML =
  `<a class="nav-home" href="./">← Planète</a>` +
  LEVELS.map((l) => `<button data-id="${l.id}"><b>${l.id}</b> ${l.label}<small>${l.scale}</small></button>`).join('<span class="sep">▸</span>');
nav.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => goTo(+b.dataset.id)));

function setView(v) {
  camera.near = v.near;
  camera.far = v.far;
  camera.updateProjectionMatrix();
  camera.position.set(...v.pos);
  controls.target.set(...v.target);
  controls.minDistance = v.min;
  controls.maxDistance = v.max;
  fly = null;
  controls.update();
}

function renderPanel() {
  if (!current) return;
  panel.innerHTML = `
    <h1>${current.title}</h1>
    <div class="zoom">${current.zoom}</div>
    ${current.infoHtml()}
    <div id="live" class="live"></div>`;
}

function buildGui() {
  if (gui) gui.destroy();
  gui = new GUI({ title: 'Contrôles' });
  current.buildGui?.(gui);
}

function hideCssLabels(scene) {
  scene.traverse((o) => { if (o.isCSS2DObject) o.element.style.display = 'none'; });
}

const ctx = {
  info,
  camera,
  controls,
  renderer,
  goTo: (id, opts) => goTo(id, opts),
  setView,
  refresh: () => renderPanel(),
  rebuildGui: () => buildGui(),
  flyTo(pos, target, dur = 1.2) {
    fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, t: 0, dur };
  },
};

function goTo(id, opts) {
  const def = LEVELS.find((l) => l.id === id);
  if (!def) return;
  fade.textContent = `Zoom → ${def.scale}`;
  fade.classList.add('on');
  setTimeout(() => {
    if (current) {
      hideCssLabels(current.scene);
      current.leave?.();
    }
    info.hide();
    current = cache[id] || (cache[id] = def.create(ctx));
    currentId = id;
    setView(current.view);
    current.enter?.(opts);
    renderPanel();
    buildGui();
    nav.querySelectorAll('button').forEach((b) => b.classList.toggle('active', +b.dataset.id === id));
    history.replaceState(null, '', `#niveau-${id}`);
    setTimeout(() => fade.classList.remove('on'), 60);
  }, current ? 280 : 0);
}

// Clic dans la scène (sans compter les glisser-déposer)
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 5 || !current?.onClick) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  current.onClick(raycaster);
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= LEVELS.length) goTo(n);
});

// Boucle
const clock = new THREE.Clock();
let liveAcc = 1;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (current) {
    current.update(dt);
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / fly.dur);
      const k = fly.t * fly.t * (3 - 2 * fly.t);
      camera.position.lerpVectors(fly.p0, fly.p1, k);
      controls.target.lerpVectors(fly.t0, fly.t1, k);
      if (fly.t >= 1) fly = null;
    }
    controls.update();
    renderer.render(current.scene, camera);
    labelRenderer.render(current.scene, camera);
    current.renderExtra?.(renderer);
    liveAcc += dt;
    if (liveAcc > 0.25 && current.liveHtml) {
      liveAcc = 0;
      const el = document.getElementById('live');
      if (el) el.innerHTML = current.liveHtml();
    }
  }
}

const start = parseInt((location.hash.match(/niveau-(\d)/) || [])[1], 10) || 1;
goTo(start);
animate();

window.lab = { goTo, ctx, get current() { return current; }, get id() { return currentId; } };
