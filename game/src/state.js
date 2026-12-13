// Cinderbanner — game state: seeded randomness, unit construction and
// mission setup. The whole battle lives in one plain object so the AI,
// renderer and screenshot staging all read the same truth.

import { CLASSES, COMPANY, DIFFICULTIES } from './config.js';
import { MISSIONS } from './maps.js';

// Deterministic PRNG (mulberry32) so a seed always replays the same battle.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextId = 1;

export function makeUnit(side, cls, name, x, y, difficulty) {
  const base = CLASSES[cls];
  const unit = {
    id: nextId++, side, cls, name, x, y,
    title: base.title, glyph: base.glyph,
    maxHp: base.hp, hp: base.hp, mov: base.mov,
    rngMin: base.rngMin, rngMax: base.rngMax,
    dmg: base.dmg, def: base.def, spd: base.spd, magic: base.magic,
    ability: base.ability, blurb: base.blurb,
    acted: false, moved: false, cd: 0, buffDef: 0, taunting: false,
    alive: true, boss: cls === 'ashlord',
    drawX: x, drawY: y, flash: 0, fade: 1,
  };
  if (side === 'enemy' && difficulty) {
    unit.maxHp = Math.max(1, Math.round(base.hp * difficulty.enemyHp));
    unit.hp = unit.maxHp;
    unit.dmg = Math.max(1, base.dmg + difficulty.enemyDmg);
  }
  return unit;
}

export function newGame(seed) {
  return {
    screen: 'title', // title | battle | end
    helpOpen: false,
    seed: seed || 1,
    rng: makeRng(seed || 1),
    missionIdx: 0,
    difficultyIdx: 1,
    muted: false,
    time: 0,
    frozen: false, // screenshot staging pins animation time
    battle: null,
    campaign: { missionsWon: 0, totalRounds: 0, totalKills: 0, unitsLost: 0 },
  };
}

// Build a fresh battle for a mission: company deployed west, ash-born east.
export function startMission(game, missionIdx) {
  const mission = MISSIONS[missionIdx];
  const difficulty = DIFFICULTIES[game.difficultyIdx];
  game.missionIdx = missionIdx;
  game.rng = makeRng(game.seed + missionIdx * 7919);
  const units = [];
  COMPANY.forEach((member, i) => {
    const [x, y] = mission.deploy[i];
    units.push(makeUnit('player', member.cls, member.name, x, y, null));
  });
  for (const foe of mission.enemies) {
    units.push(makeUnit('enemy', foe.cls, CLASSES[foe.cls].title, foe.x, foe.y, difficulty));
  }
  game.battle = {
    mission,
    units,
    round: 1,
    phase: 'player', // player | enemy | over
    selectedId: null,
    mode: 'idle', // idle | moved | forecast | ability
    reachable: new Map(),
    attackTiles: new Set(),
    forecast: null, // { attackerId, defenderId, kind }
    cursor: { x: mission.deploy[0][0], y: mission.deploy[0][1] },
    hover: null,
    undo: null, // { unitId, fromX, fromY } after a move, before acting
    log: [`${mission.name}. ${mission.objective}.`],
    banner: null, // { text, sub, until }
    floaters: [], // damage numbers { x, y, text, color, born }
    projectiles: [],
    anim: null, // { kind:'move'|'lunge', unitId, path, t, dur, done }
    aiQueue: [],
    aiTimer: 0,
    timers: [],
    endAt: 0,
    result: null, // 'victory' | 'defeat'
    resultReason: '',
    stats: { dmgDealt: 0, dmgTaken: 0, kills: 0, unitsLost: 0, heals: 0 },
  };
  game.screen = 'battle';
  showBanner(game, 'YOUR TURN', mission.objective);
  return game.battle;
}

export function showBanner(game, text, sub) {
  if (!game.battle) return;
  game.battle.banner = { text, sub: sub || '', until: game.time + 1.6 };
}

export function addLog(game, line) {
  const log = game.battle.log;
  log.push(line);
  if (log.length > 40) log.splice(0, log.length - 40);
}

export function unitById(battle, id) {
  return battle.units.find((u) => u.id === id) || null;
}

export function livingUnits(battle, side) {
  return battle.units.filter((u) => u.alive && (!side || u.side === side));
}

export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Turn order strip: company by speed, then ash-born by speed — the order
// in which the two phases resolve, with acted units greyed by the panel.
export function turnOrder(battle) {
  const bySpeed = (a, b) => b.spd - a.spd || a.id - b.id;
  return [
    ...livingUnits(battle, 'player').sort(bySpeed),
    ...livingUnits(battle, 'enemy').sort(bySpeed),
  ];
}
