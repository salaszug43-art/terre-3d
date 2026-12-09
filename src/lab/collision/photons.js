// Photons animés : ligne ondulée colorée selon la longueur d'onde (UV, vert 557,7 nm…).
// Vitesse ralentie pour être visible à l'écran (modèle simplifié, comme le reste de la chambre).
import * as THREE from 'three';
import { PHOTON_COLORS } from './reactions.js';

const SEGMENTS = 26;
const WAVE_LEN = 2.2; // Å — longueur d'onde du dessin (décorative)
const WAVE_AMP = 0.45;

function waveGeometry(len) {
  const pos = new Float32Array((SEGMENTS + 1) * 3);
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    pos[i * 3] = -len * 0.5 + t * len;
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return geo;
}

/** Un photon : ligne ondulée qui avance dans sa direction puis disparaît. */
export class Photon {
  constructor(scene) {
    this.len = 6;
    this.geo = waveGeometry(this.len);
    this.posAttr = this.geo.attributes.position;
    this.mat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.line = new THREE.Line(this.geo, this.mat);
    this.line.visible = false;
    this.glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.glow.visible = false;
    scene.add(this.line, this.glow);
    this.pos = new THREE.Vector3();
    this.dir = new THREE.Vector3(1, 0, 0);
    this.speed = 60; // Å/ps (ralenti pour la visualisation)
    this.life = 0;
    this.phase = 0;
    this.fade = 1;
  }

  spawn(kind, pos, dir, speed = 60, life = 4) {
    const c = new THREE.Color(PHOTON_COLORS[kind]?.color || '#9be7ff');
    this.mat.color.copy(c);
    this.glow.material.color.copy(c);
    this.pos.copy(pos);
    this.dir.copy(dir).normalize();
    this.speed = speed;
    this.life = life;
    this.fade = 1;
    this.line.visible = true;
    this.glow.visible = true;
  }

  update(dtPs) {
    if (!this.line.visible) return;
    this.life -= dtPs;
    if (this.life <= 0) {
      this.line.visible = false;
      this.glow.visible = false;
      return;
    }
    this.pos.addScaledVector(this.dir, this.speed * dtPs);
    this.phase += dtPs * 14;
    this.fade = Math.min(1, this.life / 1.5);
    this.mat.opacity = 0.9 * this.fade;
    this.glow.material.opacity = 0.8 * this.fade;
    // la ligne est centrée sur pos, orientée selon dir, ondulée autour
    const up = new THREE.Vector3(0, 1, 0);
    if (Math.abs(this.dir.dot(up)) > 0.95) up.set(1, 0, 0);
    const side = new THREE.Vector3().crossVectors(this.dir, up).normalize();
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const x = -this.len * 0.5 + t * this.len;
      const y = Math.sin(t * Math.PI * 2 * (this.len / WAVE_LEN) + this.phase) * WAVE_AMP;
      this.posAttr.setXYZ(
        i,
        this.pos.x + this.dir.x * x + side.x * y,
        this.pos.y + this.dir.y * x + side.y * y,
        this.pos.z + this.dir.z * x + side.z * y
      );
    }
    this.posAttr.needsUpdate = true;
    this.glow.position.copy(this.pos).addScaledVector(this.dir, this.len * 0.5);
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.glow.geometry.dispose();
    this.glow.material.dispose();
  }
}

/** Réserve de photons réutilisables (la chambre en crée jusqu'à `max` à la volée). */
export class PhotonPool {
  constructor(scene, max = 12) {
    this.scene = scene;
    this.pool = [];
    this.max = max;
  }

  get() {
    let p = this.pool.find((x) => !x.line.visible);
    if (!p && this.pool.length < this.max) {
      p = new Photon(this.scene);
      this.pool.push(p);
    }
    return p || null;
  }

  spawn(kind, pos, dir, speed, life) {
    const p = this.get();
    if (p) p.spawn(kind, pos, dir, speed, life);
    return p;
  }

  update(dtPs) {
    for (const p of this.pool) p.update(dtPs);
  }
}
