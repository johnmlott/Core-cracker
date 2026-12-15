# Milestone 28 developer files (contain solutions — keep away from playtesters)

| File | What it does |
| --- | --- |
| `equivalence.js` | Original M24 vs kit-built M24: built world, settle, aim preview at 353 angles, 11 runs compared after every physics step, replay. Results: `equivalence_results.txt` (15/15). |
| `m24-tests-on-kit.js` | Runs the unchanged original M24 test suite against the kit build. Results: `m24_tests_on_kit_results.txt` (42/42). |
| `kit_tests.js` | Relationships follow edits, variants as data, clear errors for broken files, per-level stars and cannon, determinism. Results: `kit_tests_results.txt`. |
| `browser_check.py` | The kit page in Chromium: same world as the original page, ★★★ win, out-of-shots card, Retry, phone sizes. Results: `browser_check_results.txt`. |
| `scorecard.js` | The puzzle scorecard: `node m28-dev/scorecard.js m28/levels/<file>.json` or `legacy:m26` / `legacy:m27b`. Writes `scorecards/<name>.scorecard.md` and `.json`; caches the main search in `scorecards/cache/`. |
| `scorecard/` | Its parts: `adapters.js` (kit + legacy levels), `explore.js` (parallel exhaustive search), `metrics.js`, `legacy/*.json` (analysis notes for M26 and M27B in the level-file vocabulary). |

Player-side kit: `m28/kit/` (engine, expression language, loader, prefabs, `SCHEMA.md`), `m28/levels/m24-stone-orchard.json`,
`m28/index.html` + `m28/play.js` (the M24 page reading a level file; `?level=<name>`).
