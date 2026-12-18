# Emberfall · The Ashen Crown

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/zat666-ctrl/emberfall/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/zat666-ctrl/emberfall/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Aurelia has one hand of five cards to answer the Frost King's next move. Read his exposed card, choose how much damage to absorb and weave a chain that cuts through his armor.

![Casting Ashwing against the Frost King](screenshots/01-duel.jpg)

## Play offline

Open `game/index.html` directly in desktop Chrome, or serve just the game from the repository root.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory game
```

Open [the local game](http://127.0.0.1:8080/). Choose Ember, Blaze or Inferno, then select **Begin Duel**. The images, rules, animations and synthesized sounds run locally. The live competition badges above appear only in this README.

## Win the crown

- Spend up to three energy per hand. Click a card or use its current number **1–5**. Cards slide inward after each play. Hover to preview the effect.
- Chain three distinct types among Attack, Guard, Heal and Arcane to ignite **Crownfire** for 10 extra piercing damage. Chains survive a new hand. A repeated type starts a fresh chain.
- Press **Space** or choose **End Turn**. The king casts his exposed card, your armor expires and you draw five new cards. Piercing ignores armor. His attacks grow stronger after round six.
- For an opening combo, play **Cinder Edge**, **Frost Ward**, then **Void Spark**. Alternatively, save the third link for next round by pairing Frost Ward with Ashwing.
- Press **H** for the field guide, **M** for sound or **Esc** to pause, restart or return to the title. Reduce motion in your operating system to shorten transitions.

## Run checks and build

Use Node.js 22.18 or later. No package installation is needed.

```sh
node --test tests/duel.test.mjs
node main.ts
```

The build writes `game/`, `screenshots/` and `dossier.json` inside `out/` by default. Set `MAKEFUN_OUTPUT_DIR` to a fresh destination to reproduce the grader's output layout. Only the official unmodified `vendor/makefun-game.ts` generates the dossier.

## Source

| File | Role |
| --- | --- |
| `game/duel.js` | Card effects, Crownfire, CPU decisions and victory conditions |
| `game/ui.js` | Input, card previews, turn timing and results |
| `game/effects.js` | Card travel, hit reactions and particles |
| `game/sound.js` | Original Web Audio cues |
| `game/index.html` and `game/style.css` | Board, title, controls and help |
| `game/art/` | Original AI-generated duel panorama, spell illustrations and title painting |

Made for [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000). Released under the [MIT License](LICENSE).
