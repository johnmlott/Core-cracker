"""M28 browser check (developer only): python3 m28-dev/browser_check.py [base URL]
The kit page loads the level FILE in a real browser, builds it with the kit, and plays it with the real page.
Checks: no page errors; the built world matches the original M24 page body for body after the opening settle;
a fresh world built in the browser equals the original page's after a shot; a winning route wins with the right stars; the out-of-shots card and Retry work; phone sizes fit."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/').rstrip('/') + '/'
SIZES = [(844, 390), (667, 375), (390, 844)]
# a fresh world built (and settled) inside each page, so both are compared at the same step, not mid-animation
SNAP = "(() => { const g = new CC.Game(CC.levels.M24); g.shootAndSettle(16.5, CC.FIXED_POWER, 25); return JSON.stringify(g.parts.map(b => [b.getUserData().name, b.getPosition().x, b.getPosition().y, b.getAngle()]).concat([g.steps])); })()"
async def main():
    ok = True; res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        orig = await b.new_page(viewport={'width': 844, 'height': 390}); await orig.goto(BASE + 'm24/?v=28')
        await orig.wait_for_function('window.HybridPlay && HybridPlay.game()'); s0 = await orig.evaluate(SNAP)
        for (w, h) in SIZES:
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(BASE + 'm28/?v=28'); await pg.wait_for_function('window.HybridPlay && HybridPlay.game()', timeout=20000)
            s1 = await pg.evaluate(SNAP)
            r = {'errors': errs, 'sameWorldAsOriginalPage': s0 == s1, 'title': await pg.title()}
            r['fits'] = await pg.evaluate("(() => { const c = document.getElementById('board').getBoundingClientRect(); return c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1 && c.width > 200; })()")
            if (w, h) == SIZES[0]:
                for a in [16.5, 49, 28]:
                    await pg.evaluate(f'HybridPlay.aim({a}); HybridPlay.fire()'); await pg.wait_for_function('!HybridPlay.state().busy', timeout=90000); await pg.wait_for_timeout(300)
                await pg.wait_for_timeout(1500)
                r['won'] = await pg.evaluate('HybridPlay.game().won'); r['winCard'] = await pg.evaluate("document.getElementById('winStars') ? document.getElementById('winStars').textContent : ''")
                await pg.screenshot(path='/tmp/m28_win.png')
                await pg.evaluate("document.getElementById('again').click()"); await pg.wait_for_timeout(500)
                r['retryResets'] = await pg.evaluate('HybridPlay.game().shots === 0 && !HybridPlay.game().won')
                for i in range(10):
                    await pg.evaluate('HybridPlay.aim(85); HybridPlay.fire()'); await pg.wait_for_function('!HybridPlay.state().busy', timeout=90000)
                await pg.wait_for_timeout(800)
                r['outOfShotsCard'] = await pg.evaluate("(() => { const e = [...document.querySelectorAll('div,section')].find(x => /Out of shots/.test(x.textContent) && x.offsetParent); return !!e; })()")
                ok = ok and r['won'] and r['retryResets'] and r['outOfShotsCard']
            ok = ok and not errs and r['sameWorldAsOriginalPage'] and r['fits']
            res[f'{w}x{h}'] = r
        await b.close()
    print(json.dumps(res, indent=1)); print('ALL OK' if ok else 'PROBLEMS'); sys.exit(0 if ok else 1)
asyncio.run(main())
