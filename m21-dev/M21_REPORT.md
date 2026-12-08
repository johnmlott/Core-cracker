# Core Cracker · Milestone 21 — Difficulty Progression & Expert Puzzle Challenge

Technical report. **Contains solutions — do not show to playtesters.**

Player pages: `m21/` (selection page), `m21/play.html?level=A` (Medium), `?level=B` (Hard), `?level=C` (Expert).
Developer tools: `m21-dev/` (tests, browser tests, sweeps, probe, debug viewer). Engine: unchanged copy of the M20 engine
(Planck.js 1.5.1, 60 Hz fixed step, fixed power, first-strike damage, destructible joints). The 18A aiming code in
`m21/play.js` is byte-identical to the approved version (checked by `e2e.py`). Nothing in m19/, m20/ or older milestones was changed.

All angles below are the cannon angle in degrees (2–88). "Window" = the range of angles that does the job, measured by
simulation at 0.5° (tests) and 0.1° (census). The player sees a preview arc to the first contact; windows of 4–6° are
large enough to hit on purpose with touch aiming.

---

## A · Medium — *The Drop Bridge* (levels 20–30)

**Scene.** A stone keep with the gem in a vault at its foot behind an iron-strapped door. The door hangs by an iron rod from
the short arm of a lever. The long arm ends in a cup under a wooden bridge. On the keep's top a boulder is tied back by a
rope to a wooden stake; the keep's top slopes down into a ramp that runs to the bridge and on past it.

**Two interacting mechanisms:** boulder-on-a-rope release, and the lever/rod/door. **Recognisable structure:** keep, ramp, bridge.

| Stars | Route | Shots |
|---|---|---|
| ★★★ | bridge (64–68.5) → stake (51.5–57.5): boulder rolls down the ramp, drops through the gap into the cup, lever lifts the door | 2 |
| ★★ | bridge → two cannonballs into the cup (e.g. 71 then 68) | 3 |
| ★ | any longer plan (e.g. the 2★ plan with a wasted shot) | 4+ |

- **Tempting but inefficient approach:** the stake is the obvious target. Released first, the boulder crosses the intact bridge, drops off the far end and usually rolls back under the lever's cup, jamming it. That is a dead end: no follow-up wins (tested), so the player resets. The consequence is visible and easy to understand.
- **Plausible first shots:** stake, bridge, boulder, door, lever cup.
- **No one-shot win** (0.1° census over 86°).
- **One ball in the cup isn't enough.** Two balls are. The boulder is.
- **Windows:** bridge 4.5°; stake after the bridge 6°, and every stake break wins.

**Assessment vs. The Hoist:**
- **More reasoning?** Yes: two mechanisms and an order dependency, where The Hoist needed one well-chosen target.
- **Understandable failure?** Yes: you watch the boulder roll over the bridge.
- **Does 3★ reward insight?** Yes: "open the hole before you drop the boulder."
- **Aiming precision?** None needed.

## B · Hard — *The Palisade* (levels 45–60)

**Scene.** A stone tower with the gem on top, behind a small wooden gate. At the tower's foot is a stone basin with a
wooden hatch. A tall timber palisade, hinged at its foot on the wall of a long low trench, leans toward the cannon. It is
tied back by a chain to an iron-banded cleat on the tower top.

**Two collapse patterns:**
1. **Cut the cleat (42.5–45.5 or 64.5–67.5):** the palisade falls back across the trench and lies down.
2. **Hit the palisade (about 13–42):** it swings onto the tower and becomes a ramp from the tower top down into the trench.

**Geometry change and second-shot dependency:**
- **After the cleat:** a flat gate shot (37–40, 3.5°) knocks the gem off the back of the tower.
- **After the ramp:** the same gate shot rolls the gem down the ramp into the trench, which is a loss. Only 0.5° (40) still works.
- **Why the cleat matters:** the cleat also blocks the way off the back of the tower, so it is the key piece in both arrangements.

| Stars | Route | Shots |
|---|---|---|
| ★★★ | cleat → gate (flat): gem off the back of the tower | 2 |
| ★★ | cleat → gate pushed into the basin (36.5) → hatch (11.5–17) | 3 |
| ★★ | ramp trap (palisade hit) → cleat → gate | 3 |
| ★ | any longer recovery, e.g. cleat → basin → stray palisade hit → hatch | 4+ |

- **Unfavourable situation:** hitting the big obvious palisade first. A follow-up gate shot then usually sends the gem into the trench, and once it's in the trench the puzzle must be reset.
- **One-shot pinholes:** 40.6, 41.7 and 42.4 (each 0.1° wide, 0.3° total). A shot skims the palisade top and strikes the gate. These are not reliably repeatable by touch and give the same 3★ as the intended route. Documented and left in.

**Assessment:**
- **More than A?** Yes: the player must foresee which way the palisade falls and what the next shot will meet.
- **Think-ahead:** yes, through the ramp trap and the cleat's double role.
- **Limitation:** the trap costs a star but can be recovered. It is "unfavourable", not "fatal", unless the follow-up shot puts the gem in the trench.

## C · Expert — *The Gauntlet* (levels 75–100)

**Scene** (right to left, the boulder rolls *toward* the cannon):
- A long even stone slope with a boulder near its top, held by a wooden chock.
- At the bottom of the slope is the lip of a wide pit. The gem is in a vault in the slope's foot, behind a door hung by an iron rod from a lever's short arm.
- The lever's long arm reaches back across the pit to a cup under the undercut face of a stone pillar.
- A tall timber palisade stands at the lip, hinged at its foot and leaning slightly back up the slope. It is chained to a cleat on the pillar top.
- A shallow groove is cut into the slope behind the palisade.

**Physical interactions:**
- release (chock);
- rolling weight (boulder);
- a hinged wall that becomes either a bridge or a deck;
- chain tension (cleat);
- a ballistic flight off the lip into the pit, deflected by the pillar face;
- a lever with a counterweighted door (boulder = 4.5 cannonballs; door closing torque set so 3 balls can't open it, 4 can);
- a breakable bridge carrying a load.

**What happens on each plausible first shot:**

| First shot | Window | What the physics does |
|---|---|---|
| Chock (most obvious) | 60–65 | The boulder rolls down and slams the palisade forward. It falls across the pit as a bridge (it is 5 cm too short to reach the pillar, so it hangs on its hinge limit sloping slightly down). The boulder rolls across and parks against the pillar face, on top of the bridge, over the cup. **No single follow-up wins.** |
| Palisade ("clear the way") | ≈51–53, 70–73.5 | It's pushed forward into the same bridge, but empty. A later chock shot then sends the boulder across onto it. |
| Cleat (the insight) | 44–48, 79.5–80 | The chain lets go and the palisade falls *back* up the slope. A hinge limit set to the slope angle lays it flush in the groove, so it becomes a smooth deck rather than a barrier. |
| Cup (lobs) | 78.5–80 | One ball tips the lever about 13°. Three aren't enough; four open the door. |

| Stars | Route | Shots |
|---|---|---|
| ★★★ | cleat → chock: boulder rolls over the fallen palisade, flies off the lip, hits the pillar face and drops into the cup; lever → rod → door → gem | 2 |
| ★★ | chock (the obvious shot) → break the loaded bridge, 2 hits at 74–78.5 (HP 70, ≈41 N·s per hit): boulder drops straight into the cup | 3 |
| ★ | palisade first → chock → 2 bridge hits | 4 |
| ★ | brute force: four lobs into the cup | 4 |

- **Required anticipation (3★):**
  1. cutting the chain will drop the palisade *backwards into the boulder's path*;
  2. it will lie flat in the groove instead of blocking;
  3. the boulder will then have the speed to clear the pit;
  4. the pillar will turn it down into the cup.
  Most players' first instinct is that cutting the chain puts the wall in the way.
- **Clever shortcut:** the 3★ route is the shortcut relative to the "fight-through" routes (3–4 shots). Its key move is counter-intuitive: deliberately dropping an obstacle into the boulder's path.
- **Decision after the first structural change:** after the obvious chock shot the arrangement is new (bridge over the pit, boulder parked over the cup). The right next move, breaking the bridge *under* the boulder, only makes sense once you read that state. It emerges from physics; nothing is scripted.
- **Obvious-object assessment (required by the brief):** an experienced player who shoots the chock first does **not** solve it. Tested at every 0.5° of the chock window: 0 wins. The second-most-obvious move, clearing the palisade, makes things worse. Hence no revision was needed after this check.
- **One-shot pinhole:** 48.4 only (0.1°). The cleat-shot ball continues on to the chock while the palisade is falling back. It is not reproducible by touch, gives the same 3★ as the intended route, and is documented and left in.
- **Not precision-based:** cleat 4.5°. After the cleat, 10+° of chock shots win (44–50.5 and 60–65). Bridge hits 5°.

**Assessment:**

| Question | A Medium | B Hard | C Expert |
|---|---|---|---|
| More reasoning than The Hoist? | yes | yes | yes (most) |
| Plausible approaches | 4–5 | 4 | 5 (chock, palisade, cleat, cup lobs, boulder) |
| Failures understandable on screen? | yes (boulder jams the lever) | yes | yes (bridge forms, boulder visibly parked) |
| Anticipation required | 1 step (order) | 2 steps (fall direction, next shot) | 4 events chained |
| Replay value | low–medium | medium | high (3 distinct routes) |
| 3★ rewards insight? | yes | yes | yes |
| Precision difficulty? | none | none (pinholes aside) | none |

**Difficulty progression:**
- **The Hoist:** one structural insight, one shot.
- **A:** order two mechanisms.
- **B:** predict a structure's fall and what it does to the next shot.
- **C:** predict a four-event chain whose first step looks self-defeating.

Shot counts stay at 2 for 3★ in all three, so difficulty comes from reasoning, not more shots.

---

## Tests

**`node m21-dev/tests.js`** (≈2 min; `--quick` for 0.5°): 52 passed, 0 failed. It covers:
- stable starts (30 s);
- preview = real flight (0 m deviation);
- deterministic replay;
- step cost (< 0.03 ms);
- damage consistency (blows 28–41 N·s vs HPs);
- each mechanism;
- collapse patterns;
- intermediate states;
- every star route;
- wrong strategies and recovery;
- aiming windows;
- a 0.1° first-shot census;
- 250 random 2-shot and 250 random 3-shot plans per level.

Random 2-shot plans win A 3×, B 5×, C 2× (1–2 %).

**`python3 m21-dev/e2e.py`** runs Chromium with real touch events at 844×390, 667×375, 852×393, 932×430, 740×360 and 390×844. It checks:
- every level fits the screen;
- touch aiming, with no stray shots and no scroll or zoom;
- preview vs flight;
- busy guard and reset;
- on-screen impact feedback;
- the collapse feedback of the 3★ chain;
- each level's 3★/2★/1★ routes played through the page with the right stars;
- the retry button;
- the selection page.

It also verifies the 18A aim code is byte-identical.

Results:
- **All six sizes** (`e2e_results_all_sizes.txt`): every level fits and plays its 3★ route at 60 fps with no page errors.
- **844×390 full run** (`e2e_results_844_full.txt`): ALL PASS. All nine star routes are played by touch with the right stars, the impact and collapse feedback is measured on screen, and the selection page passes in landscape and portrait. In the first all-sizes run, A's old 1★ route failed in the browser; that route was replaced after it was found to be a dead end (see A).

**`python3 m21-dev/fps.py`** (`fps_results.txt`) measures frame rate under CPU throttling. It is not a real-device measurement:

| CPU slowdown | Frame rate |
|---|---|
| 1× | 60 fps on all three levels |
| 4× | 39–42 fps |
| 6× | 25–29 fps |

## Limitations

- **Not tested on a real iPhone.** All mobile results are emulated (Chromium, 3× DPR, touch through DevTools).
- **A's tempting first shot is a dead end** (the boulder jams under the cup). It is harsh for a Medium level but quick to read; reset is one tap.
- **B's trap is recoverable.** Cutting the cleat still works after the palisade becomes a ramp, so the mistake costs one star rather than the level. The real dead end is a gem in the trench, which needs a reset.
- **One-shot pinholes:** B has three 0.1° ones, C has one. Each gives the same stars as the intended route. Removing them would need geometry changes that shrank the intended windows.
- **C's palisade bridge hangs on its hinge limit,** not on the pillar. Physically this reads as a stiff iron hinge. A player may wonder why it doesn't sag.
- **C's brute force (four lobs) earns 1★,** the same as the "push the palisade" mistake route. This is deliberate: no tier is manufactured below that.

## Scalability

The levels are data plus small build functions on the shared engine. The components are now proven and parameterised:
- rope-held weights;
- rod doors with computed closing torque;
- damped levers with cups;
- hinged walls with limit-defined fall states;
- grooves (separate convex bodies — Planck fills concave polygons);
- breakable static bridges and hatches.

New puzzles can recombine them. The test harness (`tests.js`), sweeps (`sweep.js` + `tags.js`), census and e2e are level-agnostic apart from route tables.

Lessons for future levels:
- **Polygons must be convex.** A notched slope silently became solid until it was split.
- **Hinge-joined bodies don't collide.** Use group filters and limits instead.
- **Check rope length** in every state the attached part can reach, or the rope will hold a "fallen" part up.
- **Occlusion is the main design constraint** in this 2-D side view. Tall front faces hide everything behind them, which is why C slopes toward the cannon.
