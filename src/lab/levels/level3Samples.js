// NIVEAU 3 — Six flacons : un échantillon de 1 cm³ de chaque couche. Clique un flacon pour zoomer jusqu'aux atomes.
import * as THREE from 'three';
import { LAYERS } from '../../config/layers.js';
import { addLabRoom, makeBench, textLabel } from '../labUtils.js';

const BENCH_H = 0.9;
const VIAL_R = 0.03;
const VIAL_H = 0.12;
const FILL = 0.08;

const TEMP = {
  innerCore: '≈ 5 200 °C', outerCore: '4 000 à 5 000 °C', mantle: '500 à 4 000 °C', crust: '≈ 15 °C en surface', ocean: '≈ 15 °C', atmosphere: '≈ 15 °C au sol',
};

const MASS_1CM3 = {
  innerCore: '12,9 g', outerCore: '10,9 g', mantle: '4,5 g', crust: '2,8 g', ocean: '1,03 g', atmosphere: '1,2 mg',
};

function makeVial() {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({ color: '#d8ecff', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(VIAL_R, VIAL_R, VIAL_H, 40, 1, true), glassMat);
  tube.position.y = VIAL_H / 2;
  g.add(tube);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(VIAL_R, 40), glassMat);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.001;
  g.add(bottom);
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(VIAL_R * 0.95, VIAL_R * 0.85, 0.018, 32), new THREE.MeshStandardMaterial({ color: '#a0703c', roughness: 0.9 }));
  cork.position.y = VIAL_H + 0.006;
  g.add(cork);
  return g;
}

function rand(a, b) { return a + Math.random() * (b - a); }

/** Contenu du flacon selon la couche. Retourne { group, update(t, dt) }. */
function makeContent(L) {
  const g = new THREE.Group();
  let update = () => {};
  const r = VIAL_R * 0.92;

  if (L.id === 'innerCore') {
    // Cristaux de fer brillants et brûlants
    const mat = new THREE.MeshStandardMaterial({ color: '#d9d9e3', metalness: 0.9, roughness: 0.25, emissive: '#ff8a1c', emissiveIntensity: 0.35 });
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, rand(0.02, 0.04), 6), mat);
      c.position.set(rand(-0.013, 0.013), rand(0.012, 0.05), rand(-0.013, 0.013));
      c.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      g.add(c);
    }
    update = (t) => (mat.emissiveIntensity = 0.3 + Math.sin(t * 2) * 0.12);
  } else if (L.id === 'outerCore') {
    // Fer liquide lumineux qui ondule + étincelles
    const mat = new THREE.MeshStandardMaterial({ color: '#ff8a3c', emissive: '#ff5a00', emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.4 });
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(r, r, FILL, 40, 1), mat);
    liquid.position.y = FILL / 2;
    g.add(liquid);
    const sparks = [];
    const sm = new THREE.MeshBasicMaterial({ color: '#ffd27a' });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.0015, 6, 4), sm);
      s.position.set(rand(-r, r) * 0.7, rand(FILL, VIAL_H), rand(-r, r) * 0.7);
      sparks.push(s);
      g.add(s);
    }
    update = (t, dt) => {
      mat.emissiveIntensity = 0.85 + Math.sin(t * 3) * 0.15;
      liquid.scale.y = 1 + Math.sin(t * 2.5) * 0.02;
      for (const s of sparks) {
        s.position.y += dt * 0.03;
        if (s.position.y > VIAL_H) s.position.y = FILL;
      }
    };
  } else if (L.id === 'mantle') {
    // Morceaux de roche rouge sombre (péridotite chaude)
    const colors = ['#8f1d1d', '#a4161a', '#6b2a1a', '#7a3b2e'];
    for (let i = 0; i < 30; i++) {
      const m = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rand(0.005, 0.009)),
        new THREE.MeshStandardMaterial({ color: colors[i % 4], roughness: 0.9, emissive: '#3a0505', emissiveIntensity: 0.5 })
      );
      const a = rand(0, Math.PI * 2), rr = rand(0, r - 0.008);
      m.position.set(Math.cos(a) * rr, rand(0.006, FILL - 0.005), Math.sin(a) * rr);
      m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      g.add(m);
    }
  } else if (L.id === 'crust') {
    // Sable + quelques cailloux
    const count = 1400;
    const sand = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ roughness: 1 }), count);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    const palette = ['#d8bf8a', '#c9a96e', '#e6d3a3', '#b8925a', '#f0e2c0'];
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), rr = Math.sqrt(Math.random()) * (r - 0.002);
      const s = rand(0.0012, 0.0022);
      m4.makeScale(s, s, s).setPosition(Math.cos(a) * rr, rand(0.002, FILL * 0.7), Math.sin(a) * rr);
      sand.setMatrixAt(i, m4);
      sand.setColorAt(i, c.set(palette[i % palette.length]));
    }
    g.add(sand);
    for (let i = 0; i < 4; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.006, 0.01)), new THREE.MeshStandardMaterial({ color: '#7d7468', roughness: 0.95 }));
      rock.position.set(rand(-0.012, 0.012), FILL * 0.7 + 0.004, rand(-0.012, 0.012));
      g.add(rock);
    }
  } else if (L.id === 'ocean') {
    // Eau salée + bulles qui montent
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, FILL, 40),
      new THREE.MeshStandardMaterial({ color: '#2a7de1', transparent: true, opacity: 0.6, roughness: 0.05, depthWrite: false })
    );
    water.position.y = FILL / 2;
    g.add(water);
    const bm = new THREE.MeshStandardMaterial({ color: '#e0f4ff', transparent: true, opacity: 0.7, roughness: 0 });
    const bubbles = [];
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(rand(0.001, 0.0025), 10, 8), bm);
      b.position.set(rand(-r, r) * 0.7, rand(0, FILL), rand(-r, r) * 0.7);
      bubbles.push(b);
      g.add(b);
    }
    update = (t, dt) => {
      for (const b of bubbles) {
        b.position.y += dt * 0.012;
        b.position.x += Math.sin(t * 3 + b.position.z * 200) * dt * 0.002;
        if (b.position.y > FILL) b.position.y = 0;
      }
    };
  } else {
    // Atmosphère : presque vide, quelques "molécules" qui filent
    const dm = new THREE.MeshBasicMaterial({ color: '#a8d8ff' });
    const dots = [];
    for (let i = 0; i < 40; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.0009, 6, 4), dm);
      d.position.set(rand(-r, r) * 0.7, rand(0.005, VIAL_H - 0.005), rand(-r, r) * 0.7);
      d.userData.v = new THREE.Vector3().randomDirection().multiplyScalar(0.03);
      dots.push(d);
      g.add(d);
    }
    update = (t, dt) => {
      for (const d of dots) {
        d.position.addScaledVector(d.userData.v, dt);
        if (Math.hypot(d.position.x, d.position.z) > r * 0.85) { d.userData.v.x *= -1; d.userData.v.z *= -1; }
        if (d.position.y < 0.003 || d.position.y > VIAL_H - 0.003) d.userData.v.y *= -1;
      }
    };
  }
  return { group: g, update };
}

export function createLevel3(ctx) {
  const scene = new THREE.Scene();
  addLabRoom(scene);
  scene.add(makeBench(1.2, 0.5, BENCH_H));

  const contents = [];
  const pickables = [];
  LAYERS.forEach((L, i) => {
    const x = (i - (LAYERS.length - 1) / 2) * 0.1;
    const vial = makeVial();
    vial.position.set(x, BENCH_H, 0);
    const content = makeContent(L);
    vial.add(content.group);
    contents.push(content);
    scene.add(vial);
    vial.traverse((o) => { o.userData.layerId = L.id; if (o.isMesh) pickables.push(o); });

    const lbl = textLabel(
      `<b>${L.name}</b><span>1 cm³ = ${MASS_1CM3[L.id]}</span><span>${TEMP[L.id]}</span><em>🔬 voir les atomes</em>`,
      'layer-label vial-label'
    );
    lbl.element.addEventListener('click', () => ctx.goTo(4, { layer: L.id }));
    lbl.position.set(x, BENCH_H + VIAL_H + 0.05 + (i % 2) * 0.045, 0);
    scene.add(lbl);
  });

  const title = textLabel('<b>Un échantillon de chaque couche</b>', 'lab-tag big');
  title.position.set(0, BENCH_H + 0.32, -0.05);
  scene.add(title);

  // Petite lampe au-dessus des flacons
  const lamp = new THREE.PointLight('#fff1d6', 1.5, 2, 2);
  lamp.position.set(0, BENCH_H + 0.5, 0.3);
  scene.add(lamp);

  let t = 0;
  return {
    scene,
    title: 'Niveau 3 · Les échantillons',
    zoom: 'Taille réelle · flacons de 12 cm',
    view: { pos: [-0.04, 1.17, 0.8], target: [-0.03, 0.99, 0], near: 0.001, far: 40, min: 0.05, max: 4 },
    infoHtml: () => `
      <p>Six flacons, un par couche. Chaque étiquette donne la <b>masse d’un petit cube de 1 cm³</b> :
      le fer du noyau est <b>12 fois plus lourd que l’eau</b>, l’air 1 000 fois plus léger.</p>
      <table class="scale">
        <tr><td>Noyau interne</td><td class="num big">12,9 g</td></tr>
        <tr><td>Noyau externe</td><td class="num big">10,9 g</td></tr>
        <tr><td>Manteau</td><td class="num big">4,5 g</td></tr>
        <tr><td>Croûte</td><td class="num big">2,8 g</td></tr>
        <tr><td>Océan</td><td class="num big">1,03 g</td></tr>
        <tr><td>Atmosphère</td><td class="num big">0,0012 g</td></tr>
      </table>
      <p><b>Clique sur un flacon</b> pour zoomer <b>100 millions de fois</b> et voir ses atomes bouger.</p>`,
    buildGui(gui) {
      gui.close();
      for (const L of LAYERS) gui.add({ go: () => ctx.goTo(4, { layer: L.id }) }, 'go').name(`🔬 Atomes : ${L.name}`);
    },
    update(dt) {
      t += dt;
      for (const c of contents) c.update(t, dt);
    },
    onClick(raycaster) {
      const hit = raycaster.intersectObjects(pickables, false)[0];
      if (hit) ctx.goTo(4, { layer: hit.object.userData.layerId });
    },
  };
}

