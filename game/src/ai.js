// ai.js — Captain Vex's warband brain. Each enemy scores every reachable
// tile by the best attack it enables, prefers finishing wounded targets,
// keeps ranged units at bow distance, and values forest cover and the fort.

import { movementRange, canHitFrom, terrainAt, manhattan } from './grid.js';
import { forecastAttack } from './ui.js';

// Score one candidate tile for an enemy unit: expected damage dealt (with a
// bonus for a kill), minus expected counter damage, plus terrain value.
function scoreTile(unit, tile, units) {
  const foes = units.filter((u) => u.alive && u.side !== unit.side);
  let best = -Infinity;
  let bestTarget = null;
  const moved = tile.cost;
  for (const foe of foes) {
    if (!canHitFrom(unit, tile.x, tile.y, foe)) continue;
    const ghost = { ...unit, x: tile.x, y: tile.y };
    const f = forecastAttack(ghost, foe, units, moved);
    let score = (f.hit / 100) * f.dmg * 10;
    if (f.lethal) score += 120; // finish the wounded
    score += (1 - foe.hp / foe.maxHp) * 25; // focus fire
    if (f.counter) score -= (f.counter.hit / 100) * f.counter.dmg * 6;
    if (f.counter && f.counter.lethal) score -= 80;
    if (score > best) { best = score; bestTarget = foe; }
  }
  const t = terrainAt(tile.x, tile.y);
  let terrainBonus = t.cover * 0.4 + t.def * 6;
  if (t.name === 'High ground' && unit.maxRange >= 2) terrainBonus += 14;
  // Ranged units dislike standing next to a healthy lancer.
  if (unit.minRange >= 2) {
    for (const foe of foes) {
      if (manhattan(tile.x, tile.y, foe.x, foe.y) === 1) terrainBonus -= 18;
    }
  }
  return { score: (best === -Infinity ? -50 : best) + terrainBonus, target: bestTarget };
}

// Choose the enemy's activation: the best (tile, target) pair it can reach,
// or an advance toward the nearest foe when no attack is on offer.
export function planEnemyTurn(unit, units) {
  const stops = movementRange(unit, units);
  let bestPlan = null;
  for (const tile of stops.values()) {
    const { score, target } = scoreTile(unit, tile, units);
    if (!bestPlan || score > bestPlan.score) {
      bestPlan = { tile, target, score };
    }
  }
  if (bestPlan && bestPlan.target) return bestPlan;
  // No attack reachable: advance to the reachable tile closest to a foe,
  // preferring cover on ties.
  const foes = units.filter((u) => u.alive && u.side !== unit.side);
  let advance = null;
  for (const tile of stops.values()) {
    let nearest = Infinity;
    for (const foe of foes) nearest = Math.min(nearest, manhattan(tile.x, tile.y, foe.x, foe.y));
    const t = terrainAt(tile.x, tile.y);
    const value = -nearest * 10 + t.cover * 0.3 + t.def * 4;
    if (!advance || value > advance.value) advance = { tile, value };
  }
  return { tile: advance.tile, target: null, score: 0 };
}
