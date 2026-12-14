// game.js — Emberfall Tactics turn flow: speed-ordered activations, move
// then strike, counterattacks, the medic's mend, the mage's ember splash,
// enemy activations driven by ai.js, and the staged scenes the screenshots
// are taken from (?shot=board|preview|enemy|victory).

import { movementRange, attackRange, canHitFrom, manhattan } from './grid.js';
import { playerCompany, enemyWarband, buildTurnOrder, CLASSES } from './units.js';
import { planEnemyTurn } from './ai.js';
import { forecastAttack, resolveStrike, makeRng, spawnFloat, tickFloats } from './ui.js';
import { draw } from './render.js';
import { attachInput } from './input.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 0) || (Date.now() % 100000);
const rng = makeRng(seed);
const shot = params.get('shot');

const canvas = document.getElementById('cv');
const ctx = canvas.getContext('2d');

const state = {
  units: [...playerCompany(), ...enemyWarband()],
  order: [], orderIndex: 0, active: null, round: 1,
  phase: 'player', sub: 'select', winner: null,
  cursor: { x: 1, y: 3 },
  moveTiles: null, attackTiles: null, targets: null, pathPreview: null,
  forecast: null, forecastTarget: null,
  floats: [], log: [], anim: null, movedTiles: 0,
};

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
}

let audioCtx = null;
function blip(freq, dur = 0.08, type = 'square') {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.05, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration; silence is fine */ }
}

function alive(side) { return state.units.filter((u) => u.alive && u.side === side); }

function checkEnd() {
  if (alive('enemy').length === 0) { state.winner = 'player'; state.phase = 'over'; logLine('Victory! Captain Vex\'s warband is defeated.'); return true; }
  if (alive('player').length === 0) { state.winner = 'enemy'; state.phase = 'over'; logLine('Defeat. Your company has fallen.'); return true; }
  return false;
}

function startRound() {
  state.order = buildTurnOrder(state.units);
  state.orderIndex = 0;
  for (const u of state.units) u.acted = false;
  beginActivation();
}

function beginActivation() {
  state.moveTiles = null; state.attackTiles = null; state.targets = null;
  state.forecast = null; state.forecastTarget = null; state.pathPreview = null;
  state.movedTiles = 0;
  while (state.orderIndex < state.order.length && !state.order[state.orderIndex].alive) state.orderIndex++;
  if (state.orderIndex >= state.order.length) {
    state.round++;
    logLine(`— Round ${state.round} —`);
    startRound();
    return;
  }
  state.active = state.order[state.orderIndex];
  state.cursor = { x: state.active.x, y: state.active.y };
  if (state.active.side === 'player') {
    state.phase = 'player'; state.sub = 'select';
    state.moveTiles = movementRange(state.active, state.units);
    refreshAttackPreview(state.active.x, state.active.y);
  } else {
    state.phase = 'enemy';
    state.anim = { kind: 'enemyDelay', t: 0, dur: 0.55 };
  }
}

// Attack tiles from a hypothetical position, plus the units targetable there.
function refreshAttackPreview(fromX, fromY) {
  const u = state.active;
  state.attackTiles = attackRange(u, fromX, fromY);
  const ghost = { ...u, x: fromX, y: fromY };
  state.targets = state.units.filter((t) => {
    if (!t.alive || t === u) return false;
    if (u.cls === 'medic' && t.side === u.side) return t.hp < t.maxHp && canHitFrom(ghost, fromX, fromY, t);
    return t.side !== u.side && canHitFrom(ghost, fromX, fromY, t);
  });
}

function endActivation() {
  state.active.acted = true;
  state.orderIndex++;
  if (!checkEnd()) beginActivation();
}

// --- animation helpers -----------------------------------------------------
function animateMove(unit, path, done) {
  if (!path || path.length < 2) { done(); return; }
  state.anim = { kind: 'move', unit, path, seg: 0, t: 0, done };
}

function animateStrike(attacker, defender, result, done) {
  attacker.lunge = 0.001;
  attacker.lungeDx = Math.sign(defender.x - attacker.x);
  attacker.lungeDy = Math.sign(defender.y - attacker.y);
  state.anim = { kind: 'strike', attacker, defender, result, t: 0, done };
}

function applyStrike(attacker, defender) {
  const result = resolveStrike(attacker, defender, state.units, state.movedTiles, rng);
  blip(result.hit ? 180 : 90, 0.12, result.hit ? 'square' : 'sine');
  spawnFloat(state.floats, defender.x, defender.y, result.text, result.hit ? '#ffb03a' : '#cfd6dd');
  logLine(result.hit
    ? `${attacker.name} hits ${defender.name} for ${result.dmg}${result.killed ? ' — defeated!' : ''}`
    : `${attacker.name} attacks ${defender.name}: ${result.text}`);
  // Ember splash: enemies beside the target take splash damage.
  if (result.hit && attacker.cls === 'mage') {
    for (const t of state.units) {
      if (t.alive && t.side !== attacker.side && t !== defender && manhattan(t.x, t.y, defender.x, defender.y) === 1) {
        t.hp = Math.max(0, t.hp - CLASSES.mage.splash);
        if (t.hp <= 0) t.alive = false;
        spawnFloat(state.floats, t.x, t.y, `-${CLASSES.mage.splash} splash`, '#ff9a3c');
        logLine(`Ember splash burns ${t.name} for ${CLASSES.mage.splash}.`);
      }
    }
  }
  return result;
}

function doCombat(attacker, defender, done) {
  const result = applyStrike(attacker, defender);
  animateStrike(attacker, defender, result, () => {
    if (result.hit) defender.flash = 1;
    // Counterattack if the defender stands and can reach back: half damage,
    // rolled against the same forecast the preview showed.
    if (defender.alive && canHitFrom(defender, defender.x, defender.y, attacker)) {
      const f = forecastAttack(defender, attacker, state.units, 0);
      const roll = Math.floor(rng() * 100);
      if (roll < f.hit) {
        const dmg = Math.max(1, Math.floor(f.dmg / 2));
        attacker.hp = Math.max(0, attacker.hp - dmg);
        if (attacker.hp <= 0) attacker.alive = false;
        attacker.flash = 1;
        spawnFloat(state.floats, attacker.x, attacker.y, `-${dmg} counter`, '#ff7a5c');
        logLine(`${defender.name} counters ${attacker.name} for ${dmg}.`);
      } else {
        spawnFloat(state.floats, attacker.x, attacker.y, 'Counter missed!', '#cfd6dd');
        logLine(`${defender.name}'s counter misses.`);
      }
      animateStrike(defender, attacker, null, done);
    } else {
      done();
    }
  });
}

// --- player input ----------------------------------------------------------
function onHover(x, y) {
  state.cursor = { x, y };
  if (state.phase !== 'player' || state.anim) return;
  const u = state.active;
  if (state.sub === 'select' && state.moveTiles) {
    const node = state.moveTiles.get(x + ',' + y);
    state.pathPreview = node ? node.path : null;
    // Preview the attack ring from the hovered destination, but keep the
    // target list anchored to the unit's real position: clicking an enemy
    // in this phase attacks from where the unit stands.
    if (node) state.attackTiles = attackRange(u, x, y);
    else refreshAttackPreview(u.x, u.y);
  }
  state.forecast = null; state.forecastTarget = null;
  const hovered = state.units.find((t) => t.alive && t.x === x && t.y === y);
  if (hovered && state.targets && state.targets.includes(hovered)) {
    if (u.cls === 'medic' && hovered.side === u.side) {
      state.forecast = null; state.forecastTarget = hovered;
    } else {
      state.forecast = forecastAttack(u, hovered, state.units, state.movedTiles);
      state.forecastTarget = hovered;
    }
  }
}

function onClick(x, y) {
  if (state.phase !== 'player' || state.anim) return;
  const u = state.active;
  const clicked = state.units.find((t) => t.alive && t.x === x && t.y === y);
  if (state.sub === 'select') {
    if (clicked && clicked.side !== u.side && state.targets.includes(clicked)) {
      state.movedTiles = 0;
      doCombat(u, clicked, endActivation);
      return;
    }
    if (u.cls === 'medic' && clicked && clicked.side === u.side && state.targets.includes(clicked)) {
      doHeal(u, clicked);
      return;
    }
    const node = state.moveTiles && state.moveTiles.get(x + ',' + y);
    if (node) {
      state.movedTiles = node.cost;
      const path = node.path;
      u.x = x; u.y = y;
      state.moveTiles = null; state.pathPreview = null;
      animateMove(u, path, () => {
        state.sub = 'moved';
        refreshAttackPreview(u.x, u.y);
        if (!state.targets.length) { logLine(`${u.name} advances and waits.`); endActivation(); }
      });
    }
  } else if (state.sub === 'moved') {
    if (clicked && state.targets.includes(clicked)) {
      if (u.cls === 'medic' && clicked.side === u.side) doHeal(u, clicked);
      else doCombat(u, clicked, endActivation);
    }
  }
}

function doHeal(medic, ally) {
  const healed = Math.min(CLASSES.medic.heal, ally.maxHp - ally.hp);
  ally.hp += healed;
  spawnFloat(state.floats, ally.x, ally.y, `+${healed} mend`, '#7fc24a');
  logLine(`${medic.name} mends ${ally.name} for ${healed}.`);
  blip(520, 0.15, 'sine');
  state.anim = { kind: 'pause', t: 0, dur: 0.5, done: endActivation };
}

function onKey(k) {
  if (k === 'r' && state.phase === 'over') { location.reload(); return; }
  if (state.phase !== 'player' || state.anim) return;
  const c = state.cursor;
  if (k === 'arrowup' || k === 'w') c.y = Math.max(0, c.y - 1);
  else if (k === 'arrowdown' || k === 's') c.y = Math.min(7, c.y + 1);
  else if (k === 'arrowleft' || k === 'a') c.x = Math.max(0, c.x - 1);
  else if (k === 'arrowright' || k === 'd') c.x = Math.min(9, c.x + 1);
  else if (k === 'enter') { onClick(c.x, c.y); return; }
  else if (k === 'escape') {
    if (state.sub === 'moved') { logLine(`${state.active.name} waits.`); endActivation(); }
    return;
  } else if (k === ' ') { logLine(`${state.active.name} waits.`); endActivation(); return; }
  else if (k === 'tab') {
    const mine = alive('player');
    const next = mine.find((u) => u !== state.active && !u.acted) || mine[0];
    if (next) state.cursor = { x: next.x, y: next.y };
    return;
  } else return;
  onHover(c.x, c.y);
}

// --- enemy activation ------------------------------------------------------
function runEnemy() {
  const u = state.active;
  const plan = planEnemyTurn(u, state.units);
  const path = plan.tile.path;
  state.movedTiles = plan.tile.cost;
  u.x = plan.tile.x; u.y = plan.tile.y;
  animateMove(u, path, () => {
    if (plan.target && plan.target.alive && canHitFrom(u, u.x, u.y, plan.target)) {
      doCombat(u, plan.target, endActivation);
    } else {
      logLine(`${u.name} advances.`);
      endActivation();
    }
  });
}

// --- staged scenes for screenshots -----------------------------------------
function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== undefined) unit.hp = hp;
}
function byName(name) { return state.units.find((u) => u.name === name); }

function stageShot(name) {
  const bram = byName('Bram'); const wren = byName('Wren');
  const sella = byName('Sella'); const odo = byName('Odo');
  const vex = byName('Vex'); const ghor = byName('Ghor'); const mud = byName('Mud');
  const pike = byName('Pike'); const snipe = byName('Snipe'); const morva = byName('Morva');
  if (name === 'board') {
    place(bram, 3, 3, 22); place(wren, 2, 5, 15); place(sella, 2, 4, 16); place(odo, 1, 2, 14);
    place(vex, 8, 3, 26); place(ghor, 6, 3, 24); place(mud, 9, 5, 24);
    place(pike, 8, 1, 14); place(snipe, 9, 7, 14); place(morva, 7, 2, 13);
    state.round = 2;
    startRound();
    // Wren (speed 8) acts first: show her move + attack overlays mid-decision.
    state.orderIndex = state.order.indexOf(wren);
    beginActivation();
    state.cursor = { x: 6, y: 3 };
    onHover(6, 3);
    logLine('Round 2 — Wren eyes Ghor across the bridge.');
    logLine('Blue tiles: where Wren can move. Red tiles: her bow reach.');
  } else if (name === 'preview') {
    place(bram, 6, 3, 18); place(wren, 3, 5, 15); place(sella, 3, 4, 12); place(odo, 2, 2, 14);
    place(vex, 8, 3, 26); place(ghor, 7, 3, 9); place(mud, 9, 5, 24);
    place(pike, 8, 1, 14); place(snipe, 9, 7, 11); place(morva, 7, 2, 13);
    state.round = 3;
    startRound();
    state.orderIndex = state.order.indexOf(bram);
    beginActivation();
    state.sub = 'moved'; state.movedTiles = 3;
    state.moveTiles = null;
    refreshAttackPreview(bram.x, bram.y);
    state.cursor = { x: 7, y: 3 };
    state.forecast = forecastAttack(bram, ghor, state.units, 3);
    state.forecastTarget = ghor;
    spawnFloat(state.floats, 3, 4, '+9 mend', '#7fc24a');
    logLine('Bram charges the bridge — Ghor is in reach.');
    logLine('Charge +3: the preview says lethal. Strike!');
  } else if (name === 'enemy') {
    place(bram, 4, 3, 14); place(wren, 2, 3, 9); place(sella, 3, 4, 16); place(odo, 1, 2, 14);
    place(vex, 6, 3, 21); place(ghor, 6, 4, 17); place(mud, 8, 5, 24);
    place(pike, 7, 1, 14); place(snipe, 9, 7, 14); place(morva, 7, 2, 13);
    state.round = 4;
    startRound();
    state.orderIndex = state.order.indexOf(vex);
    beginActivation();
    state.anim = null;
    state.cursor = { x: 4, y: 3 };
    spawnFloat(state.floats, 2, 3, 'Missed — forest cover!', '#cfd6dd');
    spawnFloat(state.floats, 6, 4, '-6', '#ffb03a');
    logLine('Morva\'s hex bolt misses Wren in the trees.');
    logLine('Bram wounds Ghor for 6. Vex answers next.');
  } else if (name === 'victory') {
    place(bram, 6, 3, 11); place(wren, 5, 5, 9); place(sella, 5, 4, 16); place(odo, 4, 2, 6);
    for (const e of [vex, ghor, mud, pike, snipe, morva]) { e.alive = false; e.hp = 0; }
    state.round = 7;
    state.order = buildTurnOrder(state.units);
    state.active = bram;
    state.winner = 'player'; state.phase = 'over';
    state.cursor = { x: 6, y: 3 };
    logLine('Vex falls at the bridge. The crossing is yours.');
    logLine('Victory in 7 rounds — the whole company stands.');
  }
}

// --- main loop -------------------------------------------------------------
let lastT = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const time = now / 1000;
  state.floats = tickFloats(state.floats, dt);
  for (const u of state.units) {
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.2);
    if (u.lunge > 0) u.lunge = Math.min(1, u.lunge + dt * 3.2);
    if (u.lunge >= 1) u.lunge = 0;
  }
  const a = state.anim;
  if (a) {
    if (a.kind === 'move') {
      a.t += dt * 5.2;
      const path = a.path;
      while (a.t >= 1 && a.seg < path.length - 1) { a.t -= 1; a.seg++; }
      const from = path[a.seg]; const to = path[Math.min(a.seg + 1, path.length - 1)];
      a.unit.px = from.x + (to.x - from.x) * Math.min(1, a.t);
      a.unit.py = from.y + (to.y - from.y) * Math.min(1, a.t);
      if (a.seg >= path.length - 1) {
        a.unit.px = a.unit.x; a.unit.py = a.unit.y;
        const done = a.done; state.anim = null; done();
      }
    } else if (a.kind === 'strike') {
      a.t += dt;
      if (a.t > 0.42) { const done = a.done; state.anim = null; done(); }
    } else if (a.kind === 'pause' || a.kind === 'enemyDelay') {
      a.t += dt;
      if (a.t >= a.dur) {
        const done = a.done; state.anim = null;
        if (a.kind === 'enemyDelay') runEnemy(); else done();
      }
    }
  }
  draw(ctx, state, time);
  requestAnimationFrame(tick);
}

attachInput(canvas, { onHover, onClick, onKey });
if (shot) stageShot(shot);
else {
  logLine('Emberfall Tactics — defeat Captain Vex and his warband.');
  logLine('Your fastest unit acts first. Click a blue tile to move.');
  startRound();
}
requestAnimationFrame(tick);
