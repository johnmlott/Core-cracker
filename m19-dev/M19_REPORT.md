# Milestone 19: Strategic Puzzle Variety. Technical report

**Not for blind playtesters: this file contains the solutions.**

Player pages (none of them show solutions):

- Selection page: https://johnmlott.github.io/Core-cracker/m19/
- A, The Bell Tower: https://johnmlott.github.io/Core-cracker/m19/play.html?level=A
- B, The Long Lever: https://johnmlott.github.io/Core-cracker/m19/play.html?level=B
- C, The Rockfall: https://johnmlott.github.io/Core-cracker/m19/play.html?level=C

## What was kept unchanged

- **Controls (18A).** The 18A aiming code in `m19/play.js` is byte-for-byte identical to the approved block in `counterweight/play.js`, and the browser test checks this. It keeps:
  - touch or drag anywhere to aim the barrel at your finger;
  - lifting your finger keeps the aim;
  - only the separate FIRE button fires;
  - fixed power of 20 m/s;
  - an accurate dotted preview up to the first contact.
- **Physics.** Planck.js 1.5.1 at a fixed 1/60 s step with 10/8 solver iterations, continuous collision, and cannonballs flagged as bullets.
- **Impacts and damage (18C).** The 18C impact and damage code was copied unchanged into `m19/engine.js`. The blow is mass × closing speed along the contact normal, and only a ball's first strike on each part counts.
- **Feedback.** Per-hit sound by material, particles, chips, knock-back, a flash, lasting dents, and cracks that grow with damage.
- **Earlier work.** Drop Gate, M11–13, Rig Lab, Three-Star, Gem Cradle (`hybrid/`) and Counterweight Gate (`counterweight/`) were not touched. Neither were the Unity files or the Git history. All of M19 lives in the new `m19/` and `m19-dev/` folders.

Engine changes (in the new `m19/engine.js` copy only):

1. Compound parts accept a rotation, which the braces and the lever's sloping board need.
2. A `rock` material was added.
3. Each level can set a finer "at rest" threshold for slow, damped mechanisms.

## The three puzzles

Stars per level: one shot earns ★★★, two earn ★★, and more earn ★. A shot is counted only when it is fired. Nothing is padded.

### A. The Bell Tower: strategic destruction

**Scene.**

- A braced wooden tower stands with a gem in a deep cup on top.
- The tower is hinged to a tall stone footing at its right foot.
- Its left foot stands on a tall wooden prop.
- A stone ballast block is bolted inside the frame beside the left leg, so the tower leans its weight on the prop.
- On the left is a shallow stone trough closed by a wooden tailgate.

**Strategic idea.** The Angry Birds reflex is to knock out the support (the prop). That makes the tower swing over to the left, the wrong way, and drop the gem into the trough. The tower is hinged on the right, so a push high on the tower tips it over to the right and the gem falls onto the table.

| Result | Route | Window |
|---|---|---|
| ★★★ | Push high on the tower (the cup or top rail) so it tips to the right | 48.0–54.7° plus single angles at 55.6, 56.3, 57.3 and 59.7 (7.2° in total) |
| ★★ | Open the tailgate first, then knock out the prop: the tower falls left, the gem drops into the trough and rolls out | Tailgate 2.5–11°, then prop 14.5–30.5° |
| ★★ | After the wrong shot (prop first): one square hit opens the tailgate | 2.5–4, 5–5.5 and 9.5° (3.5° in total; narrow because the gem now rests against the tailgate) |
| ★ | Wrong shot, then a weaker tailgate hit, then anything that frees the gem | For example 15°, 7°, 20° |

- **Plausible bad shot:** the prop (12.5–30.5°), or a lob at 70.5–74.5°. Either one drops the gem into the trough. You can still recover: the next shot wins over 3.5° of angles, and over more angles after that.
- **Shots that do nothing:** hits low or mid-height on the braced frame (31–47.5° and 55–70°).

### B. The Long Lever: mechanical advantage

**Scene.**

- A stone vault holds the gem behind a heavy oak door (about 21 kg) that slides vertically.
- An iron rod hangs the door from the short arm (3 m) of a long lever, which pivots on a stone post on the vault roof.
- The long arm (10 m) reaches out to the right and carries a small scoop 4 m out and a big bucket at the tip.
- Between them sits a solid wedge that slopes back toward the small scoop. Anything that lands on it rolls into the small scoop.

**Strategic idea.** The door holds the lever shut with a net 15 kg·m of torque.

- One cannonball (2.54 kg) in the far bucket gives about 22 kg·m, which opens the door and keeps it open.
- In the small scoop one ball gives about 10 kg·m, which is not enough, so it takes two.
- Smashing the door takes three square hits (it has 110 HP and a square hit is about 49).
- Clever use of leverage beats brute force: 1 shot against 2 or 3.

| Result | Route | Window |
|---|---|---|
| ★★★ | One ball dropped into the far bucket | 56.9–62.1° (high arc, 5.2°) plus low-arc fragments around 39–45.5° (8.0° in total) |
| ★★ | Two balls on the long arm or in the small scoop | About 17° of angles land a ball there: 24–26.5, 33–41 and 64–68.5° |
| ★ | Break the door | 3 square hits, flat shots at 10.5–22° |

**Ways to interact:**

- drop weight far out;
- drop weight near the pivot;
- hit the door directly.

A ball that only bumps the arm makes the door twitch but not open. The mechanism is damped like a heavy greased pivot, so a bump cannot flick the door open.

**Plausible failing move:** one ball near the pivot. The lever stays shut and you need a second ball.

The door's weight is not hand-tuned. It is computed when the level is built from the target closing torque and the lever's measured mass, so the balance survives art or size changes.

### C. The Rockfall: chain reaction (destruction plus mechanism)

**Scene.**

- A small stone gatehouse holds the gem on a wooden trapdoor hinged at the left wall.
- The trapdoor's free end rests on a single heavy wooden prop that stands on a stone plinth.
- A stone shelf runs from just beside the prop to the foot of a long ramp.
- At the top of the ramp a boulder (about 13 kg) is held back by a small wooden chock.
- The gatehouse's lower wall has a wooden shutter.

**Chain.** Break the chock or knock the boulder (destruction). The boulder rolls down the ramp and along the shelf, then strikes the prop high and knocks it out (the support). The trapdoor swings down on its hinge (the mechanism) and the gem falls out.

| Result | Route | Window |
|---|---|---|
| ★★★ | Start the boulder: hit the boulder over its chock, or break the chock | 48.7–61.3° with two 0.1° holes (12.5° in total) |
| ★★ | Break the shutter, then shoot through the window and knock out the prop | Shutter 15–25.5°, then prop 14.5–25° |
| ★ | Anything slower, such as a miss, then the shutter, then the prop | |

**Plausible failing moves:**

- Rolling a cannonball down the ramp does nothing: it is too light for the heavy prop.
- Breaking the shutter alone does nothing.
- Shooting the gatehouse stonework does nothing.

**Recovery after a ball on the ramp:** 22.5° of next shots still win.

## Shortcut search (systematic)

`node m19-dev/tests.js` runs the following:

- **First-shot census:** every angle from 2° to 88° at 0.1° steps, each played until the scene settles (up to 25 s).
- **Classification by outcome:** every one-shot win is checked against what happened, not against the first thing touched:
  - A: the tower fell to the right;
  - B: a ball ended in the far bucket;
  - C: the boulder came down.
- **Result:** every one-shot win in all three puzzles is the intended idea. For C, 0.2° of wins graze the gatehouse roof corner first and then hit the boulder, which is still the intended idea.
- **Fixed during this work:**
  - A: the first version had a one-shot route that broke the tailgate and the prop with a single ball. The tailgate's HP was raised, and a stone lip now stops low shots.
  - B: a ball rolling outward on the tilting arm used to open the door. The sloped wedge stops that.
  - C: a cannonball rolled down the ramp could knock the prop out at a single 0.1° angle (68.2°). A heavier prop removes it, and the census now confirms none.
- **Two-shot sampling:** 240 random two-shot plans per level (seeded and reproducible). Win rates:
  - A: 9.6%;
  - B: 24%;
  - C: 31%, because C's ★★★ window is wide.
- **Next-shot sweeps after each mistake:** see the recovery rows above.
- **Not done:** I did not exhaustively search three-shot sequences. The space is too large to brute-force at 0.1°; I only sampled two-shot plans.

## Test results

- `node m19-dev/tests.js`: **44 of 44 pass** (about 2 minutes). The checks cover:
  - stability for 30 s untouched;
  - bit-exact replays;
  - preview against flight (worst deviation 0 m over more than 1,100 steps per level);
  - all ★★★, ★★ and ★ routes with their star counts;
  - the plausible wrong moves and their consequences;
  - recovery;
  - the 0.1° census;
  - two-shot sampling;
  - 18C impact measurement (door blow 49.2, damage 49.2);
  - step cost (0.01–0.03 ms per step in Node).
- `python3 m19-dev/e2e.py`: **all pass**. It uses Chromium at 844×390, 667×375, 852×393, 932×430, 740×360 and portrait 390×844, at 3× pixel ratio with real touch events. It checks:
  - the selection page;
  - the aiming block is identical to 18A;
  - the page fits each screen;
  - aiming error is 0°;
  - lifting or tapping never fires;
  - multi-touch does not scroll or zoom;
  - FIRE follows the preview exactly and cannot be hammered;
  - reset;
  - impact feedback on the B door (dent, thunk, particles, on-screen change);
  - every route played by touch plus FIRE with the right stars (all routes at 844×390, the ★★★ route at the other sizes);
  - retry and Next puzzle;
  - no page errors.
- `python3 m19-dev/fps.py` (CPU throttling in desktop Chromium; this is **not** a phone measurement):

| CPU | A | B | C |
|---|---|---|---|
| 1× | 60 fps | 60 fps | 60 fps |
| 4× slower | 40 fps | 44 fps | 38 fps |
| 6× slower | 20 fps | 25 fps | 26 fps |

  The physics runs on fixed steps, so outcomes do not depend on frame rate.
- **No real-device testing was done.** The owner's and Amy's iPhone playtests are the first real-device runs.

## Known limitations and honest concerns

1. **C may be too easy to "see."** A boulder at the top of a ramp invites a push, so C's ★★★ shot may be close to the obvious first shot. It also has the widest ★★★ window (12.5°). I tried several designs to force more planning:
   - a domino row;
   - a seesaw catapult;
   - a drawbridge that had to be lowered first;
   - a gate to break first.

   Each one became unreliable: tiny changes flipped the outcome, which is the opposite of the brief's deliberate success. I shipped the robust chain instead. If playtesting shows C is solved instantly, the next step is a second required action that is robust, for example a counterweighted gate on the shelf.
2. **A's recovery to ★★ (wrong shot, then tailgate) is narrow** (3.5°), because the gem rests against the tailgate. With three shots, recovery is easy.
3. **B's ★★★ high-arc window is 5.2°**, plus low-arc fragments. It is not pinpoint, and the preview shows exactly where the ball lands, but it takes deliberate aiming.
4. **Lever motion is deliberately damped.** Without damping, a ball merely landing on the arm opened the door. The damping makes the door creak open over about 2–3 s.
5. **C's chain can take about 10–13 s** when the boulder is nudged rather than its chock broken. FIRE waits up to 15 s, or until everything is still, so the chain normally finishes before the next shot.
6. **Screen use.** With a fixed 20 m/s shot, anything placed high or far right is out of reach. So the upper third of each scene is sky that the lobs fly through.

## Scalability toward 100–200 levels

- **Separation is in place.**
  - `engine.js` holds physics, impacts and preview, with no level knowledge.
  - `levels.js` holds data plus a short `build(g)` per level.
  - `play.js` is a single shared player page that draws parts by `kind`.

  A new level is a parameter block and about 30 lines of build code. It needs new art only if it introduces a new kind of part.
- **Tooling scales with it.**
  - `sweep1.js` and `sweep2.js` produce first-shot and next-shot classification tables in seconds.
  - The census test turns "no unintended one-shot wins" into a pass/fail check.
  - `tags.js` keeps the developer outcome labels out of the player files.
- **Self-balancing parameters** (like B's door mass computed from a target torque) reduce hand-tuning. More mechanisms should be built this way.
- **Risks at scale.**
  1. Chained reactions are sensitive, as C's dropped designs showed. Every level needs the census and a robustness sweep: parameters ±10–20%, which the probe scripts already do.
  2. Simulation time: a full 0.1° census takes under a minute per level, which is fine in CI.
  3. Art: each new mechanism needs a drawing.

  A batch tool that sweeps parameters and flags fragile outcomes would be the next investment.

## Files

- **Player files (`m19/`):**
  - `index.html`: selection page;
  - `play.html` and `play.js`: shared player;
  - `engine.js`: physics, impacts and preview;
  - `levels.js`: the three levels;
  - `planck.min.js` and `PLANCK-LICENSE.txt`.
- **Developer files (`m19-dev/`):**
  - `tests.js`, `e2e.py` and `fps.py`: the tests above;
  - `sweep1.js` and `sweep2.js`: shot sweeps;
  - `probeB.js`, `probeC.js` and `probeC2.js`: tuning probes;
  - `tags.js`: outcome labels;
  - `debug.html`: plain debug renderer;
  - this report.
