// Panneau de contrôle (lil-gui) en haut à droite.
import GUI from 'lil-gui';
import { LAYERS } from '../config/layers.js';

export function createGui(settings, api) {
  const gui = new GUI({ title: 'Contrôles' });

  const vue = gui.addFolder('Vue');
  vue.add(settings, 'cutaway').name('Coupe (quart ouvert)').onChange(api.setCutaway);
  vue.add(settings, 'showLabels').name('Étiquettes').onChange(api.setLabels);
  vue.add(settings, 'showChamber').name('Chambre 3D').onChange(api.setChamber);
  vue.add(settings, 'autoRotate').name('Rotation caméra').onChange(api.setAutoRotate);
  vue.add(settings, 'layerOpacity', 0.1, 1, 0.01).name('Opacité des couches').onChange(api.setOpacity);
  vue.add(settings, 'xray').name('Rayons X (voir à travers)');
  vue.add(settings, 'showTrails').name('Traînées');
  vue.add(settings, 'showGravity').name('Courbe de gravité');
  vue.add(settings, 'showConvection').name('Convection du manteau').onChange(api.setConvection);
  vue.add(settings, 'showMagnetic').name('Champ magnétique').onChange(api.setMagnetic);
  vue.close();

  const couches = gui.addFolder('Couches visibles');
  for (const L of LAYERS) {
    couches.add(settings.layerVisible, L.id).name(L.name).onChange((v) => api.setLayerVisible(L.id, v));
  }
  couches.close();

  const sim = gui.addFolder('Simulation');
  sim.add(settings, 'paused').name('Pause');
  sim.add(settings, 'timeScale', 1, 3000, 1).name('Vitesse du temps (×)');
  sim
    .add(settings, 'mode', {
      'Vers le noyau (traverse)': 'core',
      'Réaliste (l’océan absorbe)': 'realistic',
    })
    .name('Mode');
  sim.add(settings, 'internalFriction', 0, 0.01, 0.0001).name('Frottement interne');
  sim.add(settings, 'rain').name('Pluie de gouttes');
  sim.add(settings, 'rainRate', 0, 300, 1).name('Gouttes / seconde');
  sim.add(settings, 'spawnAltitudeKm', 500, 8000, 100).name('Altitude de départ (km)');
  sim.add(settings, 'dropCollisions').name('Collisions entre gouttes');
  sim.add(settings, 'restitution', 0, 1, 0.01).name('Rebond (restitution)');
  sim.add(settings, 'moleculeSpeed', 0.5, 10, 0.1).name('Vitesse molécules (km/s)');
  sim.add(settings, 'stickyMolecules').name('Choc mou (amas)');
  sim.add(settings, 'stickySpeed', 0.2, 8, 0.1).name('Seuil d’accrochage (km/s)');

  const act = gui.addFolder('Actions');
  act.add(api, 'launchProbe').name('🔴 Lancer une sonde (P)');
  act.add(api, 'launchMolecules').name('💥 Lancer 2 molécules (M)');
  act.add(api, 'toggleExplode').name('💥 Écarter / rassembler');
  act.add(api, 'capture').name('📷 Capture PNG');
  act.add(api, 'clearAll').name('🧹 Tout vider (C)');
  act.add(api, 'resetCamera').name('🎥 Recentrer la caméra');

  return gui;
}
