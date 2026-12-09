// Les 11 stations du voyage « du centre de la Terre à l'orbite ».
// Une seule source de vérité : profondeurs, températures, pressions, compositions, textes.
// depthKm > 0 : sous la surface · depthKm < 0 : au-dessus (altitude).
// Composition : % en masse (ou en nombre pour les scènes gazeuses) — affichée en barres.
// scene : décor de la chambre (kind, boîte, espacement, comptages par espèce/molécule).
import { SPECIES, MOLECULES } from '../atoms/species.js';

const C2K = (c) => c + 273.15;

/** Segments de la colonne verticale (centre = 0, orbite = 1) : couches fines agrandies, comme scaleMap. */
export const COLUMN_SEGMENTS = [
  { depthKm: 6371, frac: 0.0, color: '#ffc233', label: 'Noyau interne' },
  { depthKm: 3480, frac: 0.34, color: '#f2541b', label: 'Noyau externe' },
  { depthKm: 100, frac: 0.62, color: '#e63946', label: 'Manteau' },
  { depthKm: 10, frac: 0.72, color: '#c49a6c', label: 'Croûte' },
  { depthKm: 0, frac: 0.8, color: '#3a8dde', label: 'Océan / air' },
  { depthKm: -25, frac: 0.86, color: '#7cc4ff', label: 'Ozone' },
  { depthKm: -100, frac: 0.92, color: '#3c5a9a', label: 'Haute atmosphère' },
  { depthKm: -400, frac: 1.0, color: '#0b1020', label: 'Orbite' },
];

export const STATIONS = [
  {
    id: 'center',
    name: 'Centre de la Terre',
    short: 'Centre',
    layer: 'innerCore',
    depthKm: 6371,
    whereText: '🔻 6 371 km sous tes pieds — au centre exact de la Terre',
    state: 'Solide (cristal)',
    T_C: 5200,
    P_GPa: 360,
    density_kg_m3: 13000,
    composition: [
      { sp: 'Fe', pct: 87 }, { sp: 'Ni', pct: 8 }, { sp: 'Si', pct: 3 }, { sp: 'O', pct: 2 },
    ],
    scene: { kind: 'lattice', box: 16, spacing: 2.2, counts: { Fe: 250, Ni: 24, Si: 9, O: 6 } },
    featured: { a: 'Fe', b: 'Ni', speedFromT: true },
    phenomenon: 'phonon',
    defaultPsPerSecond: 0.12,
    text: 'Même à 5 200 °C, la pression empêche les atomes de quitter leur place : ils vibrent environ 10 000 milliards de fois par seconde.',
  },
  {
    id: 'icb',
    name: 'Frontière noyau interne / externe',
    short: 'ICB',
    layer: 'outerCore',
    depthKm: 5150,
    whereText: '🔻 5 150 km de profondeur — la frontière où le fer liquide devient solide',
    state: 'Solide en bas, liquide en haut',
    T_C: 5300,
    P_GPa: 330,
    density_kg_m3: 12200,
    composition: [
      { sp: 'Fe', pct: 85 }, { sp: 'Ni', pct: 8 }, { sp: 'S', pct: 4 }, { sp: 'O', pct: 3 },
    ],
    scene: { kind: 'crystallize', box: 20, spacing: 2.4, counts: { Fe: 190, Ni: 25, S: 14, O: 12 } },
    featured: { a: 'Fe', b: 'Fe', speedFromT: true },
    phenomenon: 'crystallization',
    defaultPsPerSecond: 0.12,
    text: 'Le noyau interne grandit d’environ 1 mm par an. Les éléments légers rejetés montent et brassent le noyau externe : c’est le moteur du champ magnétique.',
  },
  {
    id: 'outerCore',
    name: 'Noyau externe',
    short: 'Noyau ext.',
    layer: 'outerCore',
    depthKm: 4000,
    whereText: '🔻 ≈ 4 000 km de profondeur — dans l’océan de fer liquide',
    state: 'Liquide',
    T_C: 4500,
    P_GPa: 250,
    density_kg_m3: 11000,
    composition: [
      { sp: 'Fe', pct: 85 }, { sp: 'Ni', pct: 5 }, { sp: 'O', pct: 4 }, { sp: 'S', pct: 3 }, { sp: 'Si', pct: 2 }, { sp: 'C', pct: 1 },
    ],
    scene: { kind: 'liquid', box: 20, spacing: 2.5, counts: { Fe: 215, Ni: 15, S: 12, O: 10, Si: 6, C: 4 } },
    featured: { a: 'Fe', b: 'Fe', alt: { a: 'Fe', b: 'S' }, speedFromT: true },
    phenomenon: 'geodynamo',
    defaultPsPerSecond: 0.12,
    text: 'Du fer liquide qui coule + des électrons qui bougent = un courant électrique = le champ magnétique qui protège la Terre.',
  },
  {
    id: 'lowerMantle',
    name: 'Manteau inférieur',
    short: 'Manteau inf.',
    layer: 'mantle',
    depthKm: 1500,
    whereText: '🔻 ≈ 1 500 km de profondeur — dans le manteau inférieur',
    state: 'Solide qui flue (cm/an)',
    T_C: 2500,
    P_GPa: 60,
    density_kg_m3: 5000,
    composition: [
      { sp: 'MgSiO3', pct: 75 }, { sp: 'MgO', pct: 17 }, { sp: 'SiO2', pct: 8 },
    ],
    scene: { kind: 'lattice', box: 24, spacing: 4.8, counts: { MgSiO3: 26, MgO: 14, SiO2: 8 } },
    featured: { a: 'Mg2', b: 'O2m', speedFromT: true },
    phenomenon: 'creep',
    defaultPsPerSecond: 0.3,
    text: 'Solide, mais à l’échelle de millions d’années il coule comme du miel : c’est la convection qui déplace les continents.',
  },
  {
    id: 'transition',
    name: 'Zone de transition',
    short: 'Transition',
    layer: 'mantle',
    depthKm: 520,
    whereText: '🔻 ≈ 520 km de profondeur — la zone de transition',
    state: 'Solide (ringwoodite)',
    T_C: 1500,
    P_GPa: 18,
    density_kg_m3: 3800,
    composition: [
      { sp: 'Mg2SiO4', pct: 99 }, { sp: 'OH', pct: 1 },
    ],
    scene: { kind: 'lattice', box: 22, spacing: 5.2, counts: { Mg2SiO4: 20, OH: 10 } },
    featured: { a: 'H2O', b: 'Mg2SiO4', speedFromT: true },
    phenomenon: 'hiddenWater',
    defaultPsPerSecond: 0.15,
    text: 'Ce minéral peut contenir environ 1 % d’eau dans ses atomes. La zone de transition pourrait cacher autant d’eau que les océans.',
  },
  {
    id: 'ridge',
    name: 'Manteau supérieur, sous une dorsale',
    short: 'Dorsale',
    layer: 'mantle',
    depthKm: 100,
    whereText: '🔻 ≈ 100 km de profondeur — sous une dorsale océanique',
    state: 'Solide + gouttes de magma',
    T_C: 1300,
    P_GPa: 3,
    density_kg_m3: 3300,
    composition: [
      { sp: 'Mg2SiO4', pct: 60 }, { sp: 'MgSiO3', pct: 30 }, { sp: 'SiO2', pct: 10 },
    ],
    scene: { kind: 'lattice', box: 22, spacing: 5.0, counts: { Mg2SiO4: 16, MgSiO3: 8, SiO2: 5 } },
    featured: { a: 'Mg2SiO4', b: 'Mg2SiO4', speedFromT: true },
    phenomenon: 'partialMelt',
    defaultPsPerSecond: 0.2,
    text: 'Quand la pression baisse, la roche fond un peu : c’est l’origine des volcans et de la nouvelle croûte océanique.',
  },
  {
    id: 'crust',
    name: 'Croûte, juste sous le sol',
    short: 'Croûte',
    layer: 'crust',
    depthKm: 0.5,
    columnNudge: -0.012,
    whereText: '🔻 ≈ 500 m sous le sol — la croûte',
    state: 'Solide (feldspath, quartz)',
    T_C: 15,
    P_GPa: 0.0001,
    density_kg_m3: 2800,
    composition: [
      { sp: 'O', pct: 46 }, { sp: 'Si', pct: 28 }, { sp: 'Al', pct: 8 }, { sp: 'Fe', pct: 5 }, { sp: 'Ca', pct: 4 }, { sp: 'Na', pct: 2.4 }, { sp: 'Mg', pct: 2.3 }, { sp: 'K', pct: 2.1 },
    ],
    scene: { kind: 'lattice', box: 22, spacing: 5.6, free: ['H2O', 'CO2', 'Na1', 'K1', 'Ca2', 'Mg2'], counts: { KAlSi3O8: 16, SiO2: 12, H2O: 8, CO2: 4, Na1: 3, K1: 3, Ca2: 2, Mg2: 2 } },
    featured: { a: 'H2O', b: 'KAlSi3O8', speedFromT: true },
    phenomenon: 'weathering',
    defaultPsPerSecond: 0.3,
    text: 'C’est ainsi que la roche devient sable et argile, et que l’océan devient salé.',
  },
  {
    id: 'ocean',
    name: 'Océan',
    short: 'Océan',
    layer: 'ocean',
    depthKm: 0.1,
    columnNudge: 0.004,
    whereText: '🌊 ≈ 100 m sous la surface — dans l’océan',
    state: 'Liquide (eau salée)',
    T_C: 15,
    P_GPa: 0.0011,
    density_kg_m3: 1025,
    composition: [
      { sp: 'H2O', pct: 96.5 }, { sp: 'Cl1', pct: 1.94 }, { sp: 'Na1', pct: 1.08 }, { sp: 'SO4', pct: 0.27 }, { sp: 'Mg2', pct: 0.13 }, { sp: 'Ca2', pct: 0.04 }, { sp: 'K1', pct: 0.04 },
    ],
    scene: { kind: 'liquid', box: 24, spacing: 3.3, counts: { H2O: 75, Na1: 6, Cl1: 6, SO4: 2, Mg2: 2, Ca2: 1, K1: 1, CO2: 3 } },
    featured: { a: 'H2O', b: 'H2O', alt: { a: 'Na1', b: 'Cl1' }, speedFromT: true },
    phenomenon: 'ocean',
    defaultPsPerSecond: 0.5,
    text: 'L’océan absorbe environ un quart du CO₂ que nous émettons.',
  },
  {
    id: 'air',
    name: 'Air au sol',
    short: 'Air',
    layer: 'atmosphere',
    depthKm: 0,
    columnNudge: 0.016,
    whereText: '🌬️ au niveau du sol — dans l’air que tu respires',
    state: 'Gaz',
    T_C: 15,
    P_GPa: 0.0001,
    density_kg_m3: 1.2,
    n_per_m3: 2.5e25,
    collisionDiam_Å: 3.64,
    composition: [
      { sp: 'N2', pct: 78 }, { sp: 'O2', pct: 21 }, { sp: 'Ar', pct: 0.93 }, { sp: 'CO2', pct: 0.04 }, { sp: 'H2O', pct: 1 },
    ],
    scene: { kind: 'gas', box: 70, spacing: 8, counts: { N2: 16, O2: 5, Ar: 1, CO2: 1, H2O: 1 } },
    featured: { a: 'N2', b: 'O2', speedFromT: true },
    phenomenon: null,
    defaultPsPerSecond: 3,
    text: 'Chaque molécule subit environ 7 milliards de chocs par seconde. Le trajet entre deux chocs ne mesure que 68 nanomètres.',
  },
  {
    id: 'ozone',
    name: 'Couche d’ozone',
    short: 'Ozone',
    layer: 'atmosphere',
    depthKm: -25,
    whereText: '🔺 25 km au-dessus du sol — dans la couche d’ozone',
    state: 'Gaz (très raréfié)',
    T_C: -50,
    P_GPa: 2.5e-6,
    density_kg_m3: 0.04,
    n_per_m3: 1e24,
    collisionDiam_Å: 3.64,
    composition: [
      { sp: 'N2', pct: 78 }, { sp: 'O2', pct: 21 }, { sp: 'Ar', pct: 0.93 }, { sp: 'O3', pct: 0.0003 },
    ],
    scene: { kind: 'gas', box: 70, spacing: 8, counts: { N2: 12, O2: 4, Ar: 1, O3: 3 } },
    featured: { a: 'O3', b: 'photonUV' },
    phenomenon: 'ozone',
    defaultPsPerSecond: 3,
    text: 'Ce cycle transforme les UV dangereux en simple chaleur.',
  },
  {
    id: 'orbit',
    name: 'Orbite, à la hauteur de l’ISS',
    short: 'Orbite',
    layer: 'atmosphere',
    depthKm: -400,
    whereText: '🔺 400 km au-dessus du sol — en orbite, à la hauteur de la Station spatiale',
    state: 'Plasma très raréfié',
    T_C: 1000,
    P_GPa: 1e-10,
    density_kg_m3: 2.66e-8,
    n_per_m3: 1e15,
    collisionDiam_Å: 3.0,
    composition: [
      { sp: 'O', pct: 90 }, { sp: 'N2', pct: 8 }, { sp: 'He', pct: 1 }, { sp: 'H', pct: 1 },
    ],
    scene: { kind: 'gas', box: 90, spacing: 12, counts: { O: 12, N2: 2, He: 2, H: 2 } },
    featured: { a: 'O', b: 'plate', speed_m_s: 7700 },
    phenomenon: 'aurora',
    defaultPsPerSecond: 6,
    text: 'Il fait plus de 700 °C, mais tu aurais froid : il y a si peu d’atomes qu’ils ne te réchauffent presque pas.',
  },
];

/** Position d'une station sur la colonne (0 = centre, 1 = orbite), segments non linéaires. */
export function columnFrac(depthKm, station = null) {
  if (depthKm >= 6371) return 0;
  if (depthKm <= -400) return 1;
  for (let i = 0; i < COLUMN_SEGMENTS.length - 1; i++) {
    const A = COLUMN_SEGMENTS[i];
    const B = COLUMN_SEGMENTS[i + 1];
    if (depthKm <= A.depthKm && depthKm >= B.depthKm) {
      const t = (A.depthKm - depthKm) / (A.depthKm - B.depthKm);
      let f = A.frac + t * (B.frac - A.frac);
      // les 3 stations de surface sont proches : petit décalage visuel (données)
      if (station?.columnNudge) f += station.columnNudge;
      return Math.min(1, Math.max(0, f));
    }
  }
  return 0.8;
}

/** Nombre d'atomes affichés par une scène de station (limite : 400). */
export function atomCount(station) {
  let n = 0;
  for (const type in station.scene.counts) {
    const list = MOLECULES[type] ? MOLECULES[type].atoms : [[type, 0, 0, 0]];
    n += list.length * station.scene.counts[type];
  }
  return n;
}

/** Température en kelvins d'une station (avec facteur × appliqué par l'interface). */
export function stationTempK(station, factor = 1) {
  return C2K(station.T_C) * factor;
}

/** Masse moyenne (u) de la composition d'une station. */
export function meanMassU(station) {
  let m = 0, t = 0;
  for (const c of station.composition) {
    const sp = SPECIES[c.sp] || MOLECULES[c.sp];
    if (!sp) continue;
    const mass = MOLECULES[c.sp] ? MOLECULES[c.sp].atoms.reduce((s, [x]) => s + SPECIES[x].mass, 0) : sp.mass;
    m += mass * c.pct;
    t += c.pct;
  }
  return t > 0 ? m / t : 29;
}
