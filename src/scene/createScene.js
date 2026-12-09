// Moteur de rendu, caméra, contrôles souris, lumières et étoiles.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

const CAMERA_START = new THREE.Vector3(130, 75, 150);
const TARGET_START = new THREE.Vector3(18, 2, -15); // décale la Terre à gauche pour laisser la place aux étiquettes

export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.localClippingEnabled = true; // nécessaire pour la coupe en quart
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  Object.assign(labelRenderer.domElement.style, { position: 'absolute', top: '0', left: '0', pointerEvents: 'none' });
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#03050c');

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 6000);
  camera.position.copy(CAMERA_START);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(TARGET_START);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 15;
  controls.maxDistance = 700;
  controls.autoRotateSpeed = 0.6;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

  // Lumières
  scene.add(new THREE.AmbientLight('#ffffff', 0.35));
  scene.add(new THREE.HemisphereLight('#bcd7ff', '#20120a', 0.6));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.4);
  sun.position.set(220, 160, 260);
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#7aa7ff', 0.5);
  fill.position.set(-200, -60, -150);
  scene.add(fill);

  // Étoiles
  const starCount = 3000;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(1500 + Math.random() * 1500);
    starPos.set([v.x, v.y, v.z], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false })));

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
  });

  const resetCamera = () => {
    camera.position.copy(CAMERA_START);
    controls.target.copy(TARGET_START);
    controls.update();
  };

  return { renderer, labelRenderer, scene, camera, controls, resetCamera };
}
