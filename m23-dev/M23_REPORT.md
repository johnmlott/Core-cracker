# M23 graybox — The Last Support (developer report, contains solutions)

Prototype: `m23/` (player page). Tuning panel: `m23-dev/tune.html`. Tests: `node m23-dev/tests.js` (results in `test_results.txt`), browser check `python3 m23-dev/e2e.py`.
Same engine (Planck.js), aiming, FIRE, fixed power, preview, damage, reset as M22. No immunity flags or shot-order code: every outcome comes from geometry, mass and hit points.

## Solutions (angles at fixed power)
| Route | Shots | Stars | Example |
|---|---|---|---|
| Mastery: Prop A → stone settles on Support B against Pin C; Pin C → stone drops into the crane bucket, crane tips, chain lifts the gate, gem rolls into the basin | 2 | 3★ | 55°, 47° (or 60°, 71°) |
| Brute force: break the pavilion gate (HP 100, ~45 per hit) | 3 | 2★ | 28° ×3 |
| Prop A first, then break the gate | 4 | 2★ | 55°, 28° ×3 |
| Lob three cannonballs into the crane bucket (found in testing; kept, it is legitimate physics) | 3 | 2★ | 73° ×3 |

Aim windows: Prop A 50.5–63.5°; Pin C after shot 1 43.5–50° and 70–72.5°; gate 25–32.5°. A random-aim player (any angle in those windows) wins in 2 shots ~95%.

## Strategy checks
- Reversed order (Pin C first, then Prop A): nothing stops the stone; it overshoots the bucket to the floor. Recoverable only by breaking the gate (1★).
- Support B broken early (two hits, ~69°): the released stone falls straight down; crane route lost (1★ via gate).
- After shot 1 the player sees three different targets: Pin C (3★), the gate (2★ brute), Support B (now shielded by the stone; ruins the route).
- No one-shot win (0.25° census). Every 2-shot win in a 2° grid starts with a clean Prop A release.
- Stuck card only when the gem is on the floor outside the basin; every other state can still be won by breaking the gate.

## Physical limitation found and the smallest fix
A gate hinged at its top cannot be held shut by a chain that also opens it: the opening swing is the same direction the gem pushes, so the gem pushed it open by itself (or, with the limit reversed, the chain could never lift it). Smallest change: the gate slides vertically in a guide (prismatic joint) through the roof, and the chain lifts it straight up. The crane itself is still a hinged (pivoting) arm. Two further tunings: the crane rest tilt was reduced to 10° so its long arm clears the pavilion roof, and the stone was made heavy (density 9) against a counterweight of 2.2 so that two lobbed cannonballs in the bucket cannot tip the crane (three can).

## Tuning panel
`m23-dev/tune.html`: sliders for stone mass/friction/size, crane counterweight/density/damping/tilt, gate mass/lift/HP, and the break thresholds (HP) of Prop A, Pin C and Support B. "Apply & reload" replays the level with those values in the right-hand view; "Run checks" replays the key routes and a one-shot census in the browser. Values live only in that browser (localStorage `m23.tune`); the player page ignores them.
