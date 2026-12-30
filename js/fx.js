// ============================================================================
// fx.js — pequeñas recompensas visuales: confeti, avisos y la celebración
// al terminar una lección. Todo se apaga con «reducir movimiento».
// ============================================================================
import { h } from './ui.js';

export const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const COLORS = ['#4cc9e0', '#f472b6', '#ffc857', '#a493ff', '#5bd68a', '#4d63ff'];

let cvs = null, ctx = null, parts = [], raf = 0;

function ensureCanvas() {
  if (cvs) return;
  cvs = h('canvas', { class: 'fx-canvas', 'aria-hidden': 'true' });
  document.body.append(cvs);
  ctx = cvs.getContext('2d');
  const fit = () => {
    const r = Math.min(window.devicePixelRatio || 1, 2);
    cvs.width = innerWidth * r; cvs.height = innerHeight * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
  };
  fit();
  addEventListener('resize', fit);
}

function loop() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.vy += 0.32; p.vx *= 0.985; p.vy *= 0.985;
    p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    ctx.restore();
  }
  if (parts.length) raf = requestAnimationFrame(loop);
  else { raf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
}

/** Confeti saliendo de un elemento (o del centro de la pantalla). */
export function burst(from, { count = 34, spread = 1 } = {}) {
  if (calm()) return;
  ensureCanvas();
  const r = from?.getBoundingClientRect?.() || { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1 * spread;
    const v = 6 + Math.random() * 7;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      s: 6 + Math.random() * 6, c: COLORS[i % COLORS.length], life: 60 + Math.random() * 40, round: Math.random() < 0.3 });
  }
  if (!raf) raf = requestAnimationFrame(loop);
}

/** Lluvia de confeti desde arriba (lección terminada). */
export function rain(count = 120) {
  if (calm()) return;
  ensureCanvas();
  for (let i = 0; i < count; i++) {
    parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, s: 7 + Math.random() * 6, c: COLORS[i % COLORS.length], life: 150 + Math.random() * 60, round: Math.random() < 0.25 });
  }
  if (!raf) raf = requestAnimationFrame(loop);
}

/** Texto que sube y se desvanece («+1», «¡Bien!»). */
export function floatText(from, text, kind = 'ok') {
  const r = from.getBoundingClientRect();
  const el = h('div', { class: `fx-float ${kind}`, 'aria-hidden': 'true', style: { left: `${r.left + r.width / 2}px`, top: `${r.top}px` } }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 1100);
}

/** Vibración corta en el móvil, si el navegador la permite. */
export function buzz(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* */ } }

/** Aviso flotante abajo. */
export function toast(title, sub = '', icon = 'flame') {
  document.querySelector('.fx-toast')?.remove();
  const el = h('div', { class: 'fx-toast', role: 'status' },
    h('span', { class: 'fx-toast-ico', html: ICONS[icon] || '' }),
    h('div', {}, h('strong', {}, title), sub && h('span', {}, sub)));
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, 3600);
}

export const ICONS = {
  flame: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12.6 2.2c.4 3-1.4 4.7-2.9 6.3C8.3 10 7 11.4 7 13.8A5 5 0 0 0 12 19a5 5 0 0 0 5-5.2c0-1.6-.6-2.9-1.4-4 .1 1.3-.5 2.3-1.5 2.6.5-3.6-.5-7.1-1.5-10.2zM12 22a7.9 7.9 0 0 1-8-7.9c0-3.5 1.9-5.5 3.4-7.1C9 5.4 10.3 4 9.9 1.2L9.8.3l.8.4c3.1 1.6 5.1 4.4 5.6 7.6 1.7 1.3 3.8 3.5 3.8 6.1A7.9 7.9 0 0 1 12 22z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/></svg>',
  target: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
};

/** Pantalla de «lección terminada». */
export function celebrate({ title, right, total, next, onClose }) {
  document.querySelector('.fx-done')?.remove();
  const close = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); onClose?.(); };
  const nextBtn = next
    ? h('a', { class: 'btn primary big', href: `#/${next.id}`, onClick: () => close() }, 'Siguiente: ', next.title)
    : null;
  const el = h('div', { class: 'fx-done', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Lección terminada' },
    h('div', { class: 'fx-done-card' },
      h('div', { class: 'fx-done-badge', html: ICONS.check }),
      h('h2', {}, '¡Lección terminada!'),
      h('p', { class: 'fx-done-sub' }, title),
      h('div', { class: 'fx-done-stats' },
        h('div', {}, h('b', {}, String(right)), h('span', {}, 'aciertos')),
        h('div', {}, h('b', {}, String(total)), h('span', {}, 'tarjetas'))),
      nextBtn,
      h('div', { class: 'fx-done-row' },
        h('a', { class: 'btn', href: '#/', onClick: () => close() }, 'Volver al inicio'),
        h('button', { class: 'btn ghost', type: 'button', onClick: close }, 'Seguir aquí'))));
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  rain();
  buzz([20, 40, 20]);
}
