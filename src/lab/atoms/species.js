// Atomes et molécules. Distances en ångströms (1 Å = 0,000 000 000 1 m), masses en unités atomiques (u).
// vis : rayon affiché · rc : rayon de contact pour la simulation · vdw : rayon de van der Waals (collisions)

export const SPECIES = {
  Fe: { name: 'Fer', color: '#c9cbd6', vis: 0.72, rc: 1.1, vdw: 1.3, mass: 55.85, metal: 0.75 },
  Ni: { name: 'Nickel', color: '#7fd18b', vis: 0.72, rc: 1.1, vdw: 1.3, mass: 58.69, metal: 0.75 },
  S: { name: 'Soufre', color: '#ffe94a', vis: 0.7, rc: 1.1, vdw: 1.8, mass: 32.06, metal: 0.1 },
  O: { name: 'Oxygène', color: '#ff3b3b', vis: 0.6, rc: 1.2, vdw: 1.52, mass: 16.0, metal: 0 },
  Si: { name: 'Silicium', color: '#f0c88a', vis: 0.68, rc: 1.1, vdw: 2.1, mass: 28.09, metal: 0.2 },
  Mg: { name: 'Magnésium', color: '#8aff3c', vis: 0.7, rc: 1.1, vdw: 1.73, mass: 24.31, metal: 0.3 },
  H: { name: 'Hydrogène', color: '#ffffff', vis: 0.36, rc: 0.8, vdw: 1.1, mass: 1.008, metal: 0 },
  N: { name: 'Azote', color: '#4a74ff', vis: 0.62, rc: 1.3, vdw: 1.55, mass: 14.01, metal: 0 },
  Ar: { name: 'Argon', color: '#7fe3ff', vis: 0.8, rc: 1.7, vdw: 1.88, mass: 39.95, metal: 0 },
  Na: { name: 'Sodium (sel)', color: '#b36bff', vis: 0.8, rc: 1.3, vdw: 2.27, mass: 22.99, metal: 0 },
  Cl: { name: 'Chlore (sel)', color: '#3dff6b', vis: 0.85, rc: 1.5, vdw: 1.75, mass: 35.45, metal: 0 },
  // Éléments ajoutés pour le voyage centre → orbite
  Al: { name: 'Aluminium', color: '#bfa6a6', vis: 0.68, rc: 1.1, vdw: 1.84, mass: 26.98, metal: 0.5 },
  K: { name: 'Potassium', color: '#8f40d4', vis: 0.85, rc: 1.4, vdw: 2.75, mass: 39.1, metal: 0.3 },
  Ca: { name: 'Calcium', color: '#3dff00', vis: 0.78, rc: 1.3, vdw: 2.31, mass: 40.08, metal: 0.4 },
  C: { name: 'Carbone', color: '#909090', vis: 0.62, rc: 1.1, vdw: 1.7, mass: 12.01, metal: 0 },
  He: { name: 'Hélium', color: '#d9ffff', vis: 0.6, rc: 1.2, vdw: 1.4, mass: 4.003, metal: 0 },
  // Ions (charge en charges élémentaires)
  Mg2: { name: 'Ion magnésium Mg²⁺', color: '#8aff3c', vis: 0.5, rc: 0.9, vdw: 1.4, mass: 24.31, metal: 0.3, charge: 2 },
  Na1: { name: 'Ion sodium Na⁺', color: '#b36bff', vis: 0.6, rc: 1.0, vdw: 1.8, mass: 22.99, metal: 0, charge: 1 },
  Cl1: { name: 'Ion chlorure Cl⁻', color: '#3dff6b', vis: 0.95, rc: 1.5, vdw: 1.81, mass: 35.45, metal: 0, charge: -1 },
  K1: { name: 'Ion potassium K⁺', color: '#8f40d4', vis: 0.85, rc: 1.3, vdw: 1.9, mass: 39.1, metal: 0, charge: 1 },
  Ca2: { name: 'Ion calcium Ca²⁺', color: '#3dff00', vis: 0.65, rc: 1.1, vdw: 1.6, mass: 40.08, metal: 0, charge: 2 },
  SO4: { name: 'Ion sulfate SO₄²⁻', color: '#e8c63d', vis: 1.0, rc: 1.8, vdw: 2.3, mass: 96.06, metal: 0, charge: -2 },
  HCO3: { name: 'Ion bicarbonate HCO₃⁻', color: '#c8b8a0', vis: 0.9, rc: 1.6, vdw: 2.2, mass: 61.02, metal: 0, charge: -1 },
  OHm: { name: 'Ion hydroxyde OH⁻', color: '#ff6b6b', vis: 0.7, rc: 1.2, vdw: 1.6, mass: 17.01, metal: 0, charge: -1 },
  Hp: { name: 'Ion hydrogène H⁺', color: '#ffffff', vis: 0.28, rc: 0.6, vdw: 0.9, mass: 1.008, metal: 0, charge: 1 },
  O2m: { name: 'Ion oxyde O²⁻', color: '#ff3b3b', vis: 0.62, rc: 1.2, vdw: 1.5, mass: 16.0, metal: 0, charge: -2 },
  e: { name: 'Électron e⁻', color: '#9be7ff', vis: 0.16, rc: 0.2, vdw: 0.4, mass: 0.0005486, metal: 0, charge: -1 },
  p: { name: 'Proton p⁺ (vent solaire)', color: '#ff9fb0', vis: 0.28, rc: 0.6, vdw: 0.9, mass: 1.0073, metal: 0, charge: 1 },
};

// Géométries réelles (Å). H2O : liaison O–H 0,957 Å, angle 104,5°.
export const MOLECULES = {
  H2O: { name: 'Eau', rc: 1.55, atoms: [['O', 0, 0, 0], ['H', 0.757, 0.586, 0], ['H', -0.757, 0.586, 0]] },
  N2: { name: 'Diazote', rc: 1.8, atoms: [['N', -0.55, 0, 0], ['N', 0.55, 0, 0]] },
  O2: { name: 'Dioxygène', rc: 1.7, atoms: [['O', -0.6, 0, 0], ['O', 0.6, 0, 0]] },
  SiO4: {
    name: 'Tétraèdre SiO₄',
    rc: 2.1,
    atoms: [['Si', 0, 0, 0], ['O', 0.93, 0.93, 0.93], ['O', 0.93, -0.93, -0.93], ['O', -0.93, 0.93, -0.93], ['O', -0.93, -0.93, 0.93]],
  },
  // Molécules et unités minérales pour le voyage centre → orbite
  CO2: { name: 'Dioxyde de carbone', rc: 2.0, atoms: [['O', -1.16, 0, 0], ['C', 0, 0, 0], ['O', 1.16, 0, 0]] },
  O3: { name: 'Ozone', rc: 1.9, atoms: [['O', 0, 0.74, 0], ['O', 1.12, 0, 0], ['O', -1.12, 0, 0]] },
  H2CO3: {
    name: 'Acide carbonique',
    rc: 2.1,
    atoms: [['C', 0, 0, 0], ['O', 1.26, 0, 0], ['O', -0.75, 0.88, 0], ['O', -0.75, -0.88, 0], ['H', -1.55, 1.05, 0.25], ['H', -1.55, -1.05, -0.25]],
  },
  MgO: { name: 'Ferropériclase (unité MgO)', rc: 1.9, atoms: [['Mg', 0, 0, 0], ['O', 0, 0, 1.9]] },
  SiO2: { name: 'Quartz (unité SiO₂)', rc: 1.8, atoms: [['O', -0.8, 0, 0], ['Si', 0, 0, 0], ['O', 0.8, 0, 0]] },
  MgSiO3: {
    name: 'Bridgmanite (unité MgSiO₃)',
    rc: 2.2,
    atoms: [['Mg', 0, 0, 0], ['Si', 2.0, 0.4, 0.4], ['O', 2.9, -0.5, -0.1], ['O', 0.9, -0.5, -1.2], ['O', 0.9, 1.6, -0.5]],
  },
  Mg2SiO4: {
    name: 'Olivine / ringwoodite (unité Mg₂SiO₄)',
    rc: 2.4,
    atoms: [['Si', 0, 0, 0], ['O', 0.93, 0.93, 0.93], ['O', 0.93, -0.93, -0.93], ['O', -0.93, 0.93, -0.93], ['O', -0.93, -0.93, 0.93], ['Mg', 1.7, 1.7, 0], ['Mg', -1.7, -1.7, 0]],
  },
  KAlSi3O8: {
    name: 'Feldspath (unité KAlSi₃O₈)',
    rc: 2.6,
    atoms: [
      ['K', 0, 0, 2.0],
      ['Al', 1.5, 0, 0.2],
      ['Si', -0.8, 1.3, 0.2],
      ['Si', -0.8, -1.3, 0.2],
      ['Si', 1.6, 0, -1.5],
      ['O', 2.2, 0.9, 0.8], ['O', 2.2, -0.9, -0.4], ['O', 0.8, 0.8, 0.6],
      ['O', -1.5, 1.9, 0.9], ['O', -0.1, 2.0, -0.2], ['O', -1.5, 0.9, -0.6],
      ['O', -1.5, -1.9, -0.9], ['O', 1.9, 0.9, -0.8],
    ],
  },
  OH: { name: 'Hydroxyle OH', rc: 1.2, atoms: [['O', 0, 0, 0], ['H', 0.97, 0, 0]] },
};

/** kT/m en Å²/ps² pour une masse en u et une température en K. */
export const kTm = (T, m) => (8314.46 * T) / m / 1e4;
/** vitesse quadratique moyenne en Å/ps (×100 pour avoir des m/s). */
export const vRms = (T, m) => Math.sqrt(3 * kTm(T, m));
/** vitesse moyenne en Å/ps : v̄ = √(8 kT / (π m)) (×100 pour des m/s). */
export const vMean = (T, m) => Math.sqrt((8 * kTm(T, m)) / Math.PI);

/** Masse totale (u) et charge totale d'un corps (atome ou molécule). */
export function bodyProps(type) {
  const mol = MOLECULES[type];
  const list = mol ? mol.atoms : [[type, 0, 0, 0]];
  let mass = 0, charge = 0;
  for (const [sp] of list) {
    mass += SPECIES[sp].mass;
    charge += SPECIES[sp].charge || 0;
  }
  return { mass, charge, atoms: list };
}
