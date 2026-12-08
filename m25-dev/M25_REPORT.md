# M25 — The Difficulty Ladder, variety correction (v2): developer report
**Contains solutions. Do not share with testers.**

The first build of these three levels is preserved, unchanged in its physics, at `/m25-v1/` (its report is
`M25_REPORT_v1.md`). M24 The Stone Orchard (`/m24/`) is untouched. v2 keeps the engine, the cannon, fixed power, the
aim preview, the shot counter, Retry and the sunken basin. Best scores are stored under a new key (`m25v2.best`), so
v1 records do not carry over to the new levels.

## Why v1 needed correcting
All three v1 levels were built from the same parts: a crane or balance with a bucket, a stone on a timber ledge held
by a chock, and a gate. Solving one taught you the other two. In v2 each level has its own primary machine, layout
and line of reasoning, and none of them uses the ledge-stone-chock arrangement.

## Side-by-side comparison

| | The Mill Gate (Normal) | The Broken Crossing (Moderate) | The King's Balance (Super Hard) |
|---|---|---|---|
| Primary mechanism | One iron weight with two possible destinations | Terrain: hinged leaves and a propped platform that change the shape of the crossing | Two balance beams that share one hanging weight; cannonballs are counterweights |
| What the player decides | Where the single weight should go | Which pieces must change shape, and in what order | How to divide the weights between two balances, which hook to break, and in what order |
| Weights or counterweights | One weight | **None** | King's weight plus cannonballs in two pans |
| Gate | Sluice gate lifted by chain and bucket | **None** (no gate, door or lever) | Gate lifted by a balance arm through an iron rod |
| How the gem is released | The gate rises, **or** the tipping floor drops it | The platform's prop is knocked out (last) | The gate rises once the balance is loaded |
| Layout | Ridge in the middle with a hanging bucket and chain wheels; gem in a hooded pocket at mid-right; basin left of centre | Wide ravine across the middle; two tall leaves; gem high on a cliff at the right; basin at the far left | Two beams high in the air with a weight hanging between them; gem on the left near the cannon; raised drawbridge in the middle; basin at the far **right** |
| Minimum shots (robust) | 1 (two different 1-shot strategies) | 3 (2 with a combination shot) | 4 |
| Stars ★★★ / ★★ / max | ≤2 / ≤4 / 8 | ≤3 / ≤5 / 10 | ≤4 / ≤6 / 12 |

### Why solving one does not teach the others
- **Mill Gate → others.** Its lesson is that one object can do one of two jobs, and you choose which by *how* you
  strike it: knock its support away, or hit the object itself. The Crossing has no movable weight at all, so there is
  nothing to route. In the King's Balance, no target is pushed or released toward a destination: weight is *added* to
  pans by landing cannonballs in them, and a hook is broken to *transfer* weight. Asking "where should this object
  go?" gets you nowhere in either.
- **Crossing → others.** Its lesson is to read the static geometry of a gap: which pieces can fall, where they will
  lie, whether the result is a continuous downhill path, and that the gem must be released last. Nothing in it
  depends on mass or balance, because a toppled leaf lies the same way whatever it weighs. The Mill Gate's two routes
  both exist from the start (nothing needs building), and in the King's Balance the bridge comes down only when its
  balance is heavy enough, so a terrain-reading habit ("knock it over") does nothing there.
- **King's Balance → others.** Its lesson is accounting: thresholds, weight shared between two systems, and moving
  weight from one to the other by breaking a hook. That reasoning is wasted in the Crossing (no weights) and overkill
  in the Mill Gate, where a single action finishes the level either way. Its key insight, that the King's weight is
  shared and that breaking the bridge-side hook gives all of it to the gate, has no counterpart elsewhere.
- **No shared central arrangement.** The Mill Gate's weight sits on a propped hinged shelf. The Crossing's supports
  are leaves standing on stiff hinges and a propped platform with no weight on it beyond the gem. The King's Balance
  has nothing standing on a support: its weight hangs on chains. The only common pieces are the engine-level basics
  (hinges, a sunken basin, timber targets).

## The Mill Gate (Normal): solutions
Layout: weight (iron ball) on a timber shelf, hinged to a stone crest at its right end and propped at its left end.
The mill bucket hangs directly below the shelf, on a chain that runs over two wheels to the sluice gate. The long
slope runs right from the crest to a hooded pocket where the gem sits on the near end of a counterweighted tipping
floor, behind the gate.

| Strategy | Shot | Aim window | Reliability (±0.5–1° random) |
|---|---|---|---|
| A: knock out the prop. The shelf swings down, the weight drops into the bucket, the gate rises, and the gem rolls out over the mill floor and down the race. | 42.5° (prop) | 39.75–44.75° (5°) | 100% |
| B: strike the weight. It is driven over the crest, runs down the slope, lands on the far end of the tipping floor and tips it. The gem drops to the lower race. | 47.75° (weight) | 46.5–49.25° (3°) | 100% |

Consequences: using the weight on the gate leaves the tipping floor level, and sending it down the slope leaves the
gate shut. Cannonballs alone do not tip the floor: the far end catches stray balls, and the floor is damped and
counterweighted so that falling balls only rock it. The solver found no strategy without the weight.

## The Broken Crossing (Moderate): solutions
Layout: near lip of the ravine at x 14.4; a stone pier at x 19.4–21.2; far cliff from x 26. Leaf A (5.15 m) stands
on the near lip, and leaf B (6 m) stands on the pier. Both are on stiff hinges and can fall only toward the cliff:
A lands on a corbel on the pier and B on the cliff edge. The gem's platform is hinged at its far end and propped at
its near end. Knocking the prop out lets the near end drop to the cliff edge, and the gem rolls down onto B, across
the pier and down A to the causeway and the basin.

- Standard build (3 shots): leaf A, then leaf B, then the prop, e.g. **[34, 40, 39]**. Survives ±0.5° on all 27
  combinations; 100% with random ±0.5–1°. Windows: A 21.75°; B 16.5° after A is down; prop 4° after both leaves are
  down.
- Alternative order: B first, over A, then A, then the prop, e.g. **[45.5, 34, 38.75]**.
- Combination: a shot at about 38–44° fells both leaves at once (the ball topples A, then carries on into B), so 2
  shots, e.g. [40, 38]. The test confirms that every 2-shot win still builds the whole crossing.
- Traps: the prop first, or with only one leaf down, sends the gem into the ravine (the level then reports it as
  stuck). Before A falls, B's window is narrow (45–46.25°), so the natural order is A then B.

## The King's Balance (Super Hard): solutions
Layout: the Gate Balance (pivot at x 15.6) lifts the gate through an iron rod on its left arm; its pan is a scoop
on the right arm. The Bridge Balance (pivot at x 25) holds the raised drawbridge by a chain from its right arm; its
pan is a scoop next to that. An iron counterweight sits on each left arm. The King's weight hangs between the beams
on two chains: one to a hook at the end of the Gate Balance's right arm, one to a hook at the end of the Bridge
Balance's left arm. With both hooks intact the weight is shared, and the V of chains also partly locks the two beams.

Static thresholds (measured by dropping balls into the pans):

| King's weight | Gate opens with | Bridge comes down with |
|---|---|---|
| Shared (no hook broken) | 4 balls (2–3 balls lift the gate only partway: not enough for the gem) | 2 balls (1 well-aimed shot is enough by impact) |
| Bridge-side hook broken (weight goes to the Gate Balance) | **2 balls** | **1 ball** |
| Gate-side hook broken (weight goes to the Bridge Balance) | 5 balls | 3 balls |

- Best route (4 shots, ★★★): gate pan, bridge-side hook, bridge pan, gate pan = **[74.75, 44.25, 64.5, 73.5]**.
  Survives ±0.5° on all 81 combinations; 83% with random ±0.5–1°. Windows from the start: bridge pan 63.25–67°
  (3.75°), gate pan 73–76° (3°), bridge-side hook 3° in total (flat shots at about 43.25–45° plus two narrow lob
  windows).
- The decisions that must be coordinated:
  1. Break the **bridge-side** hook. That doubles the King's weight on the gate and removes it from the bridge.
     Breaking the gate-side hook does the opposite: 9 shots in all (hook, 3 bridge balls, 5 gate balls). Breaking no hook costs about 5–6.
  2. Break that hook **before** loading the bridge pan. When the Bridge Balance tips, its hook moves, and the
     flat-shot window no longer reaches it.
  3. The bridge must be down **before** the gate's last ball, or the gem rolls into the ravine. One ball in the gate
     pan early is safe: with the King's weight it lifts the gate only partway.
- Without breaking a hook: 1 bridge ball plus about 3 gate balls can win by impact. It is a precision fluke (the
  solver found 2 sequences, 17% reliable).
- Solver summary: 28 confirmed wins up to 5 shots, none shorter than 4. Every robust 4-shot win breaks the
  bridge-side hook. 0 one-shot wins in the 0.25° census.

## Verification
- `node m25-dev/tests.js`: **57 passed, 0 failed** (`test_results.txt`). Each level is checked for rest stability,
  preview accuracy, determinism, the basin win and the outside-the-lip no-win, the star thresholds, the routes and
  their stars, aim tolerance, reliability, the consequences listed above, aim windows, the one-shot census, the
  two-shot census (Crossing), and not being declared stuck while still winnable.
- `node m25-dev/solver.js <level>`: outputs in `solver_*.txt`.
- `python3 m25-dev/e2e.py`: **ALL PASS** (`e2e_results.txt`). In the real page at 844×390, 667×375, 932×430 and
  390×844, each level loads without errors and fits the screen. At 844×390 the known route wins with ★★★, running
  out of shots shows the card, and Retry resets the level.

## Limits
- The Mill Gate is deliberately short: one decision, settled by one shot. Its difficulty is the choice, not the
  execution.
- The King's Balance's bridge pan reacts to a ball's impact as well as its weight, so a single well-aimed ball
  lowers the bridge. All thresholds above were measured, not derived.
- Both explorers are beam searches (depth 4–5), so they show which strategies exist but do not prove that nothing
  else does.
