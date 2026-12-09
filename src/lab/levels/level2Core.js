// NIVEAU 2 — Une carotte de 50 cm : du centre de la Terre (en bas) jusqu'à l'espace (en haut).
import * as THREE from 'three';
import { LAYERS } from '../../config/layers.js';
import { addLabRoom, makeBench, makeRuler, textLabel } from '../labUtils.js';
import { kmToM, fmtLen, fmtKm } from '../scaleData.js';

const BENCH_H = 0.9;
const COL_R = 0.04;
const ZOOM = 20;
const ZOOM_SLICE = 0.01; // les 10 derniers mm de manteau sont montrés dans la loupe

function bandMaterial(L) {
  const transparent = L.id === 'ocean' || L.id === 'atmosphere';
  return new THREE.MeshStandardMaterial({
    color: L.id === 'innerCore' ? '#ffd23f' : L.colorOuter,
    emissive: L.emissive,
    emissiveIntensity: L.emissiveIntensity,
    roughness: L.roughness,
    metalness: L.metalness,
    transparent,
    opacity: L.id === 'atmosphere' ? 0.22 : L.id === 'ocean' ? 0.85 : 1,
    depthWrite: !transparent,
  });
}

function makeColumn(bands, radius) {
  const g = new THREE.Group();
  let y = 0;
  for (const b of bands) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, b.h, 48), bandMaterial(b.L));
    mesh.position.y = y + b.h / 2;
    mesh.userData.layerId = b.L.id;
    g.add(mesh);
    b.y0 = y;
    b.y1 = y + b.h;
    y += b.h;
  }
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, y + 0.01, 48, 1, true),
    new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide })
  );
  glass.position.y = (y + 0.01) / 2;
  g.add(glass);
  return { group: g, height: y };
}

export function createLevel2(ctx) {
  const scene = new THREE.Scene();
  addLabRoom(scene);
  const bench = makeBench(1.4, 0.6, BENCH_H);
  scene.add(bench);

  // Carotte complète à l'échelle (50 cm)
  const bands = LAYERS.map((L) => ({ L, h: kmToM(L.realOuter - L.realInner) }));
  const main = makeColumn(bands, COL_R);
  main.group.position.set(0, BENCH_H, 0);
  scene.add(main.group);

  const pickables = [];
  main.group.traverse((o) => o.userData.layerId && pickables.push(o));

  for (const b of bands) {
    if (b.h < 0.02) continue; // les couches fines sont étiquetées dans la loupe
    const lbl = textLabel(
      `<b>${b.L.name}</b><span>${fmtLen(b.h)} · vrai : ${fmtKm(b.L.realOuter - b.L.realInner)}</span>`,
      'layer-label'
    );
    lbl.element.addEventListener('click', () => ctx.info.show(b.L.id));
    lbl.position.set(-COL_R - 0.015, BENCH_H + (b.y0 + b.y1) / 2, 0);
    lbl.center.set(1, 0.5);
    scene.add(lbl);
  }
  const thinTag = textLabel('<b>Croûte + océan + air</b><span>seulement ≈ 1,1 cm → voir la loupe ×20</span>', 'layer-label');
  thinTag.position.set(-COL_R - 0.015, BENCH_H + main.height - 0.004, 0);
  thinTag.center.set(1, 0.2);
  scene.add(thinTag);

  const title = textLabel('<b>Carotte de la Terre (maquette 1 m)</b><br>du centre (en bas) à l’espace (en haut)', 'lab-tag big');
  title.position.set(0.15, BENCH_H + main.height + 0.05, 0);
  scene.add(title);
  const center = textLabel('⬤ centre de la Terre', 'lab-tag');
  center.position.set(0, BENCH_H - 0.012, 0.05);
  scene.add(center);

  const ruler = makeRuler(0.5, { step: 0.01, labelEvery: 0.1, unit: (v) => `${Math.round(v * 100)} cm` });
  ruler.position.set(COL_R + 0.03, BENCH_H, 0);
  scene.add(ruler);

  // Loupe ×20 sur le haut de la carotte
  const top = bands.findIndex((b) => b.L.id === 'crust');
  const mantle = bands[top - 1];
  const zoomBands = [
    { L: mantle.L, h: ZOOM_SLICE * ZOOM },
    ...bands.slice(top).map((b) => ({ L: b.L, h: b.h * ZOOM })),
  ];
  const zoomCol = makeColumn(zoomBands, COL_R * 1.4);
  const ZX = 0.36, ZY = BENCH_H + 0.04;
  zoomCol.group.position.set(ZX, ZY, 0);
  scene.add(zoomCol.group);
  zoomCol.group.traverse((o) => o.userData.layerId && pickables.push(o));
  for (const b of zoomBands) {
    const realKm = b.L.id === 'mantle' ? ZOOM_SLICE * 12742 : b.L.realOuter - b.L.realInner;
    const lbl = textLabel(
      `<b>${b.L.name}${b.L.id === 'mantle' ? ' (le haut)' : ''}</b><span>${fmtLen(b.h / ZOOM)} · vrai : ${fmtKm(Math.round(realKm * 10) / 10)}</span>`,
      'layer-label'
    );
    lbl.element.addEventListener('click', () => ctx.info.show(b.L.id));
    lbl.position.set(ZX + COL_R * 1.6 + 0.01, ZY + (b.y0 + b.y1) / 2, 0);
    // l'océan est très fin : son étiquette monte, celle de la croûte descend
    lbl.center.set(0, b.L.id === 'ocean' ? 1.15 : b.L.id === 'crust' ? -0.15 : 0.5);
    scene.add(lbl);
  }
  const zoomTitle = textLabel('<b>🔍 Loupe ×20</b> sur le dernier centimètre', 'lab-tag');
  zoomTitle.position.set(ZX, ZY + zoomCol.height + 0.03, 0);
  scene.add(zoomTitle);

  // Traits qui relient la carotte à la loupe
  const yA = BENCH_H + main.height - main.height + mantle.y1 - ZOOM_SLICE;
  const yB = BENCH_H + main.height;
  const lineMat = new THREE.LineDashedMaterial({ color: '#9fd8ff', dashSize: 0.01, gapSize: 0.006 });
  for (const [ya, yb] of [[yA, ZY], [yB, ZY + zoomCol.height]]) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(COL_R + 0.005, ya, 0), new THREE.Vector3(ZX - COL_R * 1.5, yb, 0)]), lineMat);
    line.computeLineDistances();
    scene.add(line);
  }

  const settings = { spin: true };
  return {
    scene,
    title: 'Niveau 2 · La carotte de 50 cm',
    zoom: 'Même échelle · loupe ×20 sur la surface',
    view: { pos: [-0.1, 1.3, 1.05], target: [0.02, 1.14, 0], near: 0.001, far: 40, min: 0.03, max: 5 },
    infoHtml: () => `
      <p>Si on perçait la maquette de 1 m du <b>centre jusqu’à la surface</b>, on obtiendrait une carotte de <b>50 cm</b>.
      Chaque tranche a sa vraie épaisseur réduite.</p>
      <ul>
        <li><b>Noyau interne</b> : 9,6 cm de fer solide</li>
        <li><b>Noyau externe</b> : 17,7 cm de fer liquide</li>
        <li><b>Manteau</b> : 22,4 cm de roche</li>
        <li><b>Croûte</b> : 2,7 mm · <b>Océan</b> : 0,3 mm · <b>Atmosphère</b> : 7,8 mm</li>
      </ul>
      <p>Tout ce qui est vivant (océans, forêts, villes, nous…) tient dans le <b>dernier centimètre</b>. C’est la loupe ×20 à droite.</p>
      <p class="muted">Clique sur une tranche pour sa fiche.</p>`,
    buildGui(gui) {
      gui.add(settings, 'spin').name('Faire tourner la carotte');
      gui.add({ go: () => ctx.goTo(3) }, 'go').name('➡️ Niveau 3 : les échantillons');
    },
    update(dt) {
      if (settings.spin) {
        main.group.rotation.y += dt * 0.3;
        zoomCol.group.rotation.y += dt * 0.3;
      }
    },
    onClick(raycaster) {
      const hit = raycaster.intersectObjects(pickables, false)[0];
      if (hit) ctx.info.show(hit.object.userData.layerId);
    },
  };
}
