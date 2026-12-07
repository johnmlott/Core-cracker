"""Browser tests for the hybrid prototype at iPhone-sized viewports (Chromium mobile emulation, touch).
Checks: no errors, canvas fits, drag-aim changes angle/power, preview matches the physics path,
1-shot / 2-shot / 3-shot sessions reach the right star counts, frame rate while the physics runs."""
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/hybrid/index.html'
SIZES = [(375, 667), (390, 844), (430, 932), (360, 740)]
async def play(pg, shots):
    await pg.evaluate('HybridPlay.reset()')
    for a, p in shots:
        await pg.wait_for_function('!HybridPlay.state().busy', timeout=20000)
        await pg.evaluate(f'HybridPlay.aim({a},{p})'); await pg.click('#fire')
        await pg.wait_for_timeout(300)
    await pg.wait_for_function('HybridPlay.state().winShown || (!HybridPlay.state().busy && !HybridPlay.state().won)', timeout=20000)
    st = await pg.evaluate('HybridPlay.state()')
    stars = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length")
    print('  session', shots, await pg.evaluate("document.getElementById('winShots').textContent"), st)
    return st, stars
async def main():
    out = {'ok': True, 'sizes': []}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w, h in SIZES:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, is_mobile=True, has_touch=True)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            box = await pg.eval_on_selector('#board', 'e => { const r = e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height} }')
            fireBox = await pg.eval_on_selector('#fire', 'e => { const r = e.getBoundingClientRect(); return {b:r.bottom} }')
            fits = box['x'] >= 0 and box['x'] + box['w'] <= w and fireBox['b'] <= h
            # touch drag: pull back down-left from the middle of the board
            cx, cy = box['x'] + box['w'] * .6, box['y'] + box['h'] * .5
            before = await pg.evaluate('HybridPlay.state()')
            cdp = await ctx.new_cdp_session(pg)
            async def touch(t, x, y):
                await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
            await touch('touchStart', cx, cy)
            for i in range(1, 11): await touch('touchMove', cx - 8 * i, cy + 6 * i)
            await touch('touchEnd', 0, 0)
            after = await pg.evaluate('HybridPlay.state()')
            dragged = abs(after['angle'] - 36.87) < 2 and after['power'] > before['power'] - 100
            # preview accuracy: compare the dotted path with the real flight of the ball until first contact
            acc = await pg.evaluate('''() => { const g = 0;
              let worst = 0, n = 0; for (const [a, p] of [[20,18],[45,16],[60,20],[75,14],[35,23]]) {
                const h = new Hybrid.Game(); const pv = h.preview(a, p, 300);
                h.fire(a, p); const s = h.byName['shot1'];
                for (let i = 1; i < pv.pts.length - 1; i++) { h.step(); const q = s.getPosition(); worst = Math.max(worst, Math.hypot(q.x - pv.pts[i].x, q.y - pv.pts[i].y)); n++; } }
              return { worst, n }; }''')
            # star sessions (aims taken from the technical report; the page itself knows none of them)
            s3 = await play(pg, [[49, 22]])
            s2 = await play(pg, [[48, 11], [15, 22]])
            s1 = await play(pg, [[8, 12], [8, 24], [18, 16]])
            # frame rate during a busy shot
            await pg.evaluate('HybridPlay.reset()'); await pg.evaluate('HybridPlay.aim(48,11)'); await pg.click('#fire')
            fps = await pg.evaluate('() => new Promise(r => { let n = 0; const t0 = performance.now(); function f(t) { n++; if (t - t0 < 2000) requestAnimationFrame(f); else r(n / ((t - t0) / 1000)); } requestAnimationFrame(f); })')
            await pg.screenshot(path=f'/home/claude/riglab/shots/e2e_{w}x{h}.png')
            res = {'size': f'{w}x{h}', 'canvas': [round(box['w']), round(box['h'])], 'fits': fits, 'dragAim': [round(after['angle'], 1), round(after['power'], 2)], 'dragOk': dragged,
                   'previewWorst_m': round(acc['worst'], 6), 'previewSteps': acc['n'],
                   'oneShot': [s3[0]['shots'], s3[1]], 'twoShot': [s2[0]['shots'], s2[1]], 'threeShot': [s1[0]['shots'], s1[1]], 'fps': round(fps, 1), 'errors': errs}
            ok = fits and dragged and acc['worst'] < 1e-6 and s3[1] == 3 and s2[1] == 2 and s1[1] == 1 and not errs
            res['pass'] = ok; out['ok'] = out['ok'] and ok; out['sizes'].append(res); print(json.dumps(res))
            await ctx.close()
        await b.close()
    print('ALL PASS' if out['ok'] else 'FAILURES')
asyncio.run(main())
