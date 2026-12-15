"""M29 browser check (developer only): python3 m29-dev/browser_check.py <page dir: a|c> [base URL]
Real page in Chromium at iPhone sizes: loads the level file without errors and fits the screen; the cheapest scorecard
route wins with the stars the level file defines; Retry resets the shot counter; wasting every shot shows the
out-of-shots card."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PAGE, NAME = sys.argv[1], {'a': 'a-sinkhole', 'b': 'b-two-stones', 'c': 'c-two-roads'}[sys.argv[1]]
BASE = (sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8766/').rstrip('/') + '/'
SC = json.load(open(f'/home/claude/core-cracker/m29-dev/scorecards/{NAME}.scorecard.json'))
LV = json.load(open(f'/home/claude/core-cracker/m29/levels/{NAME}.json'))
ROUTE = json.loads(sys.argv[3]) if len(sys.argv) > 3 else SC['routeWindows'][0]['route']
WANT = 3 if len(ROUTE) <= LV['stars']['three'] else 2 if len(ROUTE) <= LV['stars']['two'] else 1
SIZES = [(844, 390), (667, 375), (390, 844)]
async def main():
    ok = True; res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for (w, h) in SIZES:
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(BASE + f'm29/{PAGE}/?v=29'); await pg.wait_for_function('window.HybridPlay && HybridPlay.game()', timeout=20000)
            r = {'errors': errs, 'fits': await pg.evaluate("(() => { const c = document.getElementById('board').getBoundingClientRect(); return c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1 && c.width > 200; })()")}
            await pg.screenshot(path=f'/tmp/m29_{PAGE}_{w}x{h}.png')
            if (w, h) == SIZES[0]:
                for a in ROUTE:
                    await pg.evaluate(f'HybridPlay.aim({a}); HybridPlay.fire()'); await pg.wait_for_function('!HybridPlay.state().busy', timeout=90000); await pg.wait_for_timeout(300)
                await pg.wait_for_timeout(1500)
                r['won'] = await pg.evaluate('HybridPlay.game().won'); r['shots'] = await pg.evaluate('HybridPlay.game().shots')
                r['winCard'] = await pg.evaluate("document.getElementById('winStars') ? document.getElementById('winStars').textContent : ''")
                r['starsShown'] = r['winCard'].count('★'); r['starsExpected'] = WANT
                await pg.screenshot(path=f'/tmp/m29_{PAGE}_win.png')
                await pg.evaluate("document.getElementById('again').click()"); await pg.wait_for_timeout(500)
                r['retryResets'] = await pg.evaluate('HybridPlay.game().shots === 0 && !HybridPlay.game().won')
                for i in range(LV['maxShots']):
                    await pg.evaluate('HybridPlay.aim(85); HybridPlay.fire()'); await pg.wait_for_function('!HybridPlay.state().busy', timeout=90000)
                await pg.wait_for_timeout(800)
                r['outOfShotsCard'] = await pg.evaluate("(() => !![...document.querySelectorAll('div,section')].find(x => /Out of shots/.test(x.textContent) && x.offsetParent))()")
                ok = ok and r['won'] and r['shots'] == len(ROUTE) and r['starsShown'] == WANT and r['retryResets'] and r['outOfShotsCard']
            ok = ok and not errs and r['fits']; res[f'{w}x{h}'] = r
        await b.close()
    print(json.dumps(res, indent=1)); print('ALL OK' if ok else 'PROBLEMS'); sys.exit(0 if ok else 1)
asyncio.run(main())
