# Prompt pour Qoder

Copie tout le texte ci-dessous dans Qoder, avec le dossier `terre-3d` ouvert.

---

Tu travailles sur le projet **terre-3d** déjà présent dans ce dossier : une simulation 3D des
couches de la Terre avec **Three.js (0.170) + Vite 6 + lil-gui**, en JavaScript (modules ES),
sans framework. L'interface et les textes sont en **français**.

Il y a **deux pages** (Vite multi-pages, voir `vite.config.js`) :
- `index.html` → la planète (src/main.js)
- `lab.html` → le laboratoire « la Terre en petit » en 5 niveaux de zoom (src/lab/)

## 1. Vérifie d'abord que tout marche

1. Lis `README.md`, puis tous les fichiers de `src/` pour comprendre l'architecture.
2. Lance `npm install` puis `npm run dev` (port **5173**).
3. Ouvre http://localhost:5173 et vérifie qu'il n'y a **aucune erreur dans la console**.
4. Corrige les bugs que tu trouves avant d'ajouter quoi que ce soit.

## 2. Règles à respecter (ne casse pas l'architecture)

- La **physique** se calcule en **km réels et km/s** (`src/physics/`). Le **rendu** convertit
  avec `realToVisual()` de `src/physics/scaleMap.js`. Ne mélange jamais les deux.
- Les données des couches restent dans `src/config/layers.js` (une seule source de vérité).
- Tout réglage visible dans l'interface passe par `src/config/settings.js` + `src/ui/gui.js`.
- La coupe en quart utilise des **clipping planes** (`renderer.localClippingEnabled = true`)
  + des demi-anneaux pour boucher la coupe (`src/scene/earth.js`). Tout nouveau matériau
  de la Terre doit utiliser les mêmes `clippingPlanes` avec `clipIntersection: true`.
- Les gouttes utilisent **un seul InstancedMesh** : garde ça pour les performances.
- Le code doit rester lisible, commenté en français, un fichier = une responsabilité.
- Laboratoire : chaque niveau est un fichier `src/lab/levels/levelN*.js` qui retourne
  `{ scene, title, zoom, view, infoHtml(), liveHtml?(), buildGui(gui), enter?(opts), update(dt), onClick?(raycaster) }`.
  Les chiffres réduits à 1 m viennent de `src/lab/scaleData.js` (facteur 12 742 000).
  Les atomes utilisent les unités Å / ps / u (`src/lab/atoms/`).
- Après chaque étape : `npm run build` doit réussir, et la page doit tourner à 60 images/s
  avec 2 500 gouttes.

## 3. Ce qu'il faut ajouter pour finir le projet

Fais ces étapes **dans l'ordre**, une à la fois, et teste après chacune :

1. **Traînées** : chaque goutte et la sonde laissent une courte traînée lumineuse
   (nouveau fichier `src/scene/trails.js`, activable dans le panneau « Vue »).
2. **Courbe de gravité** : un petit graphique en bas à droite (canvas 2D, fichier
   `src/ui/gravityChart.js`) qui trace g(r) du centre jusqu'à 2 rayons terrestres, avec la
   position actuelle de la sonde en point rouge et les limites des couches en traits.
3. **Convection du manteau** : dans le manteau, des petites particules rouges qui suivent
   des boucles de convection lentes (montée chaude / descente froide), visibles dans la coupe
   (fichier `src/scene/mantleConvection.js`).
4. **Champ magnétique** : lignes de champ d'un dipôle autour de la Terre
   (fichier `src/scene/magneticField.js`), activables dans le panneau.
5. **Molécules réalistes** : quand deux molécules se percutent assez fort (choix dans le
   panneau), elles peuvent se coller (choc mou) et former un amas qui tombe ensemble.
6. **Mode « Explosion »** : un bouton qui écarte les couches les unes des autres en douceur
   (animation) pour les voir séparément, puis les remet en place.
7. **Capture** : un bouton « 📷 Capture » qui télécharge une image PNG de la vue.
8. **Mobile** : contrôles tactiles OK, panneaux plus petits sous 800 px de large.
9. **Laboratoire — niveau 6 « Noyau atomique »** : zoom ×100 000 sur un atome de fer
   (26 protons, 30 neutrons, nuage d'électrons), avec le chiffre « si l'atome faisait la taille
   d'un stade, le noyau serait une bille ».
10. **Laboratoire — niveau 1** : ajouter la Lune à l'échelle (27 cm, à 30 m) avec un bouton
    « Aller voir la Lune » qui fait voler la caméra jusqu'à elle.

## 4. Quand tu as fini

- Mets à jour `README.md` (architecture + nouvelles commandes).
- Donne-moi la liste des fichiers créés ou modifiés et comment tester chaque nouveauté.
- Le projet doit toujours se lancer avec `npm install` puis `npm run dev` sur le port 5173.
