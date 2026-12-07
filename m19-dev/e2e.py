"""Browser tests for the Milestone 19 puzzles (m19/play.html?level=A|B|C and the m19/ selection page).
Chromium at iPhone-sized viewports, 3x pixel ratio, real touch events through the DevTools protocol.
Checks per size: the page fits; touching/dragging aims toward the finger; lifting and stray taps never fire; FIRE launches
along the previewed arc; FIRE can't be hammered; reset; impact feedback on a breakable part; each puzzle's routes played
by touch + FIRE with the right stars; retry and next-puzzle buttons; no scroll/zoom; frame rate; no page errors.
Also: the 18A aiming code in m19/play.js is byte-identical to the approved version in counterweight/play.js."""
import asyncio, json, math, sys, io
from playwright.async_api import async_playwright
from PIL import Image, ImageChops
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/m19/'
SIZES = [(844, 390), (667, 375), (852, 393), (932, 430), (740, 360), (390, 844)]   # landscape iPhones + one portrait
ROUTES = {'A': [[51], [6, 20], [15, 7, 20]], 'B': [[59], [35, 35], [15, 15, 15]], 'C': [[55], [20, 20], [40, 20, 20]]}

def aim_block_identical():
    src = open('counterweight/play.js').read().split('\n')
    block = '\n'.join(src[64:89])
    return block.startswith('/* ---------- aiming') and block in open('m19/play.js').read()

async def main():
    allok = aim_block_identical(); print(json.dumps({'aimingCodeIdenticalTo18A': allok}))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # the selection page
        ctx = await b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=3, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(800)
        links = await pg.evaluate("[...document.querySelectorAll('a.card')].map(a => [a.getAttribute('href'), a.querySelector('.name').textContent, a.querySelector('canvas').width])")
        await pg.screenshot(path='/home/claude/riglab/shots/m19_index.png', full_page=True)
        idx_ok = [l[0] for l in links] == ['play.html?level=A', 'play.html?level=B', 'play.html?level=C'] and all(l[2] > 0 for l in links) and not errs
        print(json.dumps({'selectionPage': links, 'pass': idx_ok})); allok = allok and idx_ok
        await ctx.close()
        for si, (w, h) in enumerate(SIZES):
            full = si == 0
            for lv in 'ABC':
                ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, is_mobile=True, has_touch=True)
                pg = await ctx.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(BASE + 'play.html?level=' + lv); await pg.wait_for_timeout(500)
                cdp = await ctx.new_cdp_session(pg)
                geo = await pg.evaluate('''() => { const r = document.getElementById('board').getBoundingClientRect(); const f = document.getElementById('fire').getBoundingClientRect();
                    const k = r.width / CC.W; return { x: r.x, y: r.y, w: r.width, h: r.height, k, VT: CC.VIEW_TOP, cx: CC.CANNON.x, cy: CC.CANNON.y, fire: [f.x + f.width / 2, f.y + f.height / 2, f.width, f.height, f.bottom],
                    title: document.getElementById('title').textContent }; }''')
                def px(mx, my): return geo['x'] + mx * geo['k'], geo['y'] + (my - geo['VT']) * geo['k']
                def toward(deg, dist):
                    r = math.radians(deg); return px(geo['cx'] + math.cos(r) * dist, geo['cy'] - math.sin(r) * dist)
                async def touch(kind, pts):
                    await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
                async def tap_aim(deg, dist=11):
                    x, y = toward(deg, dist); await touch('touchStart', [(x, y)]); await touch('touchEnd', []); await pg.wait_for_timeout(30)
                async def fire():
                    await pg.wait_for_function('!HybridPlay.state().busy', timeout=30000)
                    await touch('touchStart', [(geo['fire'][0], geo['fire'][1])]); await touch('touchEnd', []); await pg.wait_for_timeout(250)
                st = lambda: pg.evaluate('HybridPlay.state()')
                res = {'size': f'{w}x{h}', 'level': lv, 'title': geo['title'], 'canvas': [round(geo['w']), round(geo['h'])], 'fireBtn': [round(geo['fire'][2]), round(geo['fire'][3])]}
                res['fits'] = geo['x'] >= 0 and geo['x'] + geo['w'] <= w and geo['y'] + geo['h'] <= h + 1 and geo['fire'][4] <= h
                ok = res['fits']
                if lv == 'A':   # the controls, once per screen size
                    errs_aim = []
                    for deg, dist in [(10, 5), (30, 14), (45, 8), (60, 18), (75, 12), (85, 6), (20, 3), (40, 30)]:
                        x, y = toward(deg, dist)
                        if not (geo['y'] <= y <= geo['y'] + geo['h'] and geo['x'] <= x <= geo['x'] + geo['w']): continue
                        await touch('touchStart', [(x, y)]); a = (await st())['angle']; errs_aim.append(abs(a - deg))
                    x0, y0 = toward(15, 12); x1, y1 = toward(70, 12)
                    await touch('touchStart', [(x0, y0)]); seq = []
                    for i in range(1, 21):
                        f = i / 20; await touch('touchMove', [(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)]); seq.append((await st())['angle'])
                    await touch('touchEnd', [])
                    mono = all(seq[i] <= seq[i + 1] + 0.05 for i in range(len(seq) - 1)); after = await st()
                    res['aim'] = {'maxErrDeg': round(max(errs_aim), 2), 'points': len(errs_aim), 'monotonic': mono, 'keptAfterLift': after['angle'] == seq[-1]}
                    for _ in range(6): await tap_aim(40)
                    await touch('touchStart', [toward(40, 8), toward(60, 8)]); await touch('touchMove', [toward(30, 4), toward(70, 14)]); await touch('touchEnd', [])
                    await pg.wait_for_timeout(400)
                    s1 = await st(); scroll = await pg.evaluate('[window.scrollY, visualViewport.scale]')
                    res['noStrayShots'] = s1['shots'] == 0; res['noScrollZoom'] = scroll == [0, 1]
                    await tap_aim(34)
                    await pg.evaluate('''() => { const g = HybridPlay.game(); window._pv = g.preview(HybridPlay.state().angle, HybridPlay.state().power, 400); window._fl = [];
                        const st = g.step.bind(g); g.step = function () { st(); const s = g.byName.shot1; if (s) window._fl.push([s.getPosition().x, s.getPosition().y]); }; }''')
                    await fire(); await pg.wait_for_timeout(1500)
                    dev = await pg.evaluate('''() => { const pv = window._pv, fl = window._fl; let n = 0, worst = 0;
                        for (let i = 1; i < Math.min(pv.pts.length - 1, fl.length); i++) { worst = Math.max(worst, Math.hypot(fl[i - 1][0] - pv.pts[i].x, fl[i - 1][1] - pv.pts[i].y)); n++; } return { n, worst }; }''')
                    res['previewMatchesFlight'] = {'steps': dev['n'], 'worst_m': dev['worst']}
                    await pg.evaluate('HybridPlay.reset()'); await tap_aim(40)
                    for _ in range(3): await touch('touchStart', [(geo['fire'][0], geo['fire'][1])]); await touch('touchEnd', []); await pg.wait_for_timeout(60)
                    res['busyGuard'] = (await st())['shots'] == 1
                    await pg.click('#reset'); s3 = await st(); res['reset'] = s3['shots'] == 0 and not s3['busy'] and not s3['won']
                    ok = ok and res['aim']['maxErrDeg'] < 0.6 and mono and res['aim']['keptAfterLift'] and res['noStrayShots'] and res['noScrollZoom'] \
                        and dev['n'] > 20 and dev['worst'] < 1e-6 and res['busyGuard'] and res['reset']
                if lv == 'B':   # impact feedback on the oak door (18C system), measured on screen
                    await pg.evaluate('HybridPlay.reset()'); await tap_aim(15)
                    d = await pg.evaluate("(() => { const p = HybridPlay.game().byName.door.getPosition(); return [p.x, p.y]; })()")
                    cx, cy = px(d[0], d[1]); hs = 1.0 * geo['k']; clip = {'x': cx - hs, 'y': cy - 1.8 * geo['k'], 'width': 2 * hs, 'height': 3.6 * geo['k']}
                    before = await pg.screenshot(clip=clip)
                    await touch('touchStart', [(geo['fire'][0], geo['fire'][1])]); await touch('touchEnd', [])
                    mid = None
                    for _ in range(40):
                        await pg.wait_for_timeout(50); fx = await pg.evaluate('HybridPlay.fx()')
                        if fx['particles'] or fx['flashes']: mid = fx; break
                    await pg.wait_for_function('!HybridPlay.state().busy', timeout=30000)
                    fx = await pg.evaluate('HybridPlay.fx()'); after = await pg.screenshot(clip=clip)
                    diff = ImageChops.difference(Image.open(io.BytesIO(before)).convert('RGB'), Image.open(io.BytesIO(after)).convert('RGB'))
                    changed = sum(1 for v in diff.convert('L').getdata() if v > 40) / (diff.size[0] * diff.size[1])
                    res['impactFx'] = {'particles': (mid or {}).get('particles', 0), 'dents': fx['dents'].get('door', 0), 'sounds': sorted(set(fx['sounds'])), 'doorPixelsChanged': round(changed, 3)}
                    ok = ok and bool(mid) and fx['dents'].get('door', 0) >= 1 and 'thunk' in fx['sounds'] and changed > 0.01
                async def session(angles):
                    await pg.evaluate('HybridPlay.reset()'); await pg.wait_for_timeout(100)
                    for a in angles:
                        await tap_aim(a, 11); await fire()
                        if (await st())['won']: break
                    await pg.wait_for_function('HybridPlay.state().winShown || (!HybridPlay.state().busy && !HybridPlay.state().won)', timeout=60000)
                    s = await st(); stars = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length") if s['winShown'] else 0
                    return [s['shots'], s['won'], stars]
                routes = ROUTES[lv] if full else ROUTES[lv][:1]
                got = [await session(r) for r in routes]
                want = [[len(r), True, 3 - i] for i, r in enumerate(routes)]
                res['routes'] = got; ok = ok and got == want
                if full:   # retry and next-puzzle from the win card, and what the card says
                    r0 = await session(ROUTES[lv][0])
                    card = await pg.evaluate("document.getElementById('win').innerText")
                    res['winCard'] = card.replace('\n', ' | ')
                    await pg.click('#again'); s4 = await st(); res['retry'] = s4['shots'] == 0 and not s4['won']
                    await session(ROUTES[lv][0]); await pg.click('#next'); await pg.wait_for_timeout(600)
                    res['next'] = pg.url.split('/')[-1]
                    ok = ok and res['retry'] and (res['next'] == {'A': 'play.html?level=B', 'B': 'play.html?level=C', 'C': ''}[lv])
                    await pg.goto(BASE + 'play.html?level=' + lv); await pg.wait_for_timeout(400)
                fps = await pg.evaluate('() => { HybridPlay.aim(' + str(ROUTES[lv][0][0]) + '); HybridPlay.fire(); return new Promise(r => { let n = 0; const t0 = performance.now(); function f(t) { n++; if (t - t0 < 2000) requestAnimationFrame(f); else r(n / ((t - t0) / 1000)); } requestAnimationFrame(f); }); }')
                res['fps'] = round(fps, 1); res['errors'] = errs
                await pg.screenshot(path=f'/home/claude/riglab/shots/m19_{lv}_{w}x{h}.png')
                ok = ok and not errs
                res['pass'] = ok; allok = allok and ok; print(json.dumps(res), flush=True)
                await ctx.close()
        await b.close()
    print('ALL PASS' if allok else 'FAILURES')
asyncio.run(main())
