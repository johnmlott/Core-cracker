# Scorecard: M24 (kit: m24-stone-orchard.json)

Developer only (contains solutions). Searched every hittable target to 4 shots (the level's ★★★ threshold); 14434 distinct states, 57406 shots simulated, 18 s. Stars as the level defines them: ★★★ ≤ 4, ★★ ≤ 5, 10 shots allowed.

## Diagnostics

| Signal | Value | Status | Why it matters |
| --- | --- | --- | --- |
| Minimal strategy families | 5 | ok | M24 has 5. One or two usually means a single intended answer. |
| Different costs between plans | 3, 4 shots | ok | When every plan costs the same, choosing between them carries no stakes. |
| Scarce resource with competing uses | great stone | ok | M24's central decision: where to spend the great stone. |
| Context-sensitive targets whose wrong use costs 2+ shots or the plan | chock, bridge | ok | Right in one situation, costly in another: the player must read the state. (11 targets are right somewhere and wrong somewhere, at any cost.) |
| Probed mistakes costing 2+ shots, the plan or the gem | 3 of 8 (5 +1 shot, 3 no win found (silent)) | ok | If every mistake costs one shot, decisions carry little weight. |
| Some probed mistakes are recoverable | 5 of 8 | ok | Players learn more from mistakes they can still recover from. |
| ★★★ plans needing a target under 3° | 0 of 5 | ok | Precision should decide at most the cleverest plan. |
| Unintended shortcuts | 0 two-shot wins, 0 unintended families | ok |  |
| Readability risks flagged | 13 | info | Risks to check in playtesting, not verdicts. |
| Winning shot sequences found (not a depth measure) | 154 | info | Reported only to show it is NOT depth: it mostly counts reorderings and wasted shots. |

Thresholds are calibrated on The Stone Orchard and point at strengths and risks; a puzzle may succeed for other reasons. Nothing here measures whether a puzzle is intuitive or enjoyable.

## Strategy families (minimum found: 3 shots)

| open the gate | cross the ravine | clear the stones | Fewest shots | Stars | Note |
| --- | --- | --- | --- | --- | --- |
| great stone into the crane bucket | cannonballs into the bridge basket | break the curb | 3 | ★★★ |  |
| break the gate | great stone into the bridge basket | break the curb | 4 | ★★★ |  |
| cannonballs into the crane bucket | great stone into the bridge basket | break the curb | 4 | ★★★ |  |
| break the gate | cannonballs into the bridge basket | break the curb | 4 | ★★★ |  |
| great stone into the crane bucket | break the bridge | break the curb | 4 | ★★★ |  |

## Alternative methods and their cost

- **open the gate:** break the gate (uses cannonballs; cheapest plan 4 shots); great stone into the crane bucket (uses great stone; cheapest plan 3 shots); cannonballs into the crane bucket (uses cannonballs; cheapest plan 4 shots)
- **cross the ravine:** break the bridge (uses cannonballs; cheapest plan 4 shots); great stone into the bridge basket (uses great stone; cheapest plan 4 shots); cannonballs into the bridge basket (uses cannonballs; cheapest plan 3 shots)
- **clear the stones:** break the curb (uses cannonballs; cheapest plan 3 shots)

## Shared resources

- **great stone** (scarce): usable for open the gate (great stone into the crane bucket); cross the ravine (great stone into the bridge basket). **Competing uses:** no win ever spends it on two sub-goals. Cheapest plan when spent on: open the gate → 3 shots, cross the ravine → 4 shots.
- **cannonballs** (plentiful): usable for open the gate (break the gate, cannonballs into the crane bucket); cross the ravine (break the bridge, cannonballs into the bridge basket); clear the stones (break the curb).

## Decisions and mistakes

- Context-sensitive targets (right in one ★★★ position, wrong in another): curb, bridge, crane, ledge, chock, big, shot1, gate, shot2, gem, shot3.
- Positions on a ★★★ line with both a right move and a plausible wrong one: 180 of 216.
- Plausible wrong moves on ★★★ lines, judged only within the 4-shot horizon (1019 moves): costs a shot 4%, ends ★★★ 87%, gem lost 9%. The probes below measure the real cost.
- First shot: curb → right; bridge → costs a shot; cranePost → costs a shot; crane → ends ★★★; ledge → right; chock → ends ★★★; big → costs a shot; hill → ends ★★★; ravineL → costs a shot; stone2 → costs a shot; stone1 → costs a shot; causeway → costs a shot; pitFloor → costs a shot.

Mistake probes: from a position on a family's cheapest route, a plausible wrong target, then every relevant target searched further:

| Shots so far | Best before | Result | Extra shots |
| --- | --- | --- | --- |
| bridge | 3 | best finish 4 shots (★★★) | +1 |
| chock | 3 | no win within 5 shots (plan-relevant targets only), and the level does not say it is lost | — |
| big | 3 | best finish 4 shots (★★★) | +1 |
| curb > bridge | 3 | no win within 5 shots (plan-relevant targets only), and the level does not say it is lost | — |
| curb > chock | 3 | best finish 4 shots (★★★) | +1 |
| curb > big | 3 | best finish 4 shots (★★★) | +1 |
| bridge > bridge | 3 | best finish 4 shots (★★★) | +1 |
| bridge > chock | 3 | no win within 5 shots (plan-relevant targets only), and the level does not say it is lost | — |

## Aiming tolerance (cheapest route of each family)

| Plan | Route | Target windows | Survives ±0.5° |
| --- | --- | --- | --- |
| great stone into the crane bucket | cannonballs into the bridge basket | break the curb (3) | curb > ledge > bridge [16.5, 49, 28] | curb 11.5°, ledge 4.5°, bridge 15.5° | 9/27 |
| break the gate | great stone into the bridge basket | break the curb (4) | curb > chock > gate > gate [16.5, 52.75, 31.75, 31.75] | curb 11.5°, chock 3°, gate 4°, gate 4° | 14/24 |
| cannonballs into the crane bucket | great stone into the bridge basket | break the curb (4) | curb > big > big > chock [16.5, 59.75, 59.5, 53] | curb 11.5°, big 11°, big 9.5°, chock 3.5° | 12/24 |
| break the gate | cannonballs into the bridge basket | break the curb (4) | curb > bridge > gate > gate [16.5, 74.25, 31.75, 31.75] | curb 11.5°, bridge 3.5°, gate 4°, gate 4° | 6/24 |
| great stone into the crane bucket | break the bridge | break the curb (4) | bridge > ledge > bridge > curb [31.75, 49, 77.25, 16.5] | bridge 12°, ledge 4.5°, bridge 4°, curb 11.5° | 24/24 |

## Unintended shortcuts

- Wins in two shots or fewer: none.
- Families using a method the designer marked unintended: none.

## Readability risks (for playtesting, not verdicts)

- **effect far from the impact:** hitting ledge moves crane, counterweight, gate, gem 8.3–10.8 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **long chain reaction:** hitting ledge sets 4 parts moving (crane, counterweight, gate, big)
- **hidden at the start:** gate cannot be hit at the start; it becomes reachable only after earlier shots
- **effect far from the impact:** hitting chock moves stone1, bridge 9.3–22 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **long chain reaction:** hitting chock sets 3 parts moving (big, stone1, bridge)
- **effect far from the impact:** hitting gate moves stone1 20.5–21.1 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **effect far from the impact:** hitting chock moves crane, counterweight, gate, gem, bridge 8.1–10.5 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **long chain reaction:** hitting chock sets 5 parts moving (crane, counterweight, gate, big, bridge)
- **effect far from the impact:** hitting ledge moves crane, counterweight, gate, gem, bridge 8–10.8 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **long chain reaction:** hitting ledge sets 5 parts moving (crane, counterweight, gate, big, bridge)
- **silent dead end:** after chock no win was found within the probe, but the level does not tell the player
- **silent dead end:** after curb > bridge no win was found within the probe, but the level does not tell the player
- **silent dead end:** after bridge > chock no win was found within the probe, but the level does not tell the player

The analyzer cannot tell whether a puzzle is intuitive or enjoyable. These flags only mark where a player might not see what will happen; blind playtesting decides.
