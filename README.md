# EMBERLINE — every hero you overextend lights the enemy's next move: 6 heroes x 12 foe kinds x 8 battlefields x 24 relics

[![CI](https://github.com/zaww-rz/makefun-emberline/actions/workflows/verify.yml/badge.svg)](https://github.com/zaww-rz/makefun-emberline/actions/workflows/verify.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zaww-rz/makefun-emberline/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zaww-rz/makefun-emberline/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics campaign where **the enemy's next move is always lit** —
and you choose who it hunts. Every foe telegraphs its intent as a red arrow
with the exact damage it will deal. Then, for every hero, every turn, you
pick one of two opposite plays:

1. **OVEREXTEND** — act again right now and light **+1 ember**: +2 damage per
   ember on every hit, but foes hunt the embered first (watch every intent
   arrow swing onto them) and ember burns you at turn end.
2. **BANK** — end safely: armor up, ember out, small heal. The intents swing
   elsewhere. Safety now, or damage now — the trade-off is the game.

Entry for the make.fun bounty: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

## Content (counted by the tests, not just claimed)

- **6 heroes** — Knight, Archer (range 3), Mage (splash), Scout (move 6),
  Cleric (heals allies), Lancer (pierces cover/armor). All six deploy every field.
- **12 foe kinds** — Cinder Imp to THE EMBER WARDEN; burn, splash, armor,
  pierce and range variants, every kind met across the campaign.
- **8 battlefields** — Ashford Fields to the Throne of the Ember Warden, with
  forest cover (-2), high ground (+2), water (slow), walls and ember shrines
  (+damage, burns). Win a field, draft a relic, push on; the map ends.
- **24 relics** — most bend the overextend/bank decision itself (Ember Jar,
  Cooling Cloak, Bank Bell, Safe Bank, Intent Lens…).

## How to play

- **Click a hero** (or keys **1–6**), then a **blue tile** to move (BFS range,
  terrain costs). Click a foe in red range to attack — damage preview shown.
- **O / OVEREXTEND button** after acting: act again, +1 ember.
  **B / BANK button**: armor, ember cleared. **E / END TURN**: foes execute
  their shown intent exactly. **R** new run · **T** retry field · **M** mute.
- Playable in under 5 seconds: static files, no build, no network requests.
  First hero is arrow-guided; intent arrows explain themselves.

## Run it

```bash
node serve.ts        # then open http://localhost:8080
# or any static server over game/
```

`main.ts` (Node 22) hands the game in: it copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`, unchanged from the bounty kit.

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node test.mjs        # 117 checks: content counts, BFS/terrain, intent executed
                     # exactly as shown, overextend/bank, relic effects,
                     # deterministic replay, greedy bot wins 14/40 campaigns
```

Screenshots in `screenshots/` are real browser renders of the game's own
deterministic scenes (`shots.json`, `?shot=…&seed=7`): mid-battle cover with
intent arrows + ember + juice, the 8-field campaign map, the relic draft,
and the Ember Warden boss field. Playwright QA: 0 console errors, mouse
move → bank → end-turn progression asserted via a read-only state hook.

## Structure

- `game/src/data.js` — 6 heroes, 12 foes, 8 battlefields, 24 relics.
- `game/src/engine.js` — pure deterministic logic: BFS, terrain, intent,
  overextend/bank, relic draft, bot. No DOM; Node-tested.
- `game/src/main.js` — canvas render (layered sky, gradient tiles, shadows),
  intent arrows, juice (particles, floaters, trauma² shake, hitstop), input.
- `game/src/audio.js` — procedural WebAudio, no audio files.

## License

MIT — see [LICENSE](LICENSE).
