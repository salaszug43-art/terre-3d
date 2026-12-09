// Textures procédurales (bruit 3D) générées dans un <canvas> : aucune image à télécharger.
import * as THREE from 'three';

function hash3(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const fade = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
  const c000 = hash3(xi, yi, zi), c100 = hash3(xi + 1, yi, zi);
  const c010 = hash3(xi, yi + 1, zi), c110 = hash3(xi + 1, yi + 1, zi);
  const c001 = hash3(xi, yi, zi + 1), c101 = hash3(xi + 1, yi, zi + 1);
  const c011 = hash3(xi, yi + 1, zi + 1), c111 = hash3(xi + 1, yi + 1, zi + 1);
  return lerp(
    lerp(lerp(c000, c100, u), lerp(c010, c110, u), v),
    lerp(lerp(c001, c101, u), lerp(c011, c111, u), v),
    w
  );
}

export function fbm(x, y, z, octaves = 5) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Texture équirectangulaire sans couture pour la surface sphérique d'une couche. */
const cache = new Map();

export function makeLayerTexture(L, w = 512, h = 256) {
  if (cache.has(L.id)) return cache.get(L.id);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const A = hexToRgb(L.colorInner);
  const B = hexToRgb(L.colorOuter);
  const sc = L.noiseScale ?? 3;
  const forest = [52, 110, 50], sand = [200, 178, 122], seabed = [70, 56, 42], deep = [36, 28, 22];

  for (let j = 0; j < h; j++) {
    const lat = (0.5 - j / (h - 1)) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const lon = (i / w) * Math.PI * 2;
      const x = cl * Math.cos(lon), y = sl, z = cl * Math.sin(lon);
      const n = fbm(x * sc + 11.3, y * sc + 3.7, z * sc + 7.1, L.id === 'crust' ? 5 : 4);
      let col;
      if (L.id === 'crust') {
        if (n > 0.52) {
          const m = fbm(x * 8, y * 8, z * 8, 3);
          col = mix(forest, sand, clamp01((m - 0.35) * 2.2));
        } else {
          col = mix(seabed, deep, clamp01((0.52 - n) * 3));
        }
      } else {
        col = mix(B, A, clamp01((n - 0.3) * 1.8));
      }
      const idx = (j * w + i) * 4;
      d[idx] = col[0];
      d[idx + 1] = col[1];
      d[idx + 2] = col[2];
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(L.id, tex);
  return tex;
}

/** Texture de détail en niveaux de gris (multipliée par les couleurs des faces coupées). */
export function makeDetailTexture(size = 256) {
  if (cache.has('__detail')) return cache.get('__detail');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const n = fbm(i / 18, j / 18, 0.5, 4);
      const v = 205 + n * 50;
      const idx = (j * size + i) * 4;
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set('__detail', tex);
  return tex;
}
