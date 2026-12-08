# M24 — The Stone Orchard: developer report (contains solutions, do not share with testers)

Player page: `m24/`. Explorer: `node m24-dev/solver.js [depth] [beam] [step]` (last run in `solver_results.txt`).
Physics tests: `node m24-dev/tests.js` (30/30, `test_results.txt`). Browser check: `python3 m24-dev/e2e.py`.
Quick what-if: `node m24-dev/probe.js '[[a,b,c]]'`.

## The level
- **Right:** the gem sits behind a gate on a terrace. A crane on the terrace holds the gate up with its counterweight. When its long arm is weighed down, a rod pushes the gate down into a slot. A bucket hangs on that arm under a timber ledge. The **great stone** sits on that ledge, held on its open (left) end by a chock.
- **Middle:** the orchard slope runs down to a ravine. A **drawbridge** stands on the far lip, leaning back toward the orchard, with a timber basket on its ravine side. Enough weight in the basket tips it across the ravine. While it stands, it also stops the gem at the edge.
- **Left:** two **orchard stones** sit on the causeway against a tall timber curb. They block the way to the basin, which is sunk into the table.
- Budget: 10 shots. Stars: ★★★ 3 shots, ★★ 4–5, ★ up to 10. Everything is real Planck.js physics: no scripts, immunity or shot-order code.

## The decisions
- **The great stone has two uses, and you get one.** Break the ledge and it drops into the crane bucket, which opens the gate. Break the chock and it rolls off the open end into the bridge basket, which lowers the bridge. Once it is used, the other mechanism must be done another way.
- **The other way:**
  - The gate can be broken (2 hits), once the lowered bridge exposes it.
  - The bridge basket can be loaded with cannonballs: lob them, or land them on the ledge so they roll off its end into the basket.
- **Order matters, and the results stay:**
  - Lower the bridge before clearing the stones and it lands on them, not flat.
  - Break the bridge instead of lowering it and the gem falls into the ravine (stuck card).
  - Shoot the ledge area carelessly and a ball can roll into the chock and send the great stone to the bridge.
- **The stones** must be cleared (curb, 11.5° window) before or after the bridge, with different results.

## Best strategies found (all replayed in the real game)
| Shots | Sequence | What it does | Aim tolerance |
|---|---|---|---|
| **3 ★★★** | 68.5, 66.25, 16.5 | ledge (stone → crane) · a ball lands on the ledge and rolls into the bridge basket · curb | 21/27 at ±0.5° on every shot, 12/27 at ±1° |
| 3 ★★★ | 32, 49, 16.5 | a ball shot at the bridge drops into its basket · ledge · curb (the gem's arrival tips the weighted bridge) | 27/27 at ±0.5°; first shot window 31.5–32.5° |
| 4 ★★ | 16.5, 52.5, 31.75, 31.75 | curb · chock (stone → bridge) · gate ×2 | 43/81 at ±0.5° |
| 4 ★★ | 49, 28, 28, 16.5 | ledge · two balls into the bridge basket · curb | |

The explorer confirmed 212 wins by full replay: 12 in 3 shots, 62 in 4, 68 in 5, 70 in 6. No 1-shot win (0.25° census). No 2-shot win (2° grid of both shots).
3 shots is the lowest **found**, not proven. The search is a beam search over target windows (80 states per depth, window centres plus quarter points on moving parts), not an exhaustive search of all angles.

## How the explorer works
- **Actions are targets, not angles.** The aim preview is swept 1–89°, and consecutive angles with the same first contact form one window. Each window is tried at its centre; buckets and baskets are also tried at quarter points.
- **Snapshots avoid re-simulating shared prefixes.** Children are made by restoring a snapshot of every body, its damage and the cannonballs into a fresh world. Restores lose contact warm-starts, so every win is re-verified by a full deterministic replay; about 80% survive.
- **States merge by physical facts** (what's broken, where the stones, gem, bridge and crane are, how many balls sit in each zone). A diversity quota keeps different approaches alive.
- **Each win is classified by the mechanisms used**, which separates real approaches from aiming variations. Reliability is measured with random aim error on every shot.

## Limitations to know
- The best 3-shot routes rely on cannonballs ending up in the bridge basket. Their windows are narrower (about 1–3°) than the forgiving 4-shot routes, which use 4–12° targets. That is why ★★★ sits at 3 and ★★ covers the forgiving routes. To make ★★★ forgiving-only, lean the bridge further back so a single ball can't tip it; that removes the 3-shot routes and makes 4 the minimum.
- The beam missed some valid 4-shot routes (the gate-breaking route above was confirmed by hand), so approach counts are a lower bound.
- Engine change: one dev-only option (`new Game(level, {noSettle:true})`) used by the explorer's restore. Gameplay is unchanged.

## Follow-up (Dec 8): basin and the bridge trial
- **The basin:**
  - It is a pit sunk into the table at x 5.6–10.4 m, 0.9 m deep, with a low stone lip on the cannon side. The causeway runs down into it from the right.
  - It is now drawn as a stone-lined bowl with brass rims at both lips, a soft gem-coloured glow and a gem mark on its back wall. This is a visual change only.
  - Victory needs the gem's centre between the basin walls, below the rim line or resting on whatever already lies in the basin. The gem must also be moving slowly and stay there for 20 steps (a third of a second), so a gem bouncing across the basin no longer counts.
  - New tests: a gem dropped into the basin wins; a gem stopped behind the orchard stones or on the table outside the lip does not; the winning routes win only once the gem has rolled down the causeway into the basin.
- **The bridge trial, not adopted:**
  - Leaning the bridge back 17–19° did not remove the 3-shot routes, and at 20° the great stone can no longer lower it.
  - A stiff hinge (friction brake, 80–130 N·m) did remove every 3-shot route. But it also stopped cannonballs in the basket from ever lowering the bridge. Using the great stone on the crane then became a dead end.
  - With the brake at 100, the explorer found no win in 4 or fewer shots (its beam missed the 4-shot route below). Every win it confirmed was 5–6 shots, and all of them used the great stone on the bridge (`bridge_trial_results.txt`). Only one 4-shot route remained, confirmed by hand: curb, chock, gate ×2.
  - That fails the condition of keeping several forgiving 4-shot strategies, so the bridge is unchanged. The puzzle is identical to the preserved copy at `m24-v1/`.
- **Re-run on the published build:**
  - The physics tests pass, 37/37.
  - The explorer confirmed 211 wins by full replay: 12 in 3 shots, 62 in 4, 68 in 5 and 69 in 6. The strategy groups are the same as before.
  - The browser check passes on four phone sizes.
- **Option without changing the puzzle:** set ★★★ to 4 shots. The precise 3-shot routes would then earn no more than the 4-shot strategies.

## Scoring adjustment (Dec 8, afternoon)
- **New thresholds:** ★★★ for 4 shots or fewer, ★★ for 5, ★ for 6–10 (`stars: { three: 4, two: 5 }`). Physics, geometry and the bridge are unchanged, and the 3-shot routes still exist and score ★★★.
- **Previous version kept:** the build before this change is at `m24-v2/` (★★★ = 3). The original M24 is at `m24-v1/`.
- **Physics tests:** 42/42 pass.
  - The score mapping gives ★★★ for 1–4 shots, ★★ for 5 and ★ for 6–10.
  - Real wins in 4, 5 and 6 shots score ★★★, ★★ and ★ (a 4-shot route after 0, 1 and 2 wasted shots), and a 7-shot win scores ★.
- **Browser check:** the win card shows 3/2/1 lit stars for 4/5/6-shot wins and the legend "★★★ 4 shots or fewer · ★★ 5 · ★ 6–10". All four phone sizes pass.
- **Finding for the benchmark:** the page lets the player fire as soon as the main pieces stop. It does not wait for a slow cannonball or a great stone still rolling on the table, which the test harness does. So a route replayed headless can play out differently in the browser. Seen here: on the "great stone to the bridge, break the gate" route, the third shot at 31.8° in the page missed the gate (no damage), while the headless replay damaged it. Separately, that route's two gate hits are sensitive to the exact angle even headless (31.8° and 32.5° win; 30–31.5°, 32° and 33° do not). Future levels should judge reliability with browser-timed replays as well as the headless explorer.
