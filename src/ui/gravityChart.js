// Graphique g(r) du centre jusqu'à 2 rayons terrestres.
// Le point rouge suit la sonde, les traits marquent les limites des couches.
import { gravityAt } from '../physics/gravity.js';
import { LAYERS } from '../config/layers.js';
import { EARTH_RADIUS_KM } from '../config/constants.js';

const R_MAX = EARTH_RADIUS_KM * 2;
const SAMPLES = 160;

export function createGravityChart() {
  const wrap = document.createElement('div');
  wrap.id = 'gravity-chart';
  wrap.innerHTML = '<div class="gc-title">Gravité g(r)</div>';
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 132;
  wrap.appendChild(canvas);
  document.body.appendChild(wrap);

  const ctx = canvas.getContext('2d');
  const curve = new Float64Array(SAMPLES + 1);
  let gMax = 1;
  for (let i = 0; i <= SAMPLES; i++) {
    curve[i] = gravityAt((i / SAMPLES) * R_MAX);
    if (curve[i] > gMax) gMax = curve[i];
  }
  gMax *= 1.08;

  const pad = { l: 28, r: 8, t: 8, b: 18 };

  function xOf(rKm) {
    return pad.l + (rKm / R_MAX) * (canvas.width - pad.l - pad.r);
  }
  function yOf(g) {
    return pad.t + (1 - g / gMax) * (canvas.height - pad.t - pad.b);
  }

  function update(probeR, visible) {
    wrap.style.display = visible ? 'block' : 'none';
    if (!visible) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(160, 190, 230, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, h - pad.b);
    ctx.lineTo(w - pad.r, h - pad.b);
    ctx.stroke();

    ctx.fillStyle = 'rgba(180, 200, 230, 0.75)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('0', xOf(0), h - 4);
    ctx.fillText('R', xOf(EARTH_RADIUS_KM), h - 4);
    ctx.fillText('2R', xOf(R_MAX), h - 4);
    ctx.textAlign = 'right';
    ctx.fillText('0', pad.l - 4, yOf(0));
    ctx.fillText(gMax.toFixed(0), pad.l - 4, yOf(gMax) + 8);

    ctx.strokeStyle = 'rgba(255, 210, 120, 0.45)';
    ctx.setLineDash([3, 3]);
    for (const L of LAYERS) {
      if (L.realOuter >= R_MAX) continue;
      const x = xOf(L.realOuter);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, h - pad.b);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.strokeStyle = '#7ee0ff';
    ctx.lineWidth = 2;
    for (let i = 0; i <= SAMPLES; i++) {
      const x = xOf((i / SAMPLES) * R_MAX);
      const y = yOf(curve[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (probeR != null && probeR <= R_MAX) {
      const x = xOf(probeR);
      const y = yOf(gravityAt(probeR));
      ctx.fillStyle = '#ff2e63';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return { update, el: wrap };
}
