// ============================================================================
// home.js — la pantalla de inicio («Hoy»): un solo botón para empezar,
// la racha, la meta del día, una pregunta para calentar y el mapa del curso.
// ============================================================================
import { h } from './ui.js';
import { progress, DAILY_GOAL } from './progress.js';
import { GROUPS, FLAT, BY_ID } from './lessons/index.js';
import { createStage } from './stage.js';
import { makeCheck } from './cards.js';
import { ICONS, calm } from './fx.js';

const LESSONS = FLAT.filter((it) => it.n);
export const minutes = (it) => Math.max(2, Math.round(it.n * 1.3));

/** Cuántas tarjetas de la lección tienen ya algo (vista, fallo o acierto). */
function touched(it) { return Object.keys(progress.cards(it.id)).filter((k) => +k < it.n).length; }
function firstOpen(it) {
  const c = progress.cards(it.id);
  for (let i = 0; i < it.n; i++) if (!c[i]) return i;
  return it.n; // todas vistas → repaso
}

/** Lo siguiente que toca: dónde lo dejaste o la primera lección sin terminar. */
export function nextStep() {
  const last = progress.last();
  if (last && BY_ID[last.id]?.n && !progress.isDone(last.id)) {
    const it = BY_ID[last.id];
    const idx = Math.min(firstOpen(it), it.n);
    return { it, idx: Math.max(idx, 0), fresh: false };
  }
  const it = LESSONS.find((x) => !progress.isDone(x.id)) || LESSONS[LESSONS.length - 1];
  const idx = firstOpen(it);
  return { it, idx: idx >= it.n ? it.n : idx, fresh: touched(it) === 0 };
}

/* --------------------------------------------------------------- escena 3D */
// Un nudo que se retuerce con onBeforeCompile: lo mismo que aprenderás en «Modified materials».
function heroScene(el) {
  let stage;
  try { stage = createStage(el, { orbit: false, pos: [0, 0, 6.2], fov: 42 }); } catch { el.classList.add('no-gl'); return; }
  const { THREE, scene } = stage;
  scene.add(new THREE.AmbientLight('#ffffff', 0.9));
  const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#f472b6', 2.2); rim.position.set(-4, -2, -3); scene.add(rim);

  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.15 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uTime;
mat2 rot2(float a){ return mat2(cos(a), -sin(a), sin(a), cos(a)); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float tw = sin(position.y * 0.9 + uTime * 0.9) * 0.9;
objectNormal.xz = rot2(tw) * objectNormal.xz;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed.xz = rot2(tw) * transformed.xz;`);
  };
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.36, 220, 32, 2, 3), mat);
  const group = new THREE.Group();
  group.add(knot);
  scene.add(group);

  // cubos pequeños con los colores del cuaderno (geometría, material, luz, shader)
  const cols = ['#4cc9e0', '#f472b6', '#ffc857', '#a493ff', '#5bd68a'];
  const bits = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.4 }));
    const a = (i / 14) * Math.PI * 2;
    m.userData = { a, r: 2.1 + (i % 3) * 0.35, y: ((i * 37) % 10) / 10 - 0.5, s: 0.25 + (i % 4) * 0.08 };
    bits.push(m); group.add(m);
  }

  const aim = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    aim.x = ((e.clientX - r.left) / r.width - 0.5) * 0.8;
    aim.y = ((e.clientY - r.top) / r.height - 0.5) * 0.5;
  });
  const still = calm();
  stage.onTick((dt, t) => {
    const time = still ? 1.2 : t;
    uniforms.uTime.value = time;
    cur.x += (aim.x - cur.x) * 0.05; cur.y += (aim.y - cur.y) * 0.05;
    knot.rotation.y = time * 0.25;
    knot.rotation.x = 0.35 + Math.sin(time * 0.3) * 0.1;
    group.rotation.y = cur.x; group.rotation.x = cur.y;
    for (const b of bits) {
      const { a, r, y, s } = b.userData;
      const ang = a + time * s;
      b.position.set(Math.cos(ang) * r, y + Math.sin(time + a * 3) * 0.25, Math.sin(ang) * r * 0.6);
      b.rotation.x = b.rotation.y = time + a;
    }
  });
}

/* ------------------------------------------------------------ piezas UI */
function ring(value, max, size = 64, stroke = 7) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, f = Math.min(1, value / max);
  return h('span', { class: 'ring', style: { width: `${size}px`, height: `${size}px` }, html: `
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-bg)" stroke-width="${stroke}"/>
      <circle class="ring-val" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-c)" stroke-width="${stroke}"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" transform="rotate(-90 ${size / 2} ${size / 2})" style="--from:${c}"/>
    </svg>` });
}

function heroCopy() {
  const { it, idx, fresh } = nextStep();
  const today = progress.today();
  const left = Math.max(0, DAILY_GOAL - today);
  const goalDone = left === 0;
  const allDone = LESSONS.every((x) => progress.isDone(x.id));
  const cardsLeft = Math.max(1, it.n - Math.min(idx, it.n));
  const mins = Math.max(1, Math.round(Math.min(left || DAILY_GOAL, cardsLeft) * 1.3));

  let title, lead;
  if (allDone) { title = 'Has repasado el curso entero.'; lead = 'Repasa la lección que quieras o abre la chuleta de código.'; }
  else if (goalDone) { title = 'Meta de hoy, cumplida.'; lead = `Llevas ${today} tarjetas hoy. Si te apetece, sigue un poco más: «${it.title}».`; }
  else if (!progress.totals().seen) { title = 'Empieza con 5 tarjetas.'; lead = `Unos ${mins} minutos. La primera lección es «${it.title}»: el mapa de todo lo demás.`; }
  else { title = left === DAILY_GOAL ? 'Hoy toca 5 tarjetas.' : `Te faltan ${left} para la meta.`; lead = `Unos ${mins} minutos. Sigues en «${it.title}»${idx < it.n ? `, tarjeta ${idx + 1} de ${it.n}` : ', en el repaso'}.`; }

  const href = `#/${it.id}/${Math.min(idx, it.n) + 1}`;
  return h('div', { class: 'hero-copy' },
    h('div', { class: 'hero-pills' },
      h('span', { class: 'pill flame' }, h('span', { html: ICONS.flame }), `${progress.streak()} ${progress.streak() === 1 ? 'día' : 'días'} de racha`),
      h('span', { class: 'pill' }, h('span', { html: ICONS.target }), `Hoy ${Math.min(today, 99)}/${DAILY_GOAL}`)),
    h('h1', {}, title),
    h('p', { class: 'hero-lead' }, lead),
    h('div', { class: 'hero-actions' },
      h('a', { class: 'btn big cta', href },
        h('span', { class: 'cta-ico', html: ICONS.play }),
        fresh ? 'Empezar' : 'Continuar',
        h('small', {}, it.title)),
      h('a', { class: 'btn big ghost-light', href: '#ruta' , onClick: (e) => { e.preventDefault(); document.getElementById('ruta')?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' }); } }, 'Ver el temario')));
}

function statTiles() {
  const today = progress.today();
  const week = progress.week();
  const max = Math.max(DAILY_GOAL, ...week.map((d) => d.n));
  const { right, seen } = progress.totals();
  const total = LESSONS.reduce((s, x) => s + x.n, 0);
  return h('section', { class: 'stats', 'aria-label': 'Tu progreso' },
    h('div', { class: 'stat goal', style: { '--ring-c': 'var(--brand)' } },
      ring(today, DAILY_GOAL, 72, 8),
      h('div', {}, h('b', {}, `${Math.min(today, 99)} / ${DAILY_GOAL}`), h('span', {}, today >= DAILY_GOAL ? 'meta de hoy cumplida' : 'tarjetas hoy'))),
    h('div', { class: 'stat week' },
      h('div', { class: 'week-bars', 'aria-hidden': 'true' },
        ...week.map((d, i) => h('span', { class: `wb${d.n >= DAILY_GOAL ? ' full' : ''}${i === 6 ? ' today' : ''}` },
          h('i', { style: { height: `${Math.max(6, (d.n / max) * 100)}%` } }), h('em', {}, d.label)))),
      h('div', {}, h('b', {}, `${progress.streak()} ${progress.streak() === 1 ? 'día' : 'días'}`), h('span', {}, 'de racha'))),
    h('div', { class: 'stat acc', style: { '--ring-c': 'var(--ok)' } },
      ring(seen, total, 72, 8),
      h('div', {}, h('b', {}, `${seen} / ${total}`), h('span', {}, 'tarjetas vistas'), h('span', { class: 'stat-sub' }, `${right} aciertos`))));
}

/** Una pregunta de algo que ya has visto, para arrancar sin pensar. */
async function warmup(box) {
  const started = LESSONS.filter((it) => touched(it) > 0);
  const pool = started.length ? started : [LESSONS[0]];
  const it = pool[Math.floor(Math.random() * pool.length)];
  let cards;
  try { const mod = await it.load(); cards = await mod.default(document.createElement('div')); } catch { box.remove(); return; }
  if (!Array.isArray(cards)) { box.remove(); return; }
  const st = progress.cards(it.id);
  const ok = cards.map((c, i) => ({ c, i })).filter(({ c }) => c.check && c.check.type === 'mc' && !/demo/i.test(c.check.q));
  if (!ok.length) { box.remove(); return; }
  const unseen = ok.filter(({ i }) => st[i] !== 'right');
  const list = unseen.length ? unseen : ok;
  const { c, i } = list[Math.floor(Math.random() * list.length)];
  box.innerHTML = '';
  const nextLink = h('a', { class: 'warm-next', href: `#/${it.id}/${i + 1}` }, `Ver la tarjeta «${c.t}»`);
  box.append(
    h('div', { class: 'warm-head' },
      h('h2', {}, 'Calienta con una pregunta'),
      h('span', { class: 'warm-from' }, it.title)),
    makeCheck(c.check, (right) => progress.setCard(it.id, i, right ? 'right' : 'wrong'), { celebrate: true }),
    nextLink);
}

function route() {
  const step = nextStep();
  const wrap = h('section', { class: 'route', id: 'ruta', 'aria-label': 'Temario' }, h('h2', { class: 'route-title' }, 'El temario'));
  let k = 0;
  GROUPS.forEach((g) => {
    const items = g.items.filter((x) => x.n);
    if (!items.length) return;
    const done = items.filter((x) => progress.isDone(x.id)).length;
    const sec = h('div', { class: 'chapter', style: { '--c': `var(--${g.color})` } },
      h('div', { class: 'chapter-head' }, h('h3', {}, g.title), h('span', {}, `${done} de ${items.length}`)));
    const path = h('ol', { class: 'path' });
    items.forEach((it) => {
      const t = touched(it), isDone = progress.isDone(it.id), here = step.it.id === it.id;
      const node = h('li', { class: `node${isDone ? ' done' : ''}${here ? ' here' : ''}${t && !isDone ? ' started' : ''}`, style: { '--i': String(k++) } },
        h('a', { href: `#/${it.id}${here ? `/${Math.min(step.idx, it.n) + 1}` : ''}`, 'aria-label': `${it.title}${isDone ? ', completada' : ''}` },
          h('span', { class: 'node-dot', style: { '--ring-c': 'var(--c)' } },
            ring(isDone ? 1 : t, isDone ? 1 : it.n, 58, 6),
            h('span', { class: 'node-in', html: isDone ? ICONS.check : it.star ? ICONS.star : '' }, isDone || it.star ? '' : String(k))),
          h('span', { class: 'node-txt' },
            h('strong', {}, it.title),
            h('span', {}, here ? (t ? `Sigues aquí · ${t}/${it.n}` : 'Empieza aquí') : `${it.n} tarjetas · ${minutes(it)} min`))));
      path.append(node);
    });
    sec.append(path);
    wrap.append(sec);
  });
  const ref = BY_ID.chuleta;
  if (ref) wrap.append(h('a', { class: 'ref-link', href: `#/${ref.id}` }, h('strong', {}, ref.title), h('span', {}, ref.sub)));
  return wrap;
}

export function renderHome(root) {
  const scene = h('div', { class: 'hero-scene', 'aria-hidden': 'true' });
  const hero = h('header', { class: 'hero' }, h('div', { class: 'hero-in' }, heroCopy(), scene));
  const warm = h('section', { class: 'warmup' }, h('div', { class: 'warm-skel' }, 'Buscando una pregunta…'));
  root.append(hero, statTiles(), warm, route());
  requestAnimationFrame(() => heroScene(scene));
  warmup(warm);
  // si llega progreso de otro dispositivo, se repintan los números
  const refresh = () => {
    const s = root.querySelector('.stats');
    if (s) s.replaceWith(statTiles());
    const c = root.querySelector('.hero-copy');
    if (c) c.replaceWith(heroCopy());
    const r = root.querySelector('.route');
    if (r) r.replaceWith(route());
  };
  let timer = 0;
  const onProg = () => { clearTimeout(timer); timer = setTimeout(refresh, 400); };
  window.addEventListener('tj-progress', onProg);
  window.addEventListener('hashchange', () => window.removeEventListener('tj-progress', onProg), { once: true });
}

