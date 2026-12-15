# Scorecard: M29A (kit: a-sinkhole.json)

Developer only (contains solutions). Searched every hittable target to 4 shots (the level's ★★★ threshold); 1726 distinct states, 7568 shots simulated, 392 s. Stars as the level defines them: ★★★ ≤ 4, ★★ ≤ 6, 10 shots allowed.

## Diagnostics

| Signal | Value | Status | Why it matters |
| --- | --- | --- | --- |
| Minimal strategy families | 2 | watch | M24 has 5. One or two usually means a single intended answer. |
| Different costs between plans | 4 shots | watch | When every plan costs the same, choosing between them carries no stakes. |
| Scarce resource with competing uses | stone | ok | M24's central decision: where to spend the great stone. |
| Context-sensitive targets whose wrong use costs 2+ shots or the plan | ledge | watch | Right in one situation, costly in another: the player must read the state. (6 targets are right somewhere and wrong somewhere, at any cost.) |
| Probed mistakes costing 2+ shots, the plan or the gem | 2 of 6 (4 +1 shot, 2 gem lost) | ok | If every mistake costs one shot, decisions carry little weight. |
| Some probed mistakes are recoverable | 4 of 6 | ok | Players learn more from mistakes they can still recover from. |
| ★★★ plans needing a target under 3° | 1 of 2 | ok | Precision should decide at most the cleverest plan. |
| Unintended shortcuts | 0 two-shot wins, 0 unintended families | ok |  |
| Readability risks flagged | 4 | info | Risks to check in playtesting, not verdicts. |
| Winning shot sequences found (not a depth measure) | 2 | info | Reported only to show it is NOT depth: it mostly counts reorderings and wasted shots. |

Thresholds are calibrated on The Stone Orchard and point at strengths and risks; a puzzle may succeed for other reasons. Nothing here measures whether a puzzle is intuitive or enjoyable.

## Strategy families (minimum found: 4 shots)

| open the gate | cross the sinkhole | Fewest shots | Stars | Note |
| --- | --- | --- | --- | --- |
| stone into the crane bucket | cannonballs fill the sinkhole | 4 | ★★★ |  |
| cannonballs into the crane bucket | stone fills the sinkhole | 4 | ★★★ |  |

## Alternative methods and their cost

- **open the gate:** batter the gate down (uses cannonballs; cheapest plan none found); stone into the crane bucket (uses stone; cheapest plan 4 shots); cannonballs into the crane bucket (uses cannonballs; cheapest plan 4 shots)
- **cross the sinkhole:** stone fills the sinkhole (uses stone; cheapest plan 4 shots); cannonballs fill the sinkhole (uses cannonballs; cheapest plan 4 shots)

## Shared resources

- **stone** (scarce): usable for open the gate (stone into the crane bucket); cross the sinkhole (stone fills the sinkhole). **Competing uses:** no win ever spends it on two sub-goals. Cheapest plan when spent on: open the gate → 4 shots, cross the sinkhole → 4 shots.
- **cannonballs** (plentiful): usable for open the gate (batter the gate down, cannonballs into the crane bucket); cross the sinkhole (cannonballs fill the sinkhole).

## Decisions and mistakes

- Context-sensitive targets (right in one ★★★ position, wrong in another): causeway, gate, crane, ledge, chock, shot3.
- Positions on a ★★★ line with both a right move and a plausible wrong one: 8 of 10.
- Plausible wrong moves on ★★★ lines, judged only within the 4-shot horizon (34 moves): ends ★★★ 88%, gem lost 12%. The probes below measure the real cost.
- First shot: causeway → right; hill → ends ★★★; gate → right; cranePost → ends ★★★; crane → ends ★★★; ledge → gem lost; chock → right; stone → ends ★★★; sinkholeL → right; pitFloor → ends ★★★.

Mistake probes: from a position on a family's cheapest route, a plausible wrong target, then every relevant target searched further:

| Shots so far | Best before | Result | Extra shots |
| --- | --- | --- | --- |
| crane | 4 | best finish 5 shots (★★) | +1 |
| ledge | 4 | gem lost (the level says so) | — |
| causeway > causeway | 4 | best finish 5 shots (★★) | +1 |
| causeway > ledge | 4 | gem lost (the level says so) | — |
| causeway > chock | 4 | best finish 5 shots (★★) | +1 |
| chock > causeway | 4 | best finish 5 shots (★★) | +1 |

## Aiming tolerance (cheapest route of each family)

| Plan | Route | Target windows | Survives ±0.5° |
| --- | --- | --- | --- |
| stone into the crane bucket | cannonballs fill the sinkhole (4) | causeway > gate > crane > ledge [14.5, 32, 43.5, 70.5] | causeway 8°, gate 4°, crane 6°, ledge 6° | 2/24 |
| cannonballs into the crane bucket | stone fills the sinkhole (4) | chock > ledge > crane > shot3 [53, 60, 67, 66.5] | chock 3°, ledge 27°, crane 7°, shot3 1.5° | 24/24 |

## Unintended shortcuts

- Wins in two shots or fewer: none.
- Families using a method the designer marked unintended: none.

## Discovery: every win grouped by what it physically did (designer model ignored)

Search bounds: every part the aim preview can hit (1°–89°, 0.5° steps, windows ≥ 1°) except ["table","tableL","wallL","wallR"], fired at each window centre plus quarter points on crane, counterweight, sinkholeL; states merge when the level's state signature matches (broken parts with damage in thirds, listed bodies to 1 m, mechanism angles, cannonballs per zone). Not searched: plans longer than 4 shots; angles between window centres and quarter points; power is fixed in this game. Every win found was re-verified by full replay.

| What the win physically did | Fewest shots | Cheapest route | Design label(s) | Verdict |
| --- | --- | --- | --- | --- |
| broke ledge + counterweight moved (-30°) + crane moved (-30°) + gate moved (1.8 m) + stone → bucket | 4 | causeway > gate > crane > ledge [14.5, 32, 43.5, 70.5] | stone into the crane bucket | cannonballs fill the sinkhole | matches the design model |
| broke chock + broke ledge + counterweight moved (-30°) + crane moved (-30°) + gate moved (1.7 m) + stone → sinkhole | 4 | chock > ledge > crane > shot3 [53, 60, 67, 66.5] | cannonballs into the crane bucket | stone fills the sinkhole | matches the design model |

No design family splits into several physical strategies.

## Readability risks (for playtesting, not verdicts)

- **effect far from the impact:** hitting ledge moves crane, counterweight, gate, gem 9.3–12.3 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **long chain reaction:** hitting ledge sets 4 parts moving (crane, counterweight, gate, stone)
- **narrow target:** shot3 is 1.5° wide on a ★★★ plan (cannonballs into the crane bucket | stone fills the sinkhole)
- **long chain reaction:** hitting crane sets 3 parts moving (crane, counterweight, gate)

The analyzer cannot tell whether a puzzle is intuitive or enjoyable. These flags only mark where a player might not see what will happen; blind playtesting decides.
