# Milestone 11 — Automated Prototype Audit

**Scope:** experimental browser logic scaffolding, NOT verified structural-physics scalability. This audit checks symbolic prerequisite solvability only; it does not simulate continuous trajectories or human playability.

| # | Puzzle | Symbolic shortest win | Solution families found | Similarity warning |
|---|---|---|---|---|
| 1 | Counterbalance | 2 | 3 | YES |
| 2 | Falling Bridge | 3 | 1 | YES |
| 3 | Transfer Cart | 3 | 1 | YES |
| 4 | Shutter Relay | 4 | 1 | YES |
| 5 | Momentum Chain | 3 | 1 | YES |
| 6 | Limited Charge | 3 | 2 | No |
| 7 | Competing Loads | 2 | 3 | YES |
| 8 | Indirect Trigger | 3 | 1 | YES |
| 9 | Two-Stage Lift | 4 | 1 | YES |
| 10 | Crossed Locks | 4 | 2 | No |
| 11 | Reverse Collapse | 3 | 1 | YES |
| 12 | Conservation Run | 3 | 1 | YES |

## Heuristic structural-similarity matrix

This matrix compares prerequisite indegree patterns, edge counts and ammunition limits, **not** player reasoning or physical dynamics. Values of 0.75 or above warrant manual review.

| # | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1.00 | 0.25 | 0.25 | 0.00 | 0.25 | 0.25 | 1.00 | 0.25 | 0.00 | 0.00 | 0.25 | 0.25 |
| 2 | 0.25 | 1.00 | 1.00 | 0.00 | 1.00 | 0.50 | 0.25 | 1.00 | 0.00 | 0.00 | 1.00 | 1.00 |
| 3 | 0.25 | 1.00 | 1.00 | 0.00 | 1.00 | 0.50 | 0.25 | 1.00 | 0.00 | 0.00 | 1.00 | 1.00 |
| 4 | 0.00 | 0.00 | 0.00 | 1.00 | 0.00 | 0.00 | 0.00 | 0.00 | 1.00 | 0.50 | 0.00 | 0.00 |
| 5 | 0.25 | 1.00 | 1.00 | 0.00 | 1.00 | 0.50 | 0.25 | 1.00 | 0.00 | 0.00 | 1.00 | 1.00 |
| 6 | 0.25 | 0.50 | 0.50 | 0.00 | 0.50 | 1.00 | 0.25 | 0.50 | 0.00 | 0.00 | 0.50 | 0.50 |
| 7 | 1.00 | 0.25 | 0.25 | 0.00 | 0.25 | 0.25 | 1.00 | 0.25 | 0.00 | 0.00 | 0.25 | 0.25 |
| 8 | 0.25 | 1.00 | 1.00 | 0.00 | 1.00 | 0.50 | 0.25 | 1.00 | 0.00 | 0.00 | 1.00 | 1.00 |
| 9 | 0.00 | 0.00 | 0.00 | 1.00 | 0.00 | 0.00 | 0.00 | 0.00 | 1.00 | 0.50 | 0.00 | 0.00 |
| 10 | 0.00 | 0.00 | 0.00 | 0.50 | 0.00 | 0.00 | 0.00 | 0.00 | 0.50 | 1.00 | 0.00 | 0.00 |
| 11 | 0.25 | 1.00 | 1.00 | 0.00 | 1.00 | 0.50 | 0.25 | 1.00 | 0.00 | 0.00 | 1.00 | 1.00 |
| 12 | 0.25 | 1.00 | 1.00 | 0.00 | 1.00 | 0.50 | 0.25 | 1.00 | 0.00 | 0.00 | 1.00 | 1.00 |

## Limitations and next requirements

The current prototype represents impacts as deterministic symbolic state changes. It does **not** preserve Drop Gate's continuous rigid-body/ballistic collision engine, and should not be presented as 12 physics-validated puzzles. The level-selection interface, aiming preview, fire, retry and symbolic win detection are implemented, but actual mobile Safari interaction, public HTTPS reachability and player enjoyment have not been independently verified. Multiple experiments share essentially the same unlock-chain reasoning. These must be redesigned around distinct simulated physical effects before blind evaluation. No 200-level scalability claim is justified.
