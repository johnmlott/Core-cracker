"""Three-Star browser test (SPOILERS). Plays every star tier by touch at phone sizes in headless Chrome and checks
star awards, best-score tracking, Retry-for-3-stars, hidden thresholds, jam detection and layout.
Usage: python3 three-star-dev/e2e3.py BASE_URL [outdir]"""
import sys, json, subprocess, asyncio, os
from playwright.async_api import async_playwright
BASE = sys.argv[1].rstrip('/'); OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/ts-e2e'; os.makedirs(OUT, exist_ok=True)
EX = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('./three-star-dev/expect3.js')))"]))
VIEWPORTS = [('iPhone-SE', 375, 667), ('iPhone-15', 393, 852), ('iPhone-Pro-Max', 430, 932)]
res = []; fails = []
def ok(c, m):
    res.append((c, m))
    if not c: fails.append(m)
JS_POINT = """([moves, target]) => {
  const R = window.Rig;
  return fetch(new URL('levels/' + new URLSearchParams(location.search).get('level') + '.json', location.href)).then(r => r.json()).then(lv => {
    let s = R.init(lv);
    const pick = (st, t) => { const w = R.windows(st, lv).filter(x => x.hit === t); if (!w.length) throw new Error('unreachable ' + t); const b = w.reduce((a, c) => c.to - c.from > a.to - a.from ? c : a); return Math.round((b.from + b.to) / 2 / R.AIM_STEP) * R.AIM_STEP; };
    for (const m of moves) s = R.shoot(s, lv, pick(s, m), false).state;
    const p = R.trace(s, lv, pick(s, target)).at, c = document.getElementById('board').getBoundingClientRect(), vt = window.RigView.top();
    const part = lv.parts.find(q => q.id === target) || {};
    return { x: c.left + p.x * c.width / R.W, y: c.top + (p.y - vt) * c.height / (R.H - vt), name: target.endsWith(':glass') ? 'the vault glass' : part.name || target };
  });
}"""
async def settle(pg):
    await pg.wait_for_function("!document.getElementById('fire').disabled || !document.getElementById('win').hidden", timeout=20000)
    await pg.wait_for_timeout(120)
async def play(pg, lvl, plan, label):
    for i, t in enumerate(plan):
        pt = await pg.evaluate(JS_POINT, [plan[:i], t])
        await pg.touchscreen.tap(pt['x'], pt['y'])
        info = await pg.inner_text('#aimInfo')
        ok(pt['name'] in info, f'{label}: tap selects "{pt["name"]}" (got "{info}")')
        await pg.click('#fire'); await settle(pg)
    await pg.wait_for_timeout(1200)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for name, w, h in VIEWPORTS:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, is_mobile=True, has_touch=True)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            await pg.goto(f'{BASE}/index.html')
            ok(await pg.locator('a.card').count() == 2, f'{name}: selection page lists 2 puzzles')
            ok((await pg.inner_text('main')).count('not solved yet') == 2, f'{name}: no best results before playing')
            for lvl, ex in EX.items():
                L = f'{name} {lvl}'
                await pg.goto(f'{BASE}/play.html?level={lvl}'); await pg.wait_for_timeout(500)
                vis = await pg.is_visible('#intro'); ok(vis, f'{L}: picture-light rules sheet on first visit')
                if vis: await pg.click('#introOk')
                cb = await pg.eval_on_selector('#board', 'e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }')
                fb = await pg.eval_on_selector('#fire', 'e => e.getBoundingClientRect().bottom')
                ok(cb[0] >= 0 and cb[2] <= w and cb[3] <= h and fb <= h, f'{L}: board and Fire button fit the screen without scrolling')
                body = await pg.inner_text('body')
                ok('or fewer' not in body and 'Best' not in await pg.inner_text('#meta'), f'{L}: star thresholds and best are hidden before the first completion')
                await pg.screenshot(path=f'{OUT}/{name}-{lvl}.png')
                # one star first (the natural first solve), then two, then three, then a worse replay
                for stars, plan in [(1, ex['one'][0]), (2, ex['two'][0]), (3, ex['three'][0]), (1, ex['one'][-1])]:
                    await play(pg, lvl, plan, f'{L} {stars}★ plan')
                    ok(await pg.is_visible('#win'), f'{L}: {stars}★ plan shows the win panel')
                    got = await pg.locator('#winStars .st.on').count()
                    ok(got == stars, f'{L}: awarded {got}★ for {len(plan)} shots (expected {stars})')
                    note = await pg.inner_text('#winNote'); again = await pg.inner_text('#again')
                    ok('or fewer' in note, f'{L}: thresholds shown after completion ("{note.splitlines()[-1]}")')
                    ok(('Retry for' in again) == (stars < 3), f'{L}: replay button reads "{again}"')
                    if name == 'iPhone-15': await pg.screenshot(path=f'{OUT}/{lvl}-win-{stars}-{len(plan)}.png')
                    await pg.click('#again'); await pg.wait_for_timeout(250)
                    ok(await pg.inner_text('#shots') == 'Shots: 0' and not await pg.is_visible('#win'), f'{L}: replay resets the rig')
                best = await pg.inner_text('#best')
                ok(best.count('★') == 3 and await pg.locator('#best .st.on').count() == 3, f'{L}: best stays 3★ after a worse replay')
                for plan in ex['jams'][:1]:
                    await play(pg, lvl, plan, f'{L} jam')
                    await pg.wait_for_function("document.getElementById('status').textContent.includes('jammed')", timeout=30000)
                    ok(True, f'{L}: jammed rig is reported ({len(plan)} shots in)')
                    await pg.click('#reset'); await pg.wait_for_timeout(200)
            await pg.goto(f'{BASE}/index.html'); await pg.wait_for_timeout(200)
            on = await pg.locator('.stars .on').count()
            ok(on == 6, f'{name}: selection page shows best 3★ for both puzzles ({on} stars lit)')
            await pg.screenshot(path=f'{OUT}/{name}-index-after.png')
            ok(not errs, f'{name}: no page errors {errs[:2]}')
            await ctx.close()
        await b.close()
asyncio.run(main())
for c, m in res:
    if not c: print('FAIL', m)
print(f'{len(res)-len(fails)} passed, {len(fails)} failed')
sys.exit(1 if fails else 0)
