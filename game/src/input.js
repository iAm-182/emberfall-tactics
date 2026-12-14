// input.js — mouse and keyboard for Emberfall Tactics. Translates clicks and
// keys into board coordinates and intent callbacks; game.js owns the rules.

import { COLS, ROWS } from './grid.js';
import { OX, OY, TILE } from './render.js';

export function tileFromEvent(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  const sx = canvas.width / rect.width;
  const sy = canvas.height / rect.height;
  const mx = (ev.clientX - rect.left) * sx;
  const my = (ev.clientY - rect.top) * sy;
  const x = Math.floor((mx - OX) / TILE);
  const y = Math.floor((my - OY) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (ev) => {
    const t = tileFromEvent(canvas, ev);
    if (t) handlers.onHover(t.x, t.y);
  });
  canvas.addEventListener('click', (ev) => {
    const t = tileFromEvent(canvas, ev);
    if (t) handlers.onClick(t.x, t.y);
  });
  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
    handlers.onKey(k);
  });
}
