// Fiche de la station (DOM, à droite) : bandeau « Où suis-je ? », température, pression,
// densité, état, composition en barres, vitesses calculées, collisions/s, libre parcours, ralenti.
import { stationTempK } from './stations.js';
import { SPECIES, MOLECULES } from '../atoms/species.js';
import { pressureTimesAir } from './forces.js';

const fr = (n, d) => n.toLocaleString('fr-CH', { minimumFractionDigits: d, maximumFractionDigits: d });

function fmtBig(n) {
  if (n >= 1e9) return `${fr(n / 1e9, 1)} milliards`;
  if (n >= 1e6) return `${fr(n / 1e6, 1)} millions`;
  if (n >= 1e3) return `${fr(n / 1e3, 1)} mille`;
  return fr(n, 1);
}

function speciesName(sp) {
  return MOLECULES[sp] ? MOLECULES[sp].name : SPECIES[sp]?.name || sp;
}

function speciesColor(sp) {
  if (MOLECULES[sp]) return MOLECULES[sp].atoms[0] ? SPECIES[MOLECULES[sp].atoms[0][0]].color : '#888';
  return SPECIES[sp]?.color || '#888';
}

export function createStationCard() {
  const el = document.createElement('div');
  el.id = 'coll-card';
  el.innerHTML = `
    <div class="coll-where">…</div>
    <div class="coll-card-title"></div>
    <div class="coll-card-state"></div>
    <table class="scale coll-card-table"></table>
    <div class="coll-comp"></div>
    <div class="coll-card-text"></div>
    <div class="coll-model">modèle simplifié — réactions scriptées, vitesses thermiques réelles</div>`;
  document.body.appendChild(el);

  function render(station, settings, stats) {
    const T = stationTempK(station, settings.tempFactor);
    const P = station.P_GPa * settings.pressureFactor;
    el.querySelector('.coll-where').textContent = station.whereText;
    el.querySelector('.coll-card-title').textContent = station.name;
    el.querySelector('.coll-card-state').textContent = station.state;

    const rows = [
      ['Température', `${fr(T - 273.15, 0)} °C · ${fr(T, 0)} K`],
      ['Pression', `${fr(P, P < 1 ? 6 : 1)} GPa · ${fmtBig(pressureTimesAir(P))} × l'air`],
      ['Densité', `${fr(station.density_kg_m3, station.density_kg_m3 < 10 ? 6 : 0)} kg/m³`],
      ['Vitesse thermique moyenne', stats.vMeanMS ? `≈ ${fr(stats.vMeanMS, 0)} m/s` : `≈ ${fr(stats.decorSpeed, 0)} m/s (mesurée)`],
    ];
    if (stats.nuHz) {
      rows.push(['Collisions par seconde', `≈ ${fmtBig(stats.nuHz)}`]);
      rows.push(['Libre parcours moyen', `≈ ${fr(stats.lambdaNM, 0)} nm`]);
    }
    rows.push(['Énergie conservée', `${fr(stats.energyPct, 1)} %`]);
    rows.push(['Ralenti actuel', `1 s à l'écran = ${fr(settings.ps, 2)} ps`]);
    el.querySelector('.coll-card-table').innerHTML = rows
      .map(([k, v]) => `<tr><td>${k}</td><td class="num">${v}</td></tr>`)
      .join('');

    // composition en barres
    el.querySelector('.coll-comp').innerHTML = station.composition
      .map((c) => {
        const w = Math.max(0.6, c.pct * (station.composition[0].pct > 50 ? 1 : 1));
        return `
          <div class="comp-row">
            <span class="comp-name" style="color:${speciesColor(c.sp)}">${speciesName(c.sp)}</span>
            <span class="comp-bar"><i style="width:${Math.min(100, w)}%;background:${speciesColor(c.sp)}"></i></span>
            <span class="comp-pct">${fr(c.pct, c.pct < 1 ? 3 : 1)} %</span>
          </div>`;
      })
      .join('');

    el.querySelector('.coll-card-text').textContent = station.text;
  }

  function dispose() {
    el.remove();
  }

  return { el, render, dispose };
}
