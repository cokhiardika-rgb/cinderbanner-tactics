// Cinderbanner — board rendering: dusk-lit terrain painted tile by tile,
// unit tokens with class silhouettes drawn in code, movement/attack range
// overlays that never hide the board, path preview, damage floaters and
// the phase banner. The side panel lives in panel.js.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';
import { key, terrainCharAt } from './rules.js';
import { unitById } from './state.js';

export const tilePx = (x) => BOARD_X + x * TILE;
export const tilePy = (y) => BOARD_Y + y * TILE;
export const centerX = (x) => tilePx(x) + TILE / 2;
export const centerY = (y) => tilePy(y) + TILE / 2;

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function label(ctx, text, x, y, size, color, align = 'left', weight = '600') {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Stable per-tile variation so meadows and pines don't look stamped.
function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const GRASS = ['#4a7c43', '#527f47', '#45753f', '#57854b'];
const ASH_GRASS = ['#5d6b45', '#64724a', '#57663f', '#6b7a4f'];

function drawTerrainTile(ctx, game, x, y) {
  const ch = terrainCharAt(game.battle, x, y);
  const px = tilePx(x), py = tilePy(y);
  const h1 = tileHash(x, y), h2 = tileHash(x, y, 7);
  const east = x / COLS; // the ash thickens toward the enemy side
  ctx.fillStyle = east > 0.55 && h2 > 0.4
    ? ASH_GRASS[Math.floor(h1 * 4)] : GRASS[Math.floor(h1 * 4)];
  ctx.fillRect(px, py, TILE, TILE);
  // scattered tufts / ash flecks
  ctx.fillStyle = east > 0.55 ? 'rgba(200,190,170,0.35)' : 'rgba(30,60,28,0.35)';
  for (let i = 0; i < 3; i++) {
    const gx = px + 6 + tileHash(x, y, i + 11) * (TILE - 12);
    const gy = py + 6 + tileHash(x, y, i + 23) * (TILE - 12);
    ctx.fillRect(gx, gy, 2, 4);
  }
  if (ch === '=') {
    ctx.fillStyle = '#b39b6d';
    ctx.fillRect(px, py + 9, TILE, TILE - 18);
    ctx.fillStyle = 'rgba(120,95,60,0.6)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + 4 + tileHash(x, y, i + 31) * 36,
        py + 13 + tileHash(x, y, i + 41) * 20, 5, 3);
    }
  } else if (ch === 'F') {
    drawPine(ctx, px + 14, py + 30, 1.0);
    drawPine(ctx, px + 31, py + 34, 0.8);
    drawPine(ctx, px + 23, py + 20, 0.65);
  } else if (ch === 'H') {
    ctx.fillStyle = '#8a7a52';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + TILE - 6);
    ctx.lineTo(px + TILE / 2, py + 8);
    ctx.lineTo(px + TILE - 4, py + TILE - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a68f5e';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 8);
    ctx.lineTo(px + TILE - 4, py + TILE - 6);
    ctx.lineTo(px + TILE / 2, py + TILE - 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2 - 6, py + 20);
    ctx.lineTo(px + TILE / 2, py + 13);
    ctx.lineTo(px + TILE / 2 + 6, py + 20);
    ctx.stroke();
  } else if (ch === '~') {
    ctx.fillStyle = '#2e5f7a';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(160,215,240,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 14 + i * 16 + Math.sin(game.time * 1.6 + x + i * 2) * 1.5;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 16, wy - 4, px + 26, wy);
      ctx.quadraticCurveTo(px + 34, wy + 4, px + 41, wy);
      ctx.stroke();
    }
  } else if (ch === 'B') {
    ctx.fillStyle = '#2e5f7a';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#9a8a74';
    ctx.fillRect(px, py + 7, TILE, TILE - 14);
    ctx.fillStyle = '#7d6f5c';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 11, py + 7, 2, TILE - 14);
    ctx.fillRect(px, py + 5, TILE, 4);
    ctx.fillRect(px, py + TILE - 9, TILE, 4);
  } else if (ch === '#') {
    ctx.fillStyle = '#6d6a72';
    ctx.fillRect(px + 2, py + 6, TILE - 4, TILE - 10);
    ctx.fillStyle = '#7e7b85';
    ctx.fillRect(px + 2, py + 6, TILE - 4, 8);
    ctx.strokeStyle = 'rgba(40,38,48,0.65)';
    ctx.lineWidth = 1.5;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.moveTo(px + 2, py + 16 + r * 9);
      ctx.lineTo(px + TILE - 2, py + 16 + r * 9);
      ctx.stroke();
    }
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.moveTo(px + 13 + c * 11 + (c % 2) * 4, py + 14);
      ctx.lineTo(px + 13 + c * 11 + (c % 2) * 4, py + TILE - 4);
      ctx.stroke();
    }
  } else if (ch === 'V') {
    ctx.fillStyle = '#c9b18a';
    ctx.fillRect(px + 10, py + 20, 26, 18);
    ctx.fillStyle = '#a14e35';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 21);
    ctx.lineTo(px + 23, py + 8);
    ctx.lineTo(px + 40, py + 21);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d4230';
    ctx.fillRect(px + 19, py + 27, 8, 11);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(px + 13, py + 25, 5, 5);
    ctx.fillRect(px + 29, py + 25, 5, 5);
  } else if (ch === 'T') {
    ctx.fillStyle = '#8d8578';
    ctx.fillRect(px + 12, py + 10, 22, 30);
    ctx.fillStyle = '#6d6558';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 12 + i * 6, py + 4, 4, 8);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(px + 20, py + 18, 6, 8);
    ctx.fillStyle = '#c94f38';
    ctx.beginPath();
    ctx.moveTo(px + 23, py + 4);
    ctx.lineTo(px + 36, py + 8);
    ctx.lineTo(px + 23, py + 12);
    ctx.closePath(); ctx.fill();
  }
}

function drawPine(ctx, cx, baseY, s) {
  ctx.fillStyle = '#5d4230';
  ctx.fillRect(cx - 2 * s, baseY - 6 * s, 4 * s, 7 * s);
  const greens = ['#2c5a34', '#35703f', '#40854c'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[i];
    const w = (17 - i * 4) * s, top = baseY - (16 + i * 9) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY - 5 * s - i * 8 * s);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w / 2, baseY - 5 * s - i * 8 * s);
    ctx.closePath(); ctx.fill();
  }
}

// Class silhouettes, drawn inside the unit token. Distinct at a glance:
// sword, spear, bow, flame, lantern vs claws, hood, sac, horns, crown.
export function drawGlyph(ctx, glyph, cx, cy, s, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4 * s;
  ctx.lineCap = 'round';
  if (glyph === 'sword') {
    ctx.beginPath(); ctx.moveTo(cx - 6 * s, cy + 7 * s); ctx.lineTo(cx + 6 * s, cy - 8 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 1 * s, cy + 1 * s); ctx.lineTo(cx + 4 * s, cy + 6 * s); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - 7 * s, cy + 8 * s, 2 * s, 0, 7); ctx.fill();
  } else if (glyph === 'spear') {
    ctx.beginPath(); ctx.moveTo(cx - 7 * s, cy + 9 * s); ctx.lineTo(cx + 5 * s, cy - 5 * s); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 5 * s, cy - 11 * s); ctx.lineTo(cx + 9 * s, cy - 3 * s);
    ctx.lineTo(cx + 2 * s, cy - 2 * s); ctx.closePath(); ctx.fill();
  } else if (glyph === 'bow') {
    ctx.beginPath(); ctx.arc(cx - 2 * s, cy, 10 * s, -1.15, 1.15); ctx.stroke();
    const x1 = cx - 2 * s + Math.cos(-1.15) * 10 * s, y1 = cy + Math.sin(-1.15) * 10 * s;
    const x2 = cx - 2 * s + Math.cos(1.15) * 10 * s, y2 = cy + Math.sin(1.15) * 10 * s;
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(cx - 4 * s, cy); ctx.lineTo(cx + 10 * s, cy); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 13 * s, cy); ctx.lineTo(cx + 8 * s, cy - 3 * s);
    ctx.lineTo(cx + 8 * s, cy + 3 * s); ctx.closePath(); ctx.fill();
  } else if (glyph === 'flame') {
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12 * s);
    ctx.quadraticCurveTo(cx + 8 * s, cy - 2 * s, cx + 6 * s, cy + 5 * s);
    ctx.quadraticCurveTo(cx + 4 * s, cy + 11 * s, cx, cy + 11 * s);
    ctx.quadraticCurveTo(cx - 6 * s, cy + 10 * s, cx - 6 * s, cy + 3 * s);
    ctx.quadraticCurveTo(cx - 6 * s, cy - 4 * s, cx, cy - 12 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,230,160,0.9)';
    ctx.beginPath(); ctx.arc(cx, cy + 5 * s, 3.4 * s, 0, 7); ctx.fill();
  } else if (glyph === 'lantern') {
    ctx.strokeStyle = '#ffd76a';
    ctx.strokeRect(cx - 6 * s, cy - 7 * s, 12 * s, 15 * s);
    ctx.beginPath(); ctx.arc(cx, cy - 9 * s, 3.4 * s, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(cx, cy + 1 * s, 3.6 * s, 0, 7); ctx.fill();
  } else if (glyph === 'claws') {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 6 * s, cy - 8 * s);
      ctx.quadraticCurveTo(cx + i * 7 * s, cy + 2 * s, cx + i * 4 * s, cy + 10 * s);
      ctx.stroke();
    }
  } else if (glyph === 'hood') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12 * s);
    ctx.quadraticCurveTo(cx + 10 * s, cy - 6 * s, cx + 8 * s, cy + 10 * s);
    ctx.lineTo(cx - 8 * s, cy + 10 * s);
    ctx.quadraticCurveTo(cx - 10 * s, cy - 6 * s, cx, cy - 12 * s);
    ctx.fill();
    ctx.fillStyle = '#1c1626';
    ctx.beginPath(); ctx.arc(cx, cy - 1 * s, 5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(cx - 2.4 * s, cy - 1 * s, 1.3 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 2.4 * s, cy - 1 * s, 1.3 * s, 0, 7); ctx.fill();
  } else if (glyph === 'sac') {
    ctx.beginPath(); ctx.arc(cx - 2 * s, cy + 3 * s, 8 * s, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 3 * s, cy - 3 * s); ctx.lineTo(cx + 11 * s, cy - 10 * s);
    ctx.lineTo(cx + 7 * s, cy + 1 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,90,0.95)';
    ctx.beginPath(); ctx.arc(cx - 4 * s, cy + 1 * s, 2.6 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 1 * s, cy + 6 * s, 2 * s, 0, 7); ctx.fill();
  } else if (glyph === 'horns') {
    ctx.beginPath(); ctx.arc(cx, cy + 3 * s, 8 * s, 0, 7); ctx.fill();
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 7 * s, cy - 2 * s);
    ctx.quadraticCurveTo(cx - 13 * s, cy - 9 * s, cx - 9 * s, cy - 13 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 7 * s, cy - 2 * s);
    ctx.quadraticCurveTo(cx + 13 * s, cy - 9 * s, cx + 9 * s, cy - 13 * s);
    ctx.stroke();
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath(); ctx.arc(cx - 3 * s, cy + 2 * s, 1.5 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 3 * s, cy + 2 * s, 1.5 * s, 0, 7); ctx.fill();
  } else if (glyph === 'crown') {
    ctx.beginPath();
    ctx.moveTo(cx - 10 * s, cy + 7 * s);
    ctx.lineTo(cx - 10 * s, cy - 5 * s);
    ctx.lineTo(cx - 4 * s, cy + 1 * s);
    ctx.lineTo(cx, cy - 10 * s);
    ctx.lineTo(cx + 4 * s, cy + 1 * s);
    ctx.lineTo(cx + 10 * s, cy - 5 * s);
    ctx.lineTo(cx + 10 * s, cy + 7 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath(); ctx.arc(cx, cy + 3 * s, 2.6 * s, 0, 7); ctx.fill();
  }
}

const TEAM = {
  player: { ring: '#57b6ff', body: '#1d4e79', body2: '#2a6ea8', glyph: '#eaf6ff' },
  enemy: { ring: '#ff6a55', body: '#5e241d', body2: '#84352a', glyph: '#ffe9dd' },
};

function drawUnit(ctx, game, unit) {
  const battle = game.battle;
  const cx = centerX(unit.drawX), cy = centerY(unit.drawY);
  const team = TEAM[unit.side];
  const r = unit.boss ? 19 : 16;
  ctx.save();
  ctx.globalAlpha = unit.alive ? 1 : Math.max(0, unit.fade);
  // shadow + token
  ctx.fillStyle = 'rgba(10,20,10,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r - 2, r - 2, 6, 0, 0, 7); ctx.fill();
  const grad = ctx.createRadialGradient(cx - 5, cy - 7, 3, cx, cy, r + 2);
  grad.addColorStop(0, team.body2);
  grad.addColorStop(1, team.body);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.lineWidth = unit.boss ? 3.4 : 2.6;
  ctx.strokeStyle = unit.acted && battle.phase === unit.side
    ? 'rgba(190,195,205,0.75)' : team.ring;
  ctx.stroke();
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,240,220,${0.55 * unit.flash})`;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  }
  drawGlyph(ctx, unit.glyph, cx, cy - 1, unit.boss ? 1.05 : 0.88, team.glyph);
  // acted check / taunt shield pip
  if (unit.acted && battle.phase === unit.side && unit.alive) {
    ctx.fillStyle = 'rgba(20,24,34,0.8)';
    ctx.beginPath(); ctx.arc(cx + r - 3, cy - r + 3, 7, 0, 7); ctx.fill();
    label(ctx, '✓', cx + r - 3, cy - r + 3.5, 10, '#aeb8c8', 'center', '700');
  }
  if (unit.taunting) {
    label(ctx, '🛡', cx - r + 2, cy - r + 2, 11, '#9ad1ff', 'center');
  }
  // HP bar
  if (unit.alive) {
    const w = 34, frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(12,14,20,0.85)';
    roundRect(ctx, cx - w / 2, cy + r + 1, w, 6, 3); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#ffb03a' : '#ff5a4e';
    if (frac > 0) {
      roundRect(ctx, cx - w / 2 + 1, cy + r + 2, (w - 2) * frac, 4, 2); ctx.fill();
    }
    label(ctx, String(unit.hp), cx, cy + r + 13.5, 10, '#ffffff', 'center', '700');
  }
  ctx.restore();
}

function drawOverlays(ctx, game) {
  const battle = game.battle;
  const selected = battle.selectedId ? unitById(battle, battle.selectedId) : null;
  // movement range (blue) — translucent so terrain stays readable
  if (selected && battle.mode !== 'ability') {
    for (const node of battle.reachable.values()) {
      if (node.x === selected.x && node.y === selected.y) continue;
      ctx.fillStyle = 'rgba(70,150,255,0.34)';
      ctx.fillRect(tilePx(node.x) + 1, tilePy(node.y) + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = 'rgba(190,225,255,0.8)';
      ctx.beginPath();
      ctx.arc(centerX(node.x), centerY(node.y), 2.6, 0, 7);
      ctx.fill();
    }
  }
  // attack range (red frame) / ability area (violet)
  const tiles = battle.mode === 'ability' ? battle.abilityTiles : battle.attackTiles;
  if (selected && tiles) {
    for (const k of tiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = battle.mode === 'ability'
        ? 'rgba(190,110,255,0.30)' : 'rgba(255,80,60,0.26)';
      ctx.fillRect(tilePx(x) + 1, tilePy(y) + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = battle.mode === 'ability'
        ? 'rgba(220,170,255,0.85)' : 'rgba(255,120,100,0.9)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(tilePx(x) + 2, tilePy(y) + 2, TILE - 4, TILE - 4);
    }
  }
  // path preview to the hovered/cursor reachable tile
  const focus = battle.hover || battle.cursor;
  if (selected && battle.mode === 'idle' && focus) {
    const node = battle.reachable.get(key(focus.x, focus.y));
    if (node && node.path.length > 1) {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 3.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      node.path.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(centerX(x), centerY(y));
        else ctx.lineTo(centerX(x), centerY(y));
      });
      ctx.stroke();
      const [lx, ly] = node.path[node.path.length - 1];
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(centerX(lx), centerY(ly), 5, 0, 7); ctx.fill();
      label(ctx, `${node.cost}/${selected.mov}`, centerX(lx), tilePy(ly) + 8,
        10, '#fff3c4', 'center', '700');
    }
  }
  // forecast target marker
  if (battle.forecast) {
    const foe = unitById(battle, battle.forecast.defenderId);
    if (foe) {
      const pulse = 3 + Math.sin(game.time * 6) * 1.4;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(centerX(foe.x), centerY(foe.y), 21 + pulse, 0, 7);
      ctx.stroke();
    }
  }
  // selected ring
  if (selected && selected.alive) {
    const pulse = Math.sin(game.time * 5) * 1.6;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(centerX(selected.drawX), centerY(selected.drawY), 20 + pulse, 0, 7);
    ctx.stroke();
  }
  // keyboard cursor brackets
  if (battle.phase === 'player') {
    const { x, y } = battle.cursor;
    const px = tilePx(x), py = tilePy(y), len = 11;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2.6;
    for (const [cx, cy, dx, dy] of [
      [px + 2, py + 2, 1, 1], [px + TILE - 2, py + 2, -1, 1],
      [px + 2, py + TILE - 2, 1, -1], [px + TILE - 2, py + TILE - 2, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * len, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * len);
      ctx.stroke();
    }
  }
}

export function drawBoard(ctx, game) {
  const battle = game.battle;
  // frame
  ctx.fillStyle = '#141a26';
  roundRect(ctx, BOARD_X - 5, BOARD_Y - 5, COLS * TILE + 10, ROWS * TILE + 10, 10);
  ctx.fill();
  ctx.strokeStyle = '#3d4a63';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, game, x, y);
  }
  // grid lines
  ctx.strokeStyle = 'rgba(16,24,18,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    ctx.moveTo(tilePx(x), BOARD_Y);
    ctx.lineTo(tilePx(x), BOARD_Y + ROWS * TILE);
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.moveTo(BOARD_X, tilePy(y));
    ctx.lineTo(BOARD_X + COLS * TILE, tilePy(y));
  }
  ctx.stroke();
  drawOverlays(ctx, game);
  const sorted = [...battle.units].sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    if (unit.alive || unit.fade > 0) drawUnit(ctx, game, unit);
  }
  // projectiles
  for (const p of battle.projectiles) {
    const t = Math.min(1, (game.time - p.born) / p.dur);
    const x = centerX(p.fromX) + (centerX(p.toX) - centerX(p.fromX)) * t;
    const y = centerY(p.fromY) + (centerY(p.toY) - centerY(p.fromY)) * t -
      Math.sin(t * Math.PI) * 26;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - (centerX(p.toX) - centerX(p.fromX)) * 0.06,
      y - (centerY(p.toY) - centerY(p.fromY)) * 0.06 + 4);
    ctx.stroke();
  }
  // floating damage numbers
  for (const f of battle.floaters) {
    const age = game.time - f.born;
    if (age > 1.25) continue;
    const rise = age * 26;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / 1.25);
    ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,12,18,0.85)';
    const fx = centerX(f.x), fy = tilePy(f.y) + 6 - rise;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.restore();
  }
}

export function drawBanner(ctx, game) {
  const battle = game.battle;
  if (!battle || !battle.banner) return;
  const remain = battle.banner.until - game.time;
  if (remain <= 0) return;
  const alpha = Math.min(1, remain / 0.35, (1.6 - remain) / 0.18 + 0.2);
  const cx = BOARD_X + (COLS * TILE) / 2;
  const cy = BOARD_Y + (ROWS * TILE) / 2 - 74;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(12,16,26,0.82)';
  roundRect(ctx, cx - 205, cy - 38, 410, 76, 14);
  ctx.fill();
  ctx.strokeStyle = battle.phase === 'enemy' ? '#ff6a55' : '#57b6ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, battle.banner.text, cx, cy - 14, 34,
    battle.phase === 'enemy' ? '#ffb0a0' : '#cfe9ff', 'center', '800');
  label(ctx, battle.banner.sub, cx, cy + 20, 15, '#e8e2d2', 'center', '600');
  ctx.restore();
}

export function drawBackdrop(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1a2133');
  grad.addColorStop(0.55, '#141a29');
  grad.addColorStop(1, '#0f141f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // drifting embers
  for (let i = 0; i < 42; i++) {
    const seed = tileHash(i, 99);
    const x = (seed * VIEW_W + game.time * (6 + seed * 14)) % VIEW_W;
    const y = (tileHash(i, 7) * VIEW_H +
      Math.sin(game.time * 0.7 + i) * 9 + VIEW_H) % VIEW_H;
    ctx.fillStyle = `rgba(255,${150 + Math.floor(seed * 70)},70,${0.12 + seed * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + seed * 1.8, 0, 7);
    ctx.fill();
  }
}
