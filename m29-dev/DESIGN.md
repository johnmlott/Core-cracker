# M29 design hypotheses (developer only — written BEFORE building; contains intended solutions)

These are hypotheses to test, not prescribed winning sequences. No level contains any rule about target order: the
win is the gem physically resting in the basin, as in every level since M24. All three use only the 11 M28 prefabs.
New physical "job" used by A, B and C (no new physics): **filling a pit** — a boulder that drops into a narrow pit
becomes floor the gem can roll across (a pit the gem falls into loses it).

## A — "The Sinkhole" (competing uses)

1. **Objective (visible):** the gem waits behind a gate on the right; a sinkhole lies across its downhill path; the basin is on the left.
2. **Resources:** one stone on a timber ledge (scarce); cannonballs (plentiful, each costs a shot).
3. **Jobs:** open the gate (it is tied to a crane: weight in the crane's bucket lowers it); get across the sinkhole.
4. **Competing uses:** the stone sits on the ledge directly ABOVE the sinkhole. Break the ledge and it drops into the
   sinkhole (fills it). Knock out the chock and it rolls the other way, down the ledge, off its end into the crane bucket
   (opens the gate). It cannot do both.
5. **Consequences:** whichever job the stone does, the other needs cannonballs — lobs into the bucket or into the pit, or
   battering the gate down. The two fallbacks have different costs and aiming demands.
6. **Expected strategies:** stone → sinkhole + gate by bucket lobs; stone → sinkhole + gate battered down; stone → crane +
   sinkhole filled with cannonballs. Both jobs by cannonballs alone (no stone) as the expensive baseline.
7. **Different from M24:** the second job is filling a hole, not weighting a bridge; the mapping is reversed (ledge break
   feeds the far job, the chock feeds the crane); the crane stands left of the gem, the stone sits over the pit.

| Resource | Open the gate | Cross the sinkhole |
| --- | --- | --- |
| Stone | ✓ (chock → rolls into bucket) | ✓ (ledge → drops into pit) |
| Cannonballs | ✓ (lobs into bucket, or 2–3 hits on the gate) | ✓ (lobs into the pit) |

## B — "The Two Stones" (resource allocation)

1. **Objective:** the gem behind a crane gate on the right; downhill it must cross a ravine (drawbridge) and then a sinkhole before the basin.
2. **Resources:** a large stone (high ledge over the crane) and a small stone (ledge over the sinkhole); cannonballs.
3. **Jobs:** open the gate; lower the drawbridge; fill the sinkhole.
4. **Constraints / reach:** large stone: ledge → crane bucket, chock → rolls left into the bridge basket. Small stone:
   ledge → sinkhole, chock → rolls right into the bridge basket. The large stone is too big for the sinkhole; the small
   one too light for the crane. Two stones, three jobs: one job is left to cannonballs, and both stones want the bridge.
5. **Consequences:** the bridge is the contested job; whichever stone does not take it decides which other job falls
   to cannonballs (the gate: battering or bucket lobs; the sinkhole: pit lobs).
6. **Expected strategies:** large→crane, small→sinkhole, cannonballs→bridge; large→bridge, small→sinkhole, gate by
   cannonballs; large→crane, small→bridge, sinkhole by cannonballs.
7. **Different from A:** an assignment problem — the player compares the cost of the job left over, not a single either/or.

| Resource | Gate (crane) | Drawbridge | Sinkhole |
| --- | --- | --- | --- |
| Large stone | ✓ (ledge) | ✓ (chock) | ✗ too big |
| Small stone | ✗ too light | ✓ (chock) | ✓ (ledge) |
| Cannonballs | ✓ lobs / battering | ✓ basket lobs | ✓ pit lobs |

## C — "The Two Roads" (changing opportunities)

1. **Objective:** the gem behind a breakable gate on the right. A timber high road leads from the gate over everything
   and ends above the basin; below it, a low road runs downhill across a narrow ravine to the basin.
2. **Resources:** one stone resting on the high road (it blocks it), held by a chock; cannonballs.
3. **Jobs:** open the gate; clear the high road, or get the gem across the ravine on the low road.
4. **How the structure changes:** the high road is two timber spans. Knock out the chock and the stone rolls the whole
   high road into the basin, clearing it. Break the far span and the high road now ends over the ravine — the stone
   (and later the gem) drop to the low road there, and the stone may fill the ravine. Break the near span and the stone
   drops onto the hill and rolls down into the ravine. Breaking the gate early sends the gem onto a road that may still be blocked.
5. **Consequences:** shooting the big, obvious timber spans is the plausible early mistake: it does not lose the level,
   but it moves the puzzle to the low road, where the ravine must be filled (by the stone, if it is still available) or the
   gem gets stuck.
6. **Expected strategies:** high road (chock, then gate); low road via a broken span with the stone filling the ravine;
   recovery lines after an early span break.
7. **Different from A and B:** no allocation of a resource between jobs; the reasoning is about what each break does to
   the routes that remain, and re-reading the structure after it changes.
