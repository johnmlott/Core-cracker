# Physics correction — implementation and static validation

This is an isolated three-puzzle prototype. The original Drop Gate remains unchanged.

## Target reachability (deterministic ballistic trajectory sampling)

| Puzzle | Shot | Angle | Minimum distance | Target radius |
|---|---|---:|---:|---:|
| Counterweight | weight | 55.25° | 0.63 px | 20–21 px |
| Counterweight | pin | 61.75° | 1.63 px | 20–21 px |
| Bridge Collapse | support | 26° | 0.73 px | 20–21 px |
| Bridge Collapse | stone | 43.25° | 0.96 px | 20–21 px |
| Rolling Cart | brake | 34.75° | 1.78 px | 20–21 px |
| Rolling Cart | pin | 61.75° | 1.63 px | 20–21 px |

## Distinct intended relationships

- Counterweight: remove mass to tip a beam and lift a shutter; then release suspended hammer or shoot the exposed vault.
- Bridge Collapse: destroy support to rotate a span; then drop a suspended stone through the opening or shoot the exposed vault.
- Rolling Cart: release a brake to move a loaded cart along a sloped track; then release its payload or shoot the newly exposed vault.

## Important validation limitations

The three rigs are **deterministic kinematic prototypes**, not general rigid-body physics simulations. Each successful impact triggers a defined animation/state transition. The trajectory is ballistic and target collision is geometric, but beam torque, bridge rotation, and cart travel are authored rather than numerically integrated. Automated checks above confirm that intended targets are geometrically reachable by at least one angle; they do not constitute full gameplay solver coverage, shortcut enumeration, or Safari touch testing.

The public HTTPS endpoint could not be independently fetched from this environment. Do not claim it is verified or milestone complete. Human blind playtesting should wait for the actual physical-system validation and successful mobile verification.