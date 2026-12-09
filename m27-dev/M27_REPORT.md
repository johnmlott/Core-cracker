# Milestone 27 — The Timber Viaduct: developer report

**Developer only. Contains the solution and aim angles. Do not show to the owner or Amy.**

## Verdict

The physics works, but the puzzle doesn't. Treat this as an experimental prototype, not a finished level.

The physics is reliable:
- the structure is stable before the first shot;
- every single-support collapse is gentle and repeatable;
- the gem really rolls across both spans and the near bank and settles in the basin;
- replays are bit-identical;
- the page works on phone sizes.

The puzzle does not meet the strategic brief:
- From the cannon only three supports are ever visible (crib1L, leg1L, leg2L), plus the gate.
- There is **one** winning family: tip each span toward the basin with its left leg, then open the gate (leg1L + leg2L + gate, either order, 3 shots).
- The sunken causeway and most hybrids exist physically but cannot be reached, because the cannon can't see the supports they need.

As the brief asked, the work is preserved and published at /m27/ for evaluation. It isn't presented as a success, and the root hub page doesn't link it.

## Level summary (`m27/level.js`)

- **Layout:**
  - The gem sits behind a timber gate (hp 30) on the high far bank.
  - The basin is on the left, below a low near bank.
  - Two piers stand in the trench. Each has a split stone pedestal, two timber cribs, a stone block with a key hanging into the pedestal slot, two timber legs, and a stone span with lugs beside the block.
- **Initial lean:** spans lean 3° back toward the far bank, so nothing rolls without shots.
- **Cannon:** on a cliff at y 13.5. It can aim down to −35°. The aim clamp in play.js and the solver allows negative angles.
- **Spent cannonballs:** they crumble after 0.5 s at rest (`preStep`). Without this they settled in the joint between the spans and blocked the gem; tests caught it. This is the only non-structural rule, and it never touches the gem or the piers.
- **Back supports:** the right-hand supports have hp 80. A shot that broke a left leg sometimes punched through and broke the right leg too (chaotic outcomes between 21.25° and 22°).
- **Scoring:** stars are ★★★ at ≤4 shots and ★★ at ≤6; 12 shots are allowed.

## Solutions (fixed power, angle in degrees)

| Route | Shots | Result |
|---|---|---|
| leg1L 11.75 → leg2L 21.75 → gate 35.75 | 3 | win (18/27 at ±0.5° on every shot) |
| leg2L 21.75 → leg1L 11.75 → gate 35.75 | 3 | win (18/27 at ±0.5°) |
| gate 35.75 → leg2L 21.75 → leg1L 11.75 | 3 | win (early release, then recovery) |
| leg2L → gate → leg1L | 3 | win (the gem waits at the joint until span1 tips) |
| crib1L 0.5 → leg2L → gate | 3 | **loss**: the tipped block pulls span1 away, and the gem falls through the gap |
| leg2L → gate → crib1L | 3 | **loss**: the gem is pitched into the trench |
| leg1L → leg2L → crib1L → gate | 4 | **loss** (over-destruction) |

Minimum: 3 shots. This is proven only within the explored space: a shot census with no 1-shot win (0.25° grid) and no 2-shot win (2° grid), plus BFS over visible targets (`explore_output.txt`).

## Strategic depth (honest assessment)

**What there is:**
- Upper and lower supports have different consequences. A leg tips only the span; a crib tips the block too, which opens a gap.
- A left support tips a span toward the basin; a right support tips it back.
- Releasing the gem early is recoverable.
- Once the gem waits on a span, a lower support becomes lethal.
- Over-destruction is punished.

**What is missing:**
- The cannon only ever sees crib1L, leg1L and leg2L, so the decision space is "pick the right two of three".
- `supports.js` removes supports directly, ignoring visibility. It shows the physics would support more families at 3 removals:
  - leg1L+leg2L;
  - leg1L+leg1R+leg2L (near span dropped flat);
  - crib1L+crib1R+crib2L (sunken causeway, one order);
  - crib1L+crib2L+leg2R, crib2L+leg1L+leg2R and crib1L+leg1R+leg2L (hybrids).
- All of those need right-hand supports or the far pier's cribs. With a single cannon on the left, those are always behind a left support, a block or the near pier.

**Verdict:** the level feels like a 3-target sequence. It is not as rich as The Stone Orchard.

## Aim tolerance

| Target | Window at the start |
|---|---|
| gate | 4.75° |
| crib1L | 2.75° |
| leg1L | 2.5° |
| leg2L | 1.75° |

- leg2L is the weak point. After an early release the gem partly hides it, and the window falls to 1.75° or less.
- The main route survives ±0.5° on every shot in 18 of 27 combinations.

## What was tried

- **Gemini-style piers** with a low cannon: the spans slid off, and the gem could roll across with no shots.
- **Fixes for that:** a 3° back-lean, pedestals, curbs and lugs.
- **Visibility:** the long lugs and curbs hid every leg and crib. The fix was to replace them with a pedestal slot plus block key and short lugs below the leg band. This also made the collapses gentler.
- **Cannon height and pier heights:** scanned across several values. Lower piers expose the far pier's leg; nothing exposes any right-hand support.

## Recommendations if the concept continues

1. **Expose the decisive supports on the cannon side.** For example, use angled timber struts or props in front of each pier, so "upper vs lower" and "left vs right" become visible choices.
2. **Reveal later supports through collapses.** The far pier's cribs could become visible only after the near pier sinks. That gives a genuine reason to replan after each shot.
3. **Close the joint gap in the crib variant.** That would make crib1L a real alternative rather than a trap. This is a short-span or overlap change.
4. **Widen leg2L.** Use a taller leg, or move the far pier closer to the cannon's line of sight.

## Files

- **Player files:**
  - `m27/index.html`;
  - `m27/level.js`;
  - `m27/shared/` (copies of the engine, kit and play scripts):
    - engine: cannon on a cliff, `minAngle`;
    - play: negative aim angles, stone renderer for compound bodies.
- **Developer tests and tools:**
  - `m27-dev/tests.js`: 34 checks across the 10 required areas, plus INFO lines for limitations. Output in `tests_output.txt`.
  - `m27-dev/explore.js`: practical strategy explorer (BFS over visible targets). Output in `explore_output.txt`.
  - `m27-dev/supports.js`: census of direct support removals, ignoring visibility.
  - `m27-dev/e2e.py`: browser check at 844×390, 667×375, 932×430 and 390×844. It covers fit, win with ★★★, gem in the basin, the out-of-shots card and Retry. All pass.
  - `m27-dev/solver.js`.
- **Untouched:** all existing levels, including M24 and M26.
