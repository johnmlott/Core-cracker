# Milestone 27B: The Timber Viaduct, final experiment (developer report)

**Developer only. Contains the solutions and aim angles. Do not show to the owner or Amy.**

## Verdict

The stop condition applies. 27B fixes M27's reachability problem, but the gameplay still comes down to choosing two supports: one on each pier. M27B does not show enough strategic depth for constructive destruction to count as a viable gameplay family in this form.

The revision is published at /m27b/ so the evidence can be played. M27 is unchanged.

## What changed from M27 (m27b/level.js only, plus copies of the engine, kit and play scripts)

- Each pier stands on one wide timber crib in plain view. Losing it drops the whole pier about 1.8 units onto a low stone rim. M27's split pedestal and block key are not used in single-crib mode.
- The far pier stands higher, so its crib is hidden behind the near pier at the start. It becomes visible once the near pier sinks.
- The near span leans back 7°, not 3°, so knocking out a single support can no longer send the gem across.
- The far span and far bank are shorter (bank edge 28.9, gate 30.1), so a tipped far span never lifts above the bank lip.
- The spent-cannonball crumbling rule is kept from M27.

## Brief requirements

| Requirement | Result |
|---|---|
| Upper tipping and lower sinking reachable by normal fire | **Met.** crib1L is visible (4°), as are leg1L (3.25°) and leg2L (2°). |
| A collapse reveals a hidden target | **Met.** Sinking the near pier reveals crib2L (2.75° window). |
| Two physically different strategies | **Met.** See the table below. |
| Recovery from imperfect decisions | **Met, and too generous.** No sequence of visible targets loses the gem or makes the level unwinnable. |
| Forgiving aim | **Partly met.** High route: 27/27 at ±0.5° on every shot. Sunken and mixed routes: 6/27 (the crib shots are touchy). |
| Reliable traversal | **Met.** The gem crosses span2 and span1 and ends in the basin. |
| Deterministic physics | **Met.** Replays are bit-identical. |
| Objective readable without instructions | **Plausible.** Screenshot check: the gem glows behind its gate, the basin has its gem mark, and the goal line is shown. Not tested with a person. |

### Strategies (angles from the real cannon, centre of each window)

| Strategy | Shots | Structure built before the gate opens |
|---|---|---|
| High viaduct: leg1L 16.25 → leg2L 28.5 → gate 39.75 | 3 | span1 y 11.5 at −11°, span2 y 8.2 at −12° (both piers standing, spans tipped) |
| Sunken causeway: crib1L 3 → crib2L 19.75 → gate 39.75 | 3 | span1 y 12.9 at +3°, span2 y 9.6 at −9° (both piers sunk) |
| Mixed: crib1L 3 → leg2L 28.5 → gate 39.75 | 3 | near pier sunk, far span tipped |

The structures really are different, and the sunken route depends on the reveal.

## Why the stop condition applies

The decision-tree census in `tests.js` covers up to 5 shots: 55 states, 17 winning sequences, 0 states that lose the gem, and 6 early releases that stall but are all recoverable.

- **Every minimal solution has the same shape:** one support from the near pier plus one from the far pier, then the gate:
  - crib1L+crib2L;
  - crib1L+leg2L;
  - leg1L+leg2L.
- **Extra supports cost a shot and change nothing else.**
- **Nothing can go wrong.** The choice between tipping and sinking has no consequence for whether you win, so the reveal of crib2L is an alternative rather than a decision. The player never has to reconsider a plan after a collapse.

To add consequences, mixed heights would have to fail, the sunken route would have to make a high route impossible, and so on. That means narrowing the physics again into a "right pair of supports" puzzle. M27 and M27B show the two ends of that dial:

- **M27:** a single valid pair, so no choice.
- **M27B:** every pair is valid, so no stakes.

Neither gives the kind of replanning The Stone Orchard has. Under the brief's stop rule I did no further tuning and added no mechanisms.

## Assessment of the gameplay family

**What constructive destruction does reliably here:**
- stable structures;
- readable, repeatable collapses;
- real traversal of the gem;
- satisfying physical feedback.

**What it lacks:** an interaction between choices. With two piers and a gem that needs a continuous downhill path, the state space is too small: about 4 meaningful targets and 2 piers. Depth would probably need more elements that interact, such as a third pier, or collapses that use up material another route needs. The brief explicitly ruled that kind of expansion out for this experiment.

## Files

**Player files:**
- `m27b/index.html`;
- `m27b/level.js`;
- `m27b/shared/` (copies of the engine, kit and play scripts). The only engine change is a developer-only cannon-height override that is read solely under node.

**Developer tests and tools (`m27b-dev/`):**
- `tests.js`: 13 checks pass plus the depth measurements. Output in `tests_output.txt`.
- `tree.js`: full decision tree from the real cannon.
- `scan.js`: layout scans.
- `peek.js`: state inspector.
- `explore.js`: strategy explorer. Output in `explore_output.txt`.
- `supports.js`.
- `solver.js`.
- `e2e.py`: browser check at four phone sizes. It covers fit, a ★★★ win with the gem in the basin, the out-of-shots card and Retry. All pass.
