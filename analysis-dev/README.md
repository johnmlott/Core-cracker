# Strategic analysis tools (developer only — contains solutions)

Reads the existing levels and their explorers; never modifies them. M24 variants exist only in memory.

- `profile.js <m24|m26|m27b> <depth> [variant]` — exhaustive search over hittable targets to `depth` (par + 1 used in the
  report); writes `out/<level>-d<depth>.json` (large, not committed; regenerate: M24 ≈ 17 min, M26 ≈ 20 min, M27B ≈ 1 min).
  `START='[angles]' ONLY='part,part' OUT=file` searches from a later state with a restricted target set (mistake probes).
- `analyze.js out/<file>.json` — the metrics in the report (`out/*.metrics.json`, committed).
- `interaction.js out/<file>.json` — sub-goal × method tables (`out/*.methods.txt`).
- `probes.sh`, `probesum.js` — the M24 first-shot mistake probes (`out/probes_summary.txt`).
- `variants.js` — the M24 ablations: noChock, noLedge, gateSolid, bridgeSolid, curbSolid.

The owner-facing report (mechanism level, no shot sequences or angles) is the Claude doc "Core Cracker — Why The Stone Orchard Works".
Shot sequences appear in `out/*.metrics.json` (`families[].example`, `decisionExamples`) — keep them away from testers.
