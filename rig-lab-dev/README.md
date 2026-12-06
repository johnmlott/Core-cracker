# Rig Lab — developer folder (SPOILERS)

Contains the solutions. Players should use `../rig-lab/index.html` only.

- `RIG_LAB_REPORT.md` — architecture, JSON format, solutions, solver findings, test results
- `solver.js` — `node rig-lab-dev/solver.js rig-lab/levels/p1.json`
- `tests.js` + `expectations.js` — `node rig-lab-dev/tests.js` (writes `solver-report.txt`)
- `e2e.py` — `python3 rig-lab-dev/e2e.py http://localhost:8000/rig-lab` (Playwright + Chrome, phone viewports)
