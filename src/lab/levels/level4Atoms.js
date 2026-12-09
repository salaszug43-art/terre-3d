// NIVEAU 4 — Zoom ×100 000 000 : les atomes de chaque couche (cristal, liquide ou gaz).
import * as THREE from 'three';
import { LAYERS, LAYER_BY_ID } from '../../config/layers.js';
import { AtomSim } from '../atoms/atomSim.js';
import { SPECIES } from '../atoms/species.js';
import { textLabel } from '../labUtils.js';
import { fmtNum } from '../scaleData.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C2K = (c) => c + 273.15;

function grid(box, a, fn) {
  const n = Math.floor(box / a);
  const off = ((n - 1) * a) / 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) fn(i * a - off, j * a - off, k * a - off, a);
}
function pick(table) {
  let r = Math.random();
  for (const [k, p] of table) { if ((r -= p) <= 0) return k; }
  return table[0][0];
}

// Générateurs de structures
const GEN = {
  // fer cubique centré très comprimé (a = 2,45 Å)
  innerCore: (box) => {
    const out = [];
    grid(box - 1, 2.45, (x, y, z, a) => {
      for (const p of [V(x, y, z), V(x + a / 2, y + a / 2, z + a / 2)]) {
        if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > box / 2 - 0.8) continue;
        out.push({ type: Math.random() < 0.1 ? 'Ni' : 'Fe', pos: p, lattice: true });
      }
    });
    return out;
  },
  // fer liquide avec un peu de nickel, soufre et oxygène
  outerCore: (box) => {
    const out = [];
    grid(box - 1, 2.5, (x, y, z) => out.push({ type: pick([['Fe', 0.85], ['Ni', 0.08], ['S', 0.04], ['O', 0.03]]), pos: V(x, y, z).addScalar((Math.random() - 0.5) * 0.3) }));
    return out;
  },
  // olivine simplifiée : tétraèdres SiO4 + magnésium / fer entre eux
  mantle: (box) => {
    const out = [];
    grid(box - 1, 4.4, (x, y, z, a) => {
      out.push({ type: 'SiO4', pos: V(x, y, z), lattice: true });
      const c = V(x + a / 2, y + a / 2, z + a / 2);
      if (Math.max(Math.abs(c.x), Math.abs(c.y), Math.abs(c.z)) < box / 2 - 1) out.push({ type: Math.random() < 0.1 ? 'Fe' : 'Mg', pos: c, lattice: true });
    });
    return out;
  },
  // quartz simplifié : réseau Si–O–Si (SiO2)
  crust: (box) => {
    const out = [];
    grid(box - 1.5, 3.1, (x, y, z, a) => {
      out.push({ type: 'Si', pos: V(x, y, z), lattice: true });
      if (x + a < box / 2 - 1) out.push({ type: 'O', pos: V(x + a / 2, y + 0.3, z), lattice: true });
      if (y + a < box / 2 - 1) out.push({ type: 'O', pos: V(x, y + a / 2, z + 0.3), lattice: true });
    });
    return out;
  },
  // eau liquide + un peu de sel (Na+, Cl-)
  ocean: (box) => {
    const out = [];
    grid(box - 1, 3.1, (x, y, z) => out.push({ type: 'H2O', pos: V(x, y, z).addScalar((Math.random() - 0.5) * 0.3), randomOrient: true }));
    for (let i = 0; i < 6; i++) out[Math.floor(Math.random() * out.length)].type = i % 2 ? 'Cl' : 'Na';
    return out;
  },
  // air à sa vraie densité : 78 % N2, 21 % O2, 1 % Ar
  atmosphere: (box) => {
    const out = [];
    const n = Math.round(box ** 3 * 2.5e-5);
    while (out.length < n) {
      const p = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(box - 6);
      if (out.some((o) => o.pos.distanceTo(p) < 5)) continue;
      out.push({ type: pick([['N2', 0.78], ['O2', 0.21], ['Ar', 0.01]]), pos: p, randomOrient: true });
    }
    return out;
  },
};

const CFG = {
  innerCore: { kind: 'lattice', box: 20, T: C2K(5200), ps: 0.12, glow: 0.35, canMelt: true, state: 'Solide (cristal)',
    structure: 'Cristal de fer très serré', pressure: '≈ 360 GPa (3,6 millions × l’air)', dist: '≈ 2,1 Å', perCm3: '≈ 1,4 × 10²³ atomes',
    meltText: 'Enlever la pression → le fer fond' },
  outerCore: { kind: 'liquid', box: 20, T: C2K(4500), ps: 0.12, glow: 0.3, state: 'Liquide',
    structure: 'Fer liquide qui coule', pressure: '135 à 330 GPa', dist: '≈ 2,5 Å', perCm3: '≈ 1,2 × 10²³ atomes' },
  mantle: { kind: 'lattice', box: 22, T: C2K(2000), ps: 0.12, glow: 0.12, canMelt: true, state: 'Solide (cristal d’olivine)',
    structure: 'Olivine : tétraèdres SiO₄ + magnésium', pressure: '0,5 à 135 GPa', dist: '≈ 1,6 Å (Si–O)', perCm3: '≈ 1 × 10²³ atomes',
    meltText: 'Faire fondre → magma' },
  crust: { kind: 'lattice', box: 20, T: C2K(15), ps: 0.12, canMelt: true, state: 'Solide (cristal de quartz)',
    structure: 'Quartz SiO₂ (le grain de sable)', pressure: '1 bar en surface', dist: '≈ 1,6 Å (Si–O)', perCm3: '≈ 8 × 10²² atomes',
    meltText: 'Faire fondre (lave)' },
  ocean: { kind: 'liquid', box: 20, T: C2K(15), ps: 0.15, state: 'Liquide',
    structure: 'Molécules H₂O + un peu de sel (Na⁺ Cl⁻)', pressure: '1 à 400 bars', dist: '≈ 3,1 Å', perCm3: '≈ 3,3 × 10²² molécules' },
  atmosphere: { kind: 'gas', box: 100, T: C2K(15), ps: 3, state: 'Gaz',
    structure: '78 % N₂ (bleu), 21 % O₂ (rouge), 1 % argon', pressure: '1 bar au sol', dist: '≈ 34 Å', perCm3: '≈ 2,5 × 10¹⁹ molécules' },
};

export function createLevel4(ctx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05070d');
  scene.add(new THREE.AmbientLight('#ffffff', 0.5));
  scene.add(new THREE.HemisphereLight('#cfe2ff', '#20120a', 0.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(40, 60, 50);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#7aa7ff', 0.7);
  rim.position.set(-50, -10, -30);
  scene.add(rim);

  const sim = new AtomSim(scene);
  const scaleBar = new THREE.Group();
  scene.add(scaleBar);
  const settings = { layer: 'innerCore', tempFactor: 1, ps: 0.12, melted: false };
  let cfg = CFG.innerCore;

  function buildScaleBar(box) {
    scaleBar.clear();
    const len = box >= 50 ? 20 : 5;
    const y = -box / 2 - box * 0.06, z = box / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, box * 0.006, box * 0.006), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
    bar.position.set(-box / 2 + len / 2, y, z);
    scaleBar.add(bar);
    const tag = textLabel(len === 5 ? '5 Å = 0,5 nm = 0,000 000 000 5 m' : '20 Å = 2 nm = 0,000 000 002 m', 'lab-tag');
    tag.position.set(-box / 2 + len / 2, y - box * 0.04, z);
    scaleBar.add(tag);
  }

  function load(id) {
    settings.layer = id;
    cfg = CFG[id];
    settings.tempFactor = 1;
    settings.ps = cfg.ps;
    settings.melted = false;
    sim.build({ kind: cfg.kind, box: cfg.box, T: cfg.T, glow: cfg.glow, bodies: GEN[id](cfg.box) });
    buildScaleBar(cfg.box);
    const b = cfg.box;
    ctx.setView({ pos: [b * 1.25, b * 0.85, b * 1.55], target: [0, -b * 0.05, 0], near: 0.1, far: b * 30, min: b * 0.3, max: b * 6 });
    ctx.refresh();
  }

  function legendHtml() {
    const keys = Object.keys(sim.meshByKey || {});
    return keys.map((k) => `<span class="chip"><i style="background:${SPECIES[k].color}"></i>${SPECIES[k].name}</span>`).join(' ');
  }

  const level = {
    scene,
    get title() { return `Niveau 4 · Atomes : ${LAYER_BY_ID[settings.layer].name}`; },
    zoom: 'Zoom ×100 000 000 · boîte de 2 nm (0,000 000 002 m)',
    view: { pos: [25, 17, 31], target: [0, -1, 0], near: 0.1, far: 600, min: 6, max: 120 },
    infoHtml: () => {
      const L = LAYER_BY_ID[settings.layer];
      return `
        <p>Tu regardes un tout petit cube de <b>${cfg.box === 100 ? '10 nm' : '2 nm'}</b> pris dans
        ${L.name.toLowerCase().startsWith('a') || L.name.toLowerCase().startsWith('o') ? 'l’' : 'le '}<b>${L.name.toLowerCase()}</b>.
        Chaque boule est un atome. Ils ne sont jamais immobiles : la <b>chaleur, c’est leur agitation</b>.</p>
        <table class="scale">
          <tr><td>État</td><td class="num">${cfg.state}</td></tr>
          <tr><td>Structure</td><td class="num">${cfg.structure}</td></tr>
          <tr><td>Température</td><td class="num">${L.temperature}</td></tr>
          <tr><td>Pression</td><td class="num">${cfg.pressure}</td></tr>
          <tr><td>Distance entre atomes</td><td class="num">${cfg.dist}</td></tr>
          <tr><td>Dans 1 cm³</td><td class="num">${cfg.perCm3}</td></tr>
        </table>
        <div class="legend">${legendHtml()}</div>
        ${cfg.canMelt ? `<p>💡 Coche <b>« ${cfg.meltText} »</b> : le cristal se défait et devient liquide.
          ${settings.layer === 'innerCore' ? 'C’est la <b>pression énorme</b> qui garde le noyau interne solide malgré ses 5 200 °C.' : ''}</p>` : ''}
        ${settings.layer === 'atmosphere' ? '<p>💡 L’air est presque vide : ici la boîte fait 10 nm et contient seulement une vingtaine de molécules, comme dans le vrai air.</p>' : ''}`;
    },
    liveHtml() {
      const s = sim.stats();
      return `
        <div class="row"><span>Atomes affichés</span><b>${s.count}</b></div>
        <div class="row"><span>Température mesurée</span><b>${fmtNum(s.T - 273.15, 0)} °C</b></div>
        <div class="row"><span>Vitesse moyenne</span><b>${fmtNum(s.meanSpeed, 0)} m/s</b></div>
        <div class="row"><span>État actuel</span><b>${sim.effectiveKind === 'lattice' ? 'solide' : sim.effectiveKind === 'liquid' ? 'liquide' : 'gaz'}</b></div>
        <div class="row"><span>Ralenti</span><b>1 s = ${fmtNum(settings.ps, 2)} ps</b></div>`;
    },
    buildGui(gui) {
      gui.add(settings, 'layer', Object.fromEntries(LAYERS.map((L) => [L.name, L.id]))).name('Couche').onChange((id) => { load(id); ctx.rebuildGui(); });
      gui.add(settings, 'tempFactor', 0.1, 3, 0.01).name('Température ×').onChange((v) => (sim.T = cfg.T * v));
      gui.add(settings, 'ps', 0.01, cfg.kind === 'gas' ? 10 : 1, 0.01).name('Ralenti (ps / seconde)');
      if (cfg.canMelt) gui.add(settings, 'melted').name(cfg.meltText).onChange((v) => sim.setMelted(v));
      gui.add({ r: () => { load(settings.layer); ctx.rebuildGui(); } }, 'r').name('🔄 Recommencer');
      gui.add({ go: () => ctx.goTo(5, { layer: settings.layer }) }, 'go').name('💥 Niveau 5 : collision');
    },
    enter(opts) {
      load(opts?.layer || settings.layer);
    },
    update(dt) {
      sim.step(dt * settings.ps);
      sim.render();
    },
  };
  return level;
}
