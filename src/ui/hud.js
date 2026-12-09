// Panneau d'informations en direct (en haut à gauche).
import { gravityAt, SURFACE_GRAVITY, EARTH_MASS } from '../physics/gravity.js';
import { layerAtReal } from '../physics/scaleMap.js';
import { EARTH_RADIUS_KM } from '../config/constants.js';

export function formatTime(sec) {
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h} h ${pad(m)} min ${pad(s)} s` : `${m} min ${pad(s)} s`;
}

const fmt = (n, d = 0) => n.toLocaleString('fr-CH', { minimumFractionDigits: d, maximumFractionDigits: d });

export function createHud(el) {
  let acc = 1;
  return {
    update(dt, { simTime, particles, molecules, settings }) {
      acc += dt;
      if (acc < 0.25) return;
      acc = 0;

      let probeHtml = '<div class="muted">Appuie sur <b>P</b> pour lâcher une sonde depuis la surface.</div>';
      if (particles.probe >= 0 && particles.probeInfo) {
        const k = particles.probe * 3;
        const P = particles.pos, V = particles.vel;
        const r = Math.hypot(P[k], P[k + 1], P[k + 2]);
        const v = Math.hypot(V[k], V[k + 1], V[k + 2]);
        const layer = layerAtReal(r);
        const where = r < EARTH_RADIUS_KM
          ? `profondeur ${fmt(EARTH_RADIUS_KM - r)} km`
          : `altitude ${fmt(r - EARTH_RADIUS_KM)} km`;
        const info = particles.probeInfo;
        probeHtml = `
          <div><span class="dot red"></span><b>Sonde</b> · ${layer ? layer.name : 'Espace'}</div>
          <div>${where} · ${fmt(v, 2)} km/s</div>
          <div>g local : ${fmt(gravityAt(r), 2)} m/s²</div>
          <div>Temps de chute : ${formatTime(info.t)}</div>
          <div>Centre atteint en : ${info.centerTime !== null ? formatTime(info.centerTime) : '—'}</div>
          <div>Passages par le centre : ${info.crossings}</div>`;
      }

      el.innerHTML = `
        <h1>🌍 Terre 3D</h1>
        <div class="row"><span>Temps simulé</span><b>${formatTime(simTime)}</b></div>
        <div class="row"><span>Vitesse</span><b>× ${fmt(settings.timeScale)}${settings.paused ? ' (pause)' : ''}</b></div>
        <div class="row"><span>Mode</span><b>${settings.mode === 'core' ? 'vers le noyau' : 'réaliste'}</b></div>
        <div class="row"><span>Gouttes</span><b>${fmt(particles.aliveCount)} / ${fmt(particles.max)}</b></div>
        <div class="row"><span>Absorbées par l’océan</span><b>${fmt(particles.absorbed)}</b></div>
        <div class="row"><span>Molécules · chocs · amas</span><b>${molecules.items.length} · ${molecules.collisions} · ${molecules.clusterCount}</b></div>
        <div class="row"><span>g à la surface</span><b>${fmt(SURFACE_GRAVITY, 2)} m/s²</b></div>
        <div class="row"><span>Masse de la Terre</span><b>${EARTH_MASS.toExponential(2).replace('e+', ' × 10^')} kg</b></div>
        <hr />
        ${probeHtml}`;
    },
  };
}
