"""Browser tests for The Counterweight Gate (Milestone 18B) with the approved Milestone 18A point-to-aim controls.
Chromium with iPhone-sized viewports, 3x pixel ratio, real touch events sent through the DevTools protocol.
Checks: touching/dragging turns the barrel toward the finger anywhere on the table; lifting does not fire;
FIRE launches along the previewed arc; no stray shots from taps, multi-touch or double taps; reset/retry;
the three star routes played by touch + FIRE; no page scroll or zoom; frame rate."""
import asyncio, json, math, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8766/counterweight/index.html'
SIZES = [(667, 375), (844, 390), (852, 393), (932, 430), (740, 360), (390, 844)]   # landscape iPhones + one portrait

async def main():
    allok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w, h in SIZES:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=3, is_mobile=True, has_touch=True)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            cdp = await ctx.new_cdp_session(pg)
            geo = await pg.evaluate('''() => { const r = document.getElementById('board').getBoundingClientRect(); const f = document.getElementById('fire').getBoundingClientRect();
                const W = Hybrid.W, k = r.width / W, VT = Hybrid.VIEW_TOP; const c = HybridPlay.game().byName.catch.getPosition(); return { cat: [c.x, c.y], x: r.x, y: r.y, w: r.width, h: r.height, k, VT, cx: Hybrid.CANNON.x, cy: Hybrid.CANNON.y, fire: [f.x + f.width / 2, f.y + f.height / 2, f.width, f.height, f.bottom] }; }''')
            H_CATCH = geo['cat']
            def px(mx, my): return geo['x'] + mx * geo['k'], geo['y'] + (my - geo['VT']) * geo['k']
            def toward(deg, dist):   # a screen point at `dist` metres from the cannon along `deg`
                r = math.radians(deg); return px(geo['cx'] + math.cos(r) * dist, geo['cy'] - math.sin(r) * dist)
            async def touch(kind, pts):
                await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
            async def tap_aim(deg, dist=11):
                x, y = toward(deg, dist); await touch('touchStart', [(x, y)]); await touch('touchEnd', []); await pg.wait_for_timeout(30)
            async def fire():
                await pg.wait_for_function('!HybridPlay.state().busy', timeout=20000)
                await touch('touchStart', [(geo['fire'][0], geo['fire'][1])]); await touch('touchEnd', []); await pg.wait_for_timeout(250)
            st = lambda: pg.evaluate('HybridPlay.state()')
            res = {'size': f'{w}x{h}', 'canvas': [round(geo['w']), round(geo['h'])], 'fireBtn': [round(geo['fire'][2]), round(geo['fire'][3])]}
            res['fits'] = geo['x'] >= 0 and geo['x'] + geo['w'] <= w and geo['y'] + geo['h'] <= h + 1 and geo['fire'][4] <= h
            res['tableShare'] = round(geo['w'] * geo['h'] / (w * h), 2)
            # 1. aiming follows the finger in different parts of the play area
            errs_aim = []
            for deg, dist in [(10, 5), (30, 14), (45, 8), (60, 18), (75, 12), (85, 6), (20, 3), (40, 30)]:
                x, y = toward(deg, dist)
                if not (geo['y'] <= y <= geo['y'] + geo['h'] and geo['x'] <= x <= geo['x'] + geo['w']): continue
                await touch('touchStart', [(x, y)]); a = (await st())['angle']; errs_aim.append(abs(a - deg))
            # drag across the table: start low-right, sweep up through the sky, lift
            x0, y0 = toward(15, 12); x1, y1 = toward(70, 12)
            await touch('touchStart', [(x0, y0)]); seq = []
            for i in range(1, 21):
                f = i / 20; await touch('touchMove', [(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)]); seq.append((await st())['angle'])
            await touch('touchEnd', [])
            mono = all(seq[i] <= seq[i + 1] + 0.05 for i in range(len(seq) - 1))
            after = await st()
            res['aim'] = {'maxErrDeg': round(max(errs_aim), 2), 'pointsTested': len(errs_aim), 'dragSweep': [seq[0], seq[-1]], 'monotonic': mono, 'keptAfterLift': after['angle'] == seq[-1]}
            # 2. lifting / tapping never fires; multi-touch and pinch do not fire or scroll/zoom
            for _ in range(6): await tap_aim(40)
            await touch('touchStart', [toward(40, 8), toward(60, 8)]); await touch('touchMove', [toward(30, 4), toward(70, 14)]); await touch('touchEnd', [])
            await pg.wait_for_timeout(400)
            s1 = await st(); scroll = await pg.evaluate('[window.scrollY, visualViewport.scale]')
            res['noStrayShots'] = s1['shots'] == 0 and not await pg.evaluate("Object.keys(HybridPlay.game().byName).some(n => n.startsWith('shot'))")
            res['noScrollZoom'] = scroll == [0, 1]
            # 3. FIRE launches along the previewed arc (record the real flight step by step)
            await tap_aim(34)
            await pg.evaluate('''() => { const g = HybridPlay.game(); window._pv = g.preview(HybridPlay.state().angle, HybridPlay.state().power, 400); window._fl = [];
                const st = g.step.bind(g); g.step = function () { st(); const s = g.byName.shot1; if (s) window._fl.push([s.getPosition().x, s.getPosition().y]); }; }''')
            await fire(); await pg.wait_for_timeout(1500)
            dev = await pg.evaluate('''() => { const pv = window._pv, fl = window._fl; let n = 0, worst = 0;
                for (let i = 1; i < Math.min(pv.pts.length - 1, fl.length); i++) { worst = Math.max(worst, Math.hypot(fl[i - 1][0] - pv.pts[i].x, fl[i - 1][1] - pv.pts[i].y)); n++; } return { n, worst }; }''')
            s2 = await st()
            res['fire'] = {'shots': s2['shots'], 'previewSteps': dev['n'], 'worstDeviation_m': dev['worst']}
            # hammering FIRE three times in a row fires once (the button waits until everything settles)
            await pg.evaluate('HybridPlay.reset()'); await tap_aim(40)
            for _ in range(3): await touch('touchStart', [(geo['fire'][0], geo['fire'][1])]); await touch('touchEnd', []); await pg.wait_for_timeout(60)
            res['busyGuard'] = (await st())['shots'] == 1
            # 4. reset
            await pg.click('#reset'); s3 = await st()
            res['reset'] = s3['shots'] == 0 and not s3['busy'] and not s3['won']
            # 4b. impact feedback (18C): a glancing hit on the catch must visibly and audibly register on this screen size
            await pg.evaluate('HybridPlay.reset()'); await tap_aim(60.2)
            cx, cy = px(H_CATCH[0], H_CATCH[1])
            hs = 0.75 * geo['k']; clip = {'x': cx - hs, 'y': cy - hs, 'width': 2 * hs, 'height': 2 * hs}
            before = await pg.screenshot(clip=clip)
            big = {'x': cx - 3.5 * geo['k'], 'y': cy - 2 * geo['k'], 'width': 7 * geo['k'], 'height': 6 * geo['k']}; await pg.screenshot(path=f'/home/claude/riglab/shots/catch_before_{w}x{h}.png', clip=big)
            await touch('touchStart', [(geo['fire'][0], geo['fire'][1])]); await touch('touchEnd', [])
            mid = None
            for _ in range(40):
                await pg.wait_for_timeout(50); fx = await pg.evaluate('HybridPlay.fx()')
                if fx['particles'] or fx['flashes']: mid = fx; break
            await pg.wait_for_function('!HybridPlay.state().busy', timeout=20000)
            fx = await pg.evaluate('HybridPlay.fx()'); after = await pg.screenshot(clip=clip); await pg.screenshot(path=f'/home/claude/riglab/shots/catch_after_{w}x{h}.png', clip=big)
            from PIL import Image, ImageChops; import io
            diff = ImageChops.difference(Image.open(io.BytesIO(before)).convert('RGB'), Image.open(io.BytesIO(after)).convert('RGB'))
            changed = sum(1 for v in diff.convert('L').getdata() if v > 40) / (diff.size[0] * diff.size[1])
            res['impactFx'] = {'particlesDuringHit': (mid or {}).get('particles', 0), 'dentsOnCatch': fx['dents'].get('catch', 0), 'sounds': sorted(set(fx['sounds'])), 'audio': fx['audio'], 'catchPixelsChanged': round(changed, 2)}
            fxok = bool(mid) and fx['dents'].get('catch', 0) >= 1 and any(k in fx['sounds'] for k in ('thunk', 'scrape')) and changed > 0.15
            # 5. star routes, played with touch-aim + FIRE only (angles from the technical report)
            async def session(angles):
                await pg.evaluate('HybridPlay.reset()'); await pg.wait_for_timeout(100)
                for a in angles:
                    await tap_aim(a, 11); await fire()
                await pg.wait_for_function('HybridPlay.state().winShown || (!HybridPlay.state().busy && !HybridPlay.state().won)', timeout=40000)
                s = await st(); stars = await pg.evaluate("document.querySelectorAll('#winStars .st.on').length") if s['winShown'] else 0
                return [s['shots'], s['won'], stars]
            r3 = await session([62.5]); r2 = await session([79, 79]); r1 = await session([34, 34, 34])
            res['routes'] = {'3star': r3, '2star': r2, '1star': r1}
            # retry from the win screen
            r0 = await session([62.5])
            await pg.click('#again'); s4 = await st(); res['retry'] = r0 == [1, True, 3] and s4['shots'] == 0 and not s4['won']
            fps = await pg.evaluate('() => { HybridPlay.aim(62.5); HybridPlay.fire(); return new Promise(r => { let n = 0; const t0 = performance.now(); function f(t) { n++; if (t - t0 < 2000) requestAnimationFrame(f); else r(n / ((t - t0) / 1000)); } requestAnimationFrame(f); }); }')
            res['fps'] = round(fps, 1); res['errors'] = errs
            await pg.screenshot(path=f'/home/claude/riglab/shots/e2e_{w}x{h}.png')
            ok = (fxok and res['fits'] and res['aim']['maxErrDeg'] < 0.6 and res['aim']['monotonic'] and res['aim']['keptAfterLift'] and res['noStrayShots'] and res['noScrollZoom']
                  and s2['shots'] == 1 and dev['n'] > 20 and dev['worst'] < 1e-6 and res['busyGuard'] and res['reset'] and res['retry']
                  and r3 == [1, True, 3] and r2 == [2, True, 2] and r1 == [3, True, 1] and not errs)
            res['pass'] = ok; allok = allok and ok; print(json.dumps(res))
            await ctx.close()
        await b.close()
    print('ALL PASS' if allok else 'FAILURES')
asyncio.run(main())
