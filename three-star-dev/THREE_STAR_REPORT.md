# Core Cracker — Milestone 16: Three-Star Challenge technical report

**SPOILERS: this report contains every solution.** Do not open it until you and Amy have finished blind playtesting.

Written by Claude, 6 Dec 2026.

## 1. What changed in gameplay

- **No shot limit.** The puzzle can always be finished, however many shots it takes. The counter shows **Shots: n** instead of remaining ammo.
- **Stars for efficiency, awarded on completion:**

  | Puzzle | ★★★ | ★★ | ★ |
  |---|---|---|---|
  | Cascade | 1 shot | 2 shots | any solve |
  | Trapdoor | 2 shots or fewer | 3 shots or fewer | any solve |

- **Thresholds stay hidden until after the first completion,** so the first solve is not spoiled by a target number.
- **The win panel:**
  - pops the stars in one by one;
  - says "Solved! Could it be done in fewer shots?" on a first solve that is under ★★★;
  - then shows the thresholds;
  - makes **Retry for ★★★** the main button whenever three stars were not earned.
- **Best result** per puzzle is stored on the device. It appears under the shot counter and on the selection page. It never goes down.
- **A jammed rig is detected.** After every shot the page searches the engine's own rules from the current state; it holds no stored solutions. If nothing can crack the vault any more, it says the rig is jammed and the Retry button pulses.
- **Less clutter:**
  - the beam totals readout and the distance numbers are gone;
  - only tick marks and the masses remain;
  - each rules sheet has 4–5 short lines.
- **Every landing is reported,** for example "The 3 t ball landed on the trapdoor."

The Milestone 15 Rig Lab is untouched: `rig-lab/` was not modified. The experiment lives in `three-star/`, with a copy of the engine, and in `three-star-dev/`.

## 2. Architecture additions

**Engine** (`three-star/rig.js`): a copy of the M15 engine with two small additions:
- hanging weights can carry a visual offset (`loc.dx`) that also moves their hit box;
- resting landings are logged.

The rules are unchanged.

**Level format:** `"ammo": 99` and `"stars": {"three": n, "two": m}` were added. Any win above `two` shots earns one star.

**`three-star/reach.js`:** a configuration graph that ignores the shot count. It provides:
- `shotsToWin`, used by the tests;
- a time-sliced `shotsToWinAsync`, used by the page to detect jams.

**`three-star-dev/solver3.js`:** builds the full reachable configuration graph, then:
- computes the true minimum shots by reverse search from the winning configurations;
- enumerates every effectful, cycle-free winning plan up to the minimum plus 4 shots;
- keeps only **minimal** plans, where no subset of the shots, of any size, still wins. This removes padding, repeated toggles and redundant shots;
- groups the minimal plans into strategies, treating identical parts as the same target;
- splits the strategies into star tiers by length;
- lists moves that jam the rig and runs random-target players.

## 3. Puzzle 1 — Cascade (moderate)

**The rig:**
- An **upper beam** holds a loose 3 t ball at its pivot. It is balanced by a 1 t weight on the left and a 2 t weight on the right.
- A **lower beam** is tipped left. Its loose 2 t ball rests against the left peg. Three 1 t weights hang on its left side, one far out and two near the pivot. A 1 t and a 2 t weight hang on its right.
- A 2 t weight hangs from a hook above the lower beam's right side.
- The vault (CRUSH 2) sits beyond the lower beam's open right end.

| Stars | Strategy | Idea |
|---|---|---|
| ★ (3 shots) | Cut all three left weights | The obvious one: remove the weights that hold the lower beam down. Cutting any two only levels it. |
| ★ (3 shots) | Cut both near-left weights and drop the hanging 2 t weight | A mixed version of the same idea. |
| ★★ (2 shots) | Drop the hanging 2 t weight **and** cut the **far-left** weight | Add weight to the right and remove the weight that counts most. Cutting a *near* weight instead only levels the beam. |
| ★★★ (1 shot) | **Cut the upper beam's left weight** | The upper beam tips and its 3 t ball rolls off. The ball lands on the far right of the lower beam and outweighs everything, so the lower beam tips. Both balls roll off into the vault. |

**Solver findings:**
- 355 reachable configurations; minimum 1 shot.
- 342 winning plans enumerated, of which **15 are minimal**; the 327 padded plans are excluded.
- Strategies by tier: 1 at three stars, 1 at two, 2 at one.
- Random-target player: ★★★ 16%, ★★ 18%, ★ 47%, jammed 19%.

**Jams:** it is possible to jam the rig, but only 3 or more shots in. An example is cutting a near-left weight, then the big right weight, then the upper-right weight.

## 4. Puzzle 2 — Trapdoor (deeper)

**The rig:**
- A **gate** holds a 3 t ball. The rail **switch** points the ball at the vault, which looks correct, but the drop lands on a closed **trapdoor** above the vault (CRUSH 3).
- The trapdoor carries two tags:
  - the **green plunger**, under the right end of a beam that is tipped left by three 1 t weights (one far, two near) against one 1 t weight on the right;
  - the **blue lever**, which is hidden behind a guard shutter that the **orange lever** opens.

| Stars | Strategy | Idea |
|---|---|---|
| ★ (4 shots) | Release the ball (it lands on the trapdoor), then cut all three left weights | The beam tips right onto the plunger, the trapdoor opens and the ball drops in. This is the natural "release first, then deal with the trapdoor" solve. |
| ★★ (3 shots) | Orange lever, blue lever, gate (in any order that puts orange before blue) | Line of fire: open the guard to reach the blue lever, which opens the trapdoor directly. |
| ★★★ (2 shots) | **Flip the switch, then release** | The ball drops onto the beam's far right instead. Its weight tips the beam onto the plunger, which opens the trapdoor, and the ball rolls off the end straight through it. **The ball opens its own door.** |

**Solver findings:**
- 330 reachable configurations; minimum 2 shots.
- 1,674 winning plans enumerated, of which **20 are minimal**.
- Strategies by tier: 1 at each tier.
- **No move can jam this rig.**
- Random-target player: ★★★ 3.9%, ★★ 5.6%, ★ 80%.

**Deeper than Cascade:**
- The ★★★ insight chains four mechanisms: switch, beam, plunger and trapdoor.
- The tempting route that looks right (the switch already "points at the vault") is exactly the one-star path.
- Random play reaches ★★★ only 4% of the time, against 16% for Cascade.

## 5. Validation results

**`node three-star-dev/tests3.js`: ALL PASSED (157 checks).** Per puzzle it checks:
- the rig is at rest, there is no practical shot limit, and the thresholds are correct;
- the verified minimum shots, and that ★★★ is achievable;
- the exact strategy count in each tier;
- **no unintended shortcut** (every minimal plan within the ★★★ or ★★ threshold is an intended one);
- lower-tier strategies are not supersets of the ★★★ strategy;
- every counted plan is minimal, with no repeated targets;
- every intended plan wins and earns exactly its star tier;
- plausible non-winning sequences do not win;
- jams are detected;
- **the jam detector never calls a solvable rig jammed and never misses a jammed one**, across all reachable configurations;
- deterministic replay ×20, including every animation frame;
- every reachable configuration is consistent;
- first contact is verified independently on every shot from every configuration;
- the outcome is identical across each aim window.

**`python3 three-star-dev/e2e3.py <url>`: 234 passed, 0 failed.** This ran in headless Chrome at iPhone SE, iPhone 15 and Pro Max sizes with touch emulation. For each puzzle it checks:
- the rules sheet shows on the first visit;
- the board and Fire button fit without scrolling;
- thresholds and best are hidden before the first win.

It then plays four sequences by tapping only, in this order:
1. a one-star plan;
2. a two-star plan;
3. a three-star plan;
4. a one-star replay.

Each sequence checks:
- that each tap selects the intended part;
- the exact number of stars awarded;
- that the thresholds appear after the win;
- that the button reads "Retry for ★★★" below three stars;
- that replay resets the rig;
- that **the best result stays at 3★ after the worse replay**.

The test also checks that a jam is reported in Cascade, and that the selection page shows 3★ for both puzzles afterwards.

## 6. Honest assessment

- **What this adds:** each puzzle now has three different *kinds* of solution, not three lengths of the same one:
  - Cascade: remove weight; add weight in the right place; use the other rig.
  - Trapdoor: brute force on the beam; the lever chain; let the ball do it.

  The first solve is always reachable, and the win panel invites the question "could I have done that in fewer shots?"
- **Risks:**
  - **Cascade's ★★★ is a single shot at a visible target,** so about 1 in 6 random first shots finds it by accident. A player who stumbles on it gets no reason to replay. I kept it because the cascade is a satisfying thing to watch, but it is the weaker of the two.
  - **The tiers are thin.** Trapdoor has exactly one strategy per tier, and Cascade one or two.
  - The ★★ strategies depend on the "distance matters" rule (Cascade) and on reading colour tags (Trapdoor). Whether players treat these as insight or as rule-reading is a playtest question.
- **Live check:** I checked the published GitHub Pages in the Claude desktop app's built-in browser (Chromium) at a 390×844 viewport:
  - every intended star plan of both puzzles, run against the published files, earns its expected tier;
  - on the live page I played Trapdoor by clicking: 2★ in 3 shots, then Retry for ★★★, then 3★ in 2 shots;
  - the best result was stored correctly, then I cleared the test data.
- **Not tested:**
  - no real iPhone and no Safari (WebKit) engine;
  - sound was not verified.

---

## 7. Update after the first playtest: Trapdoor redrawn (`?level=t3`)

**Feedback:**
- The owner finished with the levers and found that the two-shot solution "wasn't even remotely clear as a possibility".
- Amy found "so much weird stuff" on the board that she couldn't work out the puzzle.

**What changed.** The selection page now points to the new version. The original stays playable at `?level=t2`.

- **Fewer parts, one mechanism chain.** The puzzle is now a ball, one switch, a seesaw, a pull rod and a trapdoor over a safe. The levers, the guard shutter, the colour tags and the decorative brackets are gone.
- **Tabletop Workshop look** (`three-star/workshop.js`, drawing only):
  - a wooden seesaw on an A-frame stand;
  - cast-iron weights on chains, sized by mass;
  - a bolted 3 t iron block that visibly can't be shot loose;
  - rails with sleepers, the unused branch still solid but dimmer, and a lip where each rail ends;
  - a brass switch blade;
  - a red gate latch;
  - **a visible spring and rod from the seesaw's right end to the trapdoor hinge**, in place of colour tags;
  - a safe with a "≥3t" plaque and the gem in a window;
  - a brass cannon on a carriage;
  - no grid, and no text on the board except masses.
- **Consequences shown only for the part being aimed at:**
  - Aiming at the gate draws the ball's route with the switch as it is now, and where it will land.
  - Aiming at a weight draws where it will fall.

**Solver** for `t3`:
- 146 configurations; verified minimum 2 shots; no moves that jam the rig.

| Stars | Strategy |
|---|---|
| ★★★ (2 shots) | **switch, then gate.** The ball lands on the far right of the seesaw. Its weight tips the seesaw, the right end pulls the trapdoor open, and the ball rolls off through it. |
| ★★ (3 shots) | Gate, plus cut the **far 1 t** and the **2 t** weights. Both count 2 against the bolted 3 t block's 3, so the seesaw tips right and pulls the trapdoor open. |
| ★ (4 shots) | Gate, plus cut both small near weights and one of the two "2-count" weights. Two strategies. |

Random-target play: ★★★ 2.5%, ★★ 10.6%, ★ 86.8%.

**Tests:**
- `tests3.js`: **311 checks pass**, now covering all three levels.
- `e2e3.py`: **345 browser checks pass** at three iPhone sizes, including every star tier of t3 played by touch.
