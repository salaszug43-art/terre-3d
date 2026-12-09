// Constantes physiques et d'échelle.
// Toute la PHYSIQUE est calculée en kilomètres réels (km, km/s).
// Le RENDU passe par physics/scaleMap.js (realToVisual) pour exagérer les couches fines.

export const G = 6.674e-11; // constante de gravitation (m³ kg⁻¹ s⁻²)
export const EARTH_RADIUS_KM = 6371; // rayon moyen de la Terre solide
export const SURFACE_KM = 6375; // surface de l'océan dans ce modèle (croûte + 4 km d'eau)
export const SPACE_KM_PER_UNIT = 100; // dans l'espace : 1 unité 3D = 100 km
export const KILL_RADIUS_KM = 16000; // au-delà, les objets sortent de la chambre et sont supprimés
