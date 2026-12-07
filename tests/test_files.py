# SPDX-License-Identifier: GPL-3.0-only
# Headless-Chrome checks for Dart Browser Tools. Build first (npm run build), serve dist/ (npm run serve),
# then run e.g.: BASE=http://localhost:8080 python3 tests/test_files.py
import os
import asyncio, json, sys, os
from playwright.async_api import async_playwright
BASE = os.environ.get('BASE', 'http://localhost:8080')
FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures') + '/'
tools = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools.json')))
only = set(sys.argv[1].split(',')) if len(sys.argv) > 1 and sys.argv[1] else None
mods = set(sys.argv[2].split(',')) if len(sys.argv) > 2 and sys.argv[2] else None
verbose = '-v' in sys.argv
SAVE = '-s' in sys.argv
os.makedirs('/tmp/dl', exist_ok=True)
if only: tools = [t for t in tools if t['s'] in only]
if mods: tools = [t for t in tools if t['m'] in mods]
FILL = {
  'pdf-protect': {'user': 'abc', 'user2': 'abc'},
  'pdf-restrict': {'owner': 'abc'},
  'pdf-unlock': {'pw': 'secret'},
  'pdf-change-password': {'old': 'secret', 'user': 'new', 'user2': 'new'},
}
OPTFILES = {'burn-subtitles': {'subs': 'sample.srt'}, 'video-add-audio': {'audio': 'sample.mp3'}}
SPECIAL = {'pdf-unlock': [os.environ.get('UNLOCK', 'locked-aes128.pdf')], 'pdf-change-password': ['locked-rc4.pdf'], 'remove-white-background': ['alpha.png'], 'green-screen-remover': ['green.png']}
INIT = """
window.__errs=[];
new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.classList&&n.classList.contains('dt-toast')&&n.classList.contains('is-err'))window.__errs.push('TOAST '+n.textContent);});});}).observe(document,{childList:true,subtree:true});
"""
def pick(accept, multi, slug):
    if slug in SPECIAL: return [FX + f for f in SPECIAL[slug]]
    a = (accept or '').lower()
    if '.tar' in a: f = ['sample.tar.gz']
    elif 'pdf' in a: f = ['sample.pdf', 'sample2.pdf']
    elif 'wordprocessing' in a or '.docx' in a: f = ['sample.docx']
    elif 'presentation' in a or '.pptx' in a: f = ['sample.pptx']
    elif 'avif' in a: f = ['test.avif']
    elif 'heic' in a: f = ['test.jpg']
    elif 'bmp' in a and 'png' not in a: f = ['test.bmp']
    elif 'gif' in a and 'png' not in a: f = ['anim.gif']
    elif 'svg' in a and 'png' not in a: f = ['test.svg']
    elif 'webp' in a and 'png' not in a and 'jpeg' not in a: f = ['test.webp']
    elif a.startswith('image') or 'image/' in a: f = ['test.png', 'test.jpg']
    elif 'audio' in a: f = ['sample.wav', 'sample.mp3']
    elif 'video' in a: f = ['sample.mp4', 'sample.webm']
    elif 'zip' in a: f = ['sample.zip']
    elif 'csv' in a: f = ['sample.csv']
    else: f = ['sample.txt', 'test.png']
    return [FX + x for x in (f if multi else f[:1])]
results = []
async def check(ctx, t):
    pg = await ctx.new_page(); errs = []; dls = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:200]))
    pg.on('console', lambda m: errs.append('console.' + m.type + ': ' + m.text[:200]) if m.type == 'error' else None)
    pg.on('download', lambda d: (dls.append(d.suggested_filename), asyncio.ensure_future(d.save_as('/tmp/dl/'+t['s']+'__'+d.suggested_filename)) if SAVE else None))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
    summary = ''
    try:
        await pg.goto(f"{BASE}/tools/{t['s']}/", wait_until='domcontentloaded', timeout=20000)
        await pg.wait_for_function("()=>{const b=document.querySelector('.dt-tool-b');return b&&!b.querySelector('.dt-loading')}", timeout=15000)
        await pg.wait_for_timeout(300)
        inp = await pg.query_selector('.dt-tool-b .dt-drop input[type=file]')
        if not inp:
            summary = '(no dropzone)'
        else:
            acc = await inp.get_attribute('accept') or ''
            multi = await inp.evaluate('e=>e.multiple')
            isdir = await inp.evaluate('e=>e.hasAttribute("webkitdirectory")')
            await inp.set_input_files(FX + 'folder' if isdir else pick(acc, multi, t['s']))
            await pg.wait_for_timeout(1200)
            for k, v in FILL.get(t['s'], {}).items():
                el = await pg.query_selector(f'input[id^="o-{k}-"]')
                if el: await el.fill(v)
            for k, v in OPTFILES.get(t['s'], {}).items():
                el = await pg.query_selector(f'input[id^="o-{k}-"]')
                if el: await el.set_input_files(FX + v)
            if FILL.get(t['s']) or OPTFILES.get(t['s']): await pg.wait_for_timeout(400)
            btn = await pg.query_selector('.dt-fpanel:not([hidden]) .dt-actions .dt-btn.primary')
            if btn and await btn.is_visible():
                await btn.click()
            for _ in range(60):
                busy = await pg.evaluate("()=>{const b=document.querySelector('.dt-out-body');return !!(b&&/Working…/.test(b.textContent))}")
                if not busy: break
                await pg.wait_for_timeout(500)
            await pg.wait_for_timeout(800)
            if SAVE:
                for bt in (await pg.query_selector_all('.dt-out .dt-file .dt-btn'))[:2]:
                    await bt.click(); await pg.wait_for_timeout(400)
            summary = await pg.evaluate("""()=>{const o=document.querySelector('.dt-out:not([hidden]) .dt-out-body');let s='';if(o){const n=o.querySelector('.dt-alert');if(n)s+=n.textContent.slice(0,90);s+=' files='+o.querySelectorAll('.dt-file').length;const ta=o.querySelector('textarea');if(ta)s+=' text='+ta.value.length;if(o.querySelector('table'))s+=' rows='+o.querySelectorAll('tbody tr').length;if(o.querySelector('.dt-cards'))s+=' cards';}
              const st=document.querySelector('#dt-status-msg');s+=' | status='+(st?st.textContent:'');return s}""")
        err = await pg.eval_on_selector_all('.dt-alert.is-err', 'els=>els.map(e=>e.textContent).join(" | ")')
        if err: errs.append('TOOLERR ' + err[:300])
        errs += await pg.evaluate('window.__errs||[]')
    except Exception as e:
        errs.append('EXC ' + str(e)[:200])
    await pg.close()
    errs = [e for e in errs if e.startswith('EXC') or ('favicon' not in e and 'net::ERR' not in e)]
    results.append((t['s'], errs, summary, dls))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 900}, accept_downloads=True)
        await ctx.add_init_script(INIT)
        sem = asyncio.Semaphore(5)
        async def run(t):
            async with sem: await check(ctx, t)
        await asyncio.gather(*[run(t) for t in tools])
        await b.close()
    bad = [r for r in results if r[1]]
    print(f'{len(results)} tools checked, {len(bad)} with problems')
    for s, e, sm, d in sorted(bad): print(' -', s, ':', ' || '.join(e)[:500])
    if verbose:
        print('--- summaries')
        for s, e, sm, d in sorted(results): print(f'  {s}: {sm.strip()[:160]} dl={d[:3]}')
import urllib.request
try:
    urllib.request.urlopen((BASE if 'BASE' in globals() else B.rsplit('/tools/', 1)[0]) + '/', timeout=5)
except Exception as e:
    sys.exit('Test server not reachable: %s' % e)
asyncio.run(main())
