// Colonne verticale « centre → orbite » (DOM, à gauche) : barre colorée comme les couches,
// graduations non linéaires (couches fines agrandies, comme scaleMap), 11 stations cliquables,
// curseur « ascenseur » qui glisse vers la station choisie.
import { STATIONS, COLUMN_SEGMENTS, columnFrac } from './stations.js';

export function createEarthColumn({ onPick }) {
  const el = document.createElement('div');
  el.id = 'coll-column';
  el.innerHTML = `
    <div class="coll-col-head">DU CENTRE À L'ORBITE</div>
    <div class="coll-col-wrap">
      <div class="coll-col-bar"></div>
      <div class="coll-col-dots"></div>
      <div class="coll-col-elevator"></div>
    </div>`;
  document.body.appendChild(el);

  const bar = el.querySelector('.coll-col-bar');
  const dotsEl = el.querySelector('.coll-col-dots');
  const elevator = el.querySelector('.coll-col-elevator');

  // fond coloré par couches (segments non linéaires)
  let grad = '';
  for (let i = 0; i < COLUMN_SEGMENTS.length - 1; i++) {
    const A = COLUMN_SEGMENTS[i];
    const B = COLUMN_SEGMENTS[i + 1];
    const f0 = (A.frac * 100).toFixed(1);
    const f1 = (B.frac * 100).toFixed(1);
    grad += `, ${A.color} ${f0}% ${f1}%`;
  }
  bar.style.background = `linear-gradient(to top${grad})`;

  const dots = STATIONS.map((s) => {
    const d = document.createElement('button');
    d.className = 'coll-dot';
    d.title = `${s.name} — ${s.whereText.replace(/^[^—]*— /, '')}`;
    d.style.bottom = `${(columnFrac(s.depthKm, s) * 100).toFixed(2)}%`;
    const lbl = document.createElement('span');
    lbl.textContent = s.short;
    d.appendChild(lbl);
    d.addEventListener('click', () => onPick(s));
    dotsEl.appendChild(d);
    return { s, d };
  });

  let elevatorFrac = 0;

  function setStation(index) {
    for (let i = 0; i < dots.length; i++) dots[i].d.classList.toggle('active', i === index);
    elevatorFrac = columnFrac(STATIONS[index].depthKm, STATIONS[index]);
  }

  function update(dt) {
    const target = elevatorFrac;
    // l'ascenseur glisse doucement
    const cur = parseFloat(elevator.dataset.frac || '0');
    const next = cur + (target - cur) * Math.min(1, dt * 4);
    elevator.dataset.frac = String(next);
    elevator.style.bottom = `${(next * 100).toFixed(2)}%`;
  }

  function dispose() {
    el.remove();
  }

  return { el, setStation, update, dispose };
}
