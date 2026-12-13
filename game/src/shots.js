// Cinderbanner — deterministic screenshot staging. ?shot=overview|forecast|
// enemy|victory drives the real game (same startMission, selection, range
// computation and combat state as play) into a representative mid-battle
// moment and freezes time, so the maker's screenshots are honest renders
// of the game's own code. Normal play never passes a shot parameter.

import { livingUnits, startMission } from './state.js';

function place(unit, x, y, hp) {
  unit.x = x;
  unit.y = y;
  unit.drawX = x;
  unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
}

function byCls(battle, side, cls, nth = 0) {
  return battle.units.filter((u) => u.side === side && u.cls === cls)[nth];
}

function freeze(game) {
  game.frozen = true;
  game.time = 12;
  game.battle.banner = null;
  game.battle.timers = [];
  game.battle.anim = null;
}

export function stageShot(game, actions, selectUnit, shot) {
  if (shot === 'overview') {
    // Mission II mid-battle: company advanced, archer selected with blue
    // movement and red attack-range overlays over the sunken court.
    startMission(game, 1);
    const b = game.battle;
    b.round = 4;
    place(byCls(b, 'player', 'warden'), 6, 4, 21);
    place(byCls(b, 'player', 'lancer'), 7, 6, 18);
    place(byCls(b, 'player', 'archer'), 5, 2, 18);
    place(byCls(b, 'player', 'mage'), 4, 5, 13);
    place(byCls(b, 'player', 'cleric'), 4, 3, 19);
    place(byCls(b, 'enemy', 'husk', 0), 10, 3, 9);
    place(byCls(b, 'enemy', 'husk', 1), 10, 5, 15);
    place(byCls(b, 'enemy', 'shade', 0), 9, 1, 13);
    place(byCls(b, 'enemy', 'shade', 1), 9, 7, 7);
    place(byCls(b, 'enemy', 'spitter', 0), 13, 2, 14);
    place(byCls(b, 'enemy', 'spitter', 1), 13, 6, 11);
    place(byCls(b, 'enemy', 'brute'), 12, 4, 24);
    place(byCls(b, 'enemy', 'husk', 2), 14, 4, 15);
    byCls(b, 'player', 'warden').acted = true;
    b.log = [
      'Mission II — The Sunken Court. Clear the drowned court.',
      'Bram hits Ash Husk for 9.',
      'Cinder Spitter hits Ilsa for 6.',
      'Sella hits Gloam Shade for 8.',
    ];
    b.stats = { dmgDealt: 41, dmgTaken: 17, kills: 0, unitsLost: 0, heals: 6 };
    selectUnit(byCls(b, 'player', 'archer'));
    b.cursor = { x: 8, y: 2 };
    b.hover = { x: 8, y: 2 };
    freeze(game);
  } else if (shot === 'forecast') {
    // Mission I at the ford: mage about to blast the brute on the bridge,
    // combat forecast open with counterattack warning.
    startMission(game, 0);
    const b = game.battle;
    b.round = 3;
    place(byCls(b, 'player', 'warden'), 8, 4, 19);
    place(byCls(b, 'player', 'lancer'), 8, 6, 22);
    place(byCls(b, 'player', 'archer'), 7, 2, 15);
    place(byCls(b, 'player', 'mage'), 9, 5, 16);
    place(byCls(b, 'player', 'cleric'), 8, 3, 19);
    place(byCls(b, 'enemy', 'brute'), 10, 4, 18);
    place(byCls(b, 'enemy', 'husk', 0), 12, 3, 15);
    place(byCls(b, 'enemy', 'husk', 1), 11, 5, 6);
    place(byCls(b, 'enemy', 'husk', 2), 14, 4, 15);
    place(byCls(b, 'enemy', 'spitter', 0), 15, 2, 14);
    place(byCls(b, 'enemy', 'spitter', 1), 15, 6, 14);
    byCls(b, 'player', 'lancer').acted = true;
    b.log = [
      'Mission I — Ember Ford. Rout the ash-born at the ford.',
      'Tovin hits Ash Husk for 8.',
      'Slag Brute hits Bram for 8.',
      'Maren mends Bram for 6.',
    ];
    const mage = byCls(b, 'player', 'mage');
    selectUnit(mage);
    const brute = byCls(b, 'enemy', 'brute');
    b.forecast = { attackerId: mage.id, defenderId: brute.id };
    b.mode = 'forecast';
    b.cursor = { x: brute.x, y: brute.y };
    freeze(game);
  } else if (shot === 'enemy') {
    // Mission III enemy phase: Ashlord's guard closing in, damage numbers
    // in the air, banner up, log telling the story.
    startMission(game, 2);
    const b = game.battle;
    b.round = 6;
    b.phase = 'enemy';
    place(byCls(b, 'player', 'warden'), 9, 4, 12);
    place(byCls(b, 'player', 'lancer'), 8, 7, 15);
    place(byCls(b, 'player', 'archer'), 6, 2, 11);
    place(byCls(b, 'player', 'mage'), 7, 5, 9);
    place(byCls(b, 'player', 'cleric'), 6, 4, 16);
    place(byCls(b, 'enemy', 'ashlord'), 12, 4, 31);
    place(byCls(b, 'enemy', 'brute', 0), 10, 3, 22);
    place(byCls(b, 'enemy', 'brute', 1), 10, 5, 17);
    place(byCls(b, 'enemy', 'husk', 0), 9, 2, 8);
    place(byCls(b, 'enemy', 'shade', 0), 8, 1, 13);
    place(byCls(b, 'enemy', 'spitter', 0), 14, 2, 14);
    place(byCls(b, 'enemy', 'spitter', 1), 14, 6, 10);
    for (const hero of livingUnits(b, 'player')) hero.acted = true;
    byCls(b, 'enemy', 'shade', 0).acted = true;
    b.selectedId = null;
    b.reachable = new Map();
    b.attackTiles = new Set();
    b.log = [
      'Gloam Shade hits Tovin for 7.',
      'Ilsa\'s Cinderstorm hits Slag Brute for 7.',
      'The Ashlord hits Bram for 10.',
    ];
    freeze(game);
    b.banner = { text: 'ENEMY TURN', sub: 'The ash-born answer…', until: game.time + 1.2 };
    b.floaters = [
      { x: 9, y: 4, text: '-10', color: '#ff8a7a', born: game.time - 0.35 },
      { x: 6, y: 2, text: '-7', color: '#ff8a7a', born: game.time - 0.55 },
      { x: 10, y: 5, text: 'MISS', color: '#cfd8ff', born: game.time - 0.2 },
    ];
    byCls(b, 'player', 'warden').flash = 0.7;
    b.cursor = { x: 12, y: 4 }; // unit card inspects the Ashlord
  } else if (shot === 'victory') {
    // Mission III won: Ashlord fallen, victory panel with battle stats
    // over the pyre field.
    startMission(game, 2);
    const b = game.battle;
    b.round = 9;
    place(byCls(b, 'player', 'warden'), 11, 4, 14);
    place(byCls(b, 'player', 'lancer'), 12, 6, 17);
    place(byCls(b, 'player', 'archer'), 10, 2, 12);
    place(byCls(b, 'player', 'mage'), 11, 5, 8);
    place(byCls(b, 'player', 'cleric'), 10, 4, 19);
    const boss = byCls(b, 'enemy', 'ashlord');
    place(boss, 13, 4, 0);
    boss.alive = false;
    boss.fade = 0.55;
    place(byCls(b, 'enemy', 'brute', 0), 12, 3, 9);
    place(byCls(b, 'enemy', 'spitter', 0), 15, 2, 14);
    for (const cls of ['brute', 'husk', 'shade']) {
      for (const foe of b.units.filter((u) => u.side === 'enemy' && u.cls === cls)) {
        if (foe.hp > 0 && !(cls === 'brute' && foe.x === 12 && foe.y === 3)) {
          foe.alive = false;
          foe.hp = 0;
          foe.fade = 0;
        }
      }
    }
    const spitter2 = byCls(b, 'enemy', 'spitter', 1);
    spitter2.alive = false; spitter2.hp = 0; spitter2.fade = 0;
    b.result = 'victory';
    b.resultReason = 'The Ashlord\'s crown goes dark.';
    b.phase = 'over';
    b.endAt = 0;
    b.stats = { dmgDealt: 168, dmgTaken: 74, kills: 5, unitsLost: 0, heals: 28 };
    b.log = [
      'Ilsa hits The Ashlord for 11.',
      'Sella hits The Ashlord for 8.',
      'The Ashlord has fallen.',
    ];
    freeze(game);
    b.endAt = 0;
  }
}
