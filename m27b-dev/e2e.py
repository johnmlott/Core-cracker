"""Milestone 27B browser check (developer only): python3 m27b-dev/e2e.py [base URL]
At iPhone sizes: the page loads without errors and fits the screen with the shot counter showing. Then, on the real
page (fired through the page's own controls API): the viaduct route wins with the right stars and the gem is in the
basin, running out of shots shows the card, and Retry resets the level."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/m27b/'
ROUTE, STARS, MAXS = [16.25, 28.5, 39.75], 3, 12
SIZES = [(844, 390), (667, 375), (932, 430), (390, 844)]
async def main():
    allok = True
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for si, (w, h) in enumerate(SIZES):
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_function('window.HybridPlay && HybridPlay.game()'); await pg.wait_for_timeout(400)
            async def shot(a):
                await pg.evaluate(f'HybridPlay.aim({a}); HybridPlay.fire()')
                await pg.wait_for_function('!HybridPlay.state().busy', timeout=90000); await pg.wait_for_timeout(300)
            res = {'size': f'{w}x{h}', 'counter': (await pg.inner_text('#shots')).strip()}
            ok = res['counter'] == f'Shots left: {MAXS}'
            box = await pg.evaluate("(() => { const c = document.getElementById('board').getBoundingClientRect(), f = document.getElementById('fire').getBoundingClientRect(), r = document.getElementById('reset').getBoundingClientRect(); return { canvas: [Math.round(c.width), Math.round(c.height)], fits: c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1 && f.bottom <= innerHeight + 1 && r.bottom <= innerHeight + 1 }; })()")
            res.update(box); ok = ok and box['fits']
            if si == 0:
                for a in ROUTE[:-1]: await shot(a)
                await shot(ROUTE[-1])
                try:
                    await pg.wait_for_function('HybridPlay.state().winShown', timeout=30000)
                    res['winStars'] = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length")
                except Exception: res['winStars'] = 0
                res['gemInBasin'] = await pg.evaluate("(() => { const g = HybridPlay.game(), p = g.byName.gem.getPosition(), B = CC.levels['M27B-viaduct'].P.basin; return p.x > B.x0 && p.x < B.x1 && p.y > 18; })()")
                ok = ok and res['winStars'] == STARS and res['gemInBasin']
                await pg.screenshot(path='/tmp/m27b_win.png')
                await pg.click('#again') if res['winStars'] else await pg.click('#reset')
                for i in range(MAXS): await shot(88)
                await pg.wait_for_function("!document.getElementById('fail').hidden", timeout=30000)
                res['outOfShots'] = 'Out of shots' in await pg.inner_text('#fail')
                await pg.click('#failRetry'); s = await pg.evaluate('HybridPlay.state()')
                res['retry'] = s['shots'] == 0 and (await pg.inner_text('#shots')).strip() == f'Shots left: {MAXS}'
                ok = ok and res['outOfShots'] and res['retry']
            await pg.screenshot(path=f'/tmp/m27b_{w}x{h}.png')
            res['errors'] = errs; ok = ok and not errs; res['pass'] = ok; allok = allok and ok
            print(json.dumps(res), flush=True); await pg.close()
        await b.close()
    print('ALL PASS' if allok else 'FAILURES')
asyncio.run(main())
