// Journal en direct (DOM, en bas) : chaque collision forte et chaque réaction
// ajoute une ligne horodatée en ps. On garde les 30 dernières.
export function createEventLog() {
  const el = document.createElement('div');
  el.id = 'coll-log';
  el.innerHTML = '<div class="coll-log-head">JOURNAL EN DIRECT</div><div class="coll-log-lines"></div>';
  document.body.appendChild(el);
  const lines = el.querySelector('.coll-log-lines');
  const MAX = 30;

  function add(text) {
    const line = document.createElement('div');
    line.className = 'coll-log-line';
    line.textContent = text;
    lines.prepend(line);
    while (lines.children.length > MAX) lines.removeChild(lines.lastChild);
    line.classList.add('fresh');
    setTimeout(() => line.classList.remove('fresh'), 400);
  }

  function dispose() {
    el.remove();
  }

  return { el, add, dispose };
}
