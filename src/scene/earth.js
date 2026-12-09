// La Terre en couches, avec un quart enlevé (coupe) comme sur le schéma.
// Coupe = 2 plans de découpe (x>0 et z>0 enlevés) + 2 demi-anneaux pleins par couche pour boucher la coupe.
import * as THREE from 'three';
import { LAYERS } from '../config/layers.js';
import { makeLayerTexture, makeDetailTexture } from '../utils/textures.js';
import { createAtmosphere } from './atmosphere.js';
import { createMantleConvection } from './mantleConvection.js';

function makeRadialRing(inner, outer, colorInner, colorOuter) {
  const geo = new THREE.RingGeometry(inner, outer, 128, 8, -Math.PI / 2, Math.PI);
  const pos = geo.attributes.position;
  const cA = new THREE.Color(colorInner);
  const cB = new THREE.Color(colorOuter);
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    const t = outer > inner ? (r - inner) / (outer - inner) : 0;
    c.copy(cA).lerp(cB, t);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * @param {object} [opts]
 * @param {(L) => [number, number]} [opts.radius] rayons [intérieur, extérieur] d'une couche (unités 3D)
 */
export function createEarth(opts = {}) {
  const radius = opts.radius || ((L) => [L.visInner, L.visOuter]);
  const group = new THREE.Group();
  group.name = 'Terre';
  const planes = [
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
  ];
  const detail = makeDetailTexture();
  const items = {};
  const pickables = [];
  let cutaway = true;

  for (const L of LAYERS) {
    const [rIn, rOut] = radius(L);
    if (L.id === 'atmosphere') {
      const atm = createAtmosphere(L, planes, rOut);
      atm.userData = { layerId: L.id, kind: 'sphere' };
      group.add(atm);
      pickables.push(atm);
      items[L.id] = { sphere: atm, faces: [], materials: [atm.material], solid: false, base: L };
      continue;
    }

    const transparent = L.opacity < 1;
    const sphereMat = new THREE.MeshStandardMaterial({
      map: makeLayerTexture(L),
      roughness: L.roughness,
      metalness: L.metalness,
      emissive: new THREE.Color(L.emissive),
      emissiveIntensity: L.emissiveIntensity,
      transparent,
      opacity: L.opacity,
      depthWrite: !transparent,
      clippingPlanes: planes,
      clipIntersection: true,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(rOut, 128, 64), sphereMat);
    sphere.userData = { layerId: L.id, kind: 'sphere' };

    const faceMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: detail,
      roughness: L.roughness,
      metalness: L.metalness,
      emissive: new THREE.Color(L.emissive),
      emissiveIntensity: L.emissiveIntensity * 0.8,
      side: THREE.DoubleSide,
      transparent,
      opacity: L.opacity,
      depthWrite: !transparent,
    });
    const ringGeo = makeRadialRing(rIn, rOut, L.colorInner, L.colorOuter);
    const faceZ = new THREE.Mesh(ringGeo, faceMat); // dans le plan z = 0
    const faceX = new THREE.Mesh(ringGeo, faceMat); // dans le plan x = 0
    faceX.rotation.y = -Math.PI / 2;
    for (const o of [sphere, faceZ, faceX]) {
      if (o !== sphere) o.userData = { layerId: L.id, kind: 'face' };
      if (transparent) o.renderOrder = 2;
    }
    group.add(sphere, faceZ, faceX);
    pickables.push(sphere, faceZ, faceX);
    items[L.id] = { sphere, faces: [faceZ, faceX], materials: [sphereMat, faceMat], solid: !transparent, base: L };
  }

  const visibleState = Object.fromEntries(LAYERS.map((l) => [l.id, true]));
  // La convection n'a de sens qu'avec les rayons visuels par défaut (pas la maquette à 1 m).
  const convection = opts.radius ? null : createMantleConvection();
  if (convection) group.add(convection.group);
  let convectionOn = true;

  function setCutaway(v) {
    cutaway = v;
    for (const id in items) {
      const it = items[id];
      it.sphere.material.clippingPlanes = v ? planes : [];
      it.sphere.material.needsUpdate = true;
      for (const f of it.faces) f.visible = v && visibleState[id];
    }
  }

  function setOpacity(v) {
    for (const id in items) {
      const it = items[id];
      if (!it.solid) continue;
      for (const m of it.materials) {
        m.transparent = v < 0.999;
        m.opacity = v;
        m.depthWrite = v >= 0.999;
        m.needsUpdate = true;
      }
    }
  }

  function setLayerVisible(id, v) {
    visibleState[id] = v;
    const it = items[id];
    it.sphere.visible = v;
    for (const f of it.faces) f.visible = v && cutaway;
    if (id === 'mantle' && convection) convection.setVisible(v && convectionOn);
  }

  function setConvectionVisible(v) {
    convectionOn = v;
    if (convection) convection.setVisible(v && visibleState.mantle);
  }

  /** 0 = couches en place, 1 = couches écartées (mode explosion). */
  function setExplode(t) {
    const k = Math.max(0, Math.min(1, t));
    LAYERS.forEach((L, i) => {
      const it = items[L.id];
      const gap = k * i * 12;
      const base = L.visOuter || 1;
      const s = (base + gap) / base;
      it.sphere.scale.setScalar(s);
      for (const f of it.faces) f.scale.setScalar(s);
    });
    if (convection) {
      const i = LAYERS.findIndex((l) => l.id === 'mantle');
      const base = LAYERS[i].visOuter;
      const s = (base + k * i * 12) / base;
      convection.group.scale.setScalar(s);
    }
  }

  /** Retourne l'id de la couche cliquée (en ignorant les parties découpées). */
  function pick(raycaster) {
    const hits = raycaster.intersectObjects(pickables, false);
    let atmosphereHit = null;
    for (const h of hits) {
      const o = h.object;
      if (!o.visible) continue;
      if (o.userData.kind === 'sphere' && cutaway && h.point.x > 0.01 && h.point.z > 0.01) continue;
      if (o.userData.layerId === 'atmosphere') {
        atmosphereHit = atmosphereHit || 'atmosphere';
        continue;
      }
      return o.userData.layerId;
    }
    return atmosphereHit;
  }

  function update(t, dt = 0.016) {
    items.outerCore.sphere.rotation.y = t * 0.04; // le fer liquide "coule"
    items.outerCore.materials[0].emissiveIntensity = 0.55 + Math.sin(t * 1.3) * 0.12;
    items.innerCore.materials[0].emissiveIntensity = 0.9 + Math.sin(t * 2.1) * 0.2;
    items.innerCore.materials[1].emissiveIntensity = 0.75 + Math.sin(t * 2.1) * 0.15;
    items.crust.sphere.rotation.y = t * 0.01;
    items.ocean.sphere.rotation.y = t * 0.012;
    convection?.update(dt);
  }

  return { group, items, setCutaway, setOpacity, setLayerVisible, setConvectionVisible, setExplode, pick, update };
}
