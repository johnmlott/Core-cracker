# M29 developer report — Proving Repeatable Puzzle Design (DEVELOPER ONLY: contains solutions)

Hypotheses were written first in `DESIGN.md`. The timeline is in `EFFORT_LOG.md`. Scorecards are in `scorecards/`, and validation output is in `validate_a.txt`, `validate_c.txt`, `browser_check_a.txt` and `browser_check_c.txt`.

## Verdicts

| Candidate | Built and tuned | Strategic evaluation | Published |
| --- | --- | --- | --- |
| A "The Sinkhole" (Competing Uses) | initial + 2 passes (pass 2 reverted) | **PARTIAL PASS**: dilemma demonstrated, but one branch is fragile | yes, `m29/a/` |
| B "Two Stones" (Resource Allocation) | initial + 2 passes | **FAIL** at stage 1: hypothesis not demonstrated | no; files kept as a failed prototype (`m29/levels/b-two-stones.json`, `m29/b/`) |
| C "Two Roads" (Changing Opportunities) | initial + 2 passes | **FAIL**: early choices barely change later opportunities | page works and is kept for reference only; not a qualifying puzzle |

Only one candidate (A) is close to qualifying, and only with limitations. The milestone's spirit, two of three succeeding, is not met on analysis alone. The human playtest decides the gate, but the analysis already points to **stop before the Workshop or a campaign**.

## A — The Sinkhole

**Hypothesis:** one stone can either tip the crane (opening the gate) or fill the sinkhole on the gem's path, not both. Cannonballs can do the other job at a cost.

**Evidence for:**
- The search at depth 4 (1726 states, 7568 sims) found exactly 2 minimal physical strategies, both costing 4 shots, and both map one-to-one onto the two design families.
  - **Family 1:** stone into the bucket, cannonballs fill the sinkhole. Route causeway > gate > crane > ledge [14.5, 32, 43.5, 70.5].
  - **Family 2:** cannonballs into the bucket, stone fills the sinkhole. Route chock > ledge > crane > shot3 [53, 60, 67, 66.5].
- The stone is an exclusive competing resource, and no win spends it twice.
- No 1-shot or 2-shot win. Deterministic, stable, and the win is geometric.

**Mistakes:** 4 probed mistakes cost +1 shot (★★). Ledge first, and causeway then ledge, lose the gem into the sinkhole. Those are told losses via the sinkhole lose rule.

**Against (limitations):**
1. Family 1 is fragile:
   - its ±0.5° jitter survives only 2/24;
   - it wins only if the player fires within about 0.5 s of the previous shot settling. The crane never sleeps, so the bucket swings, and after a pause of 1 s or more the stone misses the timing and the gem falls in.

   In practice only Family 2 is a reliable way to win, so the "choice" may feel like one answer.
2. Silent dead end: a stray hill shot (about 24°) lodges a ball between the gate and the gem. The unrestricted search from that state (depth 4, 1854 states) found no win within 5 shots and no lose condition fires. That is likely genuine, and the player sees no message.
3. Readability: the sinkhole draws as a low step and does not read as a hazard. The objective itself (glowing gem, basin) is readable.
4. shot3 is a 1.5°-wide target. Family 2 survives ±0.5° jitter 24/24, though.

**Stars:** ★★★ ≤ 4 and ★★ ≤ 6, set before evaluation and not changed.

## B — Two Stones (failed)

**Hypothesis:** two stones and three jobs (lower the bridge, fill the sinkhole, tip the crane).

The large stone's release did two jobs by itself: it lowers the bridge and then rolls into the sinkhole. The small stone could not lower the bridge even at 1.6× density. Once the small stone was gone, the large stone rolled past the bridge into the basin. The outcome was chaotic with shelf position. Two passes did not fix the core physics, so B stopped without a full scorecard, as the brief requires. Nothing was added to rescue it.

## C — Two Roads (failed)

**Hypothesis:** releasing the stone early on the high road (by breaking the chock) versus breaking a rail to drop it to the low road changes what is possible later. One plausible early choice should leave a recoverable disadvantage.

**Result** (249 s, depth 4):
- Discovery found 4 families at 3–4 shots, including an unmodelled one (the gem leaps the empty pit), which was added to the model and re-scored.
- There is no competing resource.
- Most "wrong" early choices cost +0 (breaking railL or railR first still allows ★★★), so the early decision barely matters.
- Every ★★★ plan uses the 1.5° railR skip shot at 34° that breaks the chock, so precision is the real difficulty.
- One silent dead end: railR > railR.

validate.js passes 17/17 and the page works on all three viewports, but the strategic hypothesis is at best weakly shown → **fail**.

## Search bounds (both scored levels)

- **Depth:** 4 shots.
- **Targets:** every part the aim preview can hit, from 1° to 89° in 0.5° steps, windows ≥ 1°, excluding the table and walls. Fired at window centres plus quarter points on wide targets.
- **State merging:** by level signature.
- **Not searched:** plans longer than 4 shots, and angles between the sampled points.

These results do not claim that every solution was found.

## Technical notes

- The scorecard now aims on a 0.5° grid because the page rounds aim to 0.1°. A 52.75° route was not fireable and failed in the browser.
- Old cache files from before the grid change remain in `scorecards/cache/`. The cache key now includes adapters.js, so they are never read again. Deleting them was blocked by a safety check, so they are left in place; they are harmless.
- Kit, M24, M26, M27, M27B and M28 are untouched. All M29 work is in `m29/` and `m29-dev/`.
