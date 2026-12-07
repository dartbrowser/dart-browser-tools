# SPDX-License-Identifier: GPL-3.0-only
# Headless-Chrome checks for Dart Browser Tools. Build first (npm run build), serve dist/ (npm run serve),
# then run e.g.: BASE=http://localhost:8080 python3 tests/test_tools.py
import os
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080')
tools=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools.json')))
only=set(sys.argv[1].split(',')) if len(sys.argv)>1 and sys.argv[1] else None
mods=set(sys.argv[2].split(',')) if len(sys.argv)>2 else None
if only: tools=[t for t in tools if t['s'] in only]
if mods: tools=[t for t in tools if t['m'] in mods]
results=[]
async def check(ctx, t):
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)[:200]))
    pg.on('console', lambda m: errs.append('console.'+m.type+': '+m.text[:200]) if m.type=='error' else None)
    try:
        await pg.goto(f"{BASE}/tools/{t['s']}/", wait_until='domcontentloaded', timeout=20000)
        await pg.wait_for_function("()=>{const b=document.querySelector('.dt-tool-b');return b&&!b.querySelector('.dt-loading')}", timeout=15000)
        await pg.wait_for_timeout(400)
        s=await pg.query_selector('.dt-pane-h button:has-text("Sample")')
        if s:
            await s.click(); await pg.wait_for_timeout(900)
        err=await pg.eval_on_selector_all('.dt-alert.is-err', 'els=>els.map(e=>e.textContent).join(" | ")')
        if err: errs.append('TOOLERR '+err[:300])
    except Exception as e:
        errs.append('EXC '+str(e)[:200])
    await pg.close()
    errs = [e for e in errs if e.startswith('EXC') or ('favicon' not in e and 'net::ERR' not in e)]
    results.append((t['s'], errs))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':1300,'height':900})
        sem=asyncio.Semaphore(6)
        async def run(t):
            async with sem: await check(ctx,t)
        await asyncio.gather(*[run(t) for t in tools])
        await b.close()
    bad=[r for r in results if r[1]]
    print(f'{len(results)} tools checked, {len(bad)} with problems')
    for s,e in sorted(bad): print(' -',s,':',' || '.join(e)[:400])
import urllib.request
try:
    urllib.request.urlopen((BASE if 'BASE' in globals() else B.rsplit('/tools/', 1)[0]) + '/', timeout=5)
except Exception as e:
    sys.exit('Test server not reachable: %s' % e)
asyncio.run(main())
