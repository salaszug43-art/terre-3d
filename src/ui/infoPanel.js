// Fiche d'une couche (s'ouvre quand on clique sur la couche ou son étiquette).
import { LAYER_BY_ID } from '../config/layers.js';
import { gravityAt } from '../physics/gravity.js';
import { EARTH_RADIUS_KM } from '../config/constants.js';

const fmt = (n) => Math.round(n).toLocaleString('fr-CH');

export function createInfoPanel(el) {
  function hide() {
    el.classList.add('hidden');
  }

  function show(id) {
    const L = LAYER_BY_ID[id];
    if (!L) return;
    const thickness = L.realOuter - L.realInner;
    let position;
    if (L.realOuter <= EARTH_RADIUS_KM) {
      position = `de ${fmt(EARTH_RADIUS_KM - L.realOuter)} à ${fmt(EARTH_RADIUS_KM - L.realInner)} km de profondeur`;
    } else {
      position = `de ${fmt(L.realInner - EARTH_RADIUS_KM)} à ${fmt(L.realOuter - EARTH_RADIUS_KM)} km au-dessus du sol`;
    }
    el.innerHTML = `
      <button class="close" title="Fermer">×</button>
      <h2><span class="swatch" style="background:${L.colorOuter}"></span>${L.name}</h2>
      <div class="row"><span>Position</span><b>${position}</b></div>
      <div class="row"><span>Épaisseur</span><b>${fmt(thickness)} km</b></div>
      <div class="row"><span>État</span><b>${L.state}</b></div>
      <div class="row"><span>Composition</span><b>${L.composition}</b></div>
      <div class="row"><span>Température</span><b>${L.temperature}</b></div>
      <div class="row"><span>Densité</span><b>${L.densityText}</b></div>
      <div class="row"><span>Gravité (bord extérieur)</span><b>${gravityAt(L.realOuter).toFixed(2)} m/s²</b></div>
      <p>${L.description}</p>`;
    el.querySelector('.close').addEventListener('click', hide);
    el.classList.remove('hidden');
  }

  return { show, hide };
}
