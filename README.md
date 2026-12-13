# 🔥 Cinderbanner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cokhiardika-rgb/cinderbanner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/cokhiardika-rgb/cinderbanner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Entered in the [make.fun Best Turn-Based Tactics Game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

**A turn-based tactics tale of the Ashen Vale** — five heroes, one lantern,
and an Ashlord to defeat on a map that ends.

The Vale burned for its light. Bram the Warden, Sella the Lancer, Tovin the
Archer, Ilsa the Embermage and Maren the Dawnkeeper march east across three
missions — a river ford, a drowned court, and the Ashlord's own pyre —
against husks, shades, cinder spitters, slag brutes and the crowned Ashlord
himself. Every battle ends: rout the ash-born, fell the boss, or fall trying
before night closes in.

![Mission II mid-battle: movement and attack ranges over the Sunken Court](screenshots/1-overview.jpg)
![Combat forecast before Ilsa strikes the Slag Brute](screenshots/2-forecast.jpg)
![Enemy turn: the Ashlord's guard closes in](screenshots/3-enemy-turn.jpg)
![Victory over the Ashlord, with battle statistics](screenshots/4-victory.jpg)

## How to play

- **Select a hero** (click, or `Tab`): blue tiles are movement (terrain
  costs apply), red tiles are attack range. A path preview shows the route
  and its cost.
- **Click a foe in range** to open the combat forecast — damage, hit chance,
  flanking bonus, counterattack — then Strike or step Back.
- Each hero moves once and acts once per round: attack, use an ability,
  mend (Dawnkeeper), or Wait. `U` undoes a move before acting. `E` ends
  your turn; the ash-born then move and strike in speed order, shown in the
  turn-order strip.
- **Terrain matters:** Pinewood gives +2 DEF and −20% to be hit; High Ground
  +1 DEF and +1 range; Villages and Watchtowers shelter and heal; rivers
  and ruined walls are impassable, and walls block ranged shots. Allies
  beside your target add +5% to hit each (flanking). Magic ignores armor
  and cover.
- **Abilities combine:** Shieldwall taunts foes onto Bram, Gale Dash lets
  Sella strike and slip away, Ember Volley splashes clustered enemies,
  Cinderstorm blasts a cross of tiles, and First Light heals the whole
  company. Cooldowns keep every round a fresh puzzle.
- Three missions of rising difficulty, three difficulty settings
  (Story / Normal / Hard), a round limit per mission, and a full battle log
  explaining every hit and miss.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Select hero, move, target, buttons |
| Arrows / WASD | Move the cursor |
| Enter / Space | Confirm at cursor |
| Tab | Next ready hero |
| E | End turn |
| U | Undo move |
| Q | Use ability |
| Esc / right-click | Cancel |
| H | Help overlay |
| M | Mute |
| R | Restart mission |

## Run it

Static files, no build step, no network requests, no external assets —
every sprite is drawn in code and every sound is synthesized with WebAudio.

```sh
node serve.ts            # then open http://localhost:8080
# or serve game/ with any static HTTP server
```

Hand-in program (Node 22): copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/config.js` — board geometry, terrain rules, classes, abilities
- `game/src/maps.js` — the three missions
- `game/src/state.js` — seeded RNG, units, mission setup, turn order
- `game/src/rules.js` — movement Dijkstra, line of sight, forecasts, combat
- `game/src/ai.js` — enemy planning: target scoring, cover, advance
- `game/src/render.js` — terrain and unit art, range overlays, floaters
- `game/src/panel.js` — turn order, unit card, forecast, title/help/end
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic screenshot staging (`?shot=…`)
- `game/src/main.js` — battle flow, animation, enemy-phase sequencer

An original game: its own names, art, sounds and maps. MIT licensed.
Built for the make.fun "best turn-based tactics game" bounty.
