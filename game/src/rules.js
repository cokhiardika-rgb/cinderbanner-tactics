// Cinderbanner — the rules engine: terrain lookup, Dijkstra movement with
// paths, attack-range bands with line of sight, combat forecasts and
// resolution, abilities, healing and win/lose checks. No drawing here.

import {
  COLS, ROWS, TERRAIN, BASE_HIT, RANGED_HIT, COUNTER_SCALE,
  HEAL_RANGE, HEAL_POWER,
} from './config.js';
import { addLog, livingUnits, unitAt } from './state.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function terrainAt(battle, x, y) {
  return TERRAIN[battle.mission.rows[y][x]];
}
export function terrainCharAt(battle, x, y) {
  return battle.mission.rows[y][x];
}

// Dijkstra over terrain costs. Enemies block passage entirely; allies may be
// passed through but not stopped on. Returns Map key -> {x,y,cost,path}.
export function computeReachable(battle, unit, bonusMov = 0, budgetOverride = null) {
  const budget = budgetOverride !== null ? budgetOverride : unit.mov + bonusMov;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(battle, nx, ny).cost;
      if (!isFinite(step)) continue;
      const occupant = unitAt(battle, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, [nx, ny]] };
      best.set(key(nx, ny), node);
      frontier.push(node);
    }
  }
  // Cannot end a move on an occupied tile (own start tile excepted).
  for (const [k, node] of [...best]) {
    const occupant = unitAt(battle, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// Effective attack band from a tile (high ground stretches the far edge).
export function rangeBand(battle, unit, x = unit.x, y = unit.y) {
  const bonus = terrainAt(battle, x, y).rangeBonus;
  return { min: unit.rngMin, max: unit.rngMax + bonus };
}

// Ranged shots need a clear line: ruined walls block. Bresenham walk.
export function hasLineOfSight(battle, ax, ay, bx, by) {
  if (manhattan(ax, ay, bx, by) <= 1) return true;
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x === bx && y === by) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if ((x !== bx || y !== by) && terrainCharAt(battle, x, y) === '#') return false;
  }
  return true;
}

export function canAttackFrom(battle, attacker, ax, ay, defender) {
  const band = rangeBand(battle, attacker, ax, ay);
  const dist = manhattan(ax, ay, defender.x, defender.y);
  return dist >= band.min && dist <= band.max &&
    hasLineOfSight(battle, ax, ay, defender.x, defender.y);
}

// Every tile the unit could strike from its current position (red overlay).
export function attackTilesFrom(battle, unit, x = unit.x, y = unit.y) {
  const band = rangeBand(battle, unit, x, y);
  const tiles = new Set();
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const dist = manhattan(x, y, tx, ty);
      if (dist >= band.min && dist <= band.max &&
          hasLineOfSight(battle, x, y, tx, ty)) tiles.add(key(tx, ty));
    }
  }
  return tiles;
}

// Enemies the unit can hit right now, from where it stands.
export function targetsInRange(battle, unit) {
  return livingUnits(battle, unit.side === 'player' ? 'enemy' : 'player')
    .filter((foe) => canAttackFrom(battle, unit, unit.x, unit.y, foe));
}

// Flanking: each ally of the attacker beside the defender adds +5 to hit.
function flankBonus(battle, attacker, defender) {
  let allies = 0;
  for (const u of livingUnits(battle, attacker.side)) {
    if (u.id !== attacker.id &&
        manhattan(u.x, u.y, defender.x, defender.y) === 1) allies++;
  }
  return Math.min(10, allies * 5);
}

export function forecastDamage(battle, attacker, defender, scale = 1) {
  const ground = terrainAt(battle, defender.x, defender.y);
  const soaked = attacker.magic ? 0 : defender.def + defender.buffDef + ground.def;
  const highBonus = terrainAt(battle, attacker.x, attacker.y).rangeBonus > 0 ? 1 : 0;
  return Math.max(1, Math.round((attacker.dmg + highBonus - soaked) * scale));
}

export function forecastHit(battle, attacker, defender) {
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  let hit = dist <= 1 ? BASE_HIT : RANGED_HIT;
  hit -= terrainAt(battle, defender.x, defender.y).evade;
  hit += flankBonus(battle, attacker, defender);
  if (attacker.boss && attacker.hp <= attacker.maxHp / 2) hit += 5;
  return Math.max(55, Math.min(100, hit));
}

// Full forecast for the panel: strike, likely counter, kill flags.
export function combatForecast(battle, attacker, defender) {
  const dmg = forecastDamage(battle, attacker, defender);
  const hit = forecastHit(battle, attacker, defender);
  const kills = dmg >= defender.hp;
  let counter = null;
  if (!kills && canAttackFrom(battle, defender, defender.x, defender.y, attacker)) {
    counter = {
      dmg: forecastDamage(battle, defender, attacker, COUNTER_SCALE),
      hit: forecastHit(battle, defender, attacker),
    };
    counter.kills = counter.dmg >= attacker.hp;
  }
  return { dmg, hit, kills, counter, flank: flankBonus(battle, attacker, defender) };
}

function applyDamage(game, source, target, amount, label) {
  const battle = game.battle;
  target.hp -= amount;
  target.flash = 1;
  battle.floaters.push({
    x: target.x, y: target.y, text: '-' + amount,
    color: target.side === 'player' ? '#ff8a7a' : '#ffd76a', born: game.time,
  });
  if (source && source.side === 'player') battle.stats.dmgDealt += amount;
  if (target.side === 'player') battle.stats.dmgTaken += amount;
  addLog(game, `${label} hits ${target.name} for ${amount}.`);
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    target.fade = 0.999;
    battle.floaters.push({
      x: target.x, y: target.y, text: 'FALLEN', color: '#ffffff', born: game.time,
    });
    if (target.side === 'enemy') battle.stats.kills++;
    else battle.stats.unitsLost++;
    addLog(game, `${target.name} has fallen.`);
  }
}

// Resolve one attack plus the defender's counter. Returns an event list the
// caller animates/logs; randomness comes from the seeded game RNG.
export function resolveAttack(game, attacker, defender) {
  const battle = game.battle;
  const events = [];
  const fc = combatForecast(battle, attacker, defender);
  if (game.rng() * 100 < fc.hit) {
    applyDamage(game, attacker, defender, fc.dmg, attacker.name);
    events.push({ type: 'hit', from: attacker, to: defender, dmg: fc.dmg });
  } else {
    battle.floaters.push({
      x: defender.x, y: defender.y, text: 'MISS', color: '#cfd8ff', born: game.time,
    });
    addLog(game, `${attacker.name} misses ${defender.name} ` +
      `(${terrainAt(battle, defender.x, defender.y).name} cover).`);
    events.push({ type: 'miss', from: attacker, to: defender });
  }
  if (defender.alive && fc.counter) {
    if (game.rng() * 100 < fc.counter.hit) {
      applyDamage(game, defender, attacker, fc.counter.dmg, defender.name + ' counters,');
      events.push({ type: 'counter', from: defender, to: attacker, dmg: fc.counter.dmg });
    } else {
      battle.floaters.push({
        x: attacker.x, y: attacker.y, text: 'MISS', color: '#cfd8ff', born: game.time,
      });
      addLog(game, `${defender.name}'s counter misses ${attacker.name}.`);
      events.push({ type: 'counter-miss', from: defender, to: attacker });
    }
  }
  return events;
}

export function healUnit(game, healer, target, amount) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  game.battle.stats.heals += healed;
  game.battle.floaters.push({
    x: target.x, y: target.y, text: '+' + healed, color: '#8dff9a', born: game.time,
  });
  addLog(game, `${healer.name} mends ${target.name} for ${healed}.`);
  return healed;
}

export function healTargets(battle, cleric) {
  return livingUnits(battle, 'player').filter((ally) =>
    ally.id !== cleric.id && ally.hp < ally.maxHp &&
    manhattan(cleric.x, cleric.y, ally.x, ally.y) <= HEAL_RANGE);
}

export { HEAL_POWER };

// Ability resolution. kind decides targeting; caller validates the tile.
// Returns true when the ability fired (unit's turn is spent).
export function resolveAbility(game, unit, targetTile) {
  const battle = game.battle;
  const ability = unit.ability;
  if (!ability || unit.cd > 0) return false;
  if (ability.kind === 'self') {
    unit.buffDef = ability.power;
    unit.taunting = true;
    battle.floaters.push({ x: unit.x, y: unit.y, text: 'SHIELDWALL',
      color: '#9ad1ff', born: game.time });
    addLog(game, `${unit.name} raises a Shieldwall (+${ability.power} DEF, taunting).`);
  } else if (ability.kind === 'radiance') {
    for (const ally of livingUnits(battle, 'player')) {
      if (ally.hp < ally.maxHp) healUnit(game, unit, ally, ability.power);
    }
    addLog(game, `${unit.name} calls the First Light over the company.`);
  } else if (ability.kind === 'volley' || ability.kind === 'storm') {
    const cx = targetTile.x, cy = targetTile.y;
    const cells = ability.kind === 'storm'
      ? [[cx, cy], [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]
      : [[cx, cy], [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
    let struck = 0;
    for (const [x, y] of cells) {
      if (!inBounds(x, y)) continue;
      const victim = unitAt(battle, x, y);
      if (victim && victim.side === 'enemy') {
        const amount = ability.kind === 'volley' && !(x === cx && y === cy)
          ? Math.ceil(ability.power / 2) : ability.power;
        applyDamage(game, unit, victim, amount, `${unit.name}'s ${ability.name}`);
        struck++;
      }
    }
    if (!struck) return false;
  } else {
    return false; // 'dash' is handled by movement, not here
  }
  unit.cd = ability.cd;
  return true;
}

// Tiles an aimed ability may be centred on (volley/storm targeting mode).
export function abilityTiles(battle, unit) {
  const tiles = new Set();
  const maxRange = unit.cls === 'mage' ? 3 : unit.rngMax +
    terrainAt(battle, unit.x, unit.y).rangeBonus;
  const minRange = unit.cls === 'mage' ? 1 : unit.rngMin;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const dist = manhattan(unit.x, unit.y, x, y);
      if (dist >= minRange && dist <= maxRange &&
          hasLineOfSight(battle, unit.x, unit.y, x, y)) tiles.add(key(x, y));
    }
  }
  return tiles;
}

// Start-of-phase upkeep: terrain healing, cooldowns, buff expiry.
export function phaseUpkeep(game, side) {
  const battle = game.battle;
  for (const unit of livingUnits(battle, side)) {
    unit.acted = false;
    unit.moved = false;
    if (unit.cd > 0) unit.cd--;
    unit.buffDef = 0;
    unit.taunting = false;
    const heal = terrainAt(battle, unit.x, unit.y).heal;
    if (heal > 0 && unit.hp < unit.maxHp) {
      const amount = Math.min(heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      battle.floaters.push({ x: unit.x, y: unit.y, text: '+' + amount,
        color: '#8dff9a', born: game.time });
    }
  }
}

// Win/lose after any death or at round end. Sets battle.result.
export function checkBattleEnd(game) {
  const battle = game.battle;
  if (battle.result) return battle.result;
  const players = livingUnits(battle, 'player');
  const enemies = livingUnits(battle, 'enemy');
  if (players.length === 0) {
    battle.result = 'defeat';
    battle.resultReason = 'The company has fallen.';
  } else if (battle.mission.goal === 'boss' &&
             !enemies.some((u) => u.boss)) {
    battle.result = 'victory';
    battle.resultReason = 'The Ashlord\'s crown goes dark.';
  } else if (battle.mission.goal === 'rout' && enemies.length === 0) {
    battle.result = 'victory';
    battle.resultReason = 'The field is yours.';
  } else if (battle.round > battle.mission.roundLimit) {
    battle.result = 'defeat';
    battle.resultReason = 'Night falls and the ash closes in.';
  }
  if (battle.result) battle.phase = 'over';
  return battle.result;
}
