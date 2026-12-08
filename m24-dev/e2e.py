"""Milestone 24 browser check for The Stone Orchard (developer only).
python3 m24-dev/e2e.py [URL]   (default http://localhost:8766/m24/)
Plays through the real page with its own controls API: a three-shot win, the shot counter, running out of shots,
Retry, and phone-sized layouts. Prints one JSON line per check and ALL PASS / FAILURES."""
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/m24/'
SIZES = [(844, 390), (667, 375), (932, 430), (390, 844)]

async def main():
    allok = True
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for si, (w, h) in enumerate(SIZES):
            pg = await b.new_page(viewport={'width': w, 'height': h}, has_touch=True)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_function('window.HybridPlay && HybridPlay.game()')
            st = lambda: pg.evaluate('HybridPlay.state()')
            async def shot(a):
                await pg.evaluate(f'HybridPlay.aim({a}); HybridPlay.fire()')
                await pg.wait_for_function('!HybridPlay.state().busy', timeout=90000); await pg.wait_for_timeout(200)
            res = {'size': f'{w}x{h}', 'counter': await pg.inner_text('#shots')}
            ok = res['counter'].strip() == 'Shots left: 10'
            box = await pg.evaluate("(() => { const c = document.getElementById('board').getBoundingClientRect(), f = document.getElementById('fire').getBoundingClientRect(), r = document.getElementById('reset').getBoundingClientRect(); return { canvas: [c.width, c.height], fits: c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1 && f.bottom <= innerHeight + 1 && r.bottom <= innerHeight + 1 }; })()")
            res.update(box); ok = ok and box['fits']
            if si == 0:
                for a in (32, 49, 16.5): await shot(a)
                await pg.wait_for_function('HybridPlay.state().winShown', timeout=30000)
                res['win'] = (await pg.inner_text('#win')).replace('\n', ' | ')
                res['stars3'] = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length")
                ok = ok and res['stars3'] == 3 and 'Freed in 3 shots' in res['win'] and '★★★ 4 shots or fewer · ★★ 5 · ★ 6–10' in res['win']
                await pg.click('#again'); s = await st(); res['retryAfterWin'] = s['shots'] == 0 and not s['won']; ok = ok and res['retryAfterWin']
                # star thresholds on the real win card: the 3-shot route after 1, 2 and 3 wasted shots -> 4, 5, 6 shots -> 3, 2, 1 stars
                cards = {}
                for seq in ([4, 32, 49, 16.5], [4, 4, 32, 49, 16.5], [4, 4, 4, 32, 49, 16.5]):
                    for a in seq: await shot(a)
                    await pg.wait_for_function('HybridPlay.state().winShown', timeout=30000)
                    cards[len(seq)] = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length")
                    await pg.click('#again')
                res['starsByShots'] = cards; ok = ok and cards == {4: 3, 5: 2, 6: 1}
                # run out of shots: ten shots into the basin wall
                for i in range(10): await shot(4)
                await pg.wait_for_function("!document.getElementById('fail').hidden", timeout=30000)
                res['outOfShots'] = (await pg.inner_text('#fail')).replace('\n', ' | ')
                res['fireDisabled'] = await pg.evaluate("document.getElementById('fire').disabled")
                res['counterAtZero'] = await pg.inner_text('#shots')
                await pg.click('#failRetry'); s = await st()
                res['retryResets'] = s['shots'] == 0 and (await pg.inner_text('#shots')).strip() == 'Shots left: 10'
                ok = ok and 'Out of shots' in res['outOfShots'] and res['fireDisabled'] and res['retryResets']
                await shot(16.5); await pg.click('#reset'); s = await st(); res['retryButton'] = s['shots'] == 0; ok = ok and res['retryButton']
                await pg.screenshot(path='/tmp/m24_e2e.png')
            res['errors'] = errs; ok = ok and not errs
            res['pass'] = ok; allok = allok and ok; print(json.dumps(res), flush=True)
            await pg.close()
        await b.close()
    print('ALL PASS' if allok else 'FAILURES')
asyncio.run(main())
