// NIVEAU 6 — Zoom ×100 000 sur un atome de fer : 26 protons, 30 neutrons, 26 électrons.
import * as THREE from 'three';
import { textLabel } from '../labUtils.js';

const NUCLEONS = 56;
const PROTONS = 26;
const NEUTRONS = 30;

function shuffledProtonFlags() {
  const flags = [];
  for (let i = 0; i < NUCLEONS; i++) flags.push(i < PROTONS);
  for (let i = flags.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [flags[i], flags[j]] = [flags[j], flags[i]];
  }
  return flags;
}

export function createLevel6(ctx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05070f');
  scene.add(new THREE.AmbientLight('#ffffff', 0.45));
  scene.add(new THREE.HemisphereLight('#d5e6ff', '#1a1020', 0.55));
  const key = new THREE.DirectionalLight('#fff6ea', 2.4);
  key.position.set(12, 18, 14);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#7aa7ff', 0.8);
  rim.position.set(-16, -4, -10);
  scene.add(rim);

  const nucleus = new THREE.Group();
  scene.add(nucleus);
  const flags = shuffledProtonFlags();
  const protonMat = new THREE.MeshStandardMaterial({ color: '#ff4b4b', roughness: 0.35, emissive: '#7a1010', emissiveIntensity: 0.45 });
  const neutronMat = new THREE.MeshStandardMaterial({ color: '#9ecbff', roughness: 0.4, emissive: '#1a3a66', emissiveIntensity: 0.25 });
  const geo = new THREE.SphereGeometry(0.34, 20, 14);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < NUCLEONS; i++) {
    const y = 1 - (i / (NUCLEONS - 1)) * 2;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    const ball = new THREE.Mesh(geo, flags[i] ? protonMat : neutronMat);
    const radius = 1.15 * (0.9 + (i % 4) * 0.035);
    ball.position.set(Math.cos(theta) * ring * radius, y * radius, Math.sin(theta) * ring * radius);
    nucleus.add(ball);
  }

  const cloud = new THREE.Mesh(
    new THREE.SphereGeometry(26, 48, 32),
    new THREE.MeshBasicMaterial({
      color: '#4fd1ff',
      transparent: true,
      opacity: 0.045,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  scene.add(cloud);

  const shells = [
    { n: 2, r: 7, speed: 1.35 },
    { n: 8, r: 12, speed: 0.85 },
    { n: 14, r: 18, speed: 0.5 },
    { n: 2, r: 25, speed: 0.32 },
  ];
  const electrons = [];
  const eMat = new THREE.MeshStandardMaterial({
    color: '#d7f4ff',
    emissive: '#4fd1ff',
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const eGeo = new THREE.SphereGeometry(0.28, 16, 12);
  for (const shell of shells) {
    for (let i = 0; i < shell.n; i++) {
      const mesh = new THREE.Mesh(eGeo, eMat);
      const tilt = (i / shell.n) * 0.6;
      scene.add(mesh);
      electrons.push({ mesh, shell, angle: (i / shell.n) * Math.PI * 2, tilt });
    }
  }

  const tag = textLabel('<b>Noyau de fer 56</b><br>26 protons · 30 neutrons<br>Si l’atome était un stade,<br>le noyau serait une bille.');
  tag.position.set(0, 2.4, 0);
  scene.add(tag);

  const settings = { spin: 0.35, electronSpeed: 1, paused: false };
  const api = {
    nucleus: () => ctx.flyTo(new THREE.Vector3(3.2, 1.8, 4.2), new THREE.Vector3(0, 0, 0), 1.1),
    atom: () => ctx.flyTo(new THREE.Vector3(18, 10, 28), new THREE.Vector3(0, 0, 0), 1.3),
  };

  function placeElectrons() {
    for (const e of electrons) {
      const { r } = e.shell;
      const ct = Math.cos(e.tilt);
      const st = Math.sin(e.tilt);
      const ca = Math.cos(e.angle);
      const sa = Math.sin(e.angle);
      e.mesh.position.set(r * ca, r * sa * st, r * sa * ct);
    }
  }
  placeElectrons();

  return {
    scene,
    title: 'Niveau 6 · Noyau atomique du fer',
    zoom: 'Zoom ×100 000 sur un atome de fer',
    view: { pos: [4.2, 2.2, 5.4], target: [0, 0.2, 0], near: 0.02, far: 200, min: 0.4, max: 80 },
    infoHtml: () => `
      <p>Un atome de <b>fer 56</b> : <b>26 protons</b> (rouge), <b>30 neutrons</b> (bleu) dans le noyau,
      et <b>26 électrons</b> répartis sur 4 couches (2, 8, 14, 2).</p>
      <p>Le noyau est environ <b>100 000 fois plus petit</b> que l’atome.
      <b>Si l’atome faisait la taille d’un stade, le noyau serait une bille.</b></p>
      <p>Les électrons ne tournent pas vraiment sur des rails : c’est une image.
      En vrai, on ne peut donner que la zone où l’on a des chances de les trouver.</p>
      <div class="row"><span>Protons</span><b>${PROTONS}</b></div>
      <div class="row"><span>Neutrons</span><b>${NEUTRONS}</b></div>
      <div class="row"><span>Électrons</span><b>${PROTONS}</b></div>`,
    liveHtml: () => `
      <div class="row"><span>Couches électroniques</span><b>K L M N</b></div>
      <div class="row"><span>Électrons par couche</span><b>2 · 8 · 14 · 2</b></div>`,
    buildGui(gui) {
      gui.add(settings, 'paused').name('Pause');
      gui.add(settings, 'spin', 0, 1.5, 0.01).name('Rotation du noyau');
      gui.add(settings, 'electronSpeed', 0, 3, 0.01).name('Vitesse des électrons');
      gui.add(api, 'nucleus').name('🔍 Zoom sur le noyau');
      gui.add(api, 'atom').name('🌐 Voir l’atome entier');
    },
    enter() {},
    update(dt) {
      if (settings.paused) return;
      nucleus.rotation.y += settings.spin * dt;
      nucleus.rotation.x += settings.spin * 0.25 * dt;
      for (const e of electrons) e.angle += e.shell.speed * settings.electronSpeed * dt;
      placeElectrons();
    },
    onClick() {},
  };
}
