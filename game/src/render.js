// render.js — every pixel of Emberfall Tactics: the battlefield, terrain,
// unit silhouettes, range overlays that never hide the board, the turn-order
// bar, unit cards and the damage-preview panel. Canvas 2D, no assets.

import { COLS, ROWS, MAP, terrainAt } from './grid.js';
import { CLASSES } from './units.js';

export const TILE = 88;
export const OX = 24;
export const OY = 84;
export const W = 1240;
export const H = 920;

const COLORS = {
  ink: '#1d150e', parchment: '#f3e5c3', gold: '#e8b64c',
  player: '#2e7fb8', playerDark: '#17557f', enemy: '#b83a2e', enemyDark: '#7c231b',
  panel: '#2a1f14', panelEdge: '#6b4f2a', move: 'rgba(70,150,255,0.34)',
  attack: 'rgba(255,72,48,0.30)', good: '#7fc24a', bad: '#e05252',
};

function tileXY(x, y) { return { px: OX + x * TILE, py: OY + y * TILE }; }

function drawTerrainTile(ctx, x, y, time) {
  const { px, py } = tileXY(x, y);
  const kind = MAP[y][x];
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = checker ? '#7a9a4e' : '#719248';
  ctx.fillRect(px, py, TILE, TILE);
  if (kind === 'W') {
    ctx.fillStyle = '#2f6d9e'; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(190,225,255,0.65)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const wy = py + 20 + i * 24 + Math.sin(time * 2 + x + i) * 2;
      ctx.beginPath(); ctx.moveTo(px + 10, wy);
      ctx.quadraticCurveTo(px + TILE / 2, wy - 7, px + TILE - 10, wy); ctx.stroke();
    }
  } else if (kind === 'B') {
    ctx.fillStyle = '#2f6d9e'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#8a6a42';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 6 + i * 21, TILE - 8, 15);
    ctx.fillStyle = '#6e5232';
    ctx.fillRect(px + 4, py, 8, TILE); ctx.fillRect(px + TILE - 12, py, 8, TILE);
  } else if (kind === 'F') {
    for (const [tx, ty, s] of [[24, 52, 1], [52, 40, 1.25], [66, 62, 0.9]]) {
      ctx.fillStyle = '#5d4226'; ctx.fillRect(px + tx - 3, py + ty + 12 * s, 6, 10 * s);
      ctx.fillStyle = '#2e5d2a';
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 18 * s);
      ctx.lineTo(px + tx - 14 * s, py + ty + 14 * s);
      ctx.lineTo(px + tx + 14 * s, py + ty + 14 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a7034';
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 10 * s);
      ctx.lineTo(px + tx - 10 * s, py + ty + 10 * s);
      ctx.lineTo(px + tx + 10 * s, py + ty + 10 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'H') {
    ctx.fillStyle = '#9a8a5e'; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = '#b3a273'; ctx.fillRect(px + 3, py + 3, TILE - 6, 12);
    ctx.strokeStyle = '#6e5f3d'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = '#6e5f3d';
    ctx.font = 'bold 20px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('▲▲', px + TILE / 2, py + 34);
  } else if (kind === 'T') {
    ctx.fillStyle = '#8d8578'; ctx.fillRect(px + 6, py + 6, TILE - 12, TILE - 12);
    ctx.fillStyle = '#a39a8a'; ctx.fillRect(px + 6, py + 6, TILE - 12, 14);
    ctx.fillStyle = '#6f675c';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 18, py + 2, 10, 10);
    ctx.strokeStyle = '#575046'; ctx.lineWidth = 3; ctx.strokeRect(px + 6, py + 6, TILE - 12, TILE - 12);
    ctx.fillStyle = '#575046'; ctx.font = 'bold 17px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('FORT', px + TILE / 2, py + TILE - 12);
  } else if (kind === 'R') {
    ctx.fillStyle = '#7c766c';
    for (const [rx, ry, r] of [[30, 56, 20], [56, 44, 26], [66, 64, 15]]) {
      ctx.beginPath(); ctx.arc(px + rx, py + ry, r, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = '#96908a';
    ctx.beginPath(); ctx.arc(px + 52, py + 36, 12, Math.PI, 0); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,40,20,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// One silhouette per class, drawn bold enough to read at contact-sheet size.
function drawSilhouette(ctx, unit, cx, cy, scale) {
  const s = scale;
  const main = unit.side === 'player' ? COLORS.player : COLORS.enemy;
  const dark = unit.side === 'player' ? COLORS.playerDark : COLORS.enemyDark;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  // body cloak
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-13, 22); ctx.lineTo(-9, -8); ctx.lineTo(9, -8); ctx.lineTo(13, 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-13, 14, 26, 8);
  // head
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(0, -16, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  if (unit.cls === 'lancer') {
    ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(20, -30); ctx.stroke();
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath(); ctx.moveTo(20, -38); ctx.lineTo(15, -26); ctx.lineTo(25, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cfd6dd'; ctx.fillRect(-22, -6, 10, 20); // shield
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(-7, -27, 14, 5); // crest
  } else if (unit.cls === 'archer' || unit.cls === 'skirmisher') {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(17, -2, 17, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(23, -17); ctx.lineTo(23, 13); ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-9, -20); ctx.lineTo(0, -28); ctx.lineTo(9, -20); ctx.lineTo(9, -14); ctx.lineTo(-9, -14); ctx.closePath(); ctx.fill();
  } else if (unit.cls === 'medic') {
    ctx.fillStyle = '#f3e5c3'; ctx.fillRect(-20, 2, 11, 14); // satchel
    ctx.fillStyle = '#c23b2e';
    ctx.fillRect(-17, 6, 5, 7); ctx.fillRect(-19, 8, 9, 3);
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(15, 20); ctx.lineTo(17, -18); ctx.stroke();
    ctx.fillStyle = '#7fc24a';
    ctx.beginPath(); ctx.arc(17, -21, 5, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    ctx.fillStyle = unit.cls === 'mage' ? '#5b3a8a' : '#3a2a3a';
    ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(2, -40); ctx.lineTo(11, -20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d4226'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(19, -22); ctx.stroke();
    ctx.fillStyle = unit.cls === 'mage' ? '#ff9a3c' : '#b06ae0';
    ctx.beginPath(); ctx.arc(19, -27, 6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'brute') {
    ctx.fillStyle = main; ctx.fillRect(-17, -6, 34, 28);
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(15, 8); ctx.lineTo(26, -16); ctx.stroke();
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath(); ctx.arc(27, -19, 7, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'captain') {
    ctx.fillStyle = '#5a1f18'; // cape
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(-24, 24); ctx.lineTo(-6, 24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 6); ctx.lineTo(24, -14); ctx.stroke();
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath(); ctx.moveTo(-16, -34); ctx.lineTo(2, -30); ctx.lineTo(-16, -24); ctx.closePath(); ctx.fill(); // banner
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-16, 10); ctx.lineTo(-16, -34); ctx.stroke();
  }
  ctx.restore();
}

function drawUnit(ctx, unit, state, time) {
  const lungeX = unit.lunge > 0 ? unit.lungeDx * Math.sin(unit.lunge * Math.PI) * 14 : 0;
  const lungeY = unit.lunge > 0 ? unit.lungeDy * Math.sin(unit.lunge * Math.PI) * 14 : 0;
  const cx = OX + unit.px * TILE + TILE / 2 + lungeX;
  const cy = OY + unit.py * TILE + TILE / 2 + lungeY;
  const isActive = state.active === unit;
  const isTarget = state.targets && state.targets.includes(unit);
  // team base ring
  ctx.fillStyle = unit.side === 'player' ? 'rgba(46,127,184,0.85)' : 'rgba(184,58,46,0.85)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 26, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
  if (isActive) {
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3 + Math.sin(time * 5) * 1;
    ctx.beginPath(); ctx.ellipse(cx, cy + 26, 31, 12, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (isTarget) {
    ctx.strokeStyle = '#ff4030'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 26, 31, 12, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 44); ctx.lineTo(cx + 16, cy - 44);
    ctx.moveTo(cx, cy - 52); ctx.lineTo(cx, cy - 36); ctx.stroke();
  }
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${unit.flash * 0.55})`;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
  }
  drawSilhouette(ctx, unit, cx, cy, 1.05);
  // HP bar
  const bw = 52;
  ctx.fillStyle = 'rgba(10,8,6,0.75)'; ctx.fillRect(cx - bw / 2 - 1, cy - 52, bw + 2, 9);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? COLORS.good : frac > 0.25 ? '#e8b64c' : COLORS.bad;
  ctx.fillRect(cx - bw / 2, cy - 51, bw * frac, 7);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, cy - 43);
  if (unit.acted && state.phase === 'player') {
    ctx.fillStyle = 'rgba(20,16,12,0.45)';
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
  }
}

function drawOverlays(ctx, state, time) {
  if (state.moveTiles) {
    for (const node of state.moveTiles.values()) {
      const { px, py } = tileXY(node.x, node.y);
      ctx.fillStyle = COLORS.move; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,205,255,0.9)'; ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  }
  if (state.attackTiles) {
    for (const t of state.attackTiles) {
      const { px, py } = tileXY(t.x, t.y);
      ctx.fillStyle = COLORS.attack; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,120,100,0.95)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, py + TILE - 8); ctx.lineTo(px + TILE - 8, py + 8);
      ctx.stroke();
    }
  }
  if (state.pathPreview && state.pathPreview.length > 1) {
    ctx.fillStyle = '#ffe9a8';
    for (const p of state.pathPreview) {
      ctx.beginPath();
      ctx.arc(OX + p.x * TILE + TILE / 2, OY + p.y * TILE + TILE / 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // cursor brackets
  const { px, py } = tileXY(state.cursor.x, state.cursor.y);
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 4;
  const L = 18;
  for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L);
    ctx.stroke();
  }
}

function drawTurnBar(ctx, state) {
  ctx.fillStyle = COLORS.panel; ctx.fillRect(0, 0, W, 72);
  ctx.fillStyle = COLORS.gold; ctx.font = 'bold 26px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('EMBERFALL TACTICS', 24, 34);
  ctx.fillStyle = COLORS.parchment; ctx.font = '16px Georgia';
  ctx.fillText(`Round ${state.round} — ${state.phase === 'enemy' ? 'Enemy turn' : state.phase === 'over' ? 'Battle over' : 'Your move'}`, 24, 58);
  // turn order chips
  let cx = 430;
  ctx.font = 'bold 13px Georgia'; ctx.fillStyle = '#c9b48a'; ctx.textAlign = 'left';
  ctx.fillText('TURN ORDER', cx, 20);
  const order = state.order.slice(state.orderIndex, state.orderIndex + 8);
  for (const u of order) {
    const active = state.active === u;
    ctx.fillStyle = active ? '#4a3826' : '#241a10';
    ctx.strokeStyle = active ? COLORS.gold : COLORS.panelEdge; ctx.lineWidth = active ? 3 : 1.5;
    ctx.beginPath(); ctx.roundRect(cx, 26, 86, 40, 6); ctx.fill(); ctx.stroke();
    drawSilhouette(ctx, u, cx + 18, 44, 0.42);
    ctx.fillStyle = COLORS.parchment; ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(u.name, cx + 34, 44);
    ctx.fillStyle = '#3a2c1c'; ctx.fillRect(cx + 34, 50, 44, 5);
    ctx.fillStyle = u.side === 'player' ? COLORS.player : COLORS.enemy;
    ctx.fillRect(cx + 34, 50, 44 * Math.max(0, u.hp / u.maxHp), 5);
    cx += 94;
  }
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = COLORS.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COLORS.gold; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
  ctx.fillText(title, x + 12, y + 22);
}

function drawSidePanel(ctx, state) {
  const x = 920; const w = 296;
  panel(ctx, x, OY, w, 210, 'ACTIVE UNIT');
  const u = state.active;
  if (u) {
    drawSilhouette(ctx, u, x + 44, OY + 74, 0.85);
    ctx.fillStyle = COLORS.parchment; ctx.font = 'bold 20px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(`${u.name} — ${CLASSES[u.cls].label}`, x + 84, OY + 52);
    ctx.font = '15px Georgia';
    ctx.fillText(`HP ${u.hp}/${u.maxHp}   ATK ${u.atk}   DEF ${u.def}`, x + 84, OY + 76);
    ctx.fillText(`Move ${u.move}   Range ${u.minRange}-${u.maxRange}   Speed ${u.speed}`, x + 84, OY + 98);
    ctx.fillStyle = '#3a2c1c'; ctx.fillRect(x + 14, OY + 116, w - 28, 12);
    ctx.fillStyle = u.side === 'player' ? COLORS.player : COLORS.enemy;
    ctx.fillRect(x + 14, OY + 116, (w - 28) * Math.max(0, u.hp / u.maxHp), 12);
    ctx.fillStyle = '#c9b48a'; ctx.font = 'italic 14px Georgia';
    wrapText(ctx, CLASSES[u.cls].skill, x + 14, OY + 150, w - 28, 18);
    const t = terrainAt(u.x, u.y);
    ctx.fillStyle = COLORS.parchment; ctx.font = '14px Georgia';
    ctx.fillText(`Standing on: ${t.name}${t.cover ? ` (cover ${t.cover}%)` : ''}${t.def ? ` (+${t.def} def)` : ''}`, x + 14, OY + 196);
  }
  // forecast / objective panel
  panel(ctx, x, OY + 224, w, 250, state.forecast ? 'DAMAGE PREVIEW' : 'OBJECTIVE');
  if (state.forecast && state.forecastTarget) {
    const f = state.forecast; const d = state.forecastTarget;
    ctx.fillStyle = COLORS.parchment; ctx.font = 'bold 18px Georgia';
    ctx.fillText(`${u.name} → ${d.name}`, x + 14, OY + 272);
    ctx.font = '16px Georgia';
    ctx.fillText(`Hit chance: ${f.hit}%${f.coverNote ? ` (${f.coverNote})` : ''}`, x + 14, OY + 300);
    ctx.fillText(`Damage: ${f.dmg}${f.lethal ? '  — LETHAL!' : ''}`, x + 14, OY + 324);
    ctx.fillText(`${d.name} HP ${d.hp} → ${Math.max(0, d.hp - f.dmg)}`, x + 14, OY + 348);
    ctx.fillStyle = '#3a2c1c'; ctx.fillRect(x + 14, OY + 358, w - 28, 12);
    ctx.fillStyle = COLORS.bad; ctx.fillRect(x + 14, OY + 358, (w - 28) * (d.hp / d.maxHp), 12);
    ctx.fillStyle = '#5a2a24'; ctx.fillRect(x + 14 + (w - 28) * (Math.max(0, d.hp - f.dmg) / d.maxHp), OY + 358, (w - 28) * (Math.min(f.dmg, d.hp) / d.maxHp), 12);
    ctx.fillStyle = COLORS.parchment; ctx.font = '15px Georgia';
    if (f.counter) {
      ctx.fillText(`Counter: ${f.counter.hit}% for ${f.counter.dmg}${f.counter.lethal ? ' — kills you!' : ''}`, x + 14, OY + 396);
    } else {
      ctx.fillText(f.lethal ? 'No counter — target falls.' : 'No counter — out of reach.', x + 14, OY + 396);
    }
    if (f.notes.length) ctx.fillText(f.notes.join(' · '), x + 14, OY + 420);
    ctx.fillStyle = COLORS.gold; ctx.font = 'bold 15px Georgia';
    ctx.fillText('Click target to strike · Esc to cancel', x + 14, OY + 450);
  } else {
    ctx.fillStyle = COLORS.parchment; ctx.font = '15px Georgia';
    wrapText(ctx, 'Defeat Captain Vex and his warband. If all four of your company fall, Emberfall is lost.', x + 14, OY + 272, w - 28, 20);
    const foes = state.units.filter((v) => v.side === 'enemy' && v.alive).length;
    const ours = state.units.filter((v) => v.side === 'player' && v.alive).length;
    ctx.fillText(`Enemies standing: ${foes} / 6`, x + 14, OY + 344);
    ctx.fillText(`Your company: ${ours} / 4`, x + 14, OY + 370);
    ctx.fillStyle = '#c9b48a'; ctx.font = 'italic 14px Georgia';
    wrapText(ctx, 'Forest: -25% to be hit. High ground: +2 attack, +1 range. Fort: +2 defense. The river can only be crossed at the bridge.', x + 14, OY + 406, w - 28, 18);
  }
  // hovered tile
  panel(ctx, x, OY + 488, w, 216, 'CURSOR TILE');
  const ht = terrainAt(state.cursor.x, state.cursor.y);
  ctx.fillStyle = COLORS.parchment; ctx.font = '16px Georgia';
  ctx.fillText(`${ht.name} (${state.cursor.x + 1}, ${state.cursor.y + 1})`, x + 14, OY + 536);
  ctx.font = '14px Georgia'; ctx.fillStyle = '#c9b48a';
  const lines = [];
  lines.push(ht.pass ? `Move cost ${ht.cost}` : 'Impassable');
  if (ht.cover) lines.push(`Cover ${ht.cover}% — harder to hit`);
  if (ht.def) lines.push(`+${ht.def} defense`);
  if (ht.name === 'High ground') lines.push('Ranged units gain +1 range');
  lines.forEach((ln, i) => ctx.fillText(ln, x + 14, OY + 562 + i * 20));
  const hovered = state.units.find((v) => v.alive && v.x === state.cursor.x && v.y === state.cursor.y);
  if (hovered) {
    ctx.fillStyle = COLORS.parchment; ctx.font = 'bold 15px Georgia';
    ctx.fillText(`${hovered.name} — ${CLASSES[hovered.cls].label} · HP ${hovered.hp}/${hovered.maxHp}`, x + 14, OY + 674);
  }
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = ''; let yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lh; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawBanner(ctx, state) {
  if (state.phase === 'enemy' && state.active) {
    ctx.fillStyle = 'rgba(90,25,18,0.92)';
    ctx.beginPath(); ctx.roundRect(OX + 240, OY + 10, 400, 44, 8); ctx.fill();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = COLORS.parchment; ctx.font = 'bold 20px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(`ENEMY TURN — ${state.active.name} acts`, OX + 440, OY + 39);
  }
}

function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(12,8,5,0.78)';
  ctx.fillRect(OX, OY, COLS * TILE, ROWS * TILE);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.winner === 'player' ? COLORS.gold : COLORS.bad;
  ctx.font = 'bold 64px Georgia';
  ctx.fillText(state.winner === 'player' ? 'VICTORY' : 'DEFEAT', OX + COLS * TILE / 2, OY + 240);
  ctx.fillStyle = COLORS.parchment; ctx.font = '22px Georgia';
  ctx.fillText(state.winner === 'player'
    ? 'Captain Vex falls. The Emberfall crossing is yours.'
    : 'Your company has fallen. The warband holds Emberfall.', OX + COLS * TILE / 2, OY + 290);
  const ours = state.units.filter((u) => u.side === 'player' && u.alive).length;
  ctx.font = '19px Georgia';
  ctx.fillText(`Rounds fought: ${state.round} · Company standing: ${ours} / 4 · Enemies defeated: ${6 - state.units.filter((u) => u.side === 'enemy' && u.alive).length} / 6`, OX + COLS * TILE / 2, OY + 336);
  ctx.fillStyle = COLORS.gold; ctx.font = 'bold 20px Georgia';
  ctx.fillText('Press R to play again', OX + COLS * TILE / 2, OY + 400);
}

export function draw(ctx, state, time) {
  ctx.fillStyle = '#14100d'; ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, x, y, time);
  drawOverlays(ctx, state, time);
  const sorted = state.units.filter((u) => u.alive).slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, state, time);
  // floating combat text
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    const fx = OX + f.x * TILE + TILE / 2;
    const fy = OY + f.y * TILE - 10 - f.t * 42;
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.font = 'bold 24px Georgia';
    ctx.strokeStyle = '#14100d'; ctx.lineWidth = 5;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  }
  drawTurnBar(ctx, state);
  drawSidePanel(ctx, state);
  drawBanner(ctx, state);
  // message strip
  ctx.fillStyle = COLORS.panel; ctx.fillRect(OX, OY + ROWS * TILE + 12, COLS * TILE + 320, 108);
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.strokeRect(OX, OY + ROWS * TILE + 12, COLS * TILE + 320, 108);
  ctx.fillStyle = COLORS.parchment; ctx.font = '17px Georgia'; ctx.textAlign = 'left';
  state.log.slice(-4).forEach((ln, i) => ctx.fillText(ln, OX + 14, OY + ROWS * TILE + 40 + i * 22));
  if (state.phase === 'over') drawEndScreen(ctx, state);
}
