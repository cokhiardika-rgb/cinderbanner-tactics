// Cinderbanner — mouse and keyboard input. Translates raw events into the
// action calls main.js provides: tile clicks, cursor movement, confirm,
// cycling heroes, ending the turn, undo, help and mute. Buttons drawn by
// panel.js are hit-tested here against game.buttons.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';

export function attachInput(game, canvas, actions) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (VIEW_W / rect.width),
      y: (event.clientY - rect.top) * (VIEW_H / rect.height),
    };
  }

  function tileAt(px, py) {
    const x = Math.floor((px - BOARD_X) / TILE);
    const y = Math.floor((py - BOARD_Y) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  }

  canvas.addEventListener('mousemove', (event) => {
    const pos = toGameCoords(event);
    game.mouse = pos;
    if (game.battle) game.battle.hover = tileAt(pos.x, pos.y);
  });

  canvas.addEventListener('mousedown', (event) => {
    const pos = toGameCoords(event);
    game.mouse = pos;
    actions.unlockAudio();
    if (event.button === 2) { actions.cancel(); return; }
    // Buttons first (they sit above the board/panel).
    for (let i = game.buttons.length - 1; i >= 0; i--) {
      const b = game.buttons[i];
      if (pos.x >= b.x && pos.x <= b.x + b.w &&
          pos.y >= b.y && pos.y <= b.y + b.h) {
        actions.button(b.action);
        return;
      }
    }
    const tile = tileAt(pos.x, pos.y);
    if (tile) actions.tileClick(tile.x, tile.y);
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    actions.unlockAudio();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab']
        .includes(k)) event.preventDefault();
    if (k === 'arrowup' || k === 'w') actions.cursorMove(0, -1);
    else if (k === 'arrowdown' || k === 's') actions.cursorMove(0, 1);
    else if (k === 'arrowleft' || k === 'a') actions.cursorMove(-1, 0);
    else if (k === 'arrowright' || k === 'd') actions.cursorMove(1, 0);
    else if (k === 'enter' || k === ' ') actions.confirm();
    else if (k === 'tab') actions.cycleUnit(event.shiftKey ? -1 : 1);
    else if (k === 'e') actions.button('end-turn');
    else if (k === 'u') actions.button('undo');
    else if (k === 'escape') actions.cancel();
    else if (k === 'h') actions.button('help');
    else if (k === 'm') actions.button('mute');
    else if (k === 'r') actions.button('restart');
    else if (k === 'q') actions.button('ability');
    else if (k >= '1' && k <= '3' && game.screen === 'title') {
      actions.button('mission:' + (Number(k) - 1));
    }
  });
}
