# Core Cracker level files (format version 1)

A level is a JSON file. The game builds it with the parts kit (`kit/loader.js`) from reusable components (`kit/prefabs.json`) on the unchanged Planck physics engine (`kit/engine.js`). There is no code in a level file.

## Top level

| Field | Meaning |
| --- | --- |
| `format`, `version` | Always `"core-cracker-level"`, `1`. A kit refuses versions it doesn't know. |
| `id`, `title`, `goal` | Stable id (save slots use it), and the name and goal shown to the player. |
| `maxShots` | Shots allowed. |
| `stars` | `{ "three": n, "two": m }`: ★★★ for n shots or fewer, ★★ for m or fewer, else ★. Chosen per level; nothing assumes "minimum + 1". |
| `quietV` | Speed below which the world counts as settled (slow, damped mechanisms need a small value). |
| `cannon` | Optional `{ x, y, muzzle }`; default is the Milestone 24 cannon. |
| `parts` | The components, **in build order** (Box2D results depend on creation order, so order is part of the level). |
| `win` | How the level is won. Version 1: `restInBasin` (the gem rests inside the basin part for `steps` steps below `below`, slower than `maxSpeed`). |
| `lose` | Ordered rules that tell the player the gem can no longer arrive: `inactive` (the gem left the board), or a region (`xGt`, `xLt`, `yGt`). |
| `analysis` | Read only by the scorecard: what the designer intends (see below). |

## Parts

```json
{ "id": "gate", "type": "slidingGate", "params": { "crane": "@crane", "slot": "@terrace", "x": "=@crane.x - @crane.rodAt * cos(@crane.a)" }, "names": { } }
```

- `id`: stable and unique. Every body records it, which is what a Workshop selects and edits.
- `type`: a prefab from `kit/prefabs.json`.
- `params`: overrides of the prefab's parameters. Unlisted parameters take the prefab's defaults; `null` defaults are required.
- `names`: optional body renames (`{ "counterweight": "counterweight" }`).

**Values** are numbers, booleans, arrays, objects, references or expressions:

- `"@crane"` is a reference to a part; `"@ledge.surface"` is a reference to a part's surface.
- `"=…"` is an expression (`kit/expr.js`): `+ - * /`, parentheses, `cos sin tan atan atan2 hypot sqrt abs min max`, `surf(S, x)`, `slope(S)`, `wx/wy(body, lx, ly)`, and the constants `W H FLOOR PI D2R`.
- Names in an expression are this part's parameters, `@other.param`, `@other.body.x`, or `@other.anchor`.
- Expressions are how parts state relationships, e.g. "the gate hangs under the crane's rod", "the stone rests on the ledge", "the curb sits just left of the first stone". Edit one part and the related parts follow.
- Arithmetic is ordinary doubles, evaluated as JavaScript would, so a rebuilt level is bit-identical to a hand-written one.

## Prefabs (version 1)

| Prefab | What it is | Roles |
| --- | --- | --- |
| `sunkBasin` | Table, basin pit and board walls | goal |
| `ground` | Terrain with a straight top surface | terrain |
| `block` | Plain stone block | terrain |
| `ravine` | Trench floor plus a sill for a lowered bridge | obstacle |
| `crane` | Lever on a post with a bucket, counterweight and rod point | receiver |
| `slidingGate` | Gate in a slot, rod-linked to a crane; breakable | barrier, fallback |
| `gem` | The gem | gem |
| `ledge` | Breakable fixed timber ledge with a surface | release |
| `boulder` | Heavy ball resting on a surface (`fit`: level or slope) | resource |
| `post` | Breakable fixed timber post on a surface (chock, curb) | release |
| `drawbridge` | Hinged leaning bridge with a basket; breakable | receiver, bridge |

Each prefab is itself data:

- `params` (with defaults) and `let` (derived values);
- an ordered `build` list of bodies (`box`, `ball`, `poly`, `compound`) and joints (`hinge`, `weld`, `prismatic`, `rod`), plus `neverSleep`;
- `surfaces` and `anchors` for other parts to use;
- `doc` and `roles` for people and tools.

## Extending the kit

- **A new component built from existing bodies and joints** is a new prefab entry: data only, no code.
- **A new kind of body, joint or rule**, for example a rope, a pulley or a new win condition, is a small addition to `loader.js`. Add it only after one level has proved the mechanic. Existing level files keep working.
- **Breaking changes** to existing fields raise `version`. The loader rejects files it can't read rather than guessing.

## Analysis section (scorecard only)

- **`zones`:** named regions, either absolute or in a body's local frame, e.g. the crane bucket. They are tested in order.
- **`state`:** what defines a distinct situation: breakable parts, positions of loose bodies, mechanism angles (`[name, degrees per step]`). Cannonballs are counted per zone.
- **`resources`:** what the player can spend, with `scarce: true/false`.
- **`subgoals`:** what must happen for a win, each with ordered `methods`. A method has:
  - `name`, and `when` conditions (`broken`, `notBroken`, `angleBelow`, `angleAbove`, `zone`, `notZone`, `ballsIn`, `hit`, `notHit`);
  - `uses` (resources it spends);
  - `intended: false` for a known-unwanted way to finish, which the scorecard reports as a shortcut;
  - `redundant: true` for extra destruction that adds nothing.
- **`ignoreTargets`, `fineTargets`:** scenery the scorecard need not shoot at, and parts that catch cannonballs, where it also tries quarter points of the aim window.
