"""Frame rate under CPU throttling (a rough stand-in for older phones; NOT a real-device measurement)."""
import asyncio, json
from playwright.async_api import async_playwright
SHOT = {'A': 66, 'B': 43, 'C': 62}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for lv in ['A', 'B', 'C']:
            ctx = await b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=3, is_mobile=True, has_touch=True)
            pg = await ctx.new_page(); cdp = await ctx.new_cdp_session(pg)
            await pg.goto('http://localhost:8766/m21/play.html?level=' + lv); await pg.wait_for_timeout(500)
            for rate in (1, 4, 6):
                await cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
                await pg.evaluate(f'HybridPlay.reset();HybridPlay.aim({SHOT[lv]});HybridPlay.fire()')
                r = await pg.evaluate('() => new Promise(r => { const ts=[]; function f(t){ ts.push(t); if (ts.length<240) requestAnimationFrame(f); else { const d=ts.slice(1).map((x,i)=>x-ts[i]); d.sort((a,b)=>a-b); r({fps: +(1000*(ts.length-1)/(ts[ts.length-1]-ts[0])).toFixed(1), p95ms: +d[Math.floor(d.length*.95)].toFixed(1)}); } } requestAnimationFrame(f); })')
                print(json.dumps({'level': lv, 'cpuSlowdown': rate, **r}), flush=True)
            await ctx.close()
        await b.close()
asyncio.run(main())
