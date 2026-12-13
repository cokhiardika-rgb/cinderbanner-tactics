// Cinderbanner — the three missions of the campaign. Each map is 18x9
// terrain characters (see TERRAIN in config.js) with deployment tiles for
// the company and a roster of ash-born enemies. Original maps, drawn for
// this game: a river ford, a drowned court, and the Ashlord's pyre.

export const MISSIONS = [
  {
    name: 'Mission I — Ember Ford',
    objective: 'Rout the ash-born at the ford',
    goal: 'rout', // defeat every enemy
    roundLimit: 14,
    intro: 'The river runs grey with ash. Hold the bridge, ' +
           'break the raiders, and the Vale breathes again.',
    rows: [
      '....FF....~...F...',
      '..F....H..~..F....',
      '.....FF...~....V..',
      '.==.......~..FF...',
      '.===========B=====',
      '....FF....~...H...',
      '..H....F..~.FF....',
      '.....F....~....F..',
      '....FF..H.~..F....',
    ],
    deploy: [[1, 4], [2, 3], [1, 2], [1, 6], [2, 5]],
    enemies: [
      { cls: 'husk', x: 13, y: 3 }, { cls: 'husk', x: 13, y: 5 },
      { cls: 'husk', x: 15, y: 4 }, { cls: 'spitter', x: 16, y: 2 },
      { cls: 'spitter', x: 16, y: 6 }, { cls: 'brute', x: 15, y: 4 - 1 },
    ],
  },
  {
    name: 'Mission II — The Sunken Court',
    objective: 'Clear the drowned court',
    goal: 'rout',
    roundLimit: 16,
    intro: 'Flooded halls, broken walls, shades in the colonnade. ' +
           'Use the high ground — the court rewards patience.',
    rows: [
      '..FF..#....#..FF..',
      '....H.#.~~.#..H...',
      '.F....#~~~~#......',
      '...##......##.F...',
      '.=====..TT..======',
      '...##......##..F..',
      '.....#~~~~#...F...',
      '..H..#.~~.#..H....',
      '.FF...#....#..FF..',
    ],
    deploy: [[1, 4], [2, 3], [1, 2], [1, 6], [2, 5]],
    enemies: [
      { cls: 'husk', x: 13, y: 3 }, { cls: 'husk', x: 13, y: 5 },
      { cls: 'shade', x: 12, y: 1 }, { cls: 'shade', x: 12, y: 7 },
      { cls: 'spitter', x: 15, y: 2 }, { cls: 'spitter', x: 15, y: 6 },
      { cls: 'brute', x: 14, y: 4 }, { cls: 'husk', x: 16, y: 4 },
    ],
  },
  {
    name: 'Mission III — The Ashlord\'s Pyre',
    objective: 'Defeat the Ashlord',
    goal: 'boss', // only the Ashlord must fall
    roundLimit: 16,
    intro: 'His pyre still smoulders at the Vale\'s heart. ' +
           'Cut through his guard and snuff the crown of cinders.',
    rows: [
      '.FF....##....FF...',
      '....H..##..H......',
      '..F....V...F..F...',
      '.....FF..FF.......',
      '.====....T...=====',
      '.....FF..FF.......',
      '..F....V...F..F...',
      '....H..##..H......',
      '.FF....##....FF...',
    ],
    deploy: [[1, 4], [2, 3], [1, 2], [1, 6], [2, 5]],
    enemies: [
      { cls: 'ashlord', x: 14, y: 4 },
      { cls: 'brute', x: 12, y: 3 }, { cls: 'brute', x: 12, y: 5 },
      { cls: 'husk', x: 10, y: 2 },
      { cls: 'shade', x: 11, y: 0 },
      { cls: 'spitter', x: 16, y: 2 }, { cls: 'spitter', x: 16, y: 6 },
    ],
  },
];
