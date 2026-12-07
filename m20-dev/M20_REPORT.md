# Milestone 20: The Hoist (structural collapse). Technical report

**This file contains the solutions. Keep it away from the blind playtest.**

Playable at: https://johnmlott.github.io/Core-cracker/m20/

## The structure

A timber hoist stands at the edge of a stone cliff. It has six parts.

- **Legs.** Two heavy legs, both leaning slightly toward the cliff. Each is pinned at the top to a long deck beam.
- **The front leg's foot.** It is pinned into an iron-banded timber shoe sitting on the cliff top.
- **The back leg's foot.** It simply stands on the short arm of a lever (a seesaw on a stone fulcrum).
- **The knee brace.** A diagonal from the front leg up to the deck's overhang. It turns the pinned frame (otherwise a free-swinging parallelogram) into a rigid structure. A pinned cross-rail halfway up is visual only: it does not stiffen anything, just as in a real pinned frame.
- **The deck.** At the cliff end it carries the gem in an open cradle, above a bolted stone counter-block. At the far end it reaches back as a jib.
- **The jib.** It carries a small timber gallows. A 10.6 kg iron ball hangs from it on a chain, directly over a cup on the lever's long arm.

Nothing is scripted. Several things that look like rules are real physics:

- **Collapse direction** comes from Planck.js rigid bodies, pin joints, gravity and contact.
- **Breaking** uses the 18C blow measurement for parts hit by cannonballs.
- **Joint snaps** happen when the reaction force passes a threshold; this is new to the M20 engine copy.

Each weak point does something physically different:

| Weak point | What it does structurally | What happens when it goes |
|---|---|---|
| Knee brace (2 square hits) | Lateral stability: it is the only member that keeps the pinned frame square | The frame racks forward like a parallelogram. The deck stays level as it drops, then pitches over the cliff edge and pours the gem down |
| Front leg (3 hits) | Vertical support for the cliff side | The front collapses, the deck lurches back and then goes forward over the edge |
| Shoe at the front foot (1 low hit) | Anchors the front foot against sliding | The foot skids off the edge. The hoist sags **backwards** onto the cliff top and dumps the gem behind it |
| Gallows on the jib (1 hit on the post or arm) | Holds the weight | The weight drops into the lever's cup. The lever heaves the back foot up about 0.8 m. The whole braced frame rotates about its front foot, passes its tipping point and pitches over the cliff. The gem is flung down to the table |

## Solutions and windows

All windows were measured at 0.1° resolution with the approved fixed 20 m/s shot.

| Stars | Route | Physical events | Window |
|---|---|---|---|
| ★★★ (1 shot) | Hit the gallows (post or arm) | Gallows splinters → weight falls into the cup → lever rotates about 19° → back foot lifted → hoist pitches forward → gem on the table (about 5 s) | **7°**: 63.4–70.1° (plus 62.4–62.5) |
| ★★ (2 shots) | Hit the knee brace twice | Brace cracks, then breaks → frame racks → collapse over the edge | Each hit about 12°: 45.5–53.5° and 56–58° |
| ★ (3 shots) | Smash the front leg | Leg cracks twice, then breaks → collapse | First two hits 31.5–45°, third about 10° |
| Bad shot | Knock out the shoe | Hoist falls backwards; gem stranded on the cliff top | 28–30.5° |
| Recovery | After the shoe | A precise lob knocks the gem off the back of the cliff. One shot wins over 2.5°; two shots make it easier | 57.5°, 67–68°, 71.5° |

A single hit on the leg or the brace only cracks it. The cracks show and the part groans. Neither of those obvious first shots gives ★★★, and after either one, ★★★ is still available.

## Shortcut search

- **First-shot census:** every first shot from 2° to 88° at 0.1°. Every one-shot win goes through the gallows → weight → lever chain.
- **Two-shot sampling:** 300 random two-shot plans, seeded and reproducible:

  | Outcome | Plans |
  |---|---|
  | Won on the first shot (gallows) | 30 |
  | Gallows on the second shot | 26 |
  | Brace twice | 4 |
  | Other | 3 (1%) |

  The "other" wins combine a deck hit that jolts the gem with a shoe hit. I left them in as legitimate physics: they are rare and do not depend on hitting an arbitrary object.
- **Shortcuts found and fixed during design:**
  - a weight landing off the edge of its cup;
  - a leg corner digging into the cliff, which jammed the topple;
  - a socket that hooked the back foot;
  - a parapet that flung the gem;
  - an occluded layout in which the cannon could not reach any structural member.

## Test results

- **`node m20-dev/tests.js`: 34/34 pass.** Checks:
  - stability for 30 s: timbers drift under 2 cm; the gem rocks a few cm in its cradle;
  - load paths: chain tension equals m·g, and the brace, shoe and lever are all loaded;
  - removing the brace turns the frame into a mechanism;
  - four distinct collapse patterns;
  - the lever's rotation and the chain's event order, with the lever proven necessary;
  - the preview matches the flight exactly;
  - damage consistency (brace blows 35.6–38.4, leg blows 38.3–44.1);
  - bit-exact replays;
  - all routes and stars;
  - losing moves and recovery;
  - the census and the random sampling;
  - step cost (0.05 ms).
- **`python3 m20-dev/e2e.py`: all pass.** Run in Chromium at 844×390, 667×375, 852×393, 932×430, 740×360 and portrait 390×844, at 3× pixel ratio with real touch events. Checks:
  - the 18A aiming code is byte-identical;
  - the board fits on screen;
  - aiming error is 0°;
  - no stray shots, no scroll or zoom;
  - preview matches flight;
  - FIRE cannot be hammered; reset works;
  - brace impact feedback: a dent, a thunk and pixels changing on screen;
  - collapse feedback for the ★★★ chain: 160–185 particles at peak, with crack, creak, clank, tock and thud sounds;
  - all three routes played by touch give the right stars (at 844×390, plus the ★★★ route at every size);
  - retry works;
  - no page errors.
- **`python3 m20-dev/fps.py`** (throttled desktop Chromium; not a phone):
  - 60 fps at normal speed;
  - 40 fps at 4× CPU slowdown;
  - 27 fps at 6× slowdown.

  Physics runs on fixed steps, so the frame rate does not change outcomes.
- **No real-device testing was done.**

## Does it behave believably? (honest assessment)

- **Yes:**
  - The frame behaves like a real pinned timber frame: braced it stands, unbraced it racks.
  - The lever really lifts the back foot.
  - The topple really happens about the front foot.
  - The three collapses look clearly different: a forward pitch with the gem flung far, a parallelogram sag forward, and a backward slump.
- **Simplifications:**
  - Joints are perfect pins until a threshold.
  - Damage only comes from cannonball hits; falling timber does not damage timber.
  - The weight's chain is a rope constraint.
  - The weight and the lever have some air damping so the scene settles in a few seconds.

## Playtest-readiness (my judgement, not a test result)

- **Understandable at a glance?** Mostly. It reads as a crane: a gem on top, a weight hanging over a lever, and a lever under the back foot. The lever-under-the-foot relationship is the subtle part, deliberately so.
- **Several plausible choices?** Yes: the front leg, brace, shoe, gallows, deck and gem are all reachable, and each does something different.
- **Do impact points matter?** Yes. There are four distinct outcomes, plus cracks that stay on the part between shots.
- **Satisfying collapse?** It is the most dynamic scene so far: splinters, dust, falling timbers, a creaking lever, and the gem thrown in an arc. Whether it feels satisfying is for you and Amy to judge.
- **Is the mechanism integral?** Yes. The lever is literally the hoist's back foot.
- **Does ★★★ need insight?** It needs you to connect three things: the gallows, the weight, and the lever under the foot. **Risk:** the hanging weight is eye-catching, so some players may shoot its gallows first out of curiosity and get ★★★ without the insight.
- **Reason to replay?** Mainly the star chase, and watching the other collapse patterns.
- **Screen use:** better than M19. The structure spans roughly the middle half of the board and three quarters of its height. The right quarter stays empty because the fixed shot can't reach high or far right.

## Limitations

- **Tight shoe window.** The bad shoe outcome is easy to cause (28–30.5°), but the precise recovery shot window is narrow (2.5°).
- **Collapses take several seconds** before FIRE re-enables. The page waits until things are still, up to 15 s.
- **One structure only,** as instructed. The level code is about 90 lines on the shared engine. New structures can reuse the leg, brace, deck, lever and gallows pieces, but each needs its own census and robustness sweep. Pinned frames are sensitive to geometry: several small moves during design flipped which way the frame fell.

## Files

- **`m20/`:**
  - `index.html` (the player page);
  - `play.js` (the M19 player with the M20 art and collapse feedback);
  - `engine.js` (the M19 engine plus breakable pins);
  - `level.js`;
  - Planck.js.
- **`m20-dev/`:**
  - `tests.js`, `e2e.py`, `fps.py`;
  - `sweep1.js`, `sweep2.js`, `probe.js`, `tags.js`, `debug.html`;
  - this report.
