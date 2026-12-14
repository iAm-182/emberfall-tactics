// grid.js — the Emberfall battlefield: a 10x8 tile map with terrain that
// changes the plan. Owns map data, movement range (Dijkstra over terrain
// costs), attack range rings and line-of-sight-free distance helpers.

export const COLS = 10;
export const ROWS = 8;

// Terrain ids: '.' plain, 'F' forest (cover), 'H' high ground, 'W' water,
// 'B' bridge, 'T' fort (defense), 'R' rocks (impassable)
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, cover: 0, def: 0, pass: true },
  F: { name: 'Forest', cost: 2, cover: 25, def: 0, pass: true },
  H: { name: 'High ground', cost: 2, cover: 0, def: 1, pass: true },
  W: { name: 'River', cost: 99, cover: 0, def: 0, pass: false },
  B: { name: 'Bridge', cost: 1, cover: 0, def: 0, pass: true },
  T: { name: 'Fort', cost: 1, cover: 10, def: 2, pass: true },
  R: { name: 'Rocks', cost: 99, cover: 0, def: 0, pass: false },
};

// The Emberfall map: a river splits the field, one bridge crosses it, the
// fort guards the crossing, forest clusters flank the south, and high
// ground crowns the north-east where the warband makes its stand.
const MAP_ROWS = [
  '..F....HH.',
  '.FF..W.HH.',
  '....RW....',
  '..F.BW.F..',
  '.F..TW..F.',
  '....WW....',
  '.FF.WW.FF.',
  '....WW....',
];

export const MAP = MAP_ROWS.map((row) => row.split(''));

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function terrainAt(x, y) {
  return TERRAIN[MAP[y][x]];
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Dijkstra movement range for a unit: every tile it can reach within its
// move points, with the path cost and one shortest path to each tile.
// Occupied tiles block passage for enemies but allies may be passed through
// (never stopped on).
export function movementRange(unit, units) {
  const occupied = new Map();
  for (const u of units) {
    if (u.alive && u !== unit) occupied.set(u.x + ',' + u.y, u);
  }
  const best = new Map();
  const startKey = unit.x + ',' + unit.y;
  best.set(startKey, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    const curNode = best.get(cur.x + ',' + cur.y);
    if (cur.cost > curNode.cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(nx, ny);
      if (!t.pass) continue;
      const occ = occupied.get(nx + ',' + ny);
      if (occ && occ.side !== unit.side) continue; // cannot pass through enemies
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const key = nx + ',' + ny;
      const prev = best.get(key);
      if (!prev || cost < prev.cost) {
        best.set(key, { x: nx, y: ny, cost, path: [...curNode.path, { x: nx, y: ny }] });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Stopping tiles: reachable and not occupied by another unit.
  const stops = new Map();
  for (const [key, node] of best) {
    if (!occupied.has(key)) stops.set(key, node);
  }
  return stops;
}

// Attack range from a position: every tile whose Manhattan distance falls in
// [minRange, maxRange]. High ground stretches a ranged unit's reach by one.
export function attackRange(unit, fromX, fromY) {
  const tiles = [];
  let maxR = unit.maxRange;
  if (terrainAt(fromX, fromY).name === 'High ground' && unit.maxRange >= 2) maxR += 1;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= unit.minRange && d <= maxR) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canHitFrom(unit, fromX, fromY, target) {
  let maxR = unit.maxRange;
  if (terrainAt(fromX, fromY).name === 'High ground' && unit.maxRange >= 2) maxR += 1;
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= unit.minRange && d <= maxR;
}
