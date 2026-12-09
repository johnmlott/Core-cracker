"""Milestone 26 browser check (developer only): python3 m26-dev/e2e.py [base URL]
At iPhone sizes: the page loads without errors and fits the screen with the shot counter showing. Then, on the real
page (fired through the page's own controls API): the drawn water matches the simulated surface (canvas pixels just
below each surface are water-blue, just above are not), the valve route wins with the right stars, the gem is in the
basin, running out of shots shows the card, and Retry resets the level and its water."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/m26/'
ROUTE, STARS, MAXS = [64.25, 55.75, 61, 50], 3, 12
SIZES = [(844, 390), (667, 375), (932, 430), (390, 844)]
# canvas pixel at world point (x, y): the page draws with a fixed world->canvas transform
PIX = """(([x, y]) => { const c = document.getElementById('board'), ctx = c.getContext('2d'), t = ctx.getTransform();
  const px = Math.round(t.a * x + t.e), py = Math.round(t.d * y + t.f); const d = ctx.getImageData(px, py, 1, 1).data; return [d[0], d[1], d[2]]; })"""
WATER = """(() => { const g = HybridPlay.game(), H = g.hydro; return H.list.map(T => ({ name: T.name, surf: T.surf, x: (T.x0 + T.x1) / 2 - 1.2, floor: T.floor })); })()"""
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
            async def blue(x, y):
                r, g_, bb = await pg.evaluate(PIX, [x, y]); return bb > r + 40 and bb > 90
            async def water_ok():
                out = []
                for T in await pg.evaluate(WATER):
                    if T['surf'] >= T['floor'] - 0.3: out.append((T['name'], 'empty', not await blue(T['x'], T['floor'] - 0.15))); continue
                    out.append((T['name'], round(T['surf'], 2), await blue(T['x'], T['surf'] + 0.25) and not await blue(T['x'], T['surf'] - 0.3)))
                return out
            res = {'size': f'{w}x{h}', 'counter': (await pg.inner_text('#shots')).strip()}
            ok = res['counter'] == f'Shots left: {MAXS}'
            box = await pg.evaluate("(() => { const c = document.getElementById('board').getBoundingClientRect(), f = document.getElementById('fire').getBoundingClientRect(), r = document.getElementById('reset').getBoundingClientRect(); return { canvas: [Math.round(c.width), Math.round(c.height)], fits: c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1 && f.bottom <= innerHeight + 1 && r.bottom <= innerHeight + 1 }; })()")
            res.update(box); ok = ok and box['fits']
            if si == 0:
                wl = [await water_ok()]
                for a in ROUTE[:-1]:
                    await shot(a); wl.append(await water_ok())
                res['waterDrawnAtSimulatedLevel'] = wl
                ok = ok and all(x[2] for step in wl for x in step)
                await shot(ROUTE[-1])
                try:
                    await pg.wait_for_function('HybridPlay.state().winShown', timeout=30000)
                    res['winStars'] = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length")
                except Exception: res['winStars'] = 0
                res['gemInBasin'] = await pg.evaluate("(() => { const g = HybridPlay.game(), p = g.byName.gem.getPosition(), B = CC.levels['M26-sluice'].P.basin; return p.x > B.x0 && p.x < B.x1 && p.y > 18; })()")
                ok = ok and res['winStars'] == STARS and res['gemInBasin']
                await pg.screenshot(path='/tmp/m26_win.png')
                await pg.click('#again') if res['winStars'] else await pg.click('#reset')
                for i in range(MAXS): await shot(88)
                await pg.wait_for_function("!document.getElementById('fail').hidden", timeout=30000)
                res['outOfShots'] = 'Out of shots' in await pg.inner_text('#fail')
                await pg.click('#failRetry'); s = await pg.evaluate('HybridPlay.state()')
                res['retry'] = s['shots'] == 0 and (await pg.inner_text('#shots')).strip() == f'Shots left: {MAXS}'
                res['waterReset'] = await pg.evaluate("(() => { const H = HybridPlay.game().hydro; return Math.abs(H.tanks.lock.V) < 1e-9 && H.drained === 0; })()")
                ok = ok and res['outOfShots'] and res['retry'] and res['waterReset']
            await pg.screenshot(path=f'/tmp/m26_{w}x{h}.png')
            res['errors'] = errs; ok = ok and not errs; res['pass'] = ok; allok = allok and ok
            print(json.dumps(res), flush=True); await pg.close()
        await b.close()
    print('ALL PASS' if allok else 'FAILURES')
asyncio.run(main())
