// ui.js — combat forecasting for Emberfall Tactics: the damage preview the
// player reads before committing, plus the floating feedback text that says
// why a shot hit, missed or fell short. Pure calculation, no drawing.

import { terrainAt } from './grid.js';

// Seeded RNG (mulberry32) so staged screenshot scenes resolve identically
// every load; live play seeds it from the clock.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Effective attack: class attack, the captain's banner for adjacent allies,
// the lancer's charge after a long move, high-ground bonus for the attacker.
export function effectiveAttack(attacker, units, movedTiles) {
  let atk = attacker.atk;
  const notes = [];
  if (attacker.cls === 'lancer' && movedTiles >= 3) { atk += 3; notes.push('charge +3'); }
  if (terrainAt(attacker.x, attacker.y).name === 'High ground') { atk += 2; notes.push('high ground +2'); }
  for (const u of units) {
    if (u.alive && u.side === attacker.side && u.cls === 'captain' && u !== attacker &&
        Math.abs(u.x - attacker.x) + Math.abs(u.y - attacker.y) === 1) {
      atk += 1; notes.push('banner +1');
    }
  }
  return { atk, notes };
}

// The forecast shown before an attack is confirmed: hit chance, damage,
// whether the target falls, and the counterattack coming back.
export function forecastAttack(attacker, defender, units, movedTiles) {
  const defTerrain = terrainAt(defender.x, defender.y);
  const { atk, notes } = effectiveAttack(attacker, units, movedTiles);
  const cover = attacker.cls === 'hexer' ? 0 : defTerrain.cover;
  const hit = Math.max(30, 88 - cover);
  const dmg = Math.max(1, atk - defender.def - defTerrain.def);
  const lethal = dmg >= defender.hp;
  let counter = null;
  if (!lethal) {
    const d = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y);
    let defMax = defender.maxRange;
    if (terrainAt(defender.x, defender.y).name === 'High ground' && defender.maxRange >= 2) defMax += 1;
    if (d >= defender.minRange && d <= defMax) {
      const atkTerrain = terrainAt(attacker.x, attacker.y);
      const cCover = defender.cls === 'hexer' ? 0 : atkTerrain.cover;
      const cDmg = Math.max(1, Math.floor((defender.atk - attacker.def - atkTerrain.def) / 2));
      counter = { hit: Math.max(30, 88 - cCover), dmg: cDmg, lethal: cDmg >= attacker.hp };
    }
  }
  return {
    hit, dmg, lethal, counter, notes,
    coverNote: cover > 0 ? `forest cover -${cover}%` : '',
    terrainName: defTerrain.name,
  };
}

// Resolve one strike: roll to hit, apply damage, and explain the outcome in
// words the floating text can show ("Missed — forest cover!").
export function resolveStrike(attacker, defender, units, movedTiles, rng) {
  const f = forecastAttack(attacker, defender, units, movedTiles);
  const roll = Math.floor(rng() * 100);
  if (roll >= f.hit) {
    const why = f.coverNote ? 'Missed — forest cover!' : 'Missed!';
    return { hit: false, dmg: 0, killed: false, text: why, forecast: f };
  }
  defender.hp = Math.max(0, defender.hp - f.dmg);
  const killed = defender.hp <= 0;
  if (killed) defender.alive = false;
  return { hit: true, dmg: f.dmg, killed, text: killed ? 'Defeated!' : `-${f.dmg}`, forecast: f };
}

// Floating combat text: rises, fades, and is drawn by render.js.
export function spawnFloat(floats, x, y, text, color) {
  floats.push({ x, y, text, color, t: 0 });
}

export function tickFloats(floats, dt) {
  for (const f of floats) f.t += dt;
  return floats.filter((f) => f.t < 1.4);
}
