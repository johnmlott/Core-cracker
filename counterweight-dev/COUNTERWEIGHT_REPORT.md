# Milestone 18B: The Counterweight Gate, Technical Report

**Player page:** `counterweight/index.html` (published as `/Core-cracker/counterweight/`)
**This report contains the solutions. Keep it away from blind playtesters.**

The Gem Cradle (`hybrid/`) and every earlier prototype are unchanged.

---

## 1. The puzzle

The gem, a round-cut stone that rolls, sits in a stone vault on the right. It leans against a sliding oak **portcullis** in three nailed sections.

| Part | What it is | What it does |
|---|---|---|
| Rope and wheels | The portcullis hangs on a rope that runs up over a brass wheel, across a beam, over a second wheel and down to a wooden **bucket**. | Weight in the bucket lifts the gate. |
| Bucket | Hangs in the middle of the room. | |
| Gate vs bucket | Gate side 9.10 kg; empty bucket 5.31 kg. A cannonball weighs 2.54 kg. | One ball in the bucket is not enough. Two are. |
| Iron weight | A 9.06 kg iron ball on a small hinged **trapdoor** beside the bucket. The trapdoor hangs from an iron post. | |
| Catch | The trapdoor's free end is held up by a **chain** to a wooden **catch** on the post. | |
| Vault floor | Slopes down toward the gate. | When the gate rises far enough, the gem rolls out, drops off the plinth and lands on the table. That is the win. |

**Destruction rules:**
- Each gate section and the catch take damage only from cannonball hits. When damage reaches the part's limit it splinters.
- Gate sections: 100 per section; a direct hit does about 35–49.
- Catch: 25; only a square hit breaks it.
- Damage is summed contact impulse from Planck/Box2D, so hard, square hits do more than grazes.
- Nothing is scripted. The rope is a Box2D pulley joint, the gate a prismatic (sliding) joint, the trapdoor a hinge, the chain a distance joint. Every lift, drop and roll comes from gravity, mass and collisions.

---

## 2. Validated solutions (fixed power 20 m/s, angle in degrees)

| Tier | Shots | What happens | Example | Window |
|---|---|---|---|---|
| ★★★ | 1 | Knock out the catch. The chain lets go and the trapdoor swings down. The iron weight rolls into the bucket, which plunges. The rope races over the wheels and the gate shoots up. The gem rolls out and drops to the table. | 62.5° | 61.7–64.2° (a rising hit) and 74.2–75.0° (a falling hit): 3.4° in total |
| ★★ | 2 | Lob two cannonballs into the bucket. The first makes the gate jolt up and settle back onto the half-escaped gem. The second lifts it fully. | 79°, then 79° | First lob 78.5–80.5°; second shot 76.5–81°. Once a ball is in the bucket, jostling the bucket (51–60.5°) also works. |
| ★ | 3+ | Batter the bottom gate section until it splinters; the gem rolls out under the rest. | 34°, 34°, 34° | Bottom section 32–36°. It takes three direct hits (damage 47 → 93 → 119 of 100). |

### Plausible approaches that fail or backfire

- **Hitting the iron weight** (56.8–58°): it is pinned against the post, so nothing happens.
- **One ball in the bucket:** the gate jumps but settles back onto the gem. This is a visible "almost" that teaches the mechanism.
- **Smashing the top of the gate:** after three hits the top section splinters. That cuts the gate from its rope, which makes things worse:
  - the bucket and the weight can no longer lift it;
  - only brute force on the bottom section is left (still solvable).
- **Shooting the post, plinth or table:** nothing happens.

### The obvious first shot does not win
The census below covers all 861 first-shot angles at 0.1° steps.

| First thing the shot hits | Angles | Outright wins |
|---|---|---|
| Gate | 128 | 0 |
| Bucket | 147 | 0 |
| Iron weight | 28 | 0 |
| Plinth | 163 | 0 |
| Table | 204 | 0 |
| Post | 116 | 0 |

**Every one-shot win (34 angles) comes from the catch giving way.** There are no other one-shot shortcuts.

### Recovering from mistakes
After a first shot at the weight, the bucket's side, the gate, the plinth or the table, the ★★ and ★ routes still work. The catch shot also still works as a second shot, which then counts as 2★. Its window after a mistake is 62–64° and 74.5–75°.

---

## 3. Tests

### Physics: `node counterweight-dev/tests.js`
**33 passed, 0 failed.**

- **Rest and replay:**
  - 30 s at rest: nothing moves or breaks;
  - four shot sequences replay bit-identically five times;
  - idle time before a shot changes nothing.
- **Preview:** across 173 angles, the first contact is the predicted part in 170 cases and the adjacent part at the same spot in 3, with 0 misses. Before contact the arc matches the real flight exactly (0 m). No shot tunnels into the table.
- **Mechanism:**
  - masses (1 ball is not enough, 2 are);
  - the one-ball "almost";
  - the two-ball lift;
  - the full catch chain (the weight ends up in the bucket);
  - three hits to splinter a gate section.
- **Strategies:** all three play to ★★★ / ★★ / ★.
- **Census:** every one-shot win comes from the catch, and the ★★★ window totals 3.4°. No first shot at the gate, bucket, weight, plinth or table wins.
- **Mistakes:** recovery after six common mistakes; the "smash the top of the gate" backfire; the useless weight hit.
- **Speed:** step cost 0.045 ms (Node).

### Sweeps
`sweep1.js` (every first shot, saved in `sweep1-0.1deg.txt`) and `sweep2.js` (every second shot after a given first shot, saved in `sweep2-results.txt`).

### Browser: `python3 counterweight-dev/e2e.py`
**ALL PASS.** Headless Chromium, 3× pixel ratio, real touch events. Five landscape iPhone viewports (667×375, 740×360, 844×390, 852×393, 932×430) and one portrait (390×844).

- **Controls:**
  - the barrel points where the finger touches anywhere on the table, with 0° error at eight points;
  - drags sweep the aim smoothly, and the aim is kept on lift;
  - taps, lifts and pinches never fire, and nothing scrolls or zooms;
  - FIRE follows the dotted arc with 0 m deviation;
  - three fast FIRE taps give one shot.
- **Flow:** reset and retry work; the three routes played by touch + FIRE score 3 / 2 / 1 stars.
- **Frame rate:** 60 fps.
- **Screen use:** in landscape the table fills 59–79% of the screen.

**Not done:** real-device testing.

### Approved controls unchanged
The aiming code is the same, byte for byte, as Milestone 18A (checked with `diff`). Fixed power is still 20 m/s, and FIRE is still a separate button.

---

## 4. Presentation changes
- **Landscape first:** a 40 × 22 m table fills the screen, with a narrow right-hand column for the shot count, best stars, a large FIRE button, ↺, help and sound. Portrait still works and suggests turning the phone.
- **Materials are distinct:**
  - dressed stone blocks for the vault;
  - oak and iron straps for the portcullis;
  - a hooped wooden bucket with an iron bail;
  - brass pulley wheels that turn with the rope;
  - a dark iron post, a light-wood catch and trapdoor with a chain, and a cast-iron weight;
  - the gem glows inside its dark vault.
- **Feedback** (all cosmetic; it never touches the physics):
  - gate sections and the catch show growing cracks as they take damage;
  - splinters fly and chips tumble to the table when a part breaks;
  - the gate creaks while it moves, and the wheels spin;
  - the gem leaves a trail as it rolls and falls;
  - the gem lands with a thud, a chime, a burst and a ring;
  - impact sparks and dust, and a light screen shake (turned off with reduced motion).

---

## 5. Limitations and open questions
- **★★★ window:** 3.4°, using direct catch hits only. A glancing hit on the catch's lower corner (60–61.5°) shows the preview ring on the catch but does not break it, because damage counts real impact force. This could feel unfair; widening the catch or lowering its limit are the levers if playtesters say so.
- **★★ lob:** the first lob into the bucket needs a high arc, and its peak leaves the top of the view. The dotted arc shows an arrow there, and the window is about 2°.
- **Ordering of the two ★★ shots:** once one ball is in the bucket, the second can be almost anything that adds weight or jostles the bucket. This is generous by design, but it makes the second shot less precise than the first.
- **One-ball "almost":** after one ball, the gate rests on the half-escaped gem. It reads as "nearly", but some players may think it's stuck.
- **Fixed scale:** important parts are smaller than in a dedicated single-mechanism scene (the gem is about 1.4 m, roughly 25 CSS px on an 844-px-wide iPhone screen). The table has to be 40 m wide for fixed-power lobs to land inside it.
- **No real-device test.** Safari toolbars in landscape take some height; the layout adapts to the available space.

## 6. Files
- **`counterweight/`:**
  - `index.html`: landscape layout
  - `play.js`: 18A aiming plus new art and feedback
  - `sim.js`: same engine setup, new level
  - `planck.min.js` and its licence
- **`counterweight-dev/`:**
  - `tests.js`, `e2e.py`, `sweep1.js`, `sweep2.js`, the sweep outputs, `debug.html`
  - this report
