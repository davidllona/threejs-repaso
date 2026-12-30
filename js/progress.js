// Progreso: se guarda en el navegador (localStorage) y, si inicias sesión,
// también en Firebase (ver js/cloud.js), para no perderlo entre dispositivos.
//
//   done  { leccion: true }                 lecciones completadas
//   quiz  { leccion: {score,total} }        (formato antiguo, se conserva)
//   cards { leccion: { 0:'right', ... } }   resultado de cada tarjeta
//   days  { '2026-12-30': 7 }               tarjetas hechas cada día → racha y meta diaria
//   last  { id, idx, at }                   dónde lo dejaste → botón «Continuar»
const KEY = 'threejs-repaso-v1';
export const DAILY_GOAL = 5; // tarjetas al día (≈ 5–8 minutos)

const empty = () => ({ done: {}, quiz: {}, cards: {}, days: {}, last: null });

function clean(s) {
  return {
    done: s?.done || {}, quiz: s?.quiz || {}, cards: s?.cards || {},
    days: s?.days || {}, last: s?.last && s.last.id ? s.last : null,
  };
}

function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return empty(); }
}

let state = load();

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* modo privado: no pasa nada */ }
  window.dispatchEvent(new CustomEvent('tj-progress'));
}

/** Cambio hecho por ti en esta pestaña: se guarda y avisa a la nube. */
function save() {
  persist();
  window.dispatchEvent(new CustomEvent('tj-progress-local'));
}

/** Fecha local (no UTC) en formato AAAA-MM-DD. */
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Al mezclar dos progresos nunca se pierde nada: un acierto gana a un fallo,
// y un fallo a una tarjeta solo vista.
const RANK = { seen: 1, wrong: 2, right: 3 };

export function mergeStates(a, b) {
  a = clean(a); b = clean(b);
  const out = empty();
  for (const id of new Set([...Object.keys(a.done), ...Object.keys(b.done)])) {
    if (a.done[id] || b.done[id]) out.done[id] = true;
  }
  for (const id of new Set([...Object.keys(a.quiz), ...Object.keys(b.quiz)])) {
    const x = a.quiz[id], y = b.quiz[id];
    out.quiz[id] = !x ? y : !y ? x : (y.score > x.score ? y : x);
  }
  for (const id of new Set([...Object.keys(a.cards), ...Object.keys(b.cards)])) {
    const x = a.cards[id] || {}, y = b.cards[id] || {};
    const c = {};
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      c[k] = (RANK[y[k]] || 0) > (RANK[x[k]] || 0) ? y[k] : x[k];
    }
    out.cards[id] = c;
  }
  for (const d of new Set([...Object.keys(a.days), ...Object.keys(b.days)])) {
    out.days[d] = Math.max(a.days[d] || 0, b.days[d] || 0);
  }
  out.last = !a.last ? b.last : !b.last ? a.last : ((b.last.at || 0) > (a.last.at || 0) ? b.last : a.last);
  return out;
}

// Comparación que no depende del orden de las claves.
const sortKeys = (v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o, k) => { o[k] = sortKeys(v[k]); return o; }, {})
  : v);
const same = (a, b) => JSON.stringify(sortKeys(clean(a))) === JSON.stringify(sortKeys(clean(b)));

function bumpToday() {
  const k = dayKey();
  const before = state.days[k] || 0;
  state.days[k] = before + 1;
  if (before < DAILY_GOAL && before + 1 >= DAILY_GOAL) {
    queueMicrotask(() => window.dispatchEvent(new CustomEvent('tj-goal')));
  }
}

export const progress = {
  isDone: (id) => !!state.done[id],
  setDone(id, value) {
    const was = !!state.done[id];
    if (value) state.done[id] = true; else delete state.done[id];
    save();
    if (value && !was) window.dispatchEvent(new CustomEvent('tj-lesson-done', { detail: { id } }));
  },
  quiz: (id) => state.quiz[id] || null,
  setQuiz(id, score, total) {
    const prev = state.quiz[id];
    if (!prev || score >= prev.score) state.quiz[id] = { score, total };
    save();
  },
  /** Estado por tarjeta: { 0:'right'|'wrong'|'seen', ... } */
  cards: (id) => state.cards[id] || {},
  setCard(id, idx, status) {
    const c = state.cards[id] || (state.cards[id] = {});
    if (c[idx] === 'right' && status !== 'right') return; // un acierto no se degrada
    if (c[idx] === status) return;
    // cuenta para la meta del día: tarjeta nueva, o una pregunta respondida
    if (!c[idx] || status !== 'seen') bumpToday();
    c[idx] = status;
    save();
  },
  doneCount: () => Object.keys(state.done).length,
  reset() { state = empty(); save(); },

  /** Dónde lo dejaste. */
  last: () => state.last,
  setLast(id, idx) {
    const l = state.last;
    if (l && l.id === id && l.idx === idx) return;
    state.last = { id, idx, at: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* */ }
    window.dispatchEvent(new CustomEvent('tj-progress-local'));
  },

  /** Números para la pantalla de inicio. */
  today: () => state.days[dayKey()] || 0,
  streak() {
    const d = new Date();
    if (!state.days[dayKey(d)]) d.setDate(d.getDate() - 1); // hoy aún no cuenta: la racha sigue viva
    let n = 0;
    while (state.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  /** Los últimos 7 días, del más antiguo a hoy: [{ key, n, label }] */
  week() {
    const out = [];
    const d = new Date();
    d.setDate(d.getDate() - 6);
    for (let i = 0; i < 7; i++) {
      out.push({ key: dayKey(d), n: state.days[dayKey(d)] || 0, label: d.toLocaleDateString('es-ES', { weekday: 'narrow' }) });
      d.setDate(d.getDate() + 1);
    }
    return out;
  },
  totals() {
    let right = 0, seen = 0;
    for (const c of Object.values(state.cards)) for (const v of Object.values(c)) { seen++; if (v === 'right') right++; }
    return { right, seen };
  },

  /** Copia del progreso para guardarla fuera. */
  snapshot: () => JSON.parse(JSON.stringify(state)),
  /**
   * Mezcla un progreso que viene de fuera (la nube) con el de aquí.
   * Devuelve true si aquí había algo que la nube aún no tiene (hay que subirlo).
   */
  absorb(remote) {
    const merged = mergeStates(state, remote);
    if (!same(merged, state)) { state = merged; persist(); }
    return !same(merged, remote);
  },
};

// Lección que se está viendo ahora mismo (la rellena el router).
export const current = { id: null };
