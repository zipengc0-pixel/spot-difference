# Spot the Difference · 找不同大挑战

[![make.fun bounty](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zipengc0-pixel/spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zipengc0-pixel/spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

make.fun bounty entry: https://make.fun/bounty/best-spot-the-difference-game-20261215-0400

A complete, original spot-the-difference game in **one self-contained HTML
file** — no network, no dependencies, no image assets. Every scene is drawn
procedurally with Canvas 2D code, so the whole game works offline from a
`file://` open.

## Play

Open [`game/index.html`](game/index.html) in any modern browser. That's it.

- **3 hand-drawn scenes, 7 differences each**
  1. 🌳 Sunny Park 晴日公园 — a sun in sunglasses, a kite, an apple tree…
  2. 🛋️ Cozy Room 温馨小屋 — a sleeping cat, a wall clock, a floor lamp…
  3. 🌊 Seaside Day 海边小镇 — a lighthouse, a sailboat, a crab…
- Two pictures side by side; **click either side** to mark a difference.
  Found spots get a green ring + ✓ on both pictures.
- **Remaining counter** (`Remaining 剩余`), progress dots, live timer,
  mistake counter and score in the HUD.
- **Penalties:** wrong click **+5s**, hint **+10s** (3 hints per scene,
  pulsing gold ring on both pictures).
- **Score** = 150 per find + 300 clear bonus − 40 per mistake
  − 75 per hint − 1 per second (never below 0).
- **Keyboard fully playable:** `←↑↓→` / `WASD` move the ring
  (`Shift` for fine moves), `Enter`/`Space` guess, `H` hint,
  `R` restart, `1`/`2`/`3` switch scene.
- Win overlay with time / mistakes / hints / score, next-scene and
  replay buttons, completed-scene ✓ marks on the tabs, responsive
  layout (panels stack on narrow screens), ARIA live announcements.
- Deep-link / preview parameters (also used for the screenshots):
  `?scene=2&found=4&mistakes=1&hints=1&time=83&hint=1&cursor=1&win=1&freeze=1`

## Screenshots

Real renders of `game/index.html` (headless Chrome, preview parameters
above) in [`screenshots/`](screenshots/):

| Scene | Shot |
| --- | --- |
| Sunny Park, 3 found + hint ring | `screenshots/01-sunny-park.jpg` |
| Cozy Room, 4 found | `screenshots/02-cozy-room.jpg` |
| Seaside Day, keyboard cursor | `screenshots/03-seaside-day.jpg` |
| Scene cleared overlay | `screenshots/04-scene-cleared.jpg` |

## Tooling (`main.ts`, Node ≥ 22.18, zero dependencies)

```sh
node main.ts            # print help / how to play
node main.ts build      # copy game -> out/index.html (+ screenshots),
                        # write out/manifest.json with SHA-256 hashes
node main.ts validate   # structure, offline checks, scene data
                        # (3 scenes × 7 diffs, no overlaps), badges,
                        # owner wallet, screenshot PNG checks
node main.ts test       # validate + simulated playthroughs:
                        # centre clicks, radius edges, penalties, scoring
```

Scene/difference data lives in a JSON block inside `game/index.html`
(`#scene-data`, normalised coordinates) and is shared by the game and
`main.ts`, so validation always checks the exact data the game plays with.

## Layout

```
game/index.html        the whole game (HTML + CSS + JS, offline)
main.ts                build / validate / test (Node 22, no deps)
package.json           type: module, engines node >=22.18
.makefun/owner.json    make.fun owner wallet
screenshots/           4 real renders of the game
vendor/makefun-game.ts kit library, copied unchanged
LICENSE                MIT
```

## Hand-in

`vendor/makefun-game.ts` is copied unchanged from the official make.fun
game kit for this bounty. Running `node main.ts` copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
kit's `buildDossier`. The game itself also runs fully standalone:
open `game/index.html`.

## License

MIT — see [LICENSE](LICENSE). All artwork is original and drawn in code.
