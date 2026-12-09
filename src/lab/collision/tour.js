// Mode « 🚀 Voyage du centre à l'orbite » : chaque station dure 12 s, fondu de 0,5 s
// entre deux stations (« ⬆ +X km » ou « ⬆ surface »). Pause possible à tout moment.
import { STATIONS } from './stations.js';

const STATION_TIME = 12;
const FADE_TIME = 0.5;

/** Texte du fondu entre deux stations successives. */
export function travelLabel(fromIdx, toIdx) {
  const a = STATIONS[fromIdx];
  const b = STATIONS[toIdx];
  if (a.depthKm > 0 && b.depthKm <= 0) return '⬆ surface !';
  const d = Math.abs(a.depthKm - b.depthKm);
  const km = d >= 100 ? Math.round(d) : d >= 1 ? Math.round(d * 10) / 10 : Math.round(d * 100) / 100;
  return `⬆ +${km.toLocaleString('fr-CH')} km`;
}

export function createTour({ goTo, onPhase }) {
  let running = false;
  let paused = false;
  let timer = 0;
  let index = 0;
  let phase = 'off'; // 'station' | 'fade' | 'off'

  function start(from = 0) {
    running = true;
    paused = false;
    timer = 0;
    index = Math.min(from, STATIONS.length - 1);
    phase = 'station';
    onPhase({ phase, index });
    goTo(index);
  }

  function stop() {
    running = false;
    paused = false;
    phase = 'off';
    onPhase({ phase, index });
  }

  function togglePause() {
    if (!running) return;
    paused = !paused;
  }

  function update(dt) {
    if (!running || paused) return;
    timer += dt;
    if (phase === 'station' && timer >= STATION_TIME) {
      if (index >= STATIONS.length - 1) {
        stop();
        return;
      }
      phase = 'fade';
      timer = 0;
      onPhase({ phase, from: index, to: index + 1 });
      index++;
    } else if (phase === 'fade' && timer >= FADE_TIME) {
      phase = 'station';
      timer = 0;
      goTo(index);
      onPhase({ phase, index });
    }
  }

  return {
    start, stop, togglePause, update,
    get running() { return running; },
    get paused() { return paused; },
    get index() { return index; },
    get phase() { return phase; },
  };
}
