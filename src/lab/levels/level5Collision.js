// Niveau 5 — « Collision » : du centre de la Terre jusqu'à l'orbite, 11 stations.
// Ce fichier est un simple assembleur : il branche les modules de src/lab/collision/
// (chambre 3D, colonne, fiche, journal, mini-Terre, voyage, comparateur).
import * as THREE from 'three';
import { STATIONS } from '../collision/stations.js';
import { createChamber } from '../collision/chamber.js';
import { createEarthColumn } from '../collision/earthColumn.js';
import { createStationCard } from '../collision/stationCard.js';
import { createEventLog } from '../collision/eventLog.js';
import { createMiniEarth } from '../collision/miniEarth.js';
import { createTour, travelLabel } from '../collision/tour.js';

const NAMES = Object.fromEntries(STATIONS.map((s, i) => [s.name, i]));

function addLights(scene) {
  scene.add(new THREE.AmbientLight('#ffffff', 0.55));
  scene.add(new THREE.HemisphereLight('#cfe2ff', '#141420', 0.5));
  const key = new THREE.DirectionalLight('#fff3e0', 1.8);
  key.position.set(4, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#7aa7ff', 0.6);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
}

/** Cadrage caméra adapté à la taille de la boîte (Å). */
function viewFor(box) {
  if (box >= 60) return { near: 0.1, far: 400, pos: [box * 0.85, box * 0.3, box * 1.15], target: [0, 0, 0], min: 8, max: 320 };
  return { near: 0.05, far: 200, pos: [box * 1.4, box * 0.65, box * 2], target: [0, 0, 0], min: 2.5, max: 140 };
}

export function createLevel5(ctx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050a14');
  addLights(scene);

  // --- interface DOM (colonne, fiche, journal, fondu du voyage) ---
  const fadeEl = document.createElement('div');
  fadeEl.id = 'coll-fade';
  document.body.appendChild(fadeEl);

  const log = createEventLog();
  const column = createEarthColumn({ onPick: (s) => select(STATIONS.indexOf(s)) });
  const card = createStationCard();
  const miniEarth = createMiniEarth(ctx.camera);
  const domEls = [fadeEl, log.el, column.el, card.el];

  const tour = createTour({
    goTo: (i) => select(i),
    onPhase: (p) => {
      if (p.phase === 'fade') {
        fadeEl.textContent = travelLabel(p.from, p.to);
        fadeEl.classList.add('on');
      } else {
        fadeEl.classList.remove('on');
      }
    },
  });

  const chamber = createChamber(scene, { onLog: (t) => log.add(t) });

  // --- comparaison : deuxième chambre rendue dans la moitié droite ---
  let compare = false;
  let sceneB = null;
  let cameraB = null;
  let chamberB = null;
  const sel = { compareStation: STATIONS.length - 1 }; // orbite par défaut

  const setLabels = (sc, v) =>
    sc.traverse((o) => {
      if (o.isCSS2DObject) o.element.style.display = v ? '' : 'none';
    });

  function toggleCompare() {
    compare = !compare;
    if (compare) {
      tour.stop();
      sceneB = new THREE.Scene();
      sceneB.background = new THREE.Color('#050a14');
      addLights(sceneB);
      chamberB = createChamber(sceneB, { onLog: (t) => log.add(t) });
      chamberB.loadStation(sel.compareStation);
      chamberB.settings.ps = chamber.settings.ps;
      chamberB.setTempFactor(chamber.settings.tempFactor);
      cameraB = new THREE.PerspectiveCamera(45, 1, 0.05, 400);
      const v = viewFor(STATIONS[sel.compareStation].scene.box);
      cameraB.position.set(...v.pos);
      cameraB.lookAt(new THREE.Vector3(...v.target));
      // vue de gauche fixe pendant la comparaison
      ctx.controls.enabled = false;
      const vL = viewFor(chamber.station.scene.box);
      ctx.camera.position.set(...vL.pos);
      ctx.camera.lookAt(new THREE.Vector3(...vL.target));
      setLabels(scene, false);
      setLabels(sceneB, false);
      log.add('⇆ Comparaison : deux stations côte à côte, même ralenti.');
    } else {
      chamberB?.dispose();
      chamberB = null;
      sceneB = null;
      cameraB = null;
      ctx.controls.enabled = true;
      ctx.camera.aspect = window.innerWidth / window.innerHeight;
      ctx.camera.updateProjectionMatrix();
      ctx.setView(viewFor(chamber.station.scene.box));
      setLabels(scene, true);
    }
    syncDisables();
  }

  function reloadCompare() {
    if (!compare || !chamberB) return;
    chamberB.loadStation(sel.compareStation);
    chamberB.settings.ps = chamber.settings.ps;
    chamberB.setTempFactor(chamber.settings.tempFactor);
    const v = viewFor(STATIONS[sel.compareStation].scene.box);
    cameraB.position.set(...v.pos);
    cameraB.lookAt(new THREE.Vector3(...v.target));
    log.add(`⇆ À droite : ${STATIONS[sel.compareStation].name}`);
  }

  // --- sélection d'une station ---
  function select(i, silent = false) {
    chamber.loadStation(i);
    column.setStation(i);
    miniEarth.setStation(STATIONS[i]);
    card.render(chamber.station, chamber.settings, chamber.stats());
    ctx.setView(viewFor(chamber.station.scene.box));
    if (!silent) log.add(`📍 ${STATIONS[i].name} — ${STATIONS[i].whereText}`);
    syncDisables();
  }

  function isSolid() {
    return ['lattice', 'crystallize'].includes(chamber.station.scene.kind);
  }

  function startVoyage() {
    if (compare) toggleCompare();
    log.add('🚀 Voyage du centre de la Terre à l’orbite — 12 s par station.');
    tour.start(0);
  }

  // --- visibilité du DOM ---
  function showDom() {
    domEls.forEach((el) => (el.style.display = ''));
    document.body.classList.add('level5');
  }
  function hideDom() {
    domEls.forEach((el) => (el.style.display = 'none'));
    document.body.classList.remove('level5');
  }

  // --- contrôles lil-gui ---
  let pressureCtrl = null;
  let auroraCtrl = null;
  let compareCtrl = null;

  function syncDisables() {
    pressureCtrl?.disable(!isSolid());
    auroraCtrl?.disable(chamber.station.id !== 'orbit');
    compareCtrl?.disable(!compare);
  }

  function buildGui(gui) {
    const f = gui.addFolder('Station');
    f.add(chamber.settings, 'stationIndex', NAMES).name('Station').onChange((i) => select(i));
    f.add(chamber.settings, 'ps', 0.02, 12, 0.01).name('Ralenti (ps/s)');
    f.add(chamber.settings, 'tempFactor', 0.2, 3, 0.05)
      .name('Température ×')
      .onChange((v) => chamber.setTempFactor(v));
    pressureCtrl = f
      .add(chamber.settings, 'pressureFactor', 0.2, 3, 0.05)
      .name('Pression ×')
      .onChange((v) => chamber.setPressureFactor(v));
    f.add(chamber.settings, 'impact', 0, 4, 0.1)
      .name("Paramètre d'impact (Å)")
      .onFinishChange(() => chamber.launch());
    f.add(chamber.settings, 'arrows').name('Flèches');
    f.add(chamber.settings, 'trails').name('Traînées');
    auroraCtrl = f.add(chamber.settings, 'aurora').name('Aurore (orbite)');

    const a = gui.addFolder('Actions');
    a.add({ act: () => chamber.launch() }, 'act').name('▶ Relancer la collision');
    a.add({ act: startVoyage }, 'act').name('🚀 Voyage du centre à l’orbite');
    a.add({ act: () => tour.togglePause() }, 'act').name('⏯ Pause / reprise du voyage');
    a.add({ act: toggleCompare }, 'act').name('⇆ Comparer deux stations');
    compareCtrl = a.add(sel, 'compareStation', NAMES).name('Station comparée').onChange(() => reloadCompare());

    syncDisables();
  }

  // --- rendu comparatif : moitié gauche = scène principale, droite = station comparée ---
  function renderExtra(renderer) {
    if (!compare || !sceneB || !cameraB || !chamberB) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    cameraB.aspect = w / 2 / h;
    cameraB.updateProjectionMatrix();
    ctx.camera.aspect = w / 2 / h;
    ctx.camera.updateProjectionMatrix();
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, w / 2, h);
    renderer.setScissor(0, 0, w / 2, h);
    renderer.render(scene, ctx.camera);
    renderer.setViewport(w / 2, 0, w / 2, h);
    renderer.setScissor(w / 2, 0, w / 2, h);
    renderer.render(sceneB, cameraB);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  }

  // --- boucle ---
  let t = 0;
  let cardAcc = 0;
  let fps = 0;
  let fpsAcc = 0;
  let fpsN = 0;
  function update(dt) {
    fpsAcc += dt;
    fpsN++;
    if (fpsAcc >= 1) {
      fps = fpsN / fpsAcc;
      fpsAcc = 0;
      fpsN = 0;
    }
    t += dt;
    chamber.update(dt);
    if (compare && chamberB) {
      chamberB.settings.ps = chamber.settings.ps;
      chamberB.update(dt);
    }
    column.update(dt);
    miniEarth.update(t);
    tour.update(dt);
    cardAcc += dt;
    if (cardAcc > 0.25) {
      cardAcc = 0;
      card.render(chamber.station, chamber.settings, chamber.stats());
    }
  }

  function enter(opts) {
    showDom();
    ctx.info.hide();
    select(opts?.station ?? chamber.settings.stationIndex, true);
  }

  function leave() {
    tour.stop();
    fadeEl.classList.remove('on');
    if (compare) toggleCompare();
    hideDom();
  }

  log.add('🚀 Niveau Collision — du centre de la Terre à l’orbite, en 11 stations.');
  card.render(chamber.station, chamber.settings, chamber.stats());

  // console de débogage (comme window.lab)
  window.lab5 = {
    get station() { return chamber.station.id; },
    set station(i) { select(i); },
    set pressure(v) { chamber.setPressureFactor(v); },
    get simPs() { return chamber.stats().ps; },
    get tourRunning() { return tour.running; },
    get tourPhase() { return tour.phase; },
    get compare() { return compare; },
    get dbg() { return chamber.debug; },
    get fps() { return fps; },
  };

  return {
    title: 'Collision — du centre à l’orbite',
    zoom: 'du noyau à l’ISS',
    view: viewFor(STATIONS[0].scene.box),
    scene,
    enter,
    leave,
    update,
    infoHtml: () => '',
    buildGui,
    renderExtra,
  };
}
