"""Rig Lab browser test: loads every puzzle at phone viewport sizes in headless Chrome,
plays a winning plan and a losing plan purely through touch input, and checks layout.
SPOILERS (uses the plans in expectations.js). Usage: python3 rig-lab-dev/e2e.py BASE_URL [outdir]"""
import sys, json, subprocess, asyncio, os
from playwright.async_api import async_playwright
BASE = sys.argv[1].rstrip('/')
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/riglab-e2e'
os.makedirs(OUT, exist_ok=True)
EX = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('./rig-lab-dev/expectations.js')))"]))
VIEWPORTS = [('iPhone-SE', 375, 667), ('iPhone-15', 393, 852), ('iPhone-Pro-Max', 430, 932)]
results = []; failures = []
def ok(cond, msg):
    results.append((cond, msg))
    if not cond: failures.append(msg)

JS_POINT = """([moves, target]) => {
  const R = window.Rig;
  return fetch(new URL('levels/' + new URLSearchParams(location.search).get('level') + '.json', location.href)).then(r => r.json()).then(lv => {
    let s = R.init(lv);
    const pick = (st, t) => { const w = R.windows(st, lv).filter(x => x.hit === t); if (!w.length) throw new Error('unreachable ' + t); const b = w.reduce((a, c) => c.to - c.from > a.to - a.from ? c : a); return (b.from + b.to) / 2; };
    for (const m of moves) s = R.shoot(s, lv, pick(s, m), false).state;
    const a = pick(s, target); const t = R.trace(s, lv, a);
    // aim at the contact point; the page snaps to the window whose contact point is nearest
    const ws = R.windows(s, lv).map(x => { const mid = Math.round((x.from + x.to) / 2 / R.AIM_STEP) * R.AIM_STEP; return { hit: x.hit, at: R.trace(s, lv, mid).at }; });
    const mine = ws.filter(x => x.hit === target).map(x => x.at);
    const c = document.getElementById('board').getBoundingClientRect();
    const p = mine.length ? mine[0] : t.at;
    const vt = window.RigView.top();
    return { x: c.left + p.x * c.width / R.W, y: c.top + (p.y - vt) * c.height / (R.H - vt), name: target.endsWith(':glass') ? 'the vault glass' : (lv.parts.find(q => q.id === target) || {}).name || target };
  });
}"""

async def play(pg, level, plan, label, shoot_dir, losing=False):
    await pg.goto(f'{BASE}/play.html?level={level}&norules')
    await pg.wait_for_function("document.getElementById('title').textContent !== 'Loading…'")
    for i, target in enumerate(plan):
        try:
            pt = await pg.evaluate(JS_POINT, [plan[:i], target])
        except Exception as e:
            ok(losing, f'{label} {level} shot {i+1}: {target} ' + ('is out of the line of fire, as designed' if losing else f'could not be targeted ({str(e)[:80]})')); return
        await pg.touchscreen.tap(pt['x'], pt['y'])
        info = await pg.inner_text('#aimInfo')
        ok(pt['name'] in info, f'{label} {level} shot {i+1}: tap selects "{pt["name"]}" (got "{info}")')
        await pg.click('#fire')
        if i == 0 and shoot_dir:
            await pg.wait_for_timeout(650)
            await pg.screenshot(path=f'{shoot_dir}/{level}-midshot.png')
        await pg.wait_for_function("!document.getElementById('fire').disabled || !document.getElementById('win').hidden || document.getElementById('status').textContent.includes('Out of shots')", timeout=20000)
        await pg.wait_for_timeout(150)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name, w, h in VIEWPORTS:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, is_mobile=True, has_touch=True,
                user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
            pg = await ctx.new_page()
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
            await pg.goto(f'{BASE}/index.html')
            links = await pg.eval_on_selector_all('a.card', 'as => as.map(a => a.getAttribute("href"))')
            ok(len(links) == 6, f'{name} level select lists 6 puzzles')
            await pg.screenshot(path=f'{OUT}/{name}-index.png')
            for lvl, ex in EX.items():
                await pg.goto(f'{BASE}/play.html?level={lvl}')
                await pg.wait_for_timeout(300)
                vis = await pg.is_visible('#intro')
                ok(vis, f'{name} {lvl}: rules sheet shown on first visit')
                if vis:
                    await pg.screenshot(path=f'{OUT}/{name}-{lvl}-rules.png'); await pg.click('#introOk')
                    ok(not await pg.is_visible('#intro'), f'{name} {lvl}: rules sheet closes')
                await pg.wait_for_function("document.getElementById('title').textContent !== 'Loading…'")
                await pg.wait_for_timeout(200)
                cb = await pg.eval_on_selector('#board', 'e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }')
                fb = await pg.eval_on_selector('#fire', 'e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }')
                ok(cb[0] >= 0 and cb[2] <= w and cb[3] <= h, f'{name} {lvl}: whole board visible without scrolling {cb}')
                ok(fb[3] <= h, f'{name} {lvl}: Fire button visible without scrolling ({fb[3]:.0f} <= {h})')
                ok(cb[2] - cb[0] >= 230, f'{name} {lvl}: board at least 230 px wide ({cb[2]-cb[0]:.0f})')
                await pg.screenshot(path=f'{OUT}/{name}-{lvl}.png')
                await play(pg, lvl, ex['wins'][0], name, OUT if name == 'iPhone-15' else None)
                ok(await pg.is_visible('#win'), f'{name} {lvl}: winning plan by touch shows the win panel')
                if name == 'iPhone-15': await pg.screenshot(path=f'{OUT}/{lvl}-won.png')
                await play(pg, lvl, ex['losses'][0], name, None, losing=True)
                ok(not await pg.is_visible('#win'), f'{name} {lvl}: losing plan does not win')
                st = await pg.inner_text('#status')
                ok(len(st) > 10, f'{name} {lvl}: losing plan explains what happened: "{st[:90]}"')
            ok(not errs, f'{name}: no page errors {errs[:3]}')
            await ctx.close()
        await b.close()
asyncio.run(main())
for c, m in results: print(('PASS ' if c else 'FAIL ') + m)
print(f'\n{len(results)-len(failures)} passed, {len(failures)} failed')
sys.exit(1 if failures else 0)
