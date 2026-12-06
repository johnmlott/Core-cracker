# Core Cracker — Milestone 15: Rig Lab technical report

**SPOILERS: this report contains every solution.** Do not open it until you and Amy have finished blind playtesting.

Written by Claude, 6 Dec 2026.

---

## 1. What was built

`rig-lab/` is the player-facing prototype. It contains no solutions.

| File | Purpose |
|---|---|
| `index.html` | Level select: six puzzles in three mechanism families. Completed puzzles turn green (kept in localStorage). |
| `play.html?level=p1` … `p6` | The player |
| `rig.js` | Deterministic mechanism engine. The same file runs in the browser, the solver and the tests. |
| `play.js` | Renderer and animation. It never decides an outcome. |
| `levels/p1.json` … `p6.json` | Puzzles in the reusable JSON format (§3) |

`rig-lab-dev/` holds the developer material, all with spoilers:

- `solver.js`: the exhaustive solver;
- `tests.js` with `expectations.js`: unit and design tests;
- `e2e.py`: headless-Chrome phone tests;
- `solver-report.txt`: generated output;
- this report.

Nothing outside these two folders was changed. Drop Gate, the M11–M13 pages, the Unity project and all Git history are untouched. CorePhysics was not used or extended.

---

## 2. Architecture (concise)

**The engine is a rules engine, not a physics simulation.**

- **State:** every part's dynamic state is a small, discrete set of values:
  - beam pose ∈ {left, level, right};
  - each object's location (hanging from cup *n*, sitting in cup *n*, on a hook, resting on a surface, queued at a gate, or gone);
  - lever and switch states, shutter open or closed, plunger pressed, vault cracked.
- **A shot:**
  1. trace a fixed-speed ballistic arc to its **first contact** (swept circle against oriented rectangles);
  2. apply that part's single effect: cut, flip, release, crack, or nothing;
  3. **settle**.
- **Settle** applies the published rules in a fixed order until nothing changes:
  1. beam pose from Σ mass × cup distance over **everything the beam carries** (hanging weights, weights in cups, loose balls);
  2. plunger presses;
  3. shutters (each lever or plunger *toggles* every shutter that carries its colour tag);
  4. loose balls roll to the low end of a tipped beam and stop at a peg or roll off;
  5. unsupported objects fall **straight down** onto the first surface below.
- **Determinism:** there is no randomness, no wall-clock time and no floating-point accumulation over time. The same shot from the same state always produces the same state.
- **Animation:** every atomic change records an animation frame (shot, cut, fall, tilt, slide, roll, toggle, shutter, crack). The browser tweens between frames. Cosmetic effects are presentation only and never feed back into the outcome: overshoot on beam tilts, impact sparks, dust, screen shake, vault shards and synthesised sound.
- **Aiming:** the aim snaps to the middle of whichever first-contact window the touch is nearest. The player therefore chooses *what* to hit and never threads a needle. ▲ and ▼ step to the next reachable target. The preview stops at the first contact and labels it ("the 2 t weight", "steel"). It never shows what happens after the hit.
- **Information shown, never solutions:**
  - masses on every object and distance marks on beams;
  - the live Σ readout under each pivot;
  - colour tags linking levers and plungers to shutters;
  - switch arrows, with the unused branch drawn dashed;
  - purple ↻ for self-flipping switches;
  - a faint plumb line showing where each held object would land *right now*;
  - a ghost outline for every open shutter;
  - the CRUSH rating on vaults;
  - a rules sheet on the first visit to each puzzle, reopenable from "How the rig works".

**Solver** (`rig-lab-dev/solver.js`):

- sweeps all 353 aim angles (0–88° in 0.25° steps) in every reachable state;
- groups them into first-contact windows and applies each distinct target once;
- **asserts that every angle in a window gives an identical result**;
- does a breadth-first search to the ammo limit;
- reports:
  - reachable states and distinct mechanism configurations;
  - every winning sequence, grouped into strategies (sets of effectful targets plus the win cause);
  - trap moves (an effectful shot from a still-winnable state into a state that can no longer win);
  - minimum shots, aim-window widths, and random-angle and random-target player win rates.

---

## 3. JSON level format (reusable)

```
{ "id", "title", "goal", "ammo", "viewTop", "startAim", "introRules", "rules": [...],
  "parts": [
    {"type":"steel"|"tray"|"deco", "x","y","w","h"}                        // deco = background, not solid
    {"type":"pit", "x","y","w"}                                            // objects falling here are lost
    {"type":"beam", "id","x","y" (pivot), "n" (cups each side), "u" (spacing), "tilt" (deg), "pegs":[left,right]}
    {"type":"weight"|"ball", "id","name","mass", "loc":{"kind":"hang","beam","at","len"} | {"kind":"cup","beam","at"} | {"kind":"hook","x","y","len"}}
    {"type":"lever", "id","name","color","x","y"}
    {"type":"plunger", "id","name","color","x","y","w", "beam","side"}     // pressed while that beam end is down
    {"type":"shutter", "id","name","x","y","w","h","open","drivers":[ids]}   // horizontal ones are hatches
    {"type":"track", "id","nodes":{n:[x,y]}, "next":{n: n2 | "drop" | {"switch":id,"options":[a,b]}}}
    {"type":"switch", "id","name","x","y","track","node","state","trip"}
    {"type":"gate", "id","name","x","y","node":"track:node","queue":[ball ids]}
    {"type":"funnel", "x","y","w","node"}                                  // supported, unused in M15
    {"type":"vault", "id","x","y","w","h","crush","glass":{"y","h"}}
  ]}
```

Each new puzzle needs only JSON. The solver and tests run against any level file. Use `node rig-lab-dev/solver.js rig-lab/levels/X.json` to get a design report.

---

## 4. Solutions and solver findings (SPOILERS)

Target IDs in brackets are the IDs used in the level files.

### Puzzle 1 · Tipping Point (balance intro, 2 shots)

**Setup:**
- The 2 t ball sits pegged at the left end (−3).
- A 2 t weight hangs at −1 and a 1 t weight at +2. The totals are 8 : 2, so the beam tips left.
- A 3 t weight hangs from a fixed hook above cup +2.

**Solution:** drop the hook weight into cup +2 (the totals become 8 : 8, so the beam levels) **and** cut the left 2 t weight, in either order. The beam tips right, the ball rolls off the open right end, and it lands in the vault (CRUSH 2).

**Trap:** cutting the 1 t weight on the right makes the right side lighter. The puzzle can no longer be won.

**Solver:**
- 14 states;
- 1 strategy with 2 orders;
- minimum 2 shots, with no 1-shot shortcut;
- random-target player wins 33.6%.

**It is deliberately easy**, as the teaching puzzle.

### Puzzle 2 · Counterweights (balance, trap and 2 strategies, 2 shots)

**Setup:**
- The beam is level at 7 : 7. The loose 2 t ball sits at −2, a 3 t weight hangs at −1, a 2 t weight at +2 and a 1 t weight at +3.
- There are no end pegs.
- The plunger under the left end toggles the glass shutter. The lever toggles the hatch above the vault (CRUSH 2).
- A 5 t weight hangs from a hook above cup −1.

**Strategy A, roll the ball in:**
1. Cut the left 3 t weight. The beam tips right and the ball rolls off onto the closed hatch.
2. Shoot the lever. The hatch opens and the ball drops into the vault.

The two shots work in either order.

**Strategy B, glass:**
1. Drop the 5 t weight into cup −1. The totals are 12 : 7, so the beam tips left, the plunger is pressed and the shutter opens. The ball rolls off the left end into the pit, but the totals are still 10 : 7, so the beam stays down.
2. Shoot the glass.

**Main traps:** cutting either right-hand weight (the obvious way to tip the beam left). The beam tips left, the shutter opens, the ball rolls off into the pit, then the beam **levels or tips back and the shutter shuts again**. You see the outcome you wanted and watch it undone by the rule you overlooked: the ball was part of the counterweight.

**Solver:**
- 29 states and 12 trap moves;
- 2 strategies with different win causes (crush and glass);
- random-target player wins 14.8%.

### Puzzle 3 · Points (routing intro, 2 shots)

**Solution:** flip the first switch (it points at the pit), then release the gate. The second switch already points at the vault.

**Traps:** releasing first (the ball falls into the pit), or flipping the second switch, which is already right.

**Solver:** 13 states, 1 strategy, random-target player wins 11.2%. It is deliberately simple.

### Puzzle 4 · Sorting Yard (routing, 3 shots)

**Setup:**
- The gate holds a 1 t ball, which goes first, and then a 3 t ball.
- The yellow switch leads to the purple **self-flipping** switch, which points at the vault (CRUSH 3).
- The other yellow branch drops onto a beam whose left end presses a plunger. The plunger opens the glass shutter.

**Strategy A, crush:** shoot the gate, then the purple switch, then the gate again.
- The 1 t ball reaches the vault, is too light, and rolls off. Passing through flips the purple switch to the pit.
- You flip it back, and the 3 t ball goes to the vault.

Equivalent alternative: purple switch, gate, gate. The 1 t ball goes to the pit and flips the switch, so the 3 t ball goes to the vault.

**Strategy B, glass:** flip the yellow switch, release the gate (the 1 t ball lands on the beam and tips it onto the plunger), then shoot the glass.

**Main trap:** "just release both balls". The light ball flips the purple switch as it passes, so the heavy ball goes into the pit.

**Solver:** 37 states, 2 strategies, 13 trap moves, random-target player wins 10.4%.

### Puzzle 5 · Crossfire (line of fire intro, 3 shots)

**Setup:**
- The red lever toggles the outer and inner tunnel shutters and the upper shutter.
- The blue lever toggles only the outer shutter. It sits behind the upper shutter.
- At the start the outer shutter is open, the inner shutter closed and the upper shutter open.

**Solution:** shoot blue (the outer shutter *closes*), then red (outer opens, inner opens, upper closes), then the glass.

**Trap:** red first. It opens the inner shutter, which looks like progress, but it closes the outer shutter and the upper shutter that hides blue, which leaves the vault sealed. The discovery is that you must first make things look *worse*.

**Solver:** 13 states, unique solution, random-target player wins 12.0%.

### Puzzle 6 · Foundry (combination, 3 shots)

**Setup:**
- The 3 t ball sits at the gate. The switch sends it onto the beam by default.
- The beam tips right because of a 2 t weight at +2. Its left end is pegged and its right end is open over the pit.
- The plunger under the left end opens the glass shutter.
- The lever opens the hatch over the vault (CRUSH 3), **and also closes a guard over the switch**.

**Strategy A, glass:**
1. Cut the 2 t weight. The beam levels.
2. Release the ball. It lands left of the pivot, tips the beam left onto the plunger, rolls to the pegged left end and stays there.
3. Shoot the glass.

**Strategy B, crush:**
1. Flip the switch first.
2. Shoot the lever (in either order with step 3).
3. Release the ball. It drops onto the hatch, and when the hatch is open it goes through into the vault.

**Traps:**
- Release first: the ball lands on a right-tipped beam and rolls off into the pit.
- Lever first: the guard covers the switch, so the ball can never be re-routed.
- Several mixtures of the two plans.

**Solver:** 42 states, 2 strategies, 12 trap moves, random-target player wins 6.9%.

### Requirement check

| Requirement | Result |
|---|---|
| Every shot at a mechanism has a consequence | Yes. A hit on steel, a vault's armour or a beam plank, or a shot that flies clear, consumes the shot and says plainly "Nothing moved". |
| At least 3 puzzles with plausible traps | P2, P4, P5 and P6 have strong ones; P1 and P3 have simple ones. |
| Advanced puzzles have 2 or more distinct strategies | P2, P4 and P6 each have 2, with different win causes. P5 is a single-solution sequencing puzzle by design. |
| No timing, no precision aiming | No timing exists. The narrowest aim window in any winning plan is 1.25°, and the aim snaps to targets, so a tap always selects the intended part. |
| Preview stops at first contact | Yes, and the independent test confirms it. |
| Mechanisms behave consistently | Every reachable state passes the invariants, and every angle in a window gives an identical result. |

---

## 5. Automated test results

**`node rig-lab-dev/tests.js`: ALL PASSED (174 checks).** Per puzzle it checks:

- the initial rig is at rest and self-consistent, and part IDs are unique;
- the exhaustive solve, which throws if any two angles in the same window give different outcomes;
- minimum shots equal the ammo, so there is no shortcut;
- the expected number of distinct strategies and win causes;
- the named first-move traps are present;
- every winning strategy's aim windows are at or above the threshold;
- scripted winning plans, alternate orders and losing plans;
- the intended reasoning is required (every winning plan uses the required targets);
- deterministic replay ×20, comparing the identical state, log and every animation frame;
- every reachable state is settled and consistent;
- **first contact is verified independently** for every target in every reachable state (40–206 distinct shots per puzzle, 564 in total), by fine sampling of the flight path against every solid shape;
- no object falls through another object;
- the aim preview path equals the fired path;
- no-effect hits are reported plainly.

**`python3 rig-lab-dev/e2e.py <url>`: 225 passed, 0 failed** against a local server in headless Google Chrome. It runs at iPhone SE (375×667), iPhone 15 (393×852) and iPhone Pro Max (430×932) sizes, with touch emulation, a mobile user agent and 3× pixel density. For every puzzle at each size it checks:

- the level select lists six puzzles;
- the rules sheet appears on the first visit and closes;
- the whole board and the Fire button are visible without scrolling;
- the board is at least 230 px wide (335 px on SE);
- **the winning plan, played purely by tapping targets and pressing Fire, selects the right target each time and ends on the win panel**;
- a losing plan does not win and the status line explains what happened;
- there are no page errors.

---

## 6. Honest assessment and limits

- **What improved over M11–M13:**
  - Three of the six puzzles have two strategies that are genuinely different, not orderings.
  - Four have traps where the failure is a *visible consequence of a published rule*: the ball you forgot was part of the counterweight, the switch that flips itself, the lever that also seals the guard.
  - Difficulty no longer depends on aiming.
  - Nothing moves for a hidden reason.
- **What is still thin:**
  - The puzzles are small: 2–3 shots and 13–42 reachable states.
  - Random-target play still wins 7–34% of the time. P1 and P3 are deliberately easy.
  - Whether P2, P4, P5 and P6 produce Drop Gate's "aha" is **unknown until you and Amy play them**. The solver proves they are correct and need the intended reasoning; it cannot prove they are fun.
- **Possible criticisms to watch for in the playtest:**
  - "Too much reading." There are rules sheets and many readouts.
  - "Feels like a logic game with a cannon." Aiming is now trivial by design.
  - Cut weights land and stay where they land, and a too-light ball rolls off the vault. These are new rules a player might find arbitrary.
  - Rails sit on the back wall, so cannonballs pass in front of them. That is a simplification a player might notice.
- **What was not tested:**
  - **No real iPhone, no Safari (WebKit) and no physical touch.** The phone-size tests used headless Chrome with emulation.
  - Live GitHub Pages were checked in the Claude desktop app's built-in browser (Chromium) at a 390×844 phone viewport: all six puzzles load without console errors; every intended plan wins against the published files; Puzzle 4 was played to a win by clicking on the live page. Earlier prototypes (Drop Gate, Structural Trial, Switchback, M13) still load.
  - Sound was not verified, because headless audio was not checked.
