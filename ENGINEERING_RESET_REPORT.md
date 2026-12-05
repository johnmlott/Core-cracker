# Milestone 11 Engineering Reset — Technical Findings

## Original Drop Gate
- Projectile: fixed-power ballistic trajectory sampled over time, swept against rotated and axis-aligned rectangles; first contact determines shot outcome.
- Structure: discrete left/right weights, pivot torque threshold, ram landing calculation and shutter state.
- Victory: state-specific rules for direct vault impact or ram landing. Strength: geometry influences aiming and ram landing; limitation: mechanism behavior is hard-coded into Drop Gate.

## Rejected Physics Lab
- Projectile hits a named target; target ID chooses a predefined beam/bridge/cart state transition.
- Spatial arrangement is mostly visual; outcomes are scripted by object ID and puzzle index.
- Not a reusable physical foundation.

## New reusable demonstration
- Deterministic fixed-step 2D motion (240 Hz), gravity, dynamic circular bodies, static rectangle colliders, penetration correction, collision-normal impulses, breakable materials by impact threshold, and collision-triggered vault failure requiring sufficient mass and impulse.
- A shelf fractures from the actual collision impulse. The heavy payload then falls under gravity. A movable catch tray intercepts it or lets it hit the vault, depending solely on geometry.
- The same engine, masses, projectile, shot angle, shelf, and vault are used in success and failure cases. Only the tray's X position changes.
- The vault's mass requirement is a generic material/impact criterion, not a hard-coded projectile-versus-payload ID check.

## Automated execution
Executed the committed test file against the committed engine source in a JavaScript runtime. **9 assertions passed**:
- Tray X=190, shot angle=40°: shelf fractures and heavy payload breaks vault.
- Tray X=310, same shot: shelf fractures but catcher blocks payload, no victory.
- Shot angle=46°: shelf not fractured, no victory.
- Shot angle=0°: light cannonball cannot directly break vault.
- No shot: shelf remains intact and no victory.
- Repeated runs for both tray configurations: identical event logs.

## Limitations
- Collision support is circle versus axis-aligned rectangles only. No circle-circle collision, angular rigid-body dynamics, hinges, ropes, or friction solver yet.
- Breakable shelf disappears at fracture rather than fragmenting.
- The engine is a minimal proof of geometry-dependent consequences, not a production-ready general structural physics solver.
- Public HTTPS and iPhone Safari interactions have not been independently verified.
- This single demonstration is not evidence of 200-level scalability.

## Acceptance
The central geometry-dependence criterion passes the automated tests: **the same impact and same engine produce different outcomes when only the catcher position changes**. Browser/mobile acceptance remains unverified.
