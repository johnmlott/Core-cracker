# M26 — The Sluice Lock: developer report
**Contains solutions and aiming angles. Do not share with the owner or Amy before they have played blind.**

Published at `/m26/`. New, isolated files only: `m26/` (page, level, shared engine copy, water model) and `m26-dev/`
(solver, tests, browser check, this report). M24 and every other milestone are untouched.

## 1. The hydraulic model (`m26/shared/hydro.js`)
This is not a fluid simulation. It is a small, deterministic model that runs inside Planck.js's fixed 1/60 s step. The
only engine change is two hooks in a *copy* of the engine (`preStep`, `busy`).

- **Tanks** hold a volume of water (m² in this 2-D world). The surface is flat:
  surface = floor − (volume + area displaced by the bodies in the tank) / width. It is solved by a few fixed-point
  passes every step, so a platform pushed down raises the water around it.
- **Outlets** are holes with a height. Each one is closed by a breakable timber part (a bung or a gate) or is always
  open (a tank's rim). When open, flow = k·√head. The head is measured from the source surface to the outlet height,
  or to the destination's surface if that is higher. Consequences:
  - water only runs downhill;
  - a spout drains its tank down to its own mouth height and stops there;
  - a pipe between two tanks (the equaliser) brings them to one level;
  - a few millimetres of dead band let connected tanks come to rest.
- **Buoyancy** on every body in a tank: ρ·g·(submerged area), applied at the centre of the submerged area. The
  submerged area is computed exactly by clipping each polygon against the surface, and from the circular-segment
  formula for circles. Drag grows with the submerged area.
- **Platforms** are sealed timber rafts on vertical prismatic guides. They are not scripted: they float wherever
  buoyancy and the loads on them balance. A gem, or a cannonball, on a raft sinks it by its own weight in water.
- **Conservation:** tanks plus drained-away water is constant. The tests check this every step: worst drift
  7×10⁻¹⁴ m² of 38 m².
- **What the player sees is the model:** the renderer draws each tank's water from `tank.surf`, and each falling
  stream's width from the simulated flow. The browser test checks canvas pixels just above and below every surface,
  after every shot.

Reliability notes: the rafts settle in a few seconds with no growing oscillation (test: a 2 m/s knock dips 0.08 m and
is back within 0.01 m). Restoring the water state is supported by the solver (`saveExtra`/`loadExtra`).

## 2. The puzzle
Layout, left to right: the cannon; the basin (with a bobbing teal arrow); the **Lock** (inner x 10.9–15.9, floor
18.5); the **Upper Pool** (inner x 16.4–21.4, floor 11.0, starting surface about 2.6, 38 m² of water) on a stone
pier. The gem rides the pool's raft, against the dividing wall.

| Part (target) | What it does | Height |
|---|---|---|
| Lock Gate (timber, in the dividing wall) | The gem's way into the Lock. Water above its sill also pours through it. | sill y 6.0, opening 1.7 high |
| Upper spout bung | A siphon from the pool into the Lock: drains the pool to y 6.55 | mouth 6.55, bung at 1.7 |
| Lower spout bung | The same, down to y 9.7 | mouth 9.7, bung at 3.1 |
| Equaliser valve (Lock's outer wall) | A pipe between the two chamber floors: one level for both | — |
| Exit Gate (on top of the Lock's outer wall) | The gem's way out to the basin. When the Lock is over-full, water spills over the wall top. | wall top/sill y 11.0 |
| Low drain bung | Drains the Lock to y 15.2, and keeps it there for good | 15.2 |

The two rules that make it a puzzle:
1. A raft lines up with a doorway only at one water level. The pool raft carrying the gem is level with the Lock
   Gate's sill when the pool stands at about y 6.55. Higher, and the gem is blocked by the lintel. Lower, and it can't
   climb the sill.
2. Water never comes back up. Once the pool is below that level, the gem can never cross. The Lock can only be
   raised while the pool still stands higher than it.

### Solutions found (angles at the fixed power)
Canonical aim points (window centres): upper spout 64.25°, Lock Gate 55.75°, lower spout 61°, Exit Gate 50°,
equaliser 17.25°, low drain 26.25°, a lob onto the pool raft (via the pool's far wall) 69.75°.

| Strategy | Sequence | Shots | Notes |
|---|---|---|---|
| Valves | upper spout, Lock Gate, lower spout, Exit Gate = [64.25, 55.75, 61, 50] | 4 ★★★ | Survives ±0.5° on all 81 combinations; 100% with random ±0.5–1° on every shot |
| Gate first | Lock Gate (pool drops to the sill: raft too high), upper spout (now lined up), lower spout, Exit Gate | 4 ★★★ | Recovery from opening the gate too soon |
| Ballast | Lock Gate, then a cannonball lobbed onto the pool raft sinks it into line, lower spout, Exit Gate = [55.75, 69.75, 61.25, 50.25] | 4 ★★★ | Found by the explorer; 100% reliable. Uses a shot's weight instead of water |
| Equalise | after the gem is in the Lock, the equaliser instead of the lower spout: e.g. [55.75, 50.25, 64.75, 17.25] | 4 ★★★ | Sends more water than needed; the open Exit Gate spills the excess, which is harmless |
| Longer variants | e.g. lower spout and equaliser both, or an extra ballast shot | 5 ★★ | |

Explorer (`solver_sluice.txt`): 42 confirmed wins up to 5 shots, 4 shots minimum, in 6 mechanism families. No 1-,
2- or 3-shot win: a 0.25° census, a 2° grid of all pairs, and all 5,021 three-shot sequences through the centre of
every visible target. **The shortest discovered is 4 shots. Not proven minimal:** the search is a beam search, and the
3-shot check covers target centres, not every angle.

### Mistakes and their consequences
- **Lower spout or equaliser before the gem has crossed:** the pool platform sinks below the Lock Gate. It is lost
  for good, and the page reports it with the reason.
- **Lock Gate alone:** the pool stops at the sill and the raft rides too high. Recoverable with the upper spout or a
  ballast ball.
- **Low drain:** a permanent leak. If it is open, the Lock can never reach the Exit Gate (reported as stuck). It is
  the "leave this intact" target.
- **Exit Gate early:** harmless. It only lets an over-full Lock spill.
- **Using up the pool and then losing the Lock water:** reported as stuck ("no water left above it").
- **Cannonballs landing on the Lock raft** sink it a little (by their weight). The routes above stay reliable
  because the Lock is filled with water to spare.

### Stars
★★★ for 4 shots or fewer, ★★ for 5–6, ★ for 7–12; 12 shots allowed. The thresholds come from the explorer's
minimum (4) and its 5-shot variants. No optimal count was set in advance.

## 3. Verification
- `node m26-dev/tests.js`: **44 passed, 0 failed** (`test_results.txt`). Covered:
  - conservation, buoyancy equilibrium (a free raft displaces exactly its own mass), rest stability, damped bobbing;
  - every outlet stopping at its physical height (spouts, gate sill, equaliser level, drain, Exit Gate spill), and
    the raft moving with the water;
  - 4 route families and their stars, the consequences above, and not being declared stuck while still winnable;
  - the 1-, 2- and 3-shot shortcut searches;
  - aim windows (Exit Gate 6.75°, equaliser 9°, low drain 8.75°, Lock Gate 4.25°, lower spout 4°, upper spout 3°),
    the ±0.5° grid, random-error repeatability and determinism;
  - the basin: a gem dropped in wins, a gem outside or flying across does not, and the win function reads only the
    gem's position and speed.
- `python3 m26-dev/e2e.py`: **ALL PASS** (`e2e_results.txt`). In the real page at 844×390, 667×375, 932×430 and
  390×844 it loads with no errors and fits. At 844×390, the drawn water matches the simulated surface after every
  shot of the valve route, the route wins with ★★★ and the gem is in the basin. Running out of shots shows the card,
  and Retry resets the shots and the water.

## 4. Honest assessment
**Technically:** the hydraulic family works. It is deterministic, conserves water exactly, has real buoyancy (no
scripted platform paths), and is cheap enough for phones. Partial transfer by outlet height is easy to read: a spout
visibly pours until the water reaches its mouth.

**As a puzzle:** it feels clearly different from The Stone Orchard. You read water levels and line platforms up with
doorways, instead of knocking stones off supports, and mistakes have visible, understandable consequences. But it is
**strategically narrower than M24**:
- every solution has the same shape: line the pool up, cross, raise the Lock, exit;
- the choices (spout vs gate-first vs ballast; lower spout vs equaliser) are different *methods* for the same steps,
  not competing plans;
- the water has no truly competing second use. What the pool gives up all ends in the Lock, so there is no point
  where saving water for later changes the plan. The "sacrifice height in one chamber to gain it in the other" is
  present, but forced.

The most interesting thing that came out of exploration was the ballast idea (a cannonball's weight sinking a
platform into line). It is physical and surprising, and it would be worth designing around.

**To give it M24-level depth, the next step would be a second consumer for the same water**, for example:
- a third chamber, or a float-operated gate, that needs the same water the Lock needs, with not enough for both at
  once;
- water that must be spent *before* the gem moves, and is then missing later;
- deliberate ballast puzzles, where the order of weights and water matters.

That is design work for a follow-up, not something to bolt on here.

## 5. Limits
- No pressure, momentum or waves in the water. Streams are drawn from the model's flow rate and do not push objects.
- Cannonballs do not float (their density is 9). The gem does not float either: it would sink if it ever missed a
  raft, though the rafts nearly fill each chamber so it cannot.
- The siphon spouts are idealised: they drain to their mouth height without needing to be primed.
