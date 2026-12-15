# M29 effort log (developer only)

| UTC | Candidate | Activity |
| --- | --- | --- |
| 12:42 | all | M29 start: copied M28 kit and scorecard into m29/ and m29-dev/ |
| 12:44 | A | pass 0 built and probed: chock unreachable (behind the stone), ledge hit too weak, stray balls from gate hits fill the sinkhole (4 balls = crossable) → pass 1: release mapping ledge→bucket / chock→rolls left into pit, crane needs ~4 balls (counter 16), gate 3 hits, pit sized for the stone |
| 12:46 | A | pass 1 probed: chock → stone fills pit (works); ledge → stone tips crane but opens the gate at once, gem falls in unless the pit was filled first (4 balls); 3 gate hits + stone-in-pit wins in 4. Stars set before evaluation: ★★★ ≤ 4 (finding the stone→pit line), ★★ ≤ 6. Scorecard gained a physical-discovery section (wins grouped by what they did, designer model ignored). |
| 12:50 | B | initial build probed: small stone overshot the sinkhole (shelf end moved to 17.0, chaotic: 17.5 lands in the basin); with either stone in the basket the stone ends up blocking the lowered bridge (large) or jams it at −71° (small) |
| 12:51 | B | passes 1–2 used: moved the small stone's shelf twice (bridge jam, then over the basket). Physics found: the large stone's chock route lowers the bridge AND rolls on into the sinkhole (two jobs), the small stone in the basket is too gentle to lower the bridge even at 1.6× density, and once the small stone is gone the large stone lands on the empty shelf and rolls past the bridge into the basin. Hypothesis (two stones compete for the bridge) NOT demonstrated → B stopped at stage 1, preserved as a failed prototype. |
| 12:52 | C | initial build |
| 12:53 | C | pass 1: rails hp 30→12 (shots could not break them), chock hp 15→25 (balls bouncing off the gate rolled down the high road and broke the chock: a 2-shot win) |
| 12:54 | C | pass 2 (last): rails hp 25 (direct hits ~40 break them, rebounds ~10 do not), gate moved 1.7 m back from the rail start so gate rebounds stop wearing down the near rail |
| 13:01 | A | pass 2 (last) tried to balance the two uses (gate 2 hits, shallower 1.9 m pit so 3 balls fill it): the stone then sticks up and blocks the gem, or 2 battering balls roll into the pit and gate,gate wins in 2 — reverted to pass 1 |
| 13:08 | C | scorecard (277 s): discovery found an unmodelled strategy — after the far rail breaks, the gem leaps the EMPTY pit from the rail end. Added to the design model and re-scored (main search re-run because the level file changed) |
| 13:11 | A, C | browser check failed for A: the page rounds aim to 0.1°, so scorecard angles like 52.75° cannot be fired; at 52.8° the stone sits proud in the pit and the gem stops against it. Scorecard now aims on a 0.5° grid (exactly fireable; cache keyed on the adapter too); A and C re-scored |
| 13:22 | A, C | re-scoring on the 0.5° grid finished (A 392 s, C 249 s) |
| 13:26 | A | validate.js: 11/12. FAIL: the "stone into the crane bucket" family only wins if the player fires within ~0.5 s of the previous shot settling — the crane never sleeps, so after a 1 s+ pause the bucket is elsewhere when the stone drops and the gem falls into the unfilled sinkhole (a told loss, not silent). The other family passes all pauses. Browser check (0.1° page aim) passes in 844×390, 667×375 and 390×844: 4-shot win, ★★★, Retry resets, out-of-shots card |
| 13:28 | C | validate.js 17/17; browser check passes in all three viewports |
| 13:30 | all | reports, commit, publish |

**Totals (approximate, wall clock):** about 50 min overall. Design hypotheses ~3 min; A ~12 min building and tuning + ~7 min scoring + ~5 min validation; B ~3 min (stopped at stage 1); C ~5 min building and tuning + ~5 min scoring + ~2 min validation; scorecard and tooling changes (discovery section, 0.5° grid) ~8 min; reporting ~5 min. Simulation time inside that: A scorecard runs ~10 min total, C ~9 min, A dead-end search ~6 min.
