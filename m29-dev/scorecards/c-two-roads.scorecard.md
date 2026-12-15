# Scorecard: M29C (kit: c-two-roads.json)

Developer only (contains solutions). Searched every hittable target to 4 shots (the level's ★★★ threshold); 5780 distinct states, 18462 shots simulated, 249 s. Stars as the level defines them: ★★★ ≤ 4, ★★ ≤ 6, 10 shots allowed.

## Diagnostics

| Signal | Value | Status | Why it matters |
| --- | --- | --- | --- |
| Minimal strategy families | 4 | ok | M24 has 5. One or two usually means a single intended answer. |
| Different costs between plans | 3, 4 shots | ok | When every plan costs the same, choosing between them carries no stakes. |
| Scarce resource with competing uses | none | watch | M24's central decision: where to spend the great stone. |
| Context-sensitive targets whose wrong use costs 2+ shots or the plan | railR | watch | Right in one situation, costly in another: the player must read the state. (9 targets are right somewhere and wrong somewhere, at any cost.) |
| Probed mistakes costing 2+ shots, the plan or the gem | 1 of 6 (5 +1 shot, 1 no win found (silent)) | watch | If every mistake costs one shot, decisions carry little weight. |
| Some probed mistakes are recoverable | 5 of 6 | ok | Players learn more from mistakes they can still recover from. |
| ★★★ plans needing a target under 3° | 4 of 4 | watch | Precision should decide at most the cleverest plan. |
| Unintended shortcuts | 0 two-shot wins, 0 unintended families | ok |  |
| Readability risks flagged | 7 | info | Risks to check in playtesting, not verdicts. |
| Winning shot sequences found (not a depth measure) | 92 | info | Reported only to show it is NOT depth: it mostly counts reorderings and wasted shots. |

Thresholds are calibrated on The Stone Orchard and point at strengths and risks; a puzzle may succeed for other reasons. Nothing here measures whether a puzzle is intuitive or enjoyable.

## Strategy families (minimum found: 3 shots)

| open the gate | route home | Fewest shots | Stars | Note |
| --- | --- | --- | --- | --- |
| batter the gate down | high road | 3 | ★★★ |  |
| batter the gate down | low road, stone fills the pit | 3 | ★★★ |  |
| batter the gate down | low road, the gem leaps the empty pit | 4 | ★★★ |  |
| batter the gate down | low road, cannonballs fill the pit | 4 | ★★★ |  |

## Alternative methods and their cost

- **open the gate:** batter the gate down (uses cannonballs; cheapest plan 3 shots)
- **route home:** high road (uses nothing; cheapest plan 3 shots); low road, stone fills the pit (uses stone; cheapest plan 3 shots); low road, cannonballs fill the pit (uses cannonballs; cheapest plan 4 shots); half the high road, then down to the basin (uses nothing; cheapest plan none found); low road, the gem leaps the empty pit (uses nothing; cheapest plan 4 shots)

## Shared resources

- **stone** (scarce): usable for route home (low road, stone fills the pit).
- **cannonballs** (plentiful): usable for open the gate (batter the gate down); route home (low road, cannonballs fill the pit).

## Decisions and mistakes

- Context-sensitive targets (right in one ★★★ position, wrong in another): railL, railR, chock, stone, gate, terrace, pitFloor, shot1, shot2.
- Positions on a ★★★ line with both a right move and a plausible wrong one: 131 of 133.
- Plausible wrong moves on ★★★ lines, judged only within the 4-shot horizon (548 moves): costs a shot 6%, ends ★★★ 91%, gem lost 3%. The probes below measure the real cost.
- First shot: causeway → costs a shot; hill → costs a shot; railL → costs a shot; railR → costs a shot; chock → costs a shot; stone → costs a shot; gate → right; terrace → costs a shot; gem → ends ★★★; pitFloor → costs a shot.

Mistake probes: from a position on a family's cheapest route, a plausible wrong target, then every relevant target searched further:

| Shots so far | Best before | Result | Extra shots |
| --- | --- | --- | --- |
| railL | 3 | best finish 3 shots (★★★) | +0 |
| railR | 3 | best finish 3 shots (★★★) | +0 |
| stone | 3 | best finish 4 shots (★★★) | +1 |
| gate > railL | 3 | best finish 3 shots (★★★) | +0 |
| gate > stone | 3 | best finish 4 shots (★★★) | +1 |
| railR > railR | 4 | no win within 6 shots (plan-relevant targets only), and the level does not say it is lost | — |

## Aiming tolerance (cheapest route of each family)

| Plan | Route | Target windows | Survives ±0.5° |
| --- | --- | --- | --- |
| batter the gate down | high road (3) | gate > railR > gate [44.5, 34, 44] | gate 5°, railR 1.5°, gate 5.5° | 25/27 |
| batter the gate down | low road, stone fills the pit (3) | gate > railR > gate [44.5, 75, 44] | gate 5°, railR 1.5°, gate 5.5° | 9/27 |
| batter the gate down | low road, the gem leaps the empty pit (4) | railR > railL > gate > gate [34, 79.5, 44, 44] | railR 1.5°, railL 7.5°, gate 5.5°, gate 5.5° | 24/24 |
| batter the gate down | low road, cannonballs fill the pit (4) | gate > stone > gate > railR [44.5, 72.5, 44.5, 34] | gate 5°, stone 3°, gate 5°, railR 1.5° | 12/24 |

## Unintended shortcuts

- Wins in two shots or fewer: none.
- Families using a method the designer marked unintended: none.

## Discovery: every win grouped by what it physically did (designer model ignored)

Search bounds: every part the aim preview can hit (1°–89°, 0.5° steps, windows ≥ 1°) except ["table","tableL","wallL","wallR"], fired at each window centre plus quarter points on pitL; states merge when the level's state signature matches (broken parts with damage in thirds, listed bodies to 1 m, mechanism angles, cannonballs per zone). Not searched: plans longer than 4 shots; angles between window centres and quarter points; power is fixed in this game. Every win found was re-verified by full replay.

| What the win physically did | Fewest shots | Cheapest route | Design label(s) | Verdict |
| --- | --- | --- | --- | --- |
| broke chock + broke gate + stone → basin | 3 | gate > railR > gate [44.5, 34, 44] | batter the gate down | high road | matches the design model |
| broke gate + broke railR + stone → pit | 3 | gate > railR > gate [44.5, 75, 44] | batter the gate down | low road, stone fills the pit | matches the design model |
| broke chock + broke gate + broke railL + stone → basin | 4 | railR > railL > gate > gate [34, 79.5, 44, 44] | batter the gate down | low road, the gem leaps the empty pit | matches the design model |
| broke chock + broke gate + broke railR + stone → pit | 4 | stone > gate > chock > gate [39.5, 44.5, 36, 44] | batter the gate down | low road, stone fills the pit | matches the design model |
| broke chock + broke gate + broke railL + stone → pit | 4 | gate > gate > railL > chock [44.5, 44.5, 79.5, 36] | batter the gate down | low road, stone fills the pit | matches the design model |
| broke chock + broke gate + broke railR + stone → basin | 4 | gate > stone > gate > railR [44.5, 72.5, 44.5, 34] | batter the gate down | low road, cannonballs fill the pit | matches the design model |
| broke gate + broke railL + broke railR + stone → pit | 4 | gate > railR > railL > gate [44.5, 75, 79.5, 44] | batter the gate down | low road, stone fills the pit | matches the design model |

Design families that are really several physical strategies: batter the gate down | low road, stone fills the pit (4).

## Readability risks (for playtesting, not verdicts)

- **narrow target:** railR is 1.5° wide on a ★★★ plan (batter the gate down | high road)
- **effect far from the impact:** hitting gate moves stone 22.2–24.1 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **narrow target:** railR is 1.5° wide on a ★★★ plan (batter the gate down | low road, stone fills the pit)
- **narrow target:** railR is 1.5° wide on a ★★★ plan (batter the gate down | low road, the gem leaps the empty pit)
- **effect far from the impact:** hitting railL moves stone 8.5 m from the impact, with no joint linking them (through falling, rolling or floating bodies)
- **narrow target:** railR is 1.5° wide on a ★★★ plan (batter the gate down | low road, cannonballs fill the pit)
- **silent dead end:** after railR > railR no win was found within the probe, but the level does not tell the player

The analyzer cannot tell whether a puzzle is intuitive or enjoyable. These flags only mark where a player might not see what will happen; blind playtesting decides.
