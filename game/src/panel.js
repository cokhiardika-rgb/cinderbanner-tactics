// Cinderbanner — interface chrome: top bar, side panel (turn order strip,
// unit card, combat forecast, action buttons, battle log), plus the title,
// help and end-of-battle screens. Buttons register hit-rects on
// game.buttons each frame; input.js dispatches their action strings.

import {
  DIFFICULTIES, HEAL_POWER, PANEL_W, PANEL_X, TERRAIN, VIEW_H, VIEW_W,
} from './config.js';
import { MISSIONS } from './maps.js';
import { drawGlyph, label, roundRect } from './render.js';
import { combatForecast, terrainAt } from './rules.js';
import { livingUnits, turnOrder, unitAt, unitById } from './state.js';

const INK = '#e9e4d4';
const DIM = '#9aa5b8';
const GOLD = '#ffd76a';

export function drawButton(ctx, game, x, y, w, h, text, action, opts = {}) {
  const enabled = opts.enabled !== false;
  const hover = game.mouse && game.mouse.x >= x && game.mouse.x <= x + w &&
    game.mouse.y >= y && game.mouse.y <= y + h;
  ctx.fillStyle = !enabled ? '#232a3a'
    : opts.primary ? (hover ? '#c9542e' : '#a8431f')
    : hover ? '#33415e' : '#26314a';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ff9a5c' : '#46587a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 0.5, opts.size || 14,
    enabled ? (opts.primary ? '#fff3e2' : INK) : '#5d687e', 'center', '700');
  if (enabled) game.buttons.push({ x, y, w, h, action });
}

function panelBox(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(24,31,47,0.92)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#3d4a63';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  if (title) label(ctx, title, x + 12, y + 14, 11, GOLD, 'left', '800');
}

export function drawTopBar(ctx, game) {
  const battle = game.battle;
  ctx.fillStyle = 'rgba(16,21,33,0.95)';
  ctx.fillRect(0, 0, VIEW_W, 46);
  ctx.fillStyle = '#c9542e';
  ctx.fillRect(0, 46, VIEW_W, 2);
  label(ctx, '🔥 CINDERBANNER', 14, 24, 19, '#ffb03a', 'left', '800');
  if (battle) {
    label(ctx, battle.mission.name, 218, 24, 15, INK, 'left', '700');
    const foes = livingUnits(battle, 'enemy').length;
    label(ctx, `Round ${battle.round}/${battle.mission.roundLimit}`,
      512, 24, 14, DIM, 'left', '700');
    const phaseText = battle.phase === 'player' ? '● YOUR TURN'
      : battle.phase === 'enemy' ? '● ENEMY TURN' : '● BATTLE OVER';
    label(ctx, phaseText, 622, 24, 14,
      battle.phase === 'enemy' ? '#ff8a7a' : '#7cc4ff', 'left', '800');
    label(ctx, `Ash-born left: ${foes}`, 762, 24, 14, DIM, 'left', '700');
    label(ctx, DIFFICULTIES[game.difficultyIdx].name, 920, 24, 13, GOLD, 'left', '600');
  }
  drawButton(ctx, game, VIEW_W - 196, 8, 58, 30, game.muted ? '🔇' : '🔊', 'mute', { size: 14 });
  drawButton(ctx, game, VIEW_W - 130, 8, 58, 30, '? Help', 'help', { size: 13 });
  drawButton(ctx, game, VIEW_W - 64, 8, 52, 30, '↺', 'restart', { size: 16 });
}

function drawTurnOrder(ctx, game, x, y, w) {
  const battle = game.battle;
  panelBox(ctx, x, y, w, 66, 'TURN ORDER — company, then ash-born');
  const order = turnOrder(battle);
  const step = Math.min(28, (w - 20) / Math.max(1, order.length));
  order.forEach((unit, i) => {
    const cx = x + 16 + i * step + step / 2 - 2;
    const cy = y + 42;
    if (i > 0 && unit.side === 'enemy' && order[i - 1].side === 'player') {
      ctx.strokeStyle = '#5a6a88';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - step / 2 - 1, y + 26);
      ctx.lineTo(cx - step / 2 - 1, y + 58);
      ctx.stroke();
    }
    const acted = unit.acted && battle.phase === unit.side;
    ctx.fillStyle = unit.side === 'player' ? '#1d4e79' : '#5e241d';
    ctx.beginPath(); ctx.arc(cx, cy, 11, 0, 7); ctx.fill();
    ctx.lineWidth = battle.selectedId === unit.id ? 2.6 : 1.6;
    ctx.strokeStyle = battle.selectedId === unit.id ? '#ffffff'
      : acted ? '#6b7688' : unit.side === 'player' ? '#57b6ff' : '#ff6a55';
    ctx.stroke();
    ctx.save();
    if (acted) ctx.globalAlpha = 0.45;
    drawGlyph(ctx, unit.glyph, cx, cy, 0.58,
      unit.side === 'player' ? '#eaf6ff' : '#ffe9dd');
    ctx.restore();
    if (acted) label(ctx, '✓', cx + 8, cy - 8, 10, '#aeb8c8', 'center', '800');
    // mini HP tick
    const frac = unit.hp / unit.maxHp;
    ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#ffb03a' : '#ff5a4e';
    ctx.fillRect(cx - 9, cy + 12, 18 * frac, 3);
  });
}

function statCell(ctx, x, y, name, value) {
  label(ctx, name, x, y, 10, DIM, 'left', '700');
  label(ctx, value, x, y + 15, 15, INK, 'left', '800');
}

function drawUnitCard(ctx, game, x, y, w) {
  const battle = game.battle;
  panelBox(ctx, x, y, w, 122, null);
  const selected = battle.selectedId ? unitById(battle, battle.selectedId) : null;
  const inspected = selected ||
    unitAt(battle, battle.cursor.x, battle.cursor.y);
  if (!inspected) {
    const terrain = terrainAt(battle, battle.cursor.x, battle.cursor.y);
    label(ctx, terrain.name, x + 14, y + 22, 17, INK, 'left', '800');
    wrapText(ctx, terrain.blurb, x + 14, y + 46, w - 28, 14, DIM, 18);
    label(ctx, battle.phase === 'enemy'
      ? 'The ash-born are moving — their ranges resolve in speed order.'
      : 'Select a hero (click or Tab) to see move + attack range.',
      x + 14, y + 100, 13, GOLD, 'left', '600');
    return;
  }
  const u = inspected;
  // portrait
  ctx.fillStyle = u.side === 'player' ? '#1d4e79' : '#5e241d';
  ctx.beginPath(); ctx.arc(x + 38, y + 40, 26, 0, 7); ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = u.side === 'player' ? '#57b6ff' : '#ff6a55';
  ctx.stroke();
  drawGlyph(ctx, u.glyph, x + 38, y + 40, 1.25,
    u.side === 'player' ? '#eaf6ff' : '#ffe9dd');
  label(ctx, u.name, x + 76, y + 24, 18, INK, 'left', '800');
  label(ctx, u.title + (u.boss ? '  ★ BOSS' : ''), x + 76, y + 43, 13,
    u.side === 'player' ? '#7cc4ff' : '#ff9a8a', 'left', '700');
  // HP bar
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = '#141a26';
  roundRect(ctx, x + 76, y + 54, 190, 13, 6); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#ffb03a' : '#ff5a4e';
  if (frac > 0) {
    roundRect(ctx, x + 77, y + 55, 188 * frac, 11, 5); ctx.fill();
  }
  label(ctx, `HP ${u.hp}/${u.maxHp}`, x + 171, y + 61, 11, '#0e1420', 'center', '800');
  const terrain = terrainAt(battle, u.x, u.y);
  label(ctx, `on ${terrain.name}`, x + 276, y + 61, 12, DIM, 'left', '600');
  const statsY = y + 84;
  statCell(ctx, x + 16, statsY, 'MOVE', String(u.mov));
  statCell(ctx, x + 76, statsY, 'RANGE', u.rngMin === u.rngMax
    ? String(u.rngMin) : `${u.rngMin}-${u.rngMax}`);
  statCell(ctx, x + 146, statsY, u.magic ? 'MAGIC' : 'DAMAGE', String(u.dmg));
  statCell(ctx, x + 226, statsY, 'DEF', String(u.def + u.buffDef));
  statCell(ctx, x + 286, statsY, 'SPEED', String(u.spd));
  if (u.ability) {
    const ready = u.cd === 0;
    label(ctx, `✦ ${u.ability.name}${ready ? ' — ready' : ` — ${u.cd} rounds`}`,
      x + w - 12, y + 24, 12, ready ? GOLD : DIM, 'right', '700');
  }
}

function wrapText(ctx, text, x, y, maxW, size, color, lineH) {
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      label(ctx, line, x, cy, size, color, 'left', '600');
      line = word; cy += lineH;
    } else line = trial;
  }
  if (line) label(ctx, line, x, cy, size, color, 'left', '600');
  return cy;
}

function drawForecastAndActions(ctx, game, x, y, w) {
  const battle = game.battle;
  panelBox(ctx, x, y, w, 104, null);
  const selected = battle.selectedId ? unitById(battle, battle.selectedId) : null;
  if (battle.forecast && selected) {
    const foe = unitById(battle, battle.forecast.defenderId);
    const fc = combatForecast(battle, selected, foe);
    label(ctx, '⚔ COMBAT FORECAST', x + 14, y + 16, 12, GOLD, 'left', '800');
    label(ctx, `${selected.name} → ${foe.name}`, x + 14, y + 38, 15, INK, 'left', '800');
    label(ctx, `${fc.dmg} dmg · ${fc.hit}% hit${fc.flank ? ` · flank +${fc.flank}%` : ''}` +
      (fc.kills ? ' · ☠ LETHAL' : ` · foe left at ${foe.hp - fc.dmg} HP`),
      x + 14, y + 58, 14, fc.kills ? '#8dff9a' : INK, 'left', '700');
    label(ctx, fc.counter
      ? `Counter: ${fc.counter.dmg} dmg · ${fc.counter.hit}% hit` +
        (fc.counter.kills ? ' · ☠ would fell you!' : '')
      : 'No counterattack possible.',
      x + 14, y + 76, 13, fc.counter && fc.counter.kills ? '#ff8a7a' : DIM,
      'left', '600');
    drawButton(ctx, game, x + w - 196, y + 62, 88, 32, '⚔ Strike', 'confirm-attack',
      { primary: true, size: 14 });
    drawButton(ctx, game, x + w - 100, y + 62, 88, 32, 'Back', 'cancel', { size: 14 });
    return;
  }
  if (battle.mode === 'ability' && selected) {
    label(ctx, `✦ ${selected.ability.name}`, x + 14, y + 16, 13, GOLD, 'left', '800');
    wrapText(ctx, selected.ability.blurb + ' Pick a glowing tile.',
      x + 14, y + 38, w - 130, 13, INK, 17);
    drawButton(ctx, game, x + w - 100, y + 34, 88, 34, 'Back', 'cancel', { size: 14 });
    return;
  }
  if (battle.mode === 'heal' && selected) {
    label(ctx, '✚ Mend — choose a wounded ally', x + 14, y + 16, 13, GOLD, 'left', '800');
    label(ctx, `Restores ${HEAL_POWER} HP within range 2.`,
      x + 14, y + 40, 13, INK, 'left', '600');
    drawButton(ctx, game, x + w - 100, y + 34, 88, 34, 'Back', 'cancel', { size: 14 });
    return;
  }
  // Action buttons for the selected hero (or End Turn alone).
  const canAct = battle.phase === 'player' && selected && !selected.acted &&
    !battle.anim;
  const bw = (w - 36) / 3;
  const abilityReady = canAct && selected.ability && selected.cd === 0;
  drawButton(ctx, game, x + 12, y + 12, bw, 36,
    selected && selected.ability ? `✦ ${selected.ability.name}` : '✦ Ability',
    'ability', { enabled: !!abilityReady, size: 13 });
  drawButton(ctx, game, x + 18 + bw, y + 12, bw, 36,
    selected && selected.cls === 'cleric' ? '✚ Mend' : '⏳ Wait',
    selected && selected.cls === 'cleric' ? 'heal' : 'wait',
    { enabled: !!canAct, size: 13 });
  drawButton(ctx, game, x + 24 + bw * 2, y + 12, bw, 36, '↩ Undo move',
    'undo', { enabled: !!battle.undo && battle.phase === 'player', size: 13 });
  const hint = battle.phase === 'enemy'
    ? 'The ash-born move… watch their ranges.'
    : selected
      ? (selected.moved
        ? 'Click a red-ringed foe to strike, or Wait. U undoes the move.'
        : 'Blue tiles: move. Red tiles: attack range. Click a foe in range.')
      : 'Click a hero, or press Tab. E ends your turn.';
  label(ctx, hint, x + 14, y + 64, 12.5, DIM, 'left', '600');
  drawButton(ctx, game, x + 12, y + 72, w - 24, 26,
    battle.phase === 'player' ? '▶ END TURN  (E)' : 'Enemy phase…',
    'end-turn', { primary: battle.phase === 'player',
      enabled: battle.phase === 'player' && !battle.anim, size: 14 });
}

function drawLog(ctx, game, x, y, w) {
  const battle = game.battle;
  panelBox(ctx, x, y, w, 74, 'BATTLE LOG');
  const lines = battle.log.slice(-3);
  lines.forEach((line, i) => {
    label(ctx, '• ' + line, x + 12, y + 32 + i * 16, 12.5,
      i === lines.length - 1 ? INK : DIM, 'left', '600');
  });
}

export function drawSidePanel(ctx, game) {
  const x = PANEL_X, w = PANEL_W;
  drawTurnOrder(ctx, game, x, 54, w);
  drawUnitCard(ctx, game, x, 128, w);
  drawForecastAndActions(ctx, game, x, 258, w);
  drawLog(ctx, game, x, 370, w);
  label(ctx, 'Arrows/WASD · Enter · Tab hero · E end turn · U undo · H help · M mute',
    x + 2, 460, 11, DIM, 'left', '600');
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(10,14,22,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  label(ctx, '🔥 CINDERBANNER', VIEW_W / 2, 58, 52, '#ffb03a', 'center', '800');
  label(ctx, 'A turn-based tactics tale of the Ashen Vale — five heroes, one lantern, a map that ends.',
    VIEW_W / 2, 96, 15, INK, 'center', '600');
  // mission cards
  MISSIONS.forEach((mission, i) => {
    const x = 150 + i * 340, y = 122, w = 320, h = 128;
    const chosen = game.missionIdx === i;
    ctx.fillStyle = chosen ? 'rgba(94,52,30,0.95)' : 'rgba(24,31,47,0.95)';
    roundRect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = chosen ? '#ffb03a' : '#3d4a63';
    ctx.lineWidth = chosen ? 2.6 : 1.4;
    ctx.stroke();
    label(ctx, mission.name, x + 16, y + 24, 16, chosen ? GOLD : INK, 'left', '800');
    label(ctx, `🎯 ${mission.objective} · ${mission.roundLimit} rounds`,
      x + 16, y + 46, 12.5, DIM, 'left', '700');
    wrapText(ctx, mission.intro, x + 16, y + 68, w - 32, 12.5, INK, 16);
    game.buttons.push({ x, y, w, h, action: 'mission:' + i });
  });
  // difficulty pills
  label(ctx, 'Difficulty', 150, 282, 13, DIM, 'left', '700');
  DIFFICULTIES.forEach((diff, i) => {
    const x = 240 + i * 150;
    drawButton(ctx, game, x, 266, 140, 32,
      (game.difficultyIdx === i ? '● ' : '') + diff.name, 'diff:' + i,
      { primary: game.difficultyIdx === i, size: 14 });
  });
  label(ctx, DIFFICULTIES[game.difficultyIdx].blurb, 700, 282, 13, DIM, 'left', '600');
  drawButton(ctx, game, VIEW_W / 2 - 150, 316, 300, 48, '⚔  BEGIN THE BATTLE',
    'start', { primary: true, size: 18 });
  label(ctx, 'How to play: click a hero — blue tiles are movement, red tiles attack range. ' +
    'Hover a foe for the damage forecast.',
    VIEW_W / 2, 392, 13.5, INK, 'center', '600');
  label(ctx, 'Forest and villages give cover, hills stretch range, walls block shots. ' +
    'Each hero acts once per round; then the ash-born answer.',
    VIEW_W / 2, 414, 13.5, INK, 'center', '600');
  label(ctx, 'Mouse + keyboard: arrows/WASD, Enter, Tab, E end turn, U undo move, H help, M mute.',
    VIEW_W / 2, 442, 12.5, DIM, 'center', '600');
}

export function drawHelp(ctx, game) {
  ctx.fillStyle = 'rgba(8,11,18,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 240, y = 56, w = 800, h = 372;
  panelBox(ctx, x, y, w, h, null);
  label(ctx, 'How to play Cinderbanner', x + 28, y + 34, 24, GOLD, 'left', '800');
  const lines = [
    'Goal: rout the ash-born (or fell the Ashlord) before the round limit. If the company falls, the Vale goes dark.',
    'Your phase: each hero may move once and act once — attack, use an ability, mend (Dawnkeeper), or Wait.',
    'Select a hero to see blue movement tiles (terrain costs apply) and red attack-range tiles. A path preview',
    'shows the route and its cost. Click a foe in range to see the forecast: damage, hit %, counterattack.',
    'U undoes a move before acting. E ends your turn; the ash-born then move and strike in speed order.',
    '',
    'Terrain:  Pinewood +2 DEF, -20% to be hit  ·  High Ground +1 DEF, +1 range  ·  Village +2 DEF, heals 4',
    'Watchtower +3 DEF, +1 range, heals 2  ·  River and Ruined Wall are impassable; walls block ranged shots.',
    'Flanking: allies beside your target add +5% to hit each. Magic ignores armor and cover.',
    '',
    'Company: Bram the Warden (Shieldwall taunt) · Sella the Lancer (Gale Dash) · Tovin the Archer (Ember Volley)',
    'Ilsa the Embermage (Cinderstorm) · Maren the Dawnkeeper (mend + First Light party heal).',
    '',
    'Keys: arrows/WASD cursor · Enter/Space confirm · Tab next hero · E end turn · U undo · Esc cancel · M mute.',
  ];
  lines.forEach((line, i) => {
    label(ctx, line, x + 28, y + 72 + i * 20, 13.5, INK, 'left', '600');
  });
  drawButton(ctx, game, x + w - 140, y + h - 52, 112, 36, 'Close (H)', 'help',
    { primary: true, size: 14 });
}

export function drawEndScreen(ctx, game) {
  const battle = game.battle;
  const victory = battle.result === 'victory';
  ctx.fillStyle = 'rgba(8,11,18,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 340, y = 62, w = 600, h = 356;
  panelBox(ctx, x, y, w, h, null);
  label(ctx, victory ? '🏆 VICTORY' : '🌑 DEFEAT', VIEW_W / 2, y + 48, 44,
    victory ? GOLD : '#ff8a7a', 'center', '800');
  label(ctx, battle.resultReason, VIEW_W / 2, y + 86, 16, INK, 'center', '600');
  label(ctx, battle.mission.name + ' · ' + DIFFICULTIES[game.difficultyIdx].name,
    VIEW_W / 2, y + 110, 13, DIM, 'center', '700');
  const s = battle.stats;
  const rows = [
    ['Rounds fought', `${battle.round} / ${battle.mission.roundLimit}`],
    ['Ash-born felled', String(s.kills)],
    ['Damage dealt', String(s.dmgDealt)],
    ['Damage taken', String(s.dmgTaken)],
    ['Heroes fallen', String(s.unitsLost)],
    ['Healing done', String(s.heals)],
    ['Heroes standing', `${livingUnits(battle, 'player').length} / 5`],
  ];
  rows.forEach(([name, value], i) => {
    const ry = y + 136 + i * 21;
    label(ctx, name, x + 150, ry, 14, DIM, 'left', '600');
    label(ctx, value, x + w - 150, ry, 15, INK, 'right', '800');
  });
  const lastMission = game.missionIdx >= MISSIONS.length - 1;
  if (victory && lastMission) {
    label(ctx, '✦ The Vale\'s lanterns are lit again. Campaign complete! ✦',
      VIEW_W / 2, y + h - 74, 15, GOLD, 'center', '800');
  }
  if (victory && !lastMission) {
    drawButton(ctx, game, x + 70, y + h - 58, 210, 40, '▶ Next mission',
      'next-mission', { primary: true, size: 15 });
  } else {
    drawButton(ctx, game, x + 70, y + h - 58, 210, 40, '↺ Retry mission',
      'retry', { primary: true, size: 15 });
  }
  drawButton(ctx, game, x + w - 280, y + h - 58, 210, 40, 'Title screen',
    'title', { size: 15 });
}

export { TERRAIN };
