// Forces et formules physiques de la chambre de collision.
// Unités : Å (distance), ps (temps), u (masse). 1 Å/ps = 100 m/s.
// Born-Mayer (répulsion des nuages électroniques) : F = A · exp((d0 − d) / ρ)
// Coulomb écranté (ions) : F = k · q1·q2 / (εr · d²), plafonnée pour rester stable.

export const A_REP = 1000; // u·Å/ps² — force Born-Mayer
export const RHO = 0.3; // Å — portée de la répulsion
export const CUT = 1.3; // Å — portée au-delà du contact
export const H_STEP = 0.0005; // ps — pas de temps de la collision vedette

// Constante de Coulomb en u·Å³/ps² pour des charges unitaires (k e² / 4πε0 converti).
export const K_COUL = 1.3895e5;
export const F_COUL_MAX = 1200; // plafond de stabilité (u·Å/ps²)
export const COUL_CUT_Å = 8; // portée de l'interaction ionique

/** εr : ≈ 80 dans l'eau, 1 ailleurs. */
export const epsilonR = (inWater) => (inWater ? 80 : 1);

/** Force de répulsion Born-Mayer entre deux atomes distants de d (dmin = somme des contacts). */
export function bornMayer(d, dmin) {
  return A_REP * Math.exp((dmin - d) / RHO);
}

/** Force de Coulomb écranté (positive = répulsion), plafonnée, portée limitée. */
export function coulomb(q1, q2, d, inWater = false) {
  if (!q1 || !q2 || d > COUL_CUT_Å) return 0;
  const f = (K_COUL * q1 * q2) / (epsilonR(inWater) * d * d);
  return Math.max(-F_COUL_MAX, Math.min(F_COUL_MAX, f));
}

// --- Formules des gaz (section 6 du prompt) ---

/** Vitesse moyenne d'un gaz : v̄ = √(8 k T / (π m)), en m/s. */
export function meanSpeedMS(T_K, mass_u) {
  return Math.sqrt((8 * 8314.46 * T_K) / (Math.PI * mass_u));
}

/** Libre parcours moyen : λ = 1 / (√2 · π · d² · n), d en m, n en m⁻³ → mètres. */
export function meanFreePathM(diam_m, n_per_m3) {
  return 1 / (Math.SQRT2 * Math.PI * diam_m * diam_m * n_per_m3);
}

/** Fréquence de collision : ν = v̄ / λ (chocs par seconde). */
export function collisionRateHz(T_K, mass_u, diam_m, n_per_m3) {
  return meanSpeedMS(T_K, mass_u) / meanFreePathM(diam_m, n_per_m3);
}

/** Pression × pression de l'air au sol (101 325 Pa). */
export const pressureTimesAir = (P_GPa) => (P_GPa * 1e9) / 101325;

/** Énergie cinétique en eV (masse en u, vitesse en m/s). */
export const energyEV = (mass_u, speed_m_s) => (0.5 * mass_u * 1.66054e-27 * speed_m_s ** 2) / 1.60218e-19;
