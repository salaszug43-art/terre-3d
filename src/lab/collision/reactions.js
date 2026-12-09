// Règles des réactions de la chambre : réactifs, énergie minimale, probabilité, produits, texte du journal.
// Modèle simplifié : les réactions sont des événements scriptés (seuil d'énergie + probabilité),
// pas de la vraie chimie quantique.

export const RULES = [
  {
    id: 'ozone-uv',
    name: 'Photolyse de l’ozone',
    reactants: ['O3', 'photonUV'],
    minEnergyEV: 0,
    probability: 1,
    products: ['O2', 'O'],
    log: 'Photon UV absorbé : O₃ → O₂ + O',
  },
  {
    id: 'ozone-reform',
    name: 'Reformation de l’ozone',
    reactants: ['O', 'O2'],
    minEnergyEV: 0.05,
    probability: 0.7,
    products: ['O3'],
    log: 'O + O₂ (+ une 3ᵉ molécule) → O₃ : l’ozone renaît',
  },
  {
    id: 'co2-ocean',
    name: 'Dissolution du CO₂',
    reactants: ['CO2', 'H2O'],
    minEnergyEV: 0,
    probability: 0.5,
    products: ['H2CO3'],
    log: 'CO₂ + H₂O → H₂CO₃ : le CO₂ entre dans l’eau',
  },
  {
    id: 'co2-dissociate',
    name: 'Dissociation de l’acide carbonique',
    reactants: ['H2CO3'],
    minEnergyEV: 0,
    probability: 0.6,
    products: ['Hp', 'HCO3'],
    log: 'H₂CO₃ → H⁺ + HCO₃⁻ : l’océan s’acidifie un tout petit peu',
  },
  {
    id: 'weathering',
    name: 'Altération du feldspath',
    reactants: ['KAlSi3O8', 'H2O', 'CO2'],
    minEnergyEV: 0,
    probability: 1,
    products: ['clay', 'K1', 'HCO3'],
    log: 'Feldspath + CO₂ + H₂O → argile + K⁺ + HCO₃⁻ + silice dissoute',
  },
  {
    id: 'salt-dissolve',
    name: 'Dissolution du sel',
    reactants: ['Na1', 'Cl1', 'H2O'],
    minEnergyEV: 0,
    probability: 0.8,
    products: ['Na1aq', 'Cl1aq'],
    log: 'NaCl se dissout : Na⁺ et Cl⁻ partent chacun entourés d’eau',
  },
  {
    id: 'aurora-green',
    name: 'Aurore verte',
    reactants: ['e', 'O'],
    minEnergyEV: 0,
    probability: 1,
    products: ['O', 'photon557'],
    log: 'Électron du Soleil + O → photon vert 557,7 nm : une aurore !',
  },
  {
    id: 'aurora-red',
    name: 'Aurore rouge',
    reactants: ['e', 'O'],
    minEnergyEV: 0,
    probability: 0.35,
    products: ['O', 'photon630'],
    log: 'Électron du Soleil + O → photon rouge 630 nm (aurore plus haute)',
  },
  {
    id: 'aurora-blue',
    name: 'Aurore bleue',
    reactants: ['e', 'N2'],
    minEnergyEV: 0,
    probability: 0.6,
    products: ['N2', 'photon428'],
    log: 'Électron du Soleil + N₂⁺ → photon bleu-violet 427,8 nm',
  },
  {
    id: 'crystallize-fe',
    name: 'Cristallisation du fer',
    reactants: ['Fe'],
    minEnergyEV: 0,
    probability: 1,
    products: ['Fe(solide)'],
    impact: false, // phénomène continu (noyau interne), jamais déclenché par le choc vedette
    log: 'Un atome de fer quitte le liquide et se fige dans le cristal : le noyau interne grandit',
  },
];

export const RULE_BY_ID = Object.fromEntries(RULES.map((r) => [r.id, r]));

/** Longueur d'onde des photons utilisés (nm) et leur couleur d'affichage. */
export const PHOTON_COLORS = {
  photonUV: { nm: 200, color: '#b06bff', label: 'UV' },
  photon557: { nm: 557.7, color: '#6bff6b', label: 'vert 557,7 nm' },
  photon630: { nm: 630, color: '#ff6b6b', label: 'rouge 630 nm' },
  photon428: { nm: 427.8, color: '#7a8bff', label: 'bleu 427,8 nm' },
};

/** Trouve une règle dont les réactifs correspondent aux types donnés (ordre ignoré, réactifs en trop tolérés pour H2O). */
export function findRule(reactantTypes) {
  const set = new Set(reactantTypes);
  return RULES.find((r) => r.impact !== false && r.reactants.every((x) => set.has(x)));
}
