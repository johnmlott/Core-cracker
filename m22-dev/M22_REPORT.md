# Core Cracker · Milestone 22: The Learn, Win & Master Challenge

Technical report. **Contains solutions. Do not show it to playtesters.**

- **Player page:** `m22/` (a single puzzle with no selection page, so there is nowhere to show hints).
- **Developer tools:** `m22-dev/`, containing:
  - `tests.js`, `e2e.py`, `fps.py`;
  - `sweep.js` + `tags.js` (outcome census for every next shot);
  - the result files.
- **Engine:** an unchanged copy of the M21 engine:
  - Planck.js, 60 Hz fixed step;
  - fixed power, first-strike damage;
  - destructible joints, preview, feedback.
- **Aiming:** the 18A aiming code in `m22/play.js` is byte-identical to the approved version (checked by `e2e.py`).
- **Changes from M21's page:**
  - the help card says "Fewer shots earn more stars" instead of listing the thresholds, so the ideal shot count isn't revealed before a win;
  - the "next puzzle" button was removed.
- **Previous milestones are untouched:** m11–m21, Rig Lab, Three-Star, Counterweight and Hybrid are unchanged (the commit adds `m22/` and `m22-dev/` only).

Angles are cannon angles (2–88°). Windows are measured in simulation.

---

## The design, worked backward from the learning curve

**The scene.** A walled courtyard beside a stone keep.
- **The seesaw:** a long timber seesaw turns on a stiff stone post.
  - The gem sits in an iron cup at the end of the long arm, near the low outer wall.
  - An iron ballast block is bolted under the long arm, near the post.
- **The short arm:**
  - an iron cradle near its middle;
  - two stone-filled crates on its tip;
  - a chain from a cleat under the keep's balcony holds the tip up.
- **The boulder:** waits on the balcony above the cradle, behind a wooden chock.
- **Goal:** the gem must land on the table outside the castle, on either side.

**The pivot is stiff.** The post's bearing has friction (a joint motor at zero speed with a torque limit). This makes the seesaw move deliberately under slow loads, while a slam still goes through. It is what makes the mastery route reliable.

### 1. The plausible first strategy, and what it teaches

The most attractive target is the chock holding the boulder.

- **What happens:** the boulder falls into the cradle, but the short arm is already held down hard by the crates (against the chain), so nothing is thrown. The boulder then rolls down the seesaw toward the gem's end and stays there.
- **What it teaches:** the crates are a counterweight. A heavy blow on an end that cannot move does nothing. The boulder needs that end to be *raised* first.
- **Result:** a dead end. No follow-up shot wins (tested at every 0.5°), so the player resets.

### 2. The workable revised strategy (first win, ★★, 3 shots)

Break both crates (each one hit):
- first crate: 34.5–36.5° or 70–72.5°;
- second crate: 34.5–35.5° or 70–72.5°.

With the counterweight gone, the gem end sinks and the empty cradle rises under the balcony. Then release the chock (48–53.5° or 67–68°, about 7°).

- **What happens:** the boulder drops into the raised cradle, the seesaw slams to its stop, and the gem is **thrown over the outer wall** (lands around x = 1).
- **One crate is not enough:** with one crate left, the seesaw does not tip, and the slam does nothing. This is tested.

### 3. The deeper insight (mastery, ★★★, 2 shots)

The insight: **"the counterweight can dispose of itself."**

1. **Cut the chain:** shoot the cleat under the balcony (clean dump at 41–43° and 44–45°).
   - The crates' own weight swings the short arm down (slowly, because of the stiff pivot).
   - The crates slide off its tip onto the floor.
   - The seesaw then settles back gem-end-down with the gem still in its cup, and the empty cradle is raised under the boulder.
2. **Release the chock** (48–53.5° or 67–68°).
   - With no stop to hold it at the resting angle (the chain is gone), the slam swings the seesaw much further.
   - The gem is released later and **thrown the other way, high over the balcony and the keep**. It lands on the far side (x ≈ 32–36).

**Why it is strategically distinct, not "the same with one fewer shot":**
- The first win destroys the counterweight and throws the gem over the outer wall.
- The mastery route uses the counterweight's own fall to remove it, and the changed swing sends the gem the opposite way, over the keep.
- Different target, different mechanism, different payoff.

**Second mastery route (found by the shortcut search, kept as legitimate):** lob a cannonball into the gem's cup (80.5–82°, about 1.5°), then release the chock.
- The extra weight on the gem end tips the stiff seesaw partway, enough for the boulder to slam it.
- This is the lever insight "make the gem end heavier instead of the other end lighter". It is real reasoning, not a glitch, so it also earns ★★★.
- Its window is narrow, but it is the player's own idea, not the intended route.

### Stars

| Route | Shots | Stars |
|---|---|---|
| chain → chock (gem over the keep) | 2 | ★★★ |
| ball in the gem's cup → chock | 2 | ★★★ |
| crate → crate → chock (gem over the wall) | 3 | ★★ |
| any longer plan | 4+ | ★ |

The thresholds (three ≤ 2, two ≤ 3) come from the explored solution space:
- 2 is the best any strategy achieves;
- 3 is the accessible route.

Nothing was added to inflate shot counts.

---

## Validation (automated)

**`node m22-dev/tests.js`**: 28 passed, 0 failed (`test_results.txt`). It covers:
- stable start (30 s);
- aim preview equal to the real flight (0 m deviation);
- identical replays;
- step cost about 0.015 ms;
- each first-attempt strategy and its outcome;
- the dead end after the chock-first shot;
- one crate not being enough;
- the clean chain dump (gem still in its cup, crates on the floor);
- the first-win chain of events in physical order (chock broken → boulder into cradle → slam → gem thrown high → gem outside);
- the mastery route;
- the two routes throwing in opposite directions;
- star routes;
- aiming windows.

**Shortcut search:**
- **First shot, 0.1° census over 2–88°:** no one-shot win.
- **Obvious targets in the obvious order:**

  | Order | Result |
  |---|---|
  | chock, crate, crate | no win |
  | crate, chock | no win |
  | chock, chain | no win |
  | chock, chock | no win |
  | crate, crate, chock | 3 shots (★★) |
  | chain, chock | 2 shots (★★★) |

  The boulder-first instinct never wins.
- **Random 2-shot plans:** 2 of 300 win (0.7 %). Both are the second mastery route, a lob into the gem's cup followed by the chock. Random 3-shot plans win 9 of 300.
- **Brute force:** five lobs at the gem's cup do not throw it out.

**`python3 m22-dev/e2e.py`** (`e2e_results.txt`) runs Chromium with real touch events at 844×390, 667×375, 852×393, 932×430, 740×360 and 390×844. It checks:
- fit to the screen;
- touch aiming, with no stray shots and no scroll or zoom;
- preview equal to the flight;
- busy guard and reset;
- on-screen impact feedback on the seesaw;
- the mastery chain played on screen with its effects;
- the ★★★ / ★★ / ★ routes played through the page with the right stars;
- the retry button;
- no page errors;
- the aim code being identical.

**`python3 m22-dev/fps.py`** (`fps_results.txt`) measures frame rate under CPU throttling. These are emulated numbers, not a real-device measurement:

| CPU slowdown | Frame rate |
|---|---|
| 1× | 60 fps |
| 4× | 46 fps |
| 6× | 32 fps |

## Limitations and honest risks

- **Human playtesting decides.** The tests prove the physics behaves; they say nothing about how many attempts people will need.
- **The chain is a visible, cuttable thing.** A player who shoots it first and then the chock gets ★★★ on attempt 1. The owner said in M21 that cutting a rope felt obvious. Here, though, the *effect* (the counterweight dumping itself and the throw changing direction) is not predictable from the picture, and the most attractive first shot (the boulder) is a dead end. Expect some first-attempt ★★★ from chain-first players. Note how the chain behaves in the playtest.
- **The cleat's clean-dump window is about 3.5°** (41–43° and 44–45°). Neighbouring hits (40.5°, 43.5°, 45–47°) also cut the chain, but the cannonball then lands in the cradle and the dump goes wrong: the gem is tossed out of its cup and the attempt is lost. That is a precision edge on the mastery route.
- **The second mastery route (ball in the cup) has a narrow window** (about 1.5°). It was found by the search, not designed, and is left in as a legitimate idea.
- **The crates are hard to hit.** They sit low under the balcony, so each has only about 2–3° of reliable window. That makes the ★★ route a little fiddly.
- **The pivot is stiff (bearing friction).** This is a tuning property, not a visual one. Players see the seesaw move slowly under the counterweight, which reads naturally.
- **Not tested on a real iPhone.** All mobile results are emulated.

## Technical findings (for future levels)

- **Seesaw catapults are very sensitive.** The direction of the throw is set by where the arm stops: before horizontal, the gem goes back over its own end; past horizontal, it goes over the pivot. That property is what makes two distinct exits possible.
- **Hard stops toss loose cargo.** A fast swing into a joint limit throws the gem out of its cup. A friction torque on the pivot (joint motor, zero speed, torque limit), with masses balanced so every intended slow move still exceeds it, removed the problem without weakening the impulsive slam.
- **A low inner cup wall lets a tossed gem roll back in** when the arm returns.
- **Stray cannonballs are physics too.** A ball that drops into a mechanism after breaking its target changes the outcome. Placing the cleat under the balcony sends the ball away from the cradle.
- **Planck fills concave polygons.** Notched shapes must be split into convex bodies.


---

## Corrections after the owner's second playtest

The 3★ route (cut the chain, then release the chock) is unchanged and still works the same way, with the same windows.

**1. Lower-star routes made accessible.**
- **Why the crate route was fragile:** cannonballs fired at the crates often dropped into the cradle. Two stray balls held the short arm down, so the seesaw never tipped and the boulder slam did nothing. The owner's accidental 2★ came from this.
- **What changed in the physics:**
  - the pivot's friction was lowered (from 200 to 100 N·m);
  - the iron ballast was made heavier (1.2 × 1.0 instead of 1.0 × 0.85);
  - the result: two stray cannonballs in the cradle no longer stop the tip;
  - one crate alone is still not enough to tip the seesaw.
- **What changed in scoring:** stars are now 3★ ≤ 2 shots, 2★ ≤ 4 shots, 1★ any win. The thresholds are adjusted, not padded:
  - **2★, the discoverable route:** break both crates, then release the chock. That is 3 shots, with room for one stray shot.
  - **1★, the forgiving route:** keep shooting at the crates until both are gone, then release the chock, however many shots that takes.
- **Plausible-player test:** a simulated player aims at whichever crates remain, then at the chock, with 0–2 random stray shots mixed in. They win 137 of 150 games (91 %): 99 at 2★, 30 at 1★, and 8 at 3★, where one shot happened to clear both crates.

**2. Failure feedback.**
- **Rule:** `L.lost(g)` is checked after each shot once everything has settled. The page then shows "Stuck" with the reason and a Retry button.
- **It fires in two states only:**
  - the gem is on the courtyard floor;
  - the boulder is no longer on the balcony or in the cradle, and the gem is still inside.
- **Checks:**
  - 22 stuck states found by the census were each tested against every follow-up shot, and none can be won;
  - recoverable states (start, chain cut, one crate gone, both crates gone, stray shots) are never flagged;
  - the browser test confirms the message appears after releasing the boulder first, never before that, and that Retry resets the puzzle.

**Results:**
- **Physics tests:** `node m22-dev/tests.js` passes 44 of 44.
- **Browser tests:** `python3 m22-dev/e2e.py URL 1` passes at 844×390:
  - all three star routes are played by touch;
  - failure feedback works;
  - the aim code is byte-identical.
- **New pinhole:** one one-shot win, at 52.8° (0.1° wide).
