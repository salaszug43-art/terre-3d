// Tous les chiffres de la Terre divisés pour que la Terre fasse 1 mètre de diamètre.
// Facteur : 12 742 km -> 1 m, donc tout est divisé par 12 742 000.
import { gravityAt, EARTH_MASS } from '../physics/gravity.js';

export const EARTH_DIAMETER_KM = 12742;
export const MODEL_RADIUS_M = 0.5;
export const SCALE_FACTOR = EARTH_DIAMETER_KM * 1000; // 12 742 000

/** km réels -> mètres dans la maquette */
export const kmToM = (km) => km / EARTH_DIAMETER_KM;

const fr = (n, d) => n.toLocaleString('fr-CH', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtNum = fr;

export function fmtLen(m) {
  if (m >= 1) return `${fr(m, m >= 10 ? 1 : 2)} m`;
  if (m >= 0.01) return `${fr(m * 100, 1)} cm`;
  if (m >= 0.001) return `${fr(m * 1000, 1)} mm`;
  return `${fr(m * 1000, 2)} mm`;
}
export const fmtKm = (km) => `${km.toLocaleString('fr-CH')} km`;

/** Masse de la maquette si elle avait les mêmes densités que la vraie Terre. */
export const MODEL_MASS_KG = EARTH_MASS / SCALE_FACTOR ** 3;

/** Gravité de la maquette (m/s²) à r mètres de son centre (même densités que la vraie Terre). */
export function modelGravity(rM) {
  return gravityAt(rM * EARTH_DIAMETER_KM) / SCALE_FACTOR;
}
export const MODEL_SURFACE_G = modelGravity(MODEL_RADIUS_M);

/** Temps (s) pour qu'une goutte lâchée à h mètres au-dessus de la maquette touche sa surface. */
export function fallTimeFrom(hM) {
  let r = MODEL_RADIUS_M + hM, v = 0, t = 0;
  const dt = 0.5;
  while (r > MODEL_RADIUS_M && t < 1e6) {
    v += modelGravity(r) * dt;
    r -= v * dt;
    t += dt;
  }
  return t;
}

export const SCALE_ROWS = [
  { what: 'Diamètre de la Terre', km: 12742, compare: 'la maquette' },
  { what: 'Rayon (surface → centre)', km: 6371, compare: '' },
  { what: 'Noyau interne (diamètre)', km: 2440, compare: '≈ un ballon de handball' },
  { what: 'Noyau externe (épaisseur)', km: 2260, compare: '' },
  { what: 'Manteau (épaisseur)', km: 2850, compare: '≈ une règle de 20 cm' },
  { what: 'Croûte sous les continents', km: 35, compare: '≈ une pièce de 5 francs' },
  { what: 'Croûte sous les océans', km: 7, compare: '< une carte bancaire' },
  { what: 'Océan (profondeur moyenne)', km: 3.7, compare: '≈ 3 feuilles de papier' },
  { what: 'Mont Everest', km: 8.85, compare: '≈ un grain de sable' },
  { what: 'Atmosphère (jusqu’à 100 km)', km: 100, compare: '≈ l’épaisseur d’un crayon' },
  { what: 'Station spatiale (ISS)', km: 400, compare: '≈ 3 cm au-dessus' },
  { what: 'La Lune (diamètre)', km: 3474, compare: '≈ un ballon de foot' },
  { what: 'Distance Terre → Lune', km: 384400, compare: '≈ 30 grands pas' },
];

export function scaleTableHtml() {
  const rows = SCALE_ROWS.map(
    (r) => `<tr><td>${r.what}</td><td class="num">${fmtKm(r.km)}</td><td class="num big">${fmtLen(kmToM(r.km))}</td><td class="cmp">${r.compare}</td></tr>`
  ).join('');
  return `<table class="scale"><thead><tr><th>Quoi</th><th>Vrai</th><th>Maquette</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
}
