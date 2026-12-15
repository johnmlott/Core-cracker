#!/usr/bin/env node
// Core Cracker puzzle scorecard (developer only — the output contains solutions).
//
//   node m29-dev/scorecard.js <level>   [--depth N] [--probes N] [--workers N] [--out DIR]
//     <level> = a kit level file (m29/levels/*.json) or legacy:m26 / legacy:m27b for the hand-written levels
//
// Runs the exhaustive target-level search to the level's own ★★★ threshold, probes plausible mistakes deeper,
// replays the cheapest route of every strategy family with aim error, traces what each shot physically sets in
// motion, and writes <out>/<level>.scorecard.md (readable) and .json (complete). Thresholds are DIAGNOSTICS that
// point at likely strengths and risks, calibrated on The Stone Orchard; they are not a formula a puzzle must match,
// and nothing here measures whether a puzzle is intuitive or fun — that needs blind playtesting.
'use strict';
const fs = require('fs'), path = require('path');
const { explore } = require('./scorecard/explore.js');
const M = require('./scorecard/metrics.js');
const args = process.argv.slice(2), level = args.find(a => !a.startsWith('--') && !/^\d+$/.test(a));
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
if (!level) { console.error('usage: node m29-dev/scorecard.js <level.json | legacy:m26 | legacy:m27b> [--depth N] [--probes N] [--workers N] [--out DIR]'); process.exit(2); }
const A = require('./scorecard/adapters.js')(level);
const DEPTH = +opt('depth', A.stars.three), PROBES = +opt('probes', 8), WORKERS = +opt('workers', 2), OUT = opt('out', path.join(__dirname, 'scorecards'));
const NAME = level.startsWith('legacy:') ? level.slice(7) : path.basename(level, '.json');
const log = m => console.error(new Date().toISOString().slice(11, 19), typeof m === 'string' ? m : JSON.stringify(m));

(async () => {
  const t0 = Date.now();
  log(`${A.name}: exhaustive search to ${DEPTH} shots (the level's ★★★ threshold)`);
  // the main search is cached by the exact level content and settings, so re-running a scorecard after changing only
  // the report or the probes does not repeat it (delete m29-dev/scorecards/cache to force a fresh search)
  const crypto = require('crypto'), src = level.startsWith('legacy:') ? fs.readFileSync(path.join(__dirname, 'scorecard/legacy', level.slice(7) + '.json')) + level : fs.readFileSync(level, 'utf8');
  const key = crypto.createHash('sha1').update(src + fs.readFileSync(path.join(__dirname, '../m29/kit/prefabs.json')) + DEPTH + fs.readFileSync(path.join(__dirname, 'scorecard/adapters.js'))).digest('hex').slice(0, 12);
  const cacheFile = path.join(OUT, 'cache', NAME + '-' + key + '.json');
  let G; if (fs.existsSync(cacheFile)) { G = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); log('search reused from cache ' + path.basename(cacheFile)); }
  else { G = await explore(level, { depth: DEPTH, workers: WORKERS, log }); fs.mkdirSync(path.dirname(cacheFile), { recursive: true }); fs.writeFileSync(cacheFile, JSON.stringify(G)); }
  const R = M.compute(G, A);
  const { N } = M.graph(G);

  // ---- discovery: group every verified win by what it physically did, ignoring the designer's model ----
  {
    const fam = new Map(); const wins = G.nodes.filter(n => n.won);
    for (const w of wins) { const core = w.fp.filter(x => !x.startsWith('cannonballs in ')), key = core.join(' + ') || '(nothing changed but the gem)';
      const f = fam.get(key) || { physical: key, cost: 99, route: null, winningStates: 0, designerFamilies: new Set(), ballVariants: new Set(), gemPushed: false };
      f.winningStates++; if (w.seq.length < f.cost) { f.cost = w.seq.length; f.route = w.hits.join(' > '); f.angles = w.seq; }
      f.designerFamilies.add(subgoalKey(w)); f.ballVariants.add(w.fp.filter(x => x.startsWith('cannonballs in ')).join(', ') || 'none');
      fam.set(key, f); }
    function subgoalKey(w) { return Object.values(w.methods).join(' | '); }
    const unint = new Set(); for (const f of R.families) if (f.unintended.length) unint.add(Object.values(f.methods).join(' | '));
    R.discovery = [...fam.values()].sort((a, b) => a.cost - b.cost).map(f => ({ physical: f.physical, cost: f.cost, route: f.route, angles: f.angles, winningStates: f.winningStates,
      designerFamilies: [...f.designerFamilies], cannonballsEndedIn: [...f.ballVariants],
      verdict: [...f.designerFamilies].some(k => unint.has(k) || /unclassified/.test(k)) ? 'NOT in the design model (unclassified or marked unintended)' : f.designerFamilies.size > 1 ? 'one physical strategy, several design labels' : 'matches the design model' }));
    const byDesign = {}; for (const f of R.discovery) for (const k of f.designerFamilies) (byDesign[k] = byDesign[k] || []).push(f.physical);
    R.designFamiliesSplit = Object.entries(byDesign).filter(([, v]) => v.length > 1).map(([k, v]) => ({ designFamily: k, physicalStrategies: v.length }));
    R.searchBounds = { depth: DEPTH, targets: 'every part the aim preview can hit (1°–89°, 0.5° steps, windows ≥ 1°) except ' + JSON.stringify(A.an.spec.ignoreTargets || []) + ', fired at each window centre' + ((A.an.spec.fineTargets || []).length ? ' plus quarter points on ' + A.an.spec.fineTargets.join(', ') : ''),
      merging: 'states merge when the level\'s state signature matches (broken parts with damage in thirds, listed bodies to 1 m, mechanism angles, cannonballs per zone)',
      notSearched: 'plans longer than ' + DEPTH + ' shots; angles between window centres and quarter points; power is fixed in this game' };
  }

  // ---- 6. mistakes: how far does a plausible wrong move set the player back? (deeper probes) ----
  const root = G.nodes.find(n => n.depth === 0), B2 = A.stars.two;
  // plan-relevant targets: the parts used by some family's cheapest route (plus resting cannonballs)
  const relevant = new Set(); for (const r of R.routeWindows) for (const t of r.targets) relevant.add(t);
  // plausible wrong moves = targets that are right somewhere on a ★★★ line, used where they are not right; sampled at
  // the first shot and at every position along each family's cheapest route (one probe per position and target)
  const cands = [];
  const addCands = (n, label) => { for (const o of M.outcomes(n, N, A.stars.three)) if (o.cls !== 'right' && o.cls !== 'no effect' && relevant.has(o.hit)) cands.push({ seq: n.seq.concat([o.a]), hits: n.hits.concat([o.hit]), cls: o.cls, where: label, at: n.depth, parBefore: n.depth + n.rem }); };
  addCands(root, 'first shot');
  for (const rw of R.routeWindows) { let n = root; for (const a of rw.route.slice(0, -1)) { const k = n.kids.find(k => k.a === a); if (!k) break; n = N.get(k.sig); if (n.won || n.lost) break; addCands(n, 'after ' + n.hits.join(' > ')); } }
  cands.sort((a, b) => a.at - b.at);
  const seen = new Set(), probes = [];
  for (const c of cands) { const key = c.hits.join('>'); if (seen.has(key) || probes.length >= PROBES) continue; seen.add(key); probes.push(c); }
  const PD = 4;
  for (const p of probes) {
    if (p.cls === 'gem lost') { p.result = 'gem lost (the level says so)'; p.recoverable = false; p.announced = true; continue; }
    const pd = Math.max(2, Math.min(PD, B2 - p.seq.length));     // deep enough to see a finish within ★★
    const pkey = crypto.createHash('sha1').update(key + JSON.stringify(p.seq) + pd + [...relevant].sort().join(',')).digest('hex').slice(0, 12);
    const pfile = path.join(OUT, 'cache', NAME + '-probe-' + pkey + '.json'); let P;
    if (fs.existsSync(pfile)) P = JSON.parse(fs.readFileSync(pfile, 'utf8'));
    else { P = await explore(level, { depth: pd, start: p.seq, only: [...relevant], workers: WORKERS }); P.nodes = P.nodes.filter(n => n.won); fs.writeFileSync(pfile, JSON.stringify(P)); }
    const ws = P.nodes.filter(n => n.won).sort((a, b) => a.seq.length - b.seq.length);
    p.bestTotal = ws.length ? ws[0].seq.length : null; p.recoverable = !!ws.length; p.announced = false;
    p.extra = ws.length ? ws[0].seq.length - p.parBefore : null;
    p.result = ws.length ? `best finish ${ws[0].seq.length} shots (${ws[0].seq.length <= A.stars.three ? '★★★' : ws[0].seq.length <= B2 ? '★★' : '★'})` : `no win within ${p.seq.length + pd} shots (plan-relevant targets only), and the level does not say it is lost`;
    log(`probe ${p.hits.join(' > ')}: ${p.result}`);
  }
  R.mistakeProbes = probes.map(p => ({ after: p.hits.join(' > '), where: p.where, bestBefore: p.parBefore, result: p.result, recoverable: p.recoverable, announced: p.announced, extraShots: p.extra === undefined ? null : p.extra }));
  const cost = {}; for (const p of R.mistakeProbes) { const k = !p.recoverable ? (p.announced ? 'gem lost' : 'no win found (silent)') : p.extraShots <= 1 ? '+1 shot' : '+' + p.extraShots + ' shots'; cost[k] = (cost[k] || 0) + 1; }
  R.mistakeCosts = cost;

  // ---- 7. aim tolerance: every family's cheapest route replayed with ±0.5° on its shots ----
  for (const rw of R.routeWindows) {
    const n = rw.route.length, combos = [];
    if (Math.pow(3, n) <= 27) { const rec = (i, cur) => { if (i === n) { combos.push(cur); return; } for (const d of [-0.5, 0, 0.5]) rec(i + 1, cur.concat([d])); }; rec(0, []); }
    else { let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 24; i++) combos.push(rw.route.map(() => [-0.5, 0, 0.5][Math.floor(rnd() * 3)])); }
    let ok = 0; for (const c of combos) if (A.replay(rw.route.map((a, i) => a + c[i])).won) ok++;
    rw.survivesHalfDegree = ok + '/' + combos.length; rw.narrowest = Math.min(...rw.windows.map(w => w.width));
  }

  // ---- 9. readability risks: what each shot of each cheapest route physically sets in motion ----
  const joints = A.connections, linked = (a, b) => { const adj = {}; for (const j of joints) { (adj[j.a] = adj[j.a] || []).push(j.b); (adj[j.b] = adj[j.b] || []).push(j.a); }
    const q = [a], s = new Set([a]); while (q.length) { const x = q.shift(); if (x === b) return true; for (const y of adj[x] || []) if (!s.has(y)) { s.add(y); q.push(y); } } return false; };
  for (const rw of R.routeWindows) {
    const g = A.fresh(); rw.effects = [];
    for (const a of rw.route) {
      const before = new Map(g.parts.map(b => [b.getUserData().name, { p: { x: b.getPosition().x, y: b.getPosition().y }, a: b.getAngle(), act: b.isActive() }]));
      const ev0 = g.events.length; g.shootAndSettle(a, A.P, 25);
      const hit = g.events.slice(ev0).find(e => e.type === 'hit'); const hp = hit ? hit.p : null;
      const moved = [];
      for (const b of g.parts) { const u = b.getUserData(); if (u.kind === 'shot' || b.isStatic() || !before.has(u.name)) continue; const o = before.get(u.name), p = b.getPosition();
        const d = Math.hypot(p.x - o.p.x, p.y - o.p.y), r = Math.abs(b.getAngle() - o.a) * 180 / Math.PI;
        if (d > 1 || r > 15 || (o.act && !b.isActive())) moved.push({ body: u.name, moved: +d.toFixed(1), turned: Math.round(r), broke: o.act && !b.isActive(), from: hp ? +Math.hypot(o.p.x - hp.x, o.p.y - hp.y).toFixed(1) : null, linkedByJoint: hit ? linked(hit.target, u.name) : false }); }
      for (const b of g.parts) { const u = b.getUserData(); if (b.isStatic() && before.get(u.name) && before.get(u.name).act && !b.isActive()) moved.push({ body: u.name, broke: true, from: 0 }); }
      rw.effects.push({ shot: a, hit: hit ? hit.target : null, set: moved });
      if (g.won) break;
    }
  }
  const flags = [];
  for (const rw of R.routeWindows.filter(r => r.cost <= A.stars.three)) {
    for (const w of rw.windows) if (w.width < 2) flags.push({ risk: 'narrow target', detail: `${w.target} is ${w.width}° wide on a ★★★ plan (${rw.methods})` });
    for (const t of rw.targets) if (!R.visibleAtStart.includes(t) && !/^shot\d/.test(t)) flags.push({ risk: 'hidden at the start', detail: `${t} cannot be hit at the start; it becomes reachable only after earlier shots` });
    for (const e of rw.effects) {
      const far = e.set.filter(m => m.from !== null && m.from >= 8 && !m.broke), mech = e.set.filter(m => !m.broke && m.body !== 'gem');
      if (far.length) flags.push({ risk: 'effect far from the impact', key: e.hit + ':' + far.map(m => m.body).join(','), d: far.map(m => m.from), hit: e.hit, bodies: far.map(m => m.body), joint: far.some(m => m.linkedByJoint) });
      if (mech.length >= 3) flags.push({ risk: 'long chain reaction', detail: `hitting ${e.hit} sets ${mech.length} parts moving (${mech.map(m => m.body).join(', ')})` });
    }
  }
  for (const p of R.mistakeProbes) if (!p.recoverable && !p.announced) flags.push({ risk: 'silent dead end', detail: `after ${p.after} no win was found within the probe, but the level does not tell the player` });
  // one line per distinct risk: far effects of the same hit on the same parts merge across plans (distance range kept)
  const uniq = new Map();
  for (const f of flags) { const k = f.risk + '|' + (f.key || f.detail), u = uniq.get(k);
    if (f.key) { if (u) u.d = u.d.concat(f.d); else uniq.set(k, f); } else uniq.set(k, f); }
  R.readabilityRisks = [...uniq.values()].map(f => { if (!f.key) return f; const lo = Math.min(...f.d), hi = Math.max(...f.d);
    return { risk: f.risk, detail: `hitting ${f.hit} moves ${f.bodies.join(', ')} ${lo === hi ? lo : lo + '–' + hi} m from the impact, ${f.joint ? 'partly through a visible joint' : 'with no joint linking them (through falling, rolling or floating bodies)'}` }; });

  // ---- diagnostics (calibrated on The Stone Orchard; signals, not rules) ----
  const D = [], st = (name, good, val, note) => D.push({ name, status: good === null ? 'info' : good ? 'ok' : 'watch', value: val, note });
  st('Minimal strategy families', R.minimalFamilies >= 3, R.minimalFamilies, 'M24 has 5. One or two usually means a single intended answer.');
  st('Different costs between plans', R.minimalFamilyCosts.length >= 2, R.minimalFamilyCosts.join(', ') + ' shots', 'When every plan costs the same, choosing between them carries no stakes.');
  st('Scarce resource with competing uses', R.competingResources.length >= 1, R.competingResources.join(', ') || 'none', 'M24\'s central decision: where to spend the great stone.');
  const ctxSevere = [...new Set(R.mistakeProbes.filter(p => !p.recoverable || p.extraShots >= 2).map(p => p.after.split(' > ').pop()).filter(t => R.contextSensitiveTargets.includes(t)))];
  R.contextSensitiveWithConsequence = ctxSevere;
  st('Context-sensitive targets whose wrong use costs 2+ shots or the plan', ctxSevere.length >= 2, ctxSevere.join(', ') || 'none', 'Right in one situation, costly in another: the player must read the state. (' + R.contextSensitiveTargets.length + ' targets are right somewhere and wrong somewhere, at any cost.)');
  const severe = R.mistakeProbes.filter(p => !p.recoverable || p.extraShots >= 2).length, mild = R.mistakeProbes.filter(p => p.recoverable && p.extraShots <= 1).length;
  st('Probed mistakes costing 2+ shots, the plan or the gem', R.mistakeProbes.length ? severe / R.mistakeProbes.length >= 0.25 : null, severe + ' of ' + R.mistakeProbes.length + ' (' + Object.entries(R.mistakeCosts).map(([k, v]) => v + ' ' + k).join(', ') + ')', 'If every mistake costs one shot, decisions carry little weight.');
  st('Some probed mistakes are recoverable', R.mistakeProbes.length ? mild + R.mistakeProbes.filter(p => p.recoverable && p.extraShots >= 2).length >= 1 : null, R.mistakeProbes.filter(p => p.recoverable).length + ' of ' + R.mistakeProbes.length, 'Players learn more from mistakes they can still recover from.');
  const narrow = R.routeWindows.filter(r => r.cost <= A.stars.three && r.narrowest < 3).length;
  st('★★★ plans needing a target under 3°', narrow <= 1, narrow + ' of ' + R.routeWindows.filter(r => r.cost <= A.stars.three).length, 'Precision should decide at most the cleverest plan.');
  st('Unintended shortcuts', !R.shortcuts.winsInTwoOrFewer.length && !R.shortcuts.unintendedFamilies.length, R.shortcuts.winsInTwoOrFewer.length + ' two-shot wins, ' + R.shortcuts.unintendedFamilies.length + ' unintended families', '');
  st('Readability risks flagged', null, R.readabilityRisks.length, 'Risks to check in playtesting, not verdicts.');
  st('Winning shot sequences found (not a depth measure)', null, R.winningStatesNaive, 'Reported only to show it is NOT depth: it mostly counts reorderings and wasted shots.');
  R.diagnostics = D; R.seconds = Math.round((Date.now() - t0) / 1000);

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, NAME + '.scorecard.json'), JSON.stringify(R, null, 1));
  fs.writeFileSync(path.join(OUT, NAME + '.scorecard.md'), md(R, A));
  log(`done in ${R.seconds} s → ${path.join(OUT, NAME + '.scorecard.md')}`);
})().catch(e => { console.error(e); process.exit(1); });

function md(R, A) {
  const L = [], t = s => L.push(s), stars = n => '★'.repeat(n);
  t(`# Scorecard: ${R.level}`); t('');
  t(`Developer only (contains solutions). Searched every hittable target to ${R.horizon} shots (the level's ★★★ threshold); ${R.statesExplored} distinct states, ${R.shotsSimulated} shots simulated, ${R.seconds} s. Stars as the level defines them: ★★★ ≤ ${R.stars.three}, ★★ ≤ ${R.stars.two}, ${R.maxShots} shots allowed.`); t('');
  t('## Diagnostics'); t(''); t('| Signal | Value | Status | Why it matters |'); t('| --- | --- | --- | --- |');
  for (const d of R.diagnostics) t(`| ${d.name} | ${d.value} | ${d.status} | ${d.note} |`);
  t(''); t('Thresholds are calibrated on The Stone Orchard and point at strengths and risks; a puzzle may succeed for other reasons. Nothing here measures whether a puzzle is intuitive or enjoyable.'); t('');
  t(`## Strategy families (minimum found: ${R.minimumShots === null ? 'no win within ' + R.horizon : R.minimumShots} shots)`); t('');
  const sgs = Object.keys((R.families[0] || { methods: {} }).methods);
  t('| ' + sgs.join(' | ') + ' | Fewest shots | Stars | Note |'); t('|' + ' --- |'.repeat(sgs.length + 3));
  for (const f of R.families) t('| ' + sgs.map(s => f.methods[s]).join(' | ') + ` | ${f.cost} | ${stars(f.stars)} | ${f.unintended.length ? 'unintended: ' + f.unintended.join(', ') : f.redundant ? 'extra destruction only' : ''} |`);
  t(''); t('## Alternative methods and their cost'); t('');
  for (const s of R.methods) t(`- **${s.subgoal}:** ` + s.methods.map(m => `${m.method} (uses ${m.uses.join(', ') || 'nothing'}; cheapest plan ${m.cheapestPlan === null ? 'none found' : m.cheapestPlan + ' shots'})`).join('; '));
  t(''); t('## Shared resources'); t('');
  for (const r of R.resources) t(`- **${r.resource}** (${r.scarce ? 'scarce' : 'plentiful'}): usable for ${r.usableFor.join('; ') || 'nothing'}.` + (r.competing ? (r.exclusive ? ` **Competing uses:** no win ever spends it on two sub-goals. Cheapest plan when spent on: ` + r.spendOptions.map(o => `${o.on} → ${o.cheapestPlan === null ? 'none found' : o.cheapestPlan + ' shots'}`).join(', ') + '.' : ` Not competing: ${r.winsUsingItTwice} wins use it for both sub-goals at once.`) : ''));
  t(''); t('## Decisions and mistakes'); t('');
  t(`- Context-sensitive targets (right in one ★★★ position, wrong in another): ${R.contextSensitiveTargets.join(', ') || 'none'}.`);
  t(`- Positions on a ★★★ line with both a right move and a plausible wrong one: ${R.consequentialDecisions} of ${R.strongStates}.`);
  t(`- Plausible wrong moves on ★★★ lines, judged only within the ${R.horizon}-shot horizon (${R.plausibleWrongMoveCount} moves): ` + Object.entries(R.plausibleWrongMoves).map(([k, v]) => `${k} ${v}`).join(', ') + '. The probes below measure the real cost.');
  t(`- First shot: ` + Object.entries(R.startMoves).map(([k, v]) => `${k} → ${v}`).join('; ') + '.');
  t(''); t('Mistake probes: from a position on a family\'s cheapest route, a plausible wrong target, then every relevant target searched further:'); t('');
  t('| Shots so far | Best before | Result | Extra shots |'); t('| --- | --- | --- | --- |');
  for (const p of R.mistakeProbes) t(`| ${p.after} | ${p.bestBefore} | ${p.result} | ${p.extraShots === null ? '—' : '+' + p.extraShots} |`);
  t(''); t('## Aiming tolerance (cheapest route of each family)'); t('');
  t('| Plan | Route | Target windows | Survives ±0.5° |'); t('| --- | --- | --- | --- |');
  for (const r of R.routeWindows) t(`| ${r.methods} (${r.cost}) | ${r.targets.join(' > ')} [${r.route.join(', ')}] | ${r.windows.map(w => w.target + ' ' + w.width + '°').join(', ')} | ${r.survivesHalfDegree} |`);
  t(''); t('## Unintended shortcuts'); t('');
  t(`- Wins in two shots or fewer: ${R.shortcuts.winsInTwoOrFewer.join('; ') || 'none'}.`);
  t(`- Families using a method the designer marked unintended: ` + (R.shortcuts.unintendedFamilies.map(f => Object.values(f.methods).join(' + ') + ' (' + f.cost + ' shots)').join('; ') || 'none') + '.');
  t(''); t('## Discovery: every win grouped by what it physically did (designer model ignored)'); t('');
  t(`Search bounds: ${R.searchBounds.targets}; ${R.searchBounds.merging}. Not searched: ${R.searchBounds.notSearched}. Every win found was re-verified by full replay.`); t('');
  t('| What the win physically did | Fewest shots | Cheapest route | Design label(s) | Verdict |'); t('| --- | --- | --- | --- | --- |');
  for (const d of R.discovery) t(`| ${d.physical} | ${d.cost} | ${d.route} [${d.angles.join(', ')}] | ${d.designerFamilies.join('; ')} | ${d.verdict} |`);
  t(''); t(R.designFamiliesSplit.length ? 'Design families that are really several physical strategies: ' + R.designFamiliesSplit.map(x => x.designFamily + ' (' + x.physicalStrategies + ')').join('; ') + '.' : 'No design family splits into several physical strategies.');
  t(''); t('## Readability risks (for playtesting, not verdicts)'); t('');
  if (!R.readabilityRisks.length) t('- None flagged.');
  for (const f of R.readabilityRisks) t(`- **${f.risk}:** ${f.detail}`);
  t(''); t('The analyzer cannot tell whether a puzzle is intuitive or enjoyable. These flags only mark where a player might not see what will happen; blind playtesting decides.');
  return L.join('\n') + '\n';
}
