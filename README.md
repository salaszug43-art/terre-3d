# 🌍 Terre 3D — les couches de la Terre (Three.js + Vite)

Simulation 3D de la Terre coupée en quart, avec 6 couches (noyau interne, noyau externe,
manteau, croûte de sable et roche, océan, atmosphère), une vraie gravité calculée couche
par couche, de la pluie de gouttes qui tombe vers le noyau de fer, une sonde qui traverse
la Terre et des molécules d'eau qui se percutent.

## Lancer le projet (Windows)

1. Installer **Node.js 20 ou plus** : https://nodejs.org
2. Décompresser le dossier `terre-3d`
3. Ouvrir un terminal dans ce dossier (ou dans VS Code / Cursor / Qoder : Terminal → Nouveau terminal)
4. Taper :

```bash
npm install
npm run dev
```

5. Le navigateur s'ouvre sur **http://localhost:5173** (la planète)
6. Le laboratoire en 6 niveaux : bouton **🔬 Laboratoire** en haut, ou **http://localhost:5173/lab.html**

## Le laboratoire : la Terre en petit (lab.html)

Toute la Terre divisée par **12 742 000** pour faire **1 mètre**, puis on zoome jusqu'aux atomes :

| Niveau | Échelle | Ce qu'on voit |
| --- | --- | --- |
| 1 · Labo 1 m | 1 m | La Terre de 1 m aux vraies proportions, règle, humain, gravité miniature (7,7 × 10⁻⁷ m/s²) avec des gouttes |
| 2 · Carotte | 50 cm | Carotte du centre à la surface + loupe ×20 sur le dernier centimètre |
| 3 · Échantillons | 1 cm³ | 6 flacons (fer solide, fer liquide, roche, sable, eau, air) et la masse de 1 cm³ |
| 4 · Atomes | 2 nm | Les atomes de chaque couche : cristal, liquide ou gaz, à leur vraie vitesse thermique |
| 5 · Collision | ~3 nm | Voyage du centre de la Terre à l'orbite en 11 stations : vrais atomes et vraies réactions (voir ci-dessous) |
| 6 · Noyau | ×100 000 | Un atome de fer : 26 protons, 30 neutrons, nuage de 26 électrons. Si l'atome était un stade, le noyau serait une bille |

Touches 1 à 6 pour changer de niveau.

Au niveau 1, la Lune est à l'échelle (27 cm de diamètre, à 30 m). Le bouton **Aller voir la Lune** fait voler la caméra jusqu'à elle.

## Niveau 5 — voyage en 11 stations (du centre de la Terre à l'orbite)

La chambre 3D remonte toute la colonne de la Terre : à chaque station, de **vrais atomes**
(fer, nickel, silicium, oxygène…) animés à leur **vraie vitesse thermique** (Å, ps, u, K),
et un phénomène typique du lieu. La colonne à gauche (6371 km → 420 km) permet de sauter
de station en station, la fiche à droite donne les chiffres calculés (vitesse thermique,
libre parcours moyen, collisions par seconde, pression en × l'air, énergie conservée).

| # | Station | Phénomène |
| --- | --- | --- |
| 0 | Centre (cristal de fer) | Phonon : une collision chauffe une rangée d'atomes |
| 1 | Noyau interne / externe | Cristallisation : des atomes de fer quittent le liquide et se figent |
| 2 | Noyau externe | Géodynamo : lignes de champ magnétique animées |
| 3 | Manteau inférieur | Fluage : une rangée d'atomes glisse d'un cran (convection) |
| 4 | Zone de transition | Eau cachée dans la wadsleyite (atomes d'hydrogène) |
| 5 | Dorsale | Fusion partielle : la pression baisse, une goutte de magma naît |
| 6 | Croûte | Altération : feldspath + CO₂ + H₂O → argile + ions |
| 7 | Océan | Dissolution : CO₂ + H₂O → H₂CO₃ → H⁺ + HCO₃⁻ |
| 8 | Air | Chocs élastiques : ≈ 470 m/s, libre parcours ≈ 68 nm, ≈ 7 × 10⁹ collisions/s |
| 9 | Couche d'ozone | Cycle : O₃ + UV → O₂ + O, puis O + O₂ → O₃ |
| 10 | Orbite (ISS) | Aurore : électrons du Soleil + O/N₂ → photons vert 557,7 nm, rouge 630 nm, bleu 427,8 nm |

Contrôles (panneau lil-gui) : **Ralenti (ps/s)** (0,02 à 12), **Température ×**, **Pression ×**
(la baisser sous 0,45 fait fondre le cristal), **Paramètre d'impact**, **Aurore** (orbite),
**▶ Relancer la collision**, **🚀 Voyage** (tour automatique, 12 s par station),
**⏯ Pause**, **⇆ Comparer deux stations** (écran partagé, station à droite choisie par le
menu « Station comparée »).

Pour tester chaque phénomène : choisir la station (colonne ou menu), attendre 3 à 15 s de
simulation (les événements arrivent tout seuls), lire le journal en bas. Sur la fiche,
« Énergie conservée » doit rester ≈ 100 % sans réaction (chocs élastiques).
« Modèle simplifié » est affiché discrètement sur la fiche : les réactions sont des
événements scriptés (seuil d'énergie + probabilité), pas de la chimie quantique.

## Architecture

```
terre-3d/
├── index.html                 page + panneaux HTML (HUD, fiche, aide)
├── package.json               dépendances : three, lil-gui, vite
├── vite.config.js             port 5173
├── README.md
├── PROMPT_QODER.md            prompt pour continuer le projet avec Qoder
├── lab.html                   page du laboratoire (6 niveaux de zoom)
└── src/
    ├── main.js                assemble tout + boucle d'animation (planète)
    ├── style.css
    ├── config/
    │   ├── constants.js       G, rayon de la Terre, échelle
    │   ├── layers.js          données des 6 couches (rayons, densité, couleurs, textes)
    │   └── settings.js        état modifiable par l'interface
    ├── physics/
    │   ├── gravity.js         g(r) = G·M(r)/r² (masse sous le rayon r)
    │   ├── scaleMap.js        km réels <-> unités 3D (couches fines exagérées)
    │   ├── particles.js       gouttes : gravité, frottement, collisions (grille spatiale)
    │   └── molecules.js       molécules H2O : chocs élastiques, rebonds, rotation
    ├── scene/
    │   ├── createScene.js     renderer, caméra, OrbitControls, lumières, étoiles
    │   ├── earth.js           sphères découpées + faces de coupe en dégradé
    │   ├── atmosphere.js      halo (shader Fresnel compatible découpe)
    │   ├── chamber.js         la chambre 3D (cube + sol quadrillé)
    │   ├── labels.js          étiquettes reliées aux couches
    │   ├── trails.js          traînées des gouttes et de la sonde
    │   ├── mantleConvection.js  boucles de convection dans le manteau
    │   └── magneticField.js   lignes de champ d'un dipôle
    ├── ui/
    │   ├── gui.js             panneau lil-gui
    │   ├── hud.js             infos en direct (temps, gouttes, sonde…)
    │   ├── gravityChart.js    courbe g(r) jusqu'à 2 rayons terrestres
    │   └── infoPanel.js       fiche d'une couche au clic
    ├── utils/
    │   └── textures.js        textures procédurales (bruit 3D)
    └── lab/                   ---- le laboratoire ----
        ├── main.js            navigation entre niveaux, caméra, panneaux, transitions
        ├── lab.css
        ├── scaleData.js       tous les chiffres réduits à 1 m + gravité de la maquette
        ├── labUtils.js        salle, paillasse, règle, silhouette, étiquettes
        ├── atoms/
        │   ├── species.js     atomes (Fe, Ni, O, Si, Mg, H, N, Ar, Na, Cl) et molécules (H2O, N2, O2, SiO4)
        │   └── atomSim.js     mini dynamique moléculaire : cristal / liquide / gaz
        ├── collision/         ---- niveau 5 : la chambre en 11 stations ----
        │   ├── stations.js    TOUTES les données : 11 stations, T, pression, densité, atomes
        │   ├── reactions.js   règles des réactions (réactifs, énergie, probabilité, produits)
        │   ├── forces.js      forces physiques (Born-Mayer, Coulomb écranté, élastique)
        │   ├── chamber.js     la chambre 3D : choc vedette, 10 phénomènes, photons
        │   ├── photons.js     photons animés (UV, vert 557,7 nm, rouge 630 nm, bleu 427,8 nm)
        │   ├── earthColumn.js colonne de gauche (6371 → 420 km) avec curseur
        │   ├── stationCard.js fiche de droite (chiffres calculés : v, λ, ν, P, énergie)
        │   ├── eventLog.js    journal en direct (horodaté en ps, 30 lignes)
        │   ├── miniEarth.js   mini-Terre attachée à la caméra (où sommes-nous ?)
        │   └── tour.js        voyage automatique centre → orbite (12 s par station)
        └── levels/
            ├── level1Lab.js
            ├── level2Core.js
            ├── level3Samples.js
            ├── level4Atoms.js
            ├── level5Collision.js   simple assembleur : branche les modules ci-dessus
            └── level6Nucleus.js     noyau de fer 56, zoom ×100 000
```

## Règle importante

- La **physique** travaille en **km réels** et **km/s**.
- Le **rendu** convertit avec `realToVisual()` : la croûte, l'océan et l'atmosphère
  sont **exagérés** à l'écran (sinon ils seraient plus fins qu'un cheveu).

## Commandes

| Action | Souris / clavier |
| --- | --- |
| Tourner | clic gauche + glisser |
| Zoom | molette |
| Déplacer | clic droit + glisser |
| Infos d'une couche | clic sur la couche ou l'étiquette |
| Pause | Espace |
| Lancer une sonde | P |
| Lancer 2 molécules | M |
| Tout vider | C |
| Tactile : tourner | 1 doigt |
| Tactile : zoom / déplacer | 2 doigts |

## Ajouts

Dans le panneau **Vue** : traînées, courbe de gravité (bas à droite, le point rouge suit la sonde), convection du manteau (particules dans le quart ouvert), champ magnétique.

Dans **Simulation** : choc mou. Si deux molécules se percutent plus vite que le seuil, elles se collent et tombent ensemble (un lien bleu les relie).

Dans **Actions** : **Écarter / rassembler** éloigne les couches puis les remet en place. **Capture PNG** télécharge la vue 3D.

## Valeurs vérifiées

- g à la surface ≈ 9,85 m/s² · masse ≈ 5,99 × 10²⁴ kg
- g maximal à la limite noyau/manteau ≈ 10,7 m/s², 0 au centre
- Une sonde lâchée à la surface atteint le centre en ≈ 19 min (comme dans les calculs réels)
