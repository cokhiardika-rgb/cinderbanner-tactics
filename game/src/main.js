// Cinderbanner — entry point and battle flow: selection, movement and
// attack animation, ability/heal targeting, phase transitions, the enemy
// phase sequencer, win/lose handling and the render loop. Rules live in
// rules.js, enemy planning in ai.js, drawing in render.js + panel.js.

import { COLS, ROWS, VIEW_H, VIEW_W } from './config.js';
import { enemyActivationOrder, planEnemyTurn } from './ai.js';
import { setMuted, sfx, unlockAudio } from './audio.js';
import { attachInput } from './input.js';
import {
  drawEndScreen, drawHelp, drawSidePanel, drawTitle, drawTopBar,
} from './panel.js';
import { drawBackdrop, drawBanner, drawBoard } from './render.js';
import {
  abilityTiles, attackTilesFrom, canAttackFrom, checkBattleEnd,
  computeReachable, healTargets, healUnit, key, phaseUpkeep,
  resolveAbility, resolveAttack, targetsInRange,
} from './rules.js';
import { stageShot } from './shots.js';
import {
  addLog, livingUnits, newGame, showBanner, startMission, unitAt, unitById,
} from './state.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const game = newGame(Number(params.get('seed')) || 11);
game.buttons = [];
game.mouse = null;
startMission(game, 0); // living backdrop behind the title screen
game.screen = 'title';
game.battle.banner = null;

function battle() { return game.battle; }
function selected() {
  return battle().selectedId ? unitById(battle(), battle().selectedId) : null;
}

// Recompute the blue movement set and red attack band for the selected hero.
function refreshRanges() {
  const b = battle();
  const unit = selected();
  if (!unit || unit.acted) {
    b.reachable = new Map();
    b.attackTiles = new Set();
    return;
  }
  b.attackTiles = attackTilesFrom(b, unit);
  if (b.mode === 'moved') {
    b.reachable = unit.dashBonus
      ? computeReachable(b, unit, 0, unit.dashBonus) : new Map();
  } else {
    b.reachable = computeReachable(b, unit, unit.dashBonus || 0);
  }
}

function selectUnit(unit) {
  const b = battle();
  b.selectedId = unit ? unit.id : null;
  b.mode = unit && unit.moved ? 'moved' : 'idle';
  b.forecast = null;
  if (unit) {
    b.cursor = { x: unit.x, y: unit.y };
    sfx.select();
  }
  refreshRanges();
}

function clearSelection() {
  const b = battle();
  b.selectedId = null;
  b.mode = 'idle';
  b.forecast = null;
  b.reachable = new Map();
  b.attackTiles = new Set();
}

function afterAction() {
  const result = checkBattleEnd(game);
  if (result) {
    battle().endAt = game.time + 1.1;
    if (result === 'victory') {
      sfx.victory();
      game.campaign.missionsWon++;
    } else sfx.defeat();
    game.campaign.totalRounds += battle().round;
    game.campaign.totalKills += battle().stats.kills;
    game.campaign.unitsLost += battle().stats.unitsLost;
  }
  return result;
}

function endActivation(unit) {
  unit.acted = true;
  unit.dashBonus = 0;
  battle().undo = null;
  clearSelection();
  if (afterAction()) return;
  const next = livingUnits(battle(), 'player').find((u) => !u.acted);
  if (next) selectUnit(next);
  else startEnemyPhase();
}

// Animate a unit along a tile path, then run done().
function animateMove(unit, path, done) {
  if (!path || path.length <= 1) { done(); return; }
  battle().anim = {
    kind: 'move', unitId: unit.id, path, seg: 0, t: 0, done,
  };
  sfx.move();
}

// Lunge (melee) or projectile (ranged) feedback, then resolve the blow.
function animateAttack(attacker, defender, done) {
  const dist = Math.abs(attacker.x - defender.x) +
    Math.abs(attacker.y - defender.y);
  if (dist <= 1) {
    battle().anim = {
      kind: 'lunge', unitId: attacker.id,
      tx: defender.x, ty: defender.y, t: 0, done,
    };
  } else {
    battle().projectiles.push({
      fromX: attacker.x, fromY: attacker.y,
      toX: defender.x, toY: defender.y,
      born: game.time, dur: 0.34,
      color: attacker.magic ? '#ff9a3c' : '#ffe9a8',
    });
    battle().timers.push({ at: game.time + 0.34, fn: done });
    if (attacker.magic) sfx.spell();
  }
}

function performAttack(attacker, defender, done) {
  animateAttack(attacker, defender, () => {
    const events = resolveAttack(game, attacker, defender);
    if (events.some((e) => e.type === 'hit' || e.type === 'counter')) sfx.hit();
    else sfx.miss();
    if (!defender.alive || !attacker.alive) sfx.death();
    done();
  });
}

function moveSelectedTo(node) {
  const b = battle();
  const unit = selected();
  if (!b.undo) b.undo = { unitId: unit.id, fromX: unit.x, fromY: unit.y };
  unit.x = node.x;
  unit.y = node.y;
  const wasDashMove = b.mode === 'moved';
  animateMove(unit, node.path, () => {
    unit.drawX = unit.x;
    unit.drawY = unit.y;
    unit.moved = true;
    if (wasDashMove) unit.dashBonus = 0;
    b.mode = 'moved';
    b.cursor = { x: unit.x, y: unit.y };
    refreshRanges();
    // Nothing to strike and no ability: still let the player choose Wait,
    // so the move can be undone — never auto-spend the activation.
  });
}

function startEnemyPhase() {
  const b = battle();
  clearSelection();
  b.undo = null;
  b.phase = 'enemy';
  phaseUpkeep(game, 'enemy');
  showBanner(game, 'ENEMY TURN', 'The ash-born answer…');
  sfx.enemyTurn();
  b.aiQueue = enemyActivationOrder(b).map((u) => u.id);
  b.aiTimer = game.time + 1.0;
}

function startPlayerPhase() {
  const b = battle();
  b.round++;
  if (afterAction()) return; // round-limit defeat
  b.phase = 'player';
  phaseUpkeep(game, 'player');
  showBanner(game, 'YOUR TURN', `Round ${b.round} — ${b.mission.objective}`);
  sfx.playerTurn();
  const first = livingUnits(b, 'player').find((u) => !u.acted);
  if (first) selectUnit(first);
}

function runEnemyActivation() {
  const b = battle();
  const id = b.aiQueue.shift();
  const enemy = unitById(b, id);
  if (!enemy || !enemy.alive || b.result) { b.aiTimer = game.time + 0.05; return; }
  const plan = planEnemyTurn(b, enemy);
  const dest = plan.path[plan.path.length - 1];
  enemy.x = dest[0];
  enemy.y = dest[1];
  animateMove(enemy, plan.path, () => {
    enemy.drawX = enemy.x;
    enemy.drawY = enemy.y;
    enemy.acted = true;
    const target = plan.targetId ? unitById(b, plan.targetId) : null;
    if (target && target.alive &&
        canAttackFrom(b, enemy, enemy.x, enemy.y, target)) {
      performAttack(enemy, target, () => {
        if (afterAction()) return;
        b.aiTimer = game.time + 0.42;
      });
    } else {
      if (plan.path.length > 1) addLog(game, `${enemy.name} advances.`);
      b.aiTimer = game.time + 0.3;
    }
  });
}

const actions = {
  unlockAudio() { unlockAudio(); },

  button(action) {
    const b = battle();
    if (action === 'mute') {
      game.muted = !game.muted;
      setMuted(game.muted);
      return;
    }
    if (action === 'help') { game.helpOpen = !game.helpOpen; return; }
    if (game.helpOpen) return;
    if (action.startsWith('mission:')) {
      game.missionIdx = Number(action.split(':')[1]);
      sfx.select();
      return;
    }
    if (action.startsWith('diff:')) {
      game.difficultyIdx = Number(action.split(':')[1]);
      sfx.select();
      return;
    }
    if (action === 'start') {
      startMission(game, game.missionIdx);
      selectUnit(livingUnits(battle(), 'player')[0]);
      sfx.confirm();
      return;
    }
    if (action === 'title') { game.screen = 'title'; return; }
    if (action === 'retry' || action === 'restart') {
      if (game.screen === 'title') return;
      startMission(game, game.missionIdx);
      selectUnit(livingUnits(battle(), 'player')[0]);
      return;
    }
    if (action === 'next-mission') {
      startMission(game, Math.min(2, game.missionIdx + 1));
      selectUnit(livingUnits(battle(), 'player')[0]);
      sfx.confirm();
      return;
    }
    if (game.screen !== 'battle' || b.phase !== 'player' || b.anim) return;
    const unit = selected();
    if (action === 'end-turn') {
      addLog(game, 'You end your turn.');
      startEnemyPhase();
    } else if (action === 'cancel') {
      actions.cancel();
    } else if (action === 'confirm-attack' && b.forecast && unit) {
      const foe = unitById(b, b.forecast.defenderId);
      b.forecast = null;
      b.mode = 'idle';
      performAttack(unit, foe, () => endActivation(unit));
    } else if (action === 'wait' && unit && !unit.acted) {
      addLog(game, `${unit.name} waits.`);
      endActivation(unit);
    } else if (action === 'undo' && b.undo) {
      const hero = unitById(b, b.undo.unitId);
      hero.x = b.undo.fromX;
      hero.y = b.undo.fromY;
      hero.drawX = hero.x;
      hero.drawY = hero.y;
      hero.moved = false;
      b.undo = null;
      selectUnit(hero);
      sfx.cancel();
    } else if (action === 'heal' && unit && unit.cls === 'cleric') {
      if (healTargets(b, unit).length) {
        b.mode = 'heal';
        sfx.select();
      } else addLog(game, 'No wounded ally within reach of Maren.');
    } else if (action === 'ability' && unit && unit.ability && unit.cd === 0) {
      const ability = unit.ability;
      if (ability.kind === 'dash') {
        unit.cd = ability.cd;
        unit.dashBonus = ability.power;
        addLog(game, `${unit.name} uses Gale Dash (+${ability.power} movement).`);
        if (unit.moved) b.mode = 'moved';
        refreshRanges();
        sfx.confirm();
      } else if (ability.kind === 'volley' || ability.kind === 'storm') {
        b.mode = 'ability';
        b.abilityTiles = abilityTiles(b, unit);
        sfx.select();
      } else if (resolveAbility(game, unit, null)) {
        sfx.heal();
        endActivation(unit);
      }
    }
  },

  tileClick(x, y) {
    const b = battle();
    if (game.screen !== 'battle' || game.helpOpen) return;
    if (b.phase !== 'player' || b.anim || b.result) return;
    b.cursor = { x, y };
    const unit = selected();
    const clicked = unitAt(b, x, y);

    if (b.forecast && unit) {
      if (clicked && clicked.id === b.forecast.defenderId) {
        actions.button('confirm-attack');
      } else {
        b.forecast = null;
        b.mode = unit.moved ? 'moved' : 'idle';
        sfx.cancel();
      }
      return;
    }
    if (b.mode === 'ability' && unit) {
      if (b.abilityTiles.has(key(x, y)) &&
          resolveAbility(game, unit, { x, y })) {
        sfx.spell();
        endActivation(unit);
      } else {
        addLog(game, `${unit.ability.name} needs an ash-born in the blast.`);
      }
      return;
    }
    if (b.mode === 'heal' && unit) {
      const ally = healTargets(b, unit).find((a) => a.x === x && a.y === y);
      if (ally) {
        healUnit(game, unit, ally, 10);
        sfx.heal();
        endActivation(unit);
      } else {
        b.mode = unit.moved ? 'moved' : 'idle';
        sfx.cancel();
      }
      return;
    }
    if (clicked && clicked.side === 'player' && !clicked.acted) {
      if (!unit || clicked.id !== unit.id) selectUnit(clicked);
      return;
    }
    if (!unit) return;
    if (clicked && clicked.side === 'enemy') {
      if (canAttackFrom(b, unit, unit.x, unit.y, clicked)) {
        b.forecast = { attackerId: unit.id, defenderId: clicked.id };
        b.mode = 'forecast';
        sfx.select();
      } else {
        addLog(game, `${clicked.name} is out of ${unit.name}'s range ` +
          `(${unit.rngMin}-${unit.rngMax}). Move closer or pick another foe.`);
      }
      return;
    }
    const node = b.reachable.get(key(x, y));
    if (node && (x !== unit.x || y !== unit.y)) {
      moveSelectedTo(node);
      return;
    }
    if (x === unit.x && y === unit.y && unit.moved) {
      addLog(game, `${unit.name} holds position.`);
      endActivation(unit);
      return;
    }
    clearSelection();
  },

  cursorMove(dx, dy) {
    const b = battle();
    if (game.screen !== 'battle') return;
    b.cursor.x = Math.max(0, Math.min(COLS - 1, b.cursor.x + dx));
    b.cursor.y = Math.max(0, Math.min(ROWS - 1, b.cursor.y + dy));
    b.hover = { ...b.cursor };
  },

  confirm() {
    if (game.screen === 'title') { actions.button('start'); return; }
    const b = battle();
    actions.tileClick(b.cursor.x, b.cursor.y);
  },

  cycleUnit(dir) {
    const b = battle();
    if (game.screen !== 'battle' || b.phase !== 'player' || b.anim) return;
    const ready = livingUnits(b, 'player').filter((u) => !u.acted);
    if (!ready.length) return;
    const current = selected();
    let idx = current ? ready.findIndex((u) => u.id === current.id) : -1;
    idx = (idx + dir + ready.length) % ready.length;
    selectUnit(ready[idx]);
  },

  cancel() {
    const b = battle();
    if (game.helpOpen) { game.helpOpen = false; return; }
    if (game.screen !== 'battle') return;
    if (b.forecast || b.mode === 'ability' || b.mode === 'heal') {
      const unit = selected();
      b.forecast = null;
      b.mode = unit && unit.moved ? 'moved' : 'idle';
      refreshRanges();
      sfx.cancel();
    } else if (b.undo) {
      actions.button('undo');
    } else {
      clearSelection();
    }
  },
};

battle().timers = [];
attachInput(game, canvas, actions);

// Screenshot staging (?shot=overview|forecast|enemy|victory) drives the
// real game into a deterministic state; normal play never passes shot=.
const shot = params.get('shot');
if (shot) stageShot(game, actions, selectUnit, shot);
if (!battle().timers) battle().timers = [];

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!game.frozen) {
    game.time += dt;
    update(dt);
  }
  draw();
  requestAnimationFrame(frame);
}

function update(dt) {
  const b = battle();
  if (!b.timers) b.timers = [];
  // timers (projectile impacts)
  for (let i = b.timers.length - 1; i >= 0; i--) {
    if (game.time >= b.timers[i].at) {
      const fn = b.timers[i].fn;
      b.timers.splice(i, 1);
      fn();
    }
  }
  // movement / lunge animation
  if (b.anim) {
    const anim = b.anim;
    const unit = unitById(b, anim.unitId);
    if (anim.kind === 'move') {
      anim.t += dt * 7; // tiles per second
      while (anim.t >= 1 && anim.seg < anim.path.length - 1) {
        anim.t -= 1;
        anim.seg++;
      }
      const from = anim.path[anim.seg];
      const to = anim.path[Math.min(anim.seg + 1, anim.path.length - 1)];
      unit.drawX = from[0] + (to[0] - from[0]) * Math.min(1, anim.t);
      unit.drawY = from[1] + (to[1] - from[1]) * Math.min(1, anim.t);
      if (anim.seg >= anim.path.length - 1) {
        const done = anim.done;
        b.anim = null;
        unit.drawX = unit.x;
        unit.drawY = unit.y;
        done();
      }
    } else if (anim.kind === 'lunge') {
      anim.t += dt / 0.32;
      const swing = Math.sin(Math.min(1, anim.t) * Math.PI) * 0.42;
      unit.drawX = unit.x + (anim.tx - unit.x) * swing;
      unit.drawY = unit.y + (anim.ty - unit.y) * swing;
      if (anim.t >= 1) {
        const done = anim.done;
        b.anim = null;
        unit.drawX = unit.x;
        unit.drawY = unit.y;
        done();
      }
    }
  }
  // enemy phase sequencer
  if (b.phase === 'enemy' && !b.anim && !b.result &&
      game.time >= (b.aiTimer || 0)) {
    if (b.aiQueue.length) runEnemyActivation();
    else startPlayerPhase();
  }
  // decay flashes and corpses, prune floaters/projectiles
  for (const unit of b.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 3);
    if (!unit.alive && unit.fade > 0) unit.fade = Math.max(0, unit.fade - dt * 0.8);
  }
  b.floaters = b.floaters.filter((f) => game.time - f.born < 1.3);
  b.projectiles = b.projectiles.filter((p) => game.time - p.born < p.dur + 0.05);
}

function draw() {
  game.buttons = [];
  drawBackdrop(ctx, game);
  if (battle()) {
    drawBoard(ctx, game);
    drawSidePanel(ctx, game);
    drawBanner(ctx, game);
  }
  drawTopBar(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  if (battle() && battle().result && game.screen === 'battle' &&
      game.time >= (battle().endAt || 0)) {
    drawEndScreen(ctx, game);
  }
  if (game.helpOpen) drawHelp(ctx, game);
}

requestAnimationFrame(frame);

// Exposed for headless verification scripts (read-only handle).
window.__cinderbanner = { game, actions, selectUnit };
