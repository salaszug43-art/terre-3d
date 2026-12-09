// Conversion rayon réel (km) <-> rayon visuel (unités 3D).
// Linéaire par morceaux : chaque couche garde ses limites visuelles,
// ce qui permet d'exagérer la croûte, l'océan et l'atmosphère (sinon invisibles).
import { LAYERS } from '../config/layers.js';
import { SPACE_KM_PER_UNIT } from '../config/constants.js';

const TOP = LAYERS[LAYERS.length - 1];
export const TOP_REAL_KM = TOP.realOuter;
export const TOP_VIS = TOP.visOuter;

export function realToVisual(rKm) {
  if (rKm >= TOP.realOuter) return TOP.visOuter + (rKm - TOP.realOuter) / SPACE_KM_PER_UNIT;
  for (const L of LAYERS) {
    if (rKm <= L.realOuter) {
      const t = (rKm - L.realInner) / (L.realOuter - L.realInner);
      return L.visInner + t * (L.visOuter - L.visInner);
    }
  }
  return TOP.visOuter;
}

export function visualToReal(v) {
  if (v >= TOP.visOuter) return TOP.realOuter + (v - TOP.visOuter) * SPACE_KM_PER_UNIT;
  for (const L of LAYERS) {
    if (v <= L.visOuter) {
      const t = (v - L.visInner) / (L.visOuter - L.visInner);
      return L.realInner + t * (L.realOuter - L.realInner);
    }
  }
  return TOP.realOuter;
}

/** Couche dans laquelle se trouve un rayon réel, ou null si on est dans l'espace. */
export function layerAtReal(rKm) {
  for (const L of LAYERS) if (rKm < L.realOuter) return L;
  return null;
}
