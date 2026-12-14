// units.js — the two warbands of Emberfall Tactics. Four player classes with
// distinct silhouettes and combined abilities (charge, long shot, mend,
// ember splash) against Captain Vex's six-strong warband.

export const CLASSES = {
  lancer: {
    label: 'Lancer', hp: 22, atk: 8, def: 3, move: 5, minRange: 1, maxRange: 1,
    speed: 7, skill: 'Charge: +3 damage after moving 3+ tiles',
  },
  archer: {
    label: 'Archer', hp: 15, atk: 7, def: 1, move: 4, minRange: 2, maxRange: 3,
    speed: 8, skill: 'Long shot: +1 range on high ground',
  },
  medic: {
    label: 'Medic', hp: 16, atk: 4, def: 2, move: 4, minRange: 1, maxRange: 2,
    speed: 6, skill: 'Mend: heal an ally for 9 instead of attacking', heal: 9,
  },
  mage: {
    label: 'Mage', hp: 14, atk: 9, def: 0, move: 3, minRange: 1, maxRange: 2,
    speed: 5, skill: 'Ember splash: 3 damage to enemies beside the target', splash: 3,
  },
  brute: {
    label: 'Brute', hp: 24, atk: 8, def: 2, move: 3, minRange: 1, maxRange: 1,
    speed: 3, skill: 'Heavy club, slow feet',
  },
  skirmisher: {
    label: 'Skirmisher', hp: 14, atk: 6, def: 1, move: 5, minRange: 2, maxRange: 2,
    speed: 9, skill: 'Fast bow, keeps its distance',
  },
  hexer: {
    label: 'Hexer', hp: 13, atk: 8, def: 0, move: 3, minRange: 1, maxRange: 2,
    speed: 6, skill: 'Hex bolts ignore forest cover', hex: true,
  },
  captain: {
    label: 'Captain Vex', hp: 26, atk: 9, def: 3, move: 4, minRange: 1, maxRange: 1,
    speed: 6, skill: 'Warband banner: adjacent allies +1 attack', banner: true,
  },
};

let nextId = 1;

export function makeUnit(cls, side, x, y, name) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, side, x, y, name,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    minRange: c.minRange, maxRange: c.maxRange, speed: c.speed,
    alive: true, acted: false, movedTiles: 0,
    px: x, py: y, // render position (floats, for slide animation)
    flash: 0, lunge: 0, lungeDx: 0, lungeDy: 0,
  };
}

// The player's company of four, deployed on the west bank.
export function playerCompany() {
  return [
    makeUnit('lancer', 'player', 1, 3, 'Bram'),
    makeUnit('archer', 'player', 0, 5, 'Wren'),
    makeUnit('medic', 'player', 1, 5, 'Sella'),
    makeUnit('mage', 'player', 0, 2, 'Odo'),
  ];
}

// Captain Vex's warband holds the east bank, the fort and the high ground.
export function enemyWarband() {
  return [
    makeUnit('captain', 'enemy', 8, 3, 'Vex'),
    makeUnit('brute', 'enemy', 7, 4, 'Ghor'),
    makeUnit('brute', 'enemy', 9, 5, 'Mud'),
    makeUnit('skirmisher', 'enemy', 8, 1, 'Pike'),
    makeUnit('skirmisher', 'enemy', 9, 7, 'Snipe'),
    makeUnit('hexer', 'enemy', 7, 2, 'Morva'),
  ];
}

// Turn order: every living unit sorted by speed, fastest first; the player's
// unit wins a tie. Rebuilt each round so losses reshape the order.
export function buildTurnOrder(units) {
  return units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => (b.speed - a.speed) || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
}
