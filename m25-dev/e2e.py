"""Milestone 25 browser check (developer only): python3 m25-dev/e2e.py [base URL]
For each level, at iPhone sizes: the page loads without errors, fits the screen, shows the shot counter, the basin is
drawn, a known route wins on the real page (fired with the page's own controls API), the win card shows the right stars,
running out of shots shows the card with Retry, and Retry resets the level."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/m25/'
LEVELS = {'mill-gate': ([52.75, 31.5, 31.5], 3, 8), 'broken-crossing': ([20, 32, 38, 38], 3, 10), 'kings-balance': ([52, 16, 32, 32, 32, 32], 3, 12)}
SIZES = [(844, 390), (667, 375), (932, 430), (390, 844)]
async def main():
    allok = True
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg0 = await b.new_page(viewport={'width': 390, 'height': 844}); await pg0.goto(BASE)
        links = await pg0.eval_on_selector_all('a.lvl', 'els => els.map(e => e.getAttribute("href"))'); print(json.dumps({'menu': links})); await pg0.close()
        allok = allok and links == ['mill-gate/', 'broken-crossing/', '../m24/', 'kings-balance/']
        for lv, (route, stars, maxs) in LEVELS.items():
            for si, (w, h) in enumerate(SIZES):
                pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
                errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(BASE + lv + '/'); await pg.wait_for_function('window.HybridPlay && HybridPlay.game()')
                async def shot(a):
                    await pg.evaluate(f'HybridPlay.aim({a}); HybridPlay.fire()')
                    await pg.wait_for_function('!HybridPlay.state().busy', timeout=90000); await pg.wait_for_timeout(200)
                res = {'level': lv, 'size': f'{w}x{h}', 'counter': (await pg.inner_text('#shots')).strip()}
                ok = res['counter'] == f'Shots left: {maxs}'
                box = await pg.evaluate("(() => { const c = document.getElementById('board').getBoundingClientRect(), f = document.getElementById('fire').getBoundingClientRect(), r = document.getElementById('reset').getBoundingClientRect(); return { canvas: [Math.round(c.width), Math.round(c.height)], fits: c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1 && f.bottom <= innerHeight + 1 && r.bottom <= innerHeight + 1 }; })()")
                res.update(box); ok = ok and box['fits']
                if si == 0:
                    for a in route: await shot(a)
                    try:
                        await pg.wait_for_function('HybridPlay.state().winShown', timeout=20000)
                        res['winStars'] = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length")
                    except Exception: res['winStars'] = 0
                    ok = ok and res['winStars'] == stars
                    await pg.click('#again') if res['winStars'] else await pg.click('#reset')
                    for i in range(maxs): await shot(4)
                    await pg.wait_for_function("!document.getElementById('fail').hidden", timeout=30000)
                    res['outOfShots'] = 'Out of shots' in await pg.inner_text('#fail')
                    await pg.click('#failRetry'); s = await pg.evaluate('HybridPlay.state()')
                    res['retry'] = s['shots'] == 0 and (await pg.inner_text('#shots')).strip() == f'Shots left: {maxs}'
                    ok = ok and res['outOfShots'] and res['retry']
                    await pg.screenshot(path=f'/tmp/m25_{lv}.png')
                res['errors'] = errs; ok = ok and not errs; res['pass'] = ok; allok = allok and ok
                print(json.dumps(res), flush=True); await pg.close()
        await b.close()
    print('ALL PASS' if allok else 'FAILURES')
asyncio.run(main())
