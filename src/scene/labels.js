// Étiquettes reliées aux couches par des traits, comme sur le schéma d'origine.
// Réutilisable à n'importe quelle échelle (option scale) et avec n'importe quels rayons (option radius).
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { LAYERS } from '../config/layers.js';

// angle du point d'ancrage sur la face coupée (degrés) et hauteur de l'étiquette (pour une Terre de rayon ~64)
const LAYOUT = {
  atmosphere: { angle: 48, y: 68 },
  ocean: { angle: 40, y: 52 },
  crust: { angle: 30, y: 36 },
  mantle: { angle: 18, y: 18 },
  outerCore: { angle: -8, y: -4 },
  innerCore: { angle: -35, y: -26, frac: 0.55 },
};

/**
 * @param {THREE.Object3D} parent  où ajouter les étiquettes
 * @param {CSS2DRenderer|null} labelRenderer  (pour tout masquer d'un coup)
 * @param {(id:string)=>void} onClick
 * @param {{radius?:(L)=>[number,number], scale?:number, text?:(L)=>string}} [opts]
 */
export function createLabels(parent, labelRenderer, onClick, opts = {}) {
  const radius = opts.radius || ((L) => [L.visInner, L.visOuter]);
  const s = opts.scale ?? 1;
  const text = opts.text || ((L) => L.short);

  const group = new THREE.Group();
  group.name = 'Étiquettes';
  const lineMat = new THREE.LineBasicMaterial({ color: '#e8eefc', transparent: true, opacity: 0.85 });
  const dotGeo = new THREE.SphereGeometry(0.4 * s, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  for (const L of LAYERS) {
    const lay = LAYOUT[L.id];
    const [rIn, rOut] = radius(L);
    const rMid = rIn + (rOut - rIn) * (lay.frac ?? 0.5);
    const a = THREE.MathUtils.degToRad(lay.angle);
    const A = new THREE.Vector3(rMid * Math.cos(a), rMid * Math.sin(a), 0.08 * s);
    const C = new THREE.Vector3(74 * s, lay.y * s, 0.08 * s);
    const B = new THREE.Vector3(84 * s, lay.y * s, 0.08 * s);

    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([A, C, B]), lineMat));
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.position.copy(A);
    group.add(dot);

    const div = document.createElement('div');
    div.className = 'layer-label';
    div.innerHTML = `<b>${L.name}</b><span>${text(L)}</span>`;
    div.addEventListener('click', () => onClick(L.id));
    const label = new CSS2DObject(div);
    label.position.copy(B);
    label.center.set(0, 0.5);
    group.add(label);
  }
  parent.add(group);

  return {
    group,
    setVisible(v) {
      group.visible = v;
      if (labelRenderer) labelRenderer.domElement.style.display = v ? '' : 'none';
    },
  };
}
