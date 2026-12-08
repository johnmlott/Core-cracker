# M25 — The Difficulty Ladder, FIRST BUILD (v1, now at /m25-v1/): developer report (contains solutions; do not share with testers)

Player pages: `m25/` (menu), `m25/mill-gate/`, `m25/broken-crossing/`, `m25/kings-balance/`. M24 is untouched at `m24/`.

**Shared code (`m25/shared/`)**
- `engine.js` is the M24 engine.
- `play.js` is the M24 page; the level is chosen by `<body data-level>` and the high score is saved under `m25.best`.
- `kit.js` holds the M24 building blocks: sunken basin, slopes, crane-and-gate, ledge-and-stone, and the victory rule.

**Dev tools (`m25-dev/`)**
- `solver.js <level>` is the generalised M24 explorer. Results are in `solver_<level>.txt`.
- `tests.js [level]` runs the physics tests: 57/57 pass (`test_results.txt`).
- `e2e.py` is the browser check: all pass at 4 iPhone sizes (`e2e_results.txt`).
- `probe.js <level> '[[...]]'` replays given shot sequences.

**Victory** (all levels): the gem's centre must be between the basin walls, below the rim line (or resting on whatever is already in the basin), moving slowly, for 10 steps.

## Scoring (from explorer + replays; angles at fixed power)
| Level | Shots | ★★★ | ★★ | ★ | Best forgiving route | Ordinary route |
|---|---|---|---|---|---|---|
| Mill Gate (Normal) | 8 | ≤3 | 4–5 | 6–8 | 3 | 4 |
| Broken Crossing (Moderate) | 10 | ≤4 | 5–6 | 7–10 | 4 | 6 |
| King's Balance (Super Hard) | 12 | ≤6 | 7–8 | 9–12 | 6 | — |

## The Mill Gate — "recognise a useful interaction"
- **Scene:**
  - The gem sits behind a gate. The crane sinks the gate when its bucket is weighted.
  - The millstone sits on a ledge above the bucket, held at the ledge's open end by a chock.
  - A heavy sluice board stands hinged on the slope, leaning uphill. It blocks the gem, and only a heavy blow from uphill topples it.
- **Obvious route (4, ★★):** shoot the ledge (49°): the millstone drops into the bucket and the gate opens. Then break the board, 3 hits at 20–21°. 81/81 combinations win with ±0.5° on every shot.
- **Insight route (3, ★★★):** shoot the chock (52.75°): the millstone rolls down the slope and flattens the board. Then break the gate, 2 hits at 31.5°. 27/27 combinations win at ±0.5°; the second gate hit works anywhere in 30–32.5°.
- **Aim windows (from the start):** board 11°, gate 4°, ledge 4°, chock 3°.
- **Fixes made during testing:**
  - The gem itself toppled the board. Fixed by a heavier board leaning 24°.
  - A side hit on the crane bucket dipped the gate long enough for the gem to escape. Fixed by more crane damping and a heavier counterweight.
  - A cannonball wedged in the gate slot. Fixed by making the sunk gate sit flush and the terrace steeper.
- **Shortcut found:** one 2-shot win, [68°, 54°]. It works only at about 67.5–68.5° then exactly 54°, and wins 1 time in 9 at ±1°. It is a precision-only fluke; I left it in and the tests record it.
- The explorer also found other 3-shot wins that use cannonball effects (38–67% reliability). None is shorter than the intended route.

## The Broken Crossing — "anticipate physical consequences"
- **Scene:**
  - The gem sits behind a tall door on a terrace.
  - The drawbridge on the far lip leans over the ravine, held by a rope to a post at the back. The bridge planks are rotten (1 hit). The post needs 4 hits.
  - The old span stands upright on the near lip on a stiff hinge. Pushed, it falls across the ravine.
- **Mastery (4, ★★★):** push the span (≈20°). It leans on the upright drawbridge. Break the drawbridge (≈32°), and the span drops flat across the ravine. Open the door, 2 hits at ≈38°.
  - 100% of 24 runs win with random ±0.5–1° error on every shot.
  - The explorer found 24 four-shot variants, e.g. [25.75, 31.75, 35.5, 35.5].
- **Ordinary (6, ★★):** break the post, 4 hits at ≈46°. The falling drawbridge knocks the span onto the causeway and lies flat. Then open the door, 2 hits.
- **Consequences:**
  - Open the door before the crossing is ready: the gem rolls down and rests against the bridge. Breaking the bridge then drops it into the ravine (stuck card); a slow gem also can't climb the plank.
  - Push the span first: it props up the drawbridge, so cutting the rope no longer lowers it. You must break the bridge instead.
- **Aim windows:** span 18°, door 6.5°, post 20°, bridge 5.5° once the span leans on it (it is hidden by the span at the start).
- **Fix made during testing:** cannonballs used to pile against the span's end and block the gem. A thinner span solved it.

## The King's Balance — "plan interconnected decisions"
- **Scene:**
  - The crane gate needs **both** ledge stones in its bucket; one stone plus a ball does not tip it.
  - The drawbridge basket tips with **one** stone.
  - The ledge has two chocks: the open-end chock releases stone B toward the bridge basket; chock A holds stone A over the bucket.
  - Breaking the ledge drops A into the bucket, while B (at the bucket's edge) rolls off to the bridge.
  - The gate needs 4 hits. Two causeway stones block the path behind a curb, and the basin only holds about two stones.
- **Forgiving 3★ routes (6):**
  - [52 chock, 16 curb, 32×4 gate] wins 71% under random ±0.5–1° error.
  - [49 ledge, 16 curb, 32×4 gate] also wins.
  - The gate is only visible once the bridge is down.
- **Precise routes:** split the stones and add cannonballs to the bucket (e.g. [65.5, 69, 68.75, 16], 4 shots). These win about 4% under aim error.
- **Traps:**
  - Clear the curb before the bridge stones go down and three stones fill the basin; the gem bounces out (stuck card).
  - Using the stones on the crane leaves the bridge needing cannonballs in its basket.
  - Breaking the bridge drops the gem.
- The explorer confirmed 64 wins (1 in 4 shots, 7 in 5, 28 in 6, 28 in 7). It did not find the forgiving gate routes (beam limit); they were confirmed by replay and in the browser.
- **Honest assessment:** this is harder than the Orchard by shot count (6 vs 4 forgiving), and its traps are real and persistent. But much of its difficulty comes from chaotic stone and crane dynamics, not clean interlocking decisions. Whether it reads as "Super Hard" rather than "hard and messy" needs your playtest. It is the level most likely to need another design pass.

## Solver limits
- **Not exhaustive.** It is a beam search: 50–60 states per depth, up to 6–7 shots, over the target windows found by the aim preview (window centres, plus quarter points on moving parts).
- **Minimums are the lowest found**, not proven.
- **Restored states differ slightly from replays.** About 50–95% of found wins survive the full replay, and only replay-confirmed wins are reported.
- **Browser timing differs.** The game lets you fire while a slow stone or ball is still rolling. Every route above was also played in the real page by `e2e.py`.
