# Milestone 17: Hybrid Physics Prototype, Technical Report

**Level:** The Gem Cradle (one level, as the brief asked)
**Player page:** `hybrid/index.html` (published as `/core-cracker/hybrid/`)
**This report contains the solutions. Keep it away from blind playtesters.**

---

## 1. What was built

The level is one hand-tuned puzzle. Everything in it is a rigid body in a real 2-D physics engine. The player aims a cannon by dragging, Angry Birds style, and fires cannonballs. They can free the gem by brute force, by working a mechanism, or by setting off a chain reaction.

| Brief requirement | How it appears in the level |
|---|---|
| Damageable wooden structure | A **fence** of three nailed boards on a hinged sill. Each nail joint snaps when the force on it passes a threshold. |
| Working hinged lever / see-saw | A **see-saw catapult** on a wooden A-frame trestle. The gem rests on its low end against an iron counterweight lip. |
| Heavy ball that rolls or falls | A **13 kg iron ball** on a sloping hanging shelf, held back by a wooden **peg** through the shelf. |
| Protected gem | The fence blocks direct shots, and a plank **canopy** blocks lobs from above. |
| Physical chain reaction | Peg snaps → ball rolls off the shelf → ball drops about 9 m onto the high end of the see-saw → the see-saw swings about 45° → the gem is flung into the canopy and out of the cradle. |
| Destructible connections | Board nails, the tie peg and the shelf peg are breakable weld joints. |
| Hinges / joints | Fence sill hinge (limited), see-saw hinge (limited), and a rope tie (rigid distance joint) from the fence top to a peg on the canopy. |

**Win condition (not shown as a rule):** the gem wins if it is thrown more than 2.5 m from its cradle, falls to the table, or is struck hard. A hard strike means contact faster than 10 m/s with a cannonball, the canopy or the table. Slow ricochets of 2 to 9.8 m/s were measured in the sweeps and do not count.

**Stars:** 1 shot = ★★★, 2 shots = ★★, any more = ★. Best result is saved in `localStorage["hybrid.best"]`.

---

## 2. Validated solutions

Aims are given as **angle° : power (m/s)**. Power runs from 8 to 24 m/s; the page shows it as 0–100 %. Every route below was replayed in Node and in the browser test.

### ★★★ One shot: the iron-ball chain
- **Target:** the wooden peg holding the iron ball, the shelf near it, or the ball itself.
- **Example:** `49:22`
- **Chain:**
  1. The peg snaps at step 44.
  2. The ball reaches the see-saw at step 205.
  3. The gem is out at step 215, about 3.6 s after firing.
  4. The see-saw swings 43–46°.
- **Not a precision shot:**
  - About 85–91 one-degree × 1 m/s aim cells win this way.
  - About 61–65 % of all aims whose first contact is the peg, shelf or ball win.
  - Some misses graze the peg without snapping it, or snap it and the ball lands short.
- **Why it can be discovered:** the ball sits visibly above the high end of the catapult, wedged by a single peg. The player can see that dropping it would work the lever.

### ★★ Two shots: drop the fence, then hit the gem
- **Shot 1:** knock out the **tie peg** on top of the canopy's left end. The rope goes slack and the leaning fence swings down flat on its hinge, away from the gem.
  - Example: `48:11`
  - About 38 aim cells hit the peg; about 28 of them drop the fence.
  - Low-power lobs work well.
- **Shot 2:** a near-flat shot into the exposed gem or its cradle.
  - Example: `15:22`
  - After the fence falls, **181 of 1,479 aim cells win**.
  - The result held for every fence-drop variant tested, and for any idle time before the second shot (16/16 delays tested).

### ★ Three or more shots: smash through the fence
- Hit the boards directly; each solid hit snaps one or more nail joints.
- **Example:** `8:12`, `8:24`, `18:16` (the tie stays intact).
- **Random "brute-force player" model:** 60 games, aiming only at boards or at the gem.
  - Most games end in 3–5 shots.
  - A lucky break sometimes clears the line in a single board hit, giving 2 shots.
  - Stray lobs often knock the tie peg out by accident, which turns into the ★★ route.

### Unintended routes (evaluated, left in)
- **11 of 1,479 first-shot aims win without the peg snapping:**
  - 5 cells (max-power, low-angle board hits): a board is hurled into the cradle.
  - 4 cells: shelf hits that bounce the ball over the peg. This is the same mechanism as the chain.
  - 2 cells: near-vertical shots.
  - All are rare and need near-maximum power, so they are not a reliable shortcut.
- **A lone cannonball on the see-saw can never launch the gem** (0 of 34 aims). The counterweight is tuned so only the iron ball can: it is about 5× heavier than a cannonball, falls about 9 m, and carries about 186 N·s of momentum against about 50 for a shot.
- **The right wall was removed.** In the first design, high shots bounced off an invisible right wall, dropped 20 m onto the see-saw and won. Shots that leave the right edge are now simply gone.

---

## 3. Physics engine summary

| Item | Detail |
|---|---|
| Engine | **Planck.js 1.5.1** (MIT), a JavaScript port of Box2D. Vendored at `hybrid/planck.min.js` with its licence; no CDN. |
| Units | Metres, kilograms, seconds. Board is 18 × 30 m, gravity 10 m/s² (y points down). |
| Time step | Fixed 1/60 s, 10 velocity / 8 position iterations. The browser uses an accumulator (up to 5 steps per frame), so frame rate never changes the physics. |
| Tunnelling | Continuous collision is on and cannonballs are bullets. A test checks that no shot ever ends up inside the table. |
| Breakable joints | Weld joints. Each step, `getReactionForce` is compared with a threshold (nails 180 N, tie peg 150 N, shelf peg 100 N; the peg carries 76 N at rest). |
| Hinges | Revolute joints with angle limits (fence sill, see-saw). The fence tie is a rigid distance joint. |
| Start state | On load, the level settles until every body is asleep (590 steps). Play therefore starts from one identical resting state, and idle time before the first shot changes nothing; the test confirms bit-identical results. |
| Aim preview | Replays Box2D's own integrator for a free ball, checking overlap at four sub-steps per step (as the bullet's swept collision does) and stopping at the first contact. It never simulates what happens after contact. |
| Material feel | Wood 0.7 kg/m², iron 7.5, cannonball 9. Friction and restitution are set per material. |

---

## 4. Tests

### Automated physics tests
`node hybrid-dev/tests.js`: **21 passed, 0 failed**.

- **Rest:** 30 s untouched; nothing moves more than 1 cm, nothing breaks, no win.
- **Replay:** four shot sequences, five runs each, bit-identical. A shot fired after 500 idle steps gives the same result as one fired at once.
- **Preview vs reality:** 748 aims.
  - 719 first contacts are the predicted part.
  - 29 graze two touching parts at the predicted spot (for example the seam between two boards).
  - 0 real misses.
  - Before contact, the arc matches the simulated flight exactly (0 m deviation).
- **No tunnelling** into the table.
- **Momentum:** a cannonball on the see-saw never launches the gem.
- **Chain:** events in order (peg snap → ball reaches see-saw → gem free); see-saw swing measured.
- **Fence:** knocking the tie peg out drops the fence flat; board hits break nail joints but leave the tie alone.
- **Strategies and stars:** the three sequences above give exactly ★★★, ★★ and ★.
- **Window sizes:** chain target ≥ 60 cells; non-chain one-shot wins ≤ 12; finishing window after the fence drops ≥ 100.
- **Step cost:** about 0.03 ms per 1/60 s step in Node during the chain reaction.

Other analysis tools in `hybrid-dev/`:
- `first.js`: first-contact × outcome sweep over every aim.
- `brute.js`: random brute-force player model.
- `why.js`: shows which joints broke in a sequence.
- `debug.html`: plain renderer with `shots=`, `fire=`, `aim=` and `strip=` parameters.

### Browser tests
`python3 hybrid-dev/e2e.py`: **ALL PASS**. Headless Chromium with mobile emulation and touch events, at 375×667, 390×844, 430×932 and 360×740 CSS px, 3× pixel ratio.

- The page fits, and the Fire button is on screen without scrolling.
- A real touch-drag (pull back down-left) sets the expected angle (36.9°) and power.
- The preview arc matches the in-page physics.
- Full sessions played through the page's Fire button award ★★★ / ★★ / ★ with the right shot counts.
- No page errors.
- About 60 fps during play.
- With the CPU throttled to simulate slower hardware (4× / 6×), it ran at **57 / 49 fps**. This followed caching the static backdrop; before that it was 35 / 30.

**Not done:** no testing on a real iPhone or other physical device. Touch behaviour, audio unlock, Safari rendering and real-device frame rate still need the owner's and Amy's playtest.

---

## 5. Player-facing page

- **Aiming:** drag anywhere on the table and pull back away from the target, like a slingshot. A longer pull gives more power. The barrel and readouts follow the finger.
- **Fine adjustment:** ▾▴ change the angle by 1°; −+ change power in small steps. Keyboard arrows also work.
- **Firing and retry:** the **Fire** button fires; it waits ("Settling…") until everything stops. ↺ retries.
- **Preview:** a dotted arc to the first contact, with a ring at the contact point. A small arrow marks arcs that leave the top of the view.
- **Feedback:**
  - impact flashes and splinters;
  - sparks on iron and a snap sound when a joint breaks;
  - a chime and burst when the gem cracks;
  - a light screen shake (turned off with reduced motion);
  - a shot counter and best stars.
- **Win screen:** animated stars, the shot count, the star thresholds and **Retry for ★★★**. It gives no hints.
- **Visuals:**
  - Tabletop Workshop palette: pegboard wall, wooden table, brass cannon on a carriage.
  - Boards with nails; nail heads vanish when a joint snaps.
  - Brass hinge bolts and a visible rope tie.
  - Dark iron ball and cannonballs, a faceted gem.
  - The only labels are the title, goal line and controls.

---

## 6. Can this architecture support 100–200 levels?

**Yes for the engine and runtime, with work needed in content tooling.**

**What carries over unchanged:**
- **Engine:** Planck/Box2D handles this scene at about 0.03 ms per step. Scenes with 10× more bodies would still fit a phone's frame budget. It is a mature, maintained engine, and the same Box2D model exists natively (box2d v3, or Unity 2D physics if the game is ported).
- **Determinism:** fixed step plus settle-to-sleep makes every level replayable. Level validation can therefore be automated: the sweep and solver scripts here are reusable as-is.
- **Generic rendering:** `play.js` draws from each body's `kind`, so new levels only need new part kinds when a new *type* of object appears.

**What must be built before scaling:**
1. **Level data format.** `LEVEL.build()` is code today. For 100+ levels, it should become JSON (parts, joints, break forces, materials) plus a small editor or a prefab library: fence, see-saw, shelf-and-peg, canopy, tie and so on.
2. **Automatic validation in CI**, run for every level:
   - rest stability;
   - replay identity;
   - star-route existence;
   - window sizes for each star tier;
   - a budget for stray one-shot wins.

   Each check is a few minutes of CPU at the current sweep density, and can be parallelised.
3. **Tuning cost is the real limit.** This one level took many iterations. Physics puzzles are chaotic near thresholds: break forces, counterweight mass and the cradle stop all interact. A library of pre-tuned, reusable mechanisms is the only realistic way to reach 100–200 levels. A design rule set also helps, for example: "a mechanism target must win in ≥ 50 % of its hits"; "no stray one-shot route above 1 % of aim space".
4. **Robustness to player timing.** The player can only fire when everything is at rest, and the start state is a sleeping rig, so results are reproducible. Shots fired mid-motion are deliberately not allowed; allowing them would need fresh analysis.
5. **Cross-platform determinism.** Bit-identical replays hold within one JavaScript engine. A different browser or CPU can differ in the last float bits, which can amplify in chaotic scenes. This does not matter for single-player star scoring. It would matter for shared replays or leaderboards (record the outcome, not just the inputs).

**Bottom line:** the runtime scales. Content production is the cost driver, and it needs a data format plus an automated validator before a campaign starts.

---

## Milestone 18A update: point-to-aim cannon controls

**What changed (controls only):**
- **Aiming:** the slingshot pull-back is gone. Touching the table points the barrel from the cannon toward the finger, and dragging keeps it following. The finger can be anywhere: holding it far out in the open air gives fine control and keeps it off the puzzle. Lifting the finger keeps the aim. Arrow keys nudge by 0.5° on a desktop.
- **Power:** fixed at **20 m/s** (`Hybrid.FIXED_POWER`); the player no longer sets it.
- **Firing:** only a completed tap on the large FIRE button fires. It is disabled ("Wait…") until everything has settled, so repeated taps fire once.
- **Removed:** the angle and power steppers. A small angle readout sits above the cannon.
- **Gestures:** page scrolling, pinch zoom and double-tap zoom are blocked during play. A second finger on the table is ignored.

**Not changed:** level geometry, Planck.js settings, mechanisms, the win rule, the star thresholds, and the physics code. The only addition to `sim.js` is the `FIXED_POWER` constant.

**Effect of fixed power on the solutions.** All three routes still exist at 20 m/s; only the angles changed. The aims in sections 2 and 4 used varying power and are kept as engine-level references.

The power was chosen by sweeping 12–24 m/s in 0.5° angle steps (`hybrid-dev/fixedpower.js`, `fixedpower2.js`):
- **12 and 14 m/s:** no one-shot win at all.
- **20 m/s:** the widest set of routes, so it was chosen.

**Solution angles at 20 m/s:**

| Tier | Angles | Window |
|---|---|---|
| ★★★ chain | 49–56° (example 51°); also 80–82° | ≈10° of one-shot winning angles in total |
| ★★ fence drop, shot 1 | 34–37° (example 35.5°); also 4.5–6° | ≈9.5° of fence-dropping angles |
| ★★ finisher, shot 2 | 14–19° (example 16.5°) | 15° of winning angles after the drop |
| ★ boards, then finisher | Example 11.5°, 6.5°, then 14.5°; the tie stays intact | — |

**18A tests:**
- **`node hybrid-dev/tests.js`:** 27 passed, 0 failed. This includes the three routes at fixed power and the three window sizes.
- **`python3 hybrid-dev/e2e.py`:** ALL PASS. Headless Chromium with iPhone viewports (375×667, 390×844, 393×852, 430×932, 360×740), 3× pixel ratio, real touch events. It checks:
  - the barrel points at the finger, with at most 0.4° error at seven points across the table;
  - a drag sweep turns it smoothly, and the aim is kept on lift;
  - taps, lifts and two-finger pinches never fire, and the page neither scrolls nor zooms;
  - FIRE launches along the dotted arc with 0 m deviation over 65 steps;
  - three fast FIRE taps give one shot;
  - ↺ and "Retry for ★★★" work;
  - the ★★★ / ★★ / ★ routes played by touch + FIRE score 3 / 2 / 1 stars;
  - about 60 fps, with no page errors.
- **Not done:** real-device testing.

---

## 7. Files

- **`hybrid/`** (published):
  - `index.html`: page and UI
  - `play.js`: input, loop, rendering, stars
  - `sim.js`: physics level, shared with Node
  - `planck.min.js` and `PLANCK-LICENSE.txt`
- **`hybrid-dev/`** (published, not linked from the game):
  - `tests.js`, `e2e.py`, `first.js`, `brute.js`, `why.js`, `debug.html`
  - this report
- **Untouched:** Drop Gate, M11–M13, Rig Lab, Three-Star, the Unity project, and Git history.
