// Cinderbanner — enemy AI. Each ash-born unit scores every tile it can
// reach against every hero it could strike from there: expected damage,
// kill bonuses, focus on the wounded, respect for counterattacks and
// taunting Wardens, and a preference for cover. With no shot available it
// advances along a distance field toward the nearest hero, ranged units
// keeping their distance band. The Ashlord holds his pyre until heroes
// close in, then hunts the weakest.

import { COLS, ROWS } from './config.js';
import { livingUnits } from './state.js';
import {
  canAttackFrom, combatForecast, computeReachable, manhattan, terrainAt,
} from './rules.js';

// Distance field (in movement cost) from every hero, ignoring units, so an
// enemy with no target still pathfinds around rivers and walls.
function heroDistanceField(battle) {
  const dist = new Map();
  const queue = [];
  for (const hero of livingUnits(battle, 'player')) {
    dist.set(hero.x + ',' + hero.y, 0);
    queue.push([hero.x, hero.y, 0]);
  }
  while (queue.length) {
    queue.sort((a, b) => a[2] - b[2]);
    const [x, y, d] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const cost = terrainAt(battle, nx, ny).cost;
      if (!isFinite(cost)) continue;
      const nd = d + cost;
      const k = nx + ',' + ny;
      if (dist.has(k) && dist.get(k) <= nd) continue;
      dist.set(k, nd);
      queue.push([nx, ny, nd]);
    }
  }
  return dist;
}

function scoreAttack(battle, enemy, tile, hero) {
  // Forecast as if standing on the candidate tile.
  const ghost = { ...enemy, x: tile.x, y: tile.y };
  const fc = combatForecast(battle, ghost, hero);
  let score = fc.dmg * (fc.hit / 100) * 2;
  if (fc.kills) score += 40;
  score += (1 - hero.hp / hero.maxHp) * 8; // finish the wounded
  if (hero.cls === 'cleric' || hero.cls === 'mage') score += 4; // hunt support
  if (fc.counter) score -= fc.counter.dmg * (fc.counter.hit / 100) * 1.4;
  if (fc.counter && fc.counter.kills) score -= 30;
  score += terrainAt(battle, tile.x, tile.y).def * 1.5; // prefer cover
  score -= tile.cost * 0.15; // slight preference for shorter moves
  return score;
}

// Plan one enemy activation: { path, targetId|null } — path includes the
// start tile; targetId null means advance (or hold) without attacking.
export function planEnemyTurn(battle, enemy) {
  const heroes = livingUnits(battle, 'player');
  if (!heroes.length) return { path: [[enemy.x, enemy.y]], targetId: null };
  const reachable = computeReachable(battle, enemy);
  const taunter = heroes.find((h) => h.taunting &&
    manhattan(enemy.x, enemy.y, h.x, h.y) <= 3);

  // The Ashlord guards his pyre until a hero comes within 6 tiles.
  const nearest = Math.min(...heroes.map((h) =>
    manhattan(enemy.x, enemy.y, h.x, h.y)));
  if (enemy.boss && nearest > 6 && battle.round < 4) {
    return { path: [[enemy.x, enemy.y]], targetId: null };
  }

  let best = null;
  for (const tile of reachable.values()) {
    for (const hero of heroes) {
      if (taunter && hero.id !== taunter.id) continue;
      if (!canAttackFrom(battle, enemy, tile.x, tile.y, hero)) continue;
      const score = scoreAttack(battle, enemy, tile, hero);
      if (!best || score > best.score) {
        best = { score, path: tile.path, targetId: hero.id };
      }
    }
  }
  if (best) return best;

  // No shot: advance toward the heroes. Ranged units stop at their band.
  const field = heroDistanceField(battle);
  let bestTile = null;
  for (const tile of reachable.values()) {
    const d = field.get(tile.x + ',' + tile.y);
    if (d === undefined) continue;
    let score = -d * 2 + terrainAt(battle, tile.x, tile.y).def;
    if (enemy.rngMin >= 2 && d < enemy.rngMin) score -= 12; // too close
    if (!bestTile || score > bestTile.score) {
      bestTile = { score, path: tile.path, targetId: null };
    }
  }
  return bestTile || { path: [[enemy.x, enemy.y]], targetId: null };
}

// Activation order for the enemy phase: fastest first, boss last.
export function enemyActivationOrder(battle) {
  return livingUnits(battle, 'enemy')
    .sort((a, b) => (a.boss - b.boss) || b.spd - a.spd || a.id - b.id);
}
