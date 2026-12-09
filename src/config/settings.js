// État modifiable de l'application (piloté par l'interface lil-gui).
import { LAYERS } from './layers.js';

export const settings = {
  // Vue
  cutaway: true, // quart de la Terre ouvert pour voir l'intérieur
  showLabels: true,
  showChamber: true,
  autoRotate: false,
  layerOpacity: 1,
  xray: true, // gouttes et molécules visibles à travers les couches
  showTrails: true,
  showGravity: true,
  showConvection: true,
  showMagnetic: false,
  layerVisible: Object.fromEntries(LAYERS.map((l) => [l.id, true])),

  // Simulation
  paused: false,
  timeScale: 300, // 1 seconde réelle = 300 secondes simulées
  mode: 'core', // 'core' = l'eau traverse et tombe vers le noyau de fer | 'realistic' = l'océan absorbe
  internalFriction: 0.0008, // amortissement (1/s) à l'intérieur de la Terre en mode 'core'
  rain: true,
  rainRate: 30, // gouttes créées par seconde réelle
  spawnAltitudeKm: 4000,
  dropCollisions: true,
  restitution: 0.5, // 0 = choc mou, 1 = rebond parfait
  moleculeSpeed: 3, // km/s
  stickyMolecules: true, // choc assez fort → les molécules se collent
  stickySpeed: 1.2, // km/s : en dessous, le choc reste élastique
  maxDrops: 2500,
  explodeTarget: 0, // 0 = en place, 1 = couches écartées
};
