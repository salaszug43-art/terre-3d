// Gravité à l'intérieur et autour de la Terre.
// g(r) = G · M(r) / r²  où M(r) est la masse contenue sous le rayon r (théorème de Gauss).
// => g est maximal vers la limite noyau/manteau (~10,7 m/s²) et vaut 0 au centre.
import { LAYERS } from '../config/layers.js';
import { G } from '../config/constants.js';

const shells = LAYERS.map((L) => ({
  rin: L.realInner * 1000,
  rout: L.realOuter * 1000,
  rho: L.density,
}));

export function massInside(rM) {
  let m = 0;
  for (const s of shells) {
    if (rM <= s.rin) break;
    const r2 = Math.min(rM, s.rout);
    m += s.rho * (4 / 3) * Math.PI * (r2 ** 3 - s.rin ** 3);
  }
  return m;
}

const TOP_KM = LAYERS[LAYERS.length - 1].realOuter;
export const EARTH_MASS = massInside(TOP_KM * 1000);

// Table pré-calculée tous les 5 km pour aller vite
const STEP_KM = 5;
const N = Math.ceil(TOP_KM / STEP_KM) + 2;
const table = new Float64Array(N);
for (let i = 0; i < N; i++) {
  const r = i * STEP_KM * 1000;
  table[i] = r === 0 ? 0 : (G * massInside(r)) / (r * r);
}

/** Accélération de la gravité (m/s²) à la distance rKm du centre. */
export function gravityAt(rKm) {
  if (rKm >= TOP_KM) {
    const r = rKm * 1000;
    return (G * EARTH_MASS) / (r * r);
  }
  const f = rKm / STEP_KM;
  const i = Math.floor(f);
  const t = f - i;
  return table[i] * (1 - t) + table[Math.min(i + 1, N - 1)] * t;
}

export const SURFACE_GRAVITY = gravityAt(6371);
