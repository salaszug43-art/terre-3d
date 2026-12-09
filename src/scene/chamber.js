// La "chambre" de simulation : un cube lumineux avec un sol quadrillé.
import * as THREE from 'three';

export function createChamber(size = 300) {
  const group = new THREE.Group();
  group.name = 'Chambre';
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(size, size, size)),
    new THREE.LineBasicMaterial({ color: '#4fd1ff', transparent: true, opacity: 0.35 })
  );
  group.add(edges);

  const grid = new THREE.GridHelper(size, 30, '#1b6ca8', '#0d2a40');
  grid.position.y = -size / 2;
  grid.material.transparent = true;
  grid.material.opacity = 0.6;
  group.add(grid);

  // Petits repères aux coins du sol
  const cornerMat = new THREE.MeshBasicMaterial({ color: '#4fd1ff' });
  const cornerGeo = new THREE.SphereGeometry(1.2, 12, 8);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const c = new THREE.Mesh(cornerGeo, cornerMat);
      c.position.set((x * size) / 2, -size / 2, (z * size) / 2);
      group.add(c);
    }
  return group;
}
