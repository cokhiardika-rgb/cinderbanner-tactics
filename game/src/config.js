// Cinderbanner — configuration: board geometry, terrain rules, unit classes,
// abilities and difficulty scaling. Pure data; every other module reads this.

export const VIEW_W = 1280;
export const VIEW_H = 480;
export const COLS = 18;
export const ROWS = 9;
export const TILE = 46;
export const BOARD_X = 12;
export const BOARD_Y = 54;
export const PANEL_X = BOARD_X + COLS * TILE + 12; // 852
export const PANEL_W = VIEW_W - PANEL_X - 12; // 416

// Terrain keyed by the character used in maps.js rows.
// cost: movement points to enter (Infinity = impassable).
// def: damage soaked by a defender standing here. evade: hit-chance penalty
// for attackers shooting into it. rangeBonus: extra attack range from here.
// heal: HP restored at the start of the owner's phase.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, evade: 0, rangeBonus: 0, heal: 0,
         blurb: 'Open ground. No cover.' },
  '=': { name: 'Old Road', cost: 1, def: 0, evade: 0, rangeBonus: 0, heal: 0,
         blurb: 'Worn stones. Fast, exposed.' },
  'F': { name: 'Pinewood', cost: 2, def: 2, evade: 20, rangeBonus: 0, heal: 0,
         blurb: 'Cover: +2 DEF, attackers -20% to hit. Slow to cross.' },
  'H': { name: 'High Ground', cost: 2, def: 1, evade: 10, rangeBonus: 1, heal: 0,
         blurb: '+1 DEF, -10% to be hit, +1 attack range from the crest.' },
  '~': { name: 'River', cost: Infinity, def: 0, evade: 0, rangeBonus: 0, heal: 0,
         blurb: 'Too deep to ford. Find a bridge.' },
  'B': { name: 'Stone Bridge', cost: 1, def: 0, evade: 0, rangeBonus: 0, heal: 0,
         blurb: 'The only way across the water.' },
  '#': { name: 'Ruined Wall', cost: Infinity, def: 0, evade: 0, rangeBonus: 0, heal: 0,
         blurb: 'Blocks movement and ranged line of sight.' },
  'V': { name: 'Village', cost: 1, def: 2, evade: 10, rangeBonus: 0, heal: 4,
         blurb: 'Shelter: +2 DEF, -10% to be hit, heals 4 HP each round.' },
  'T': { name: 'Watchtower', cost: 2, def: 3, evade: 10, rangeBonus: 1, heal: 2,
         blurb: 'Fortified: +3 DEF, +1 range, heals 2 HP each round.' },
};

// Unit classes. rngMin/rngMax: Manhattan attack range band.
// ability: { name, cd (rounds), kind, power, range, blurb }
//   kinds: 'self' buff, 'dash' extra movement, 'volley' splash shot,
//          'storm' area blast, 'mend' single heal, 'radiance' party heal.
export const CLASSES = {
  warden: {
    title: 'Warden', glyph: 'sword', hp: 27, mov: 4, rngMin: 1, rngMax: 1,
    dmg: 9, def: 3, spd: 5, magic: false,
    ability: { name: 'Shieldwall', cd: 3, kind: 'self', power: 4,
      blurb: '+4 DEF and taunts nearby foes until your next turn.' },
    blurb: 'Banner-guard of the Vale. Holds the line.',
  },
  lancer: {
    title: 'Lancer', glyph: 'spear', hp: 22, mov: 6, rngMin: 1, rngMax: 1,
    dmg: 8, def: 1, spd: 9, magic: false,
    ability: { name: 'Gale Dash', cd: 3, kind: 'dash', power: 3,
      blurb: '+3 movement this turn. Strike, then slip away.' },
    blurb: 'Fastest hooves in the company. Flanks and finishes.',
  },
  archer: {
    title: 'Archer', glyph: 'bow', hp: 18, mov: 4, rngMin: 2, rngMax: 3,
    dmg: 8, def: 0, spd: 7, magic: false,
    ability: { name: 'Ember Volley', cd: 3, kind: 'volley', power: 5,
      blurb: 'Shot splashes: target and adjacent foes take 5.' },
    blurb: 'Longbow of ashwood. Deadly from a hillcrest.',
  },
  mage: {
    title: 'Embermage', glyph: 'flame', hp: 16, mov: 4, rngMin: 1, rngMax: 2,
    dmg: 11, def: 0, spd: 6, magic: true,
    ability: { name: 'Cinderstorm', cd: 4, kind: 'storm', power: 7,
      blurb: 'Blast a cross of tiles for 7, ignoring cover.' },
    blurb: 'Pyre-magic that melts armor and cover alike.',
  },
  cleric: {
    title: 'Dawnkeeper', glyph: 'lantern', hp: 19, mov: 4, rngMin: 1, rngMax: 1,
    dmg: 5, def: 1, spd: 6, magic: true,
    ability: { name: 'First Light', cd: 4, kind: 'radiance', power: 6,
      blurb: 'Heal every ally for 6 HP, wherever they stand.' },
    blurb: 'Carries the last lantern. Mends wounds at range 2.',
  },
  husk: {
    title: 'Ash Husk', glyph: 'claws', hp: 15, mov: 4, rngMin: 1, rngMax: 1,
    dmg: 6, def: 0, spd: 4, magic: false, ability: null,
    blurb: 'A cinder-filled shell that remembers hunger.',
  },
  shade: {
    title: 'Gloam Shade', glyph: 'hood', hp: 13, mov: 6, rngMin: 1, rngMax: 1,
    dmg: 7, def: 0, spd: 10, magic: false, ability: null,
    blurb: 'Drifts between pines. Strikes the wounded first.',
  },
  spitter: {
    title: 'Cinder Spitter', glyph: 'sac', hp: 14, mov: 4, rngMin: 2, rngMax: 3,
    dmg: 6, def: 0, spd: 5, magic: false, ability: null,
    blurb: 'Lobs molten slag from behind its kin.',
  },
  brute: {
    title: 'Slag Brute', glyph: 'horns', hp: 26, mov: 3, rngMin: 1, rngMax: 1,
    dmg: 10, def: 2, spd: 3, magic: false, ability: null,
    blurb: 'A walking kiln. Slow, and ruinous up close.',
  },
  ashlord: {
    title: 'The Ashlord', glyph: 'crown', hp: 36, mov: 4, rngMin: 1, rngMax: 2,
    dmg: 11, def: 2, spd: 8, magic: true, ability: null,
    blurb: 'He burned the Vale for its light. End him.',
  },
};

// The player's named company, in deployment order.
export const COMPANY = [
  { cls: 'warden', name: 'Bram' },
  { cls: 'lancer', name: 'Sella' },
  { cls: 'archer', name: 'Tovin' },
  { cls: 'mage', name: 'Ilsa' },
  { cls: 'cleric', name: 'Maren' },
];

export const DIFFICULTIES = [
  { id: 'story', name: 'Story', enemyHp: 0.85, enemyDmg: -1, blurb: 'A gentler ash.' },
  { id: 'normal', name: 'Normal', enemyHp: 1.0, enemyDmg: 0, blurb: 'The Vale as it is.' },
  { id: 'hard', name: 'Hard', enemyHp: 1.2, enemyDmg: 2, blurb: 'The ash bites back.' },
];

export const HEAL_RANGE = 2;   // Dawnkeeper mend reach
export const HEAL_POWER = 10;  // HP per mend
export const BASE_HIT = 90;    // melee hit chance before modifiers
export const RANGED_HIT = 85;  // ranged (range 2+) hit chance
export const COUNTER_SCALE = 0.7;
