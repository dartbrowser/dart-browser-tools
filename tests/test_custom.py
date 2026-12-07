# SPDX-License-Identifier: GPL-3.0-only
# Headless-Chrome checks for Dart Browser Tools. Build first (npm run build), serve dist/ (npm run serve),
# then run e.g.: BASE=http://localhost:8080 python3 tests/test_custom.py
import os
import asyncio, sys
from playwright.async_api import async_playwright
B = os.environ.get('BASE', 'http://localhost:8080') + '/tools/'
FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures') + '/'
results = {}
async def page(ctx, slug, errs):
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' else None)
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept('Hello PDF')))
    await pg.goto(B + slug + '/'); await pg.wait_for_timeout(1200)
    return pg
async def upload(pg, f):
    await (await pg.query_selector('.dt-drop input[type=file]')).set_input_files(f if isinstance(f, list) else FX + f)
async def dl(pg, clicker):
    async with pg.expect_download(timeout=30000) as d:
        await clicker()
    v = await d.value
    path = '/tmp/dl/' + v.suggested_filename
    await v.save_as(path)
    return path
async def t_pdf_editor(ctx, slug, tool_btns, drag=False):
    errs = []; pg = await page(ctx, slug, errs)
    await upload(pg, 'sample.pdf'); await pg.wait_for_timeout(2500)
    ovs = await pg.query_selector_all('canvas[style*="crosshair"]')
    out = 'overlays=%d' % len(ovs)
    if ovs:
        box = await ovs[0].bounding_box()
        for label in tool_btns:
            b = pg.locator('.dt-seg button', has_text=label).first
            if await b.count(): await b.click()
            if label in ('Signature',):
                await pg.wait_for_timeout(300)
                cv = await pg.query_selector('.dt-box canvas')
                cb = await cv.bounding_box()
                await pg.mouse.move(cb['x'] + 30, cb['y'] + 60); await pg.mouse.down(); await pg.mouse.move(cb['x'] + 200, cb['y'] + 120, steps=8); await pg.mouse.up()
                await pg.locator('button', has_text='Use drawing').click()
            await pg.wait_for_timeout(200)
            x, y = box['x'] + box['width'] * 0.3, box['y'] + box['height'] * 0.3
            await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 120, y + 40, steps=5); await pg.mouse.up()
            await pg.wait_for_timeout(200)
        p = await dl(pg, lambda: pg.locator('.dt-btn.primary', has_text='Download').first.click())
        out += ' saved=' + p
    results[slug] = (errs, out); await pg.close()
async def t_organizer(ctx, slug):
    errs = []; pg = await page(ctx, slug, errs)
    await upload(pg, ['%ssample.pdf' % FX] if slug != 'pdf-studio' else [FX + 'sample.pdf', FX + 'sample2.pdf']); await pg.wait_for_timeout(3000)
    n = await pg.locator('.dt-page-th').count()
    dels = pg.locator('.dt-page-th button[title="Delete"]')
    if await dels.count(): await dels.first.click()
    rot = pg.locator('.dt-page-th button[title="Rotate right"]')
    if await rot.count(): await rot.first.click()
    p = await dl(pg, lambda: pg.locator('button', has_text='Download PDF').click())
    results[slug] = (errs, 'pages=%d saved=%s' % (n, p)); await pg.close()
async def t_simple(ctx, slug, f, actions):
    errs = []; pg = await page(ctx, slug, errs)
    if f: await upload(pg, f); await pg.wait_for_timeout(2000)
    out = ''
    for a in actions:
        out += str(await a(pg)) + ' '
    results[slug] = (errs, out); await pg.close()
def click(text, wait=800):
    async def f(pg):
        loc = pg.locator('button:visible', has_text=text).first
        if not await loc.count(): return 'NO-BUTTON:' + text
        await loc.click(); await pg.wait_for_timeout(wait); return 'ok:' + text
    return f
def text(sel):
    async def f(pg):
        try: return (await pg.inner_text(sel))[:120].replace('\n', ' ')
        except Exception as e: return 'ERR ' + str(e)[:60]
    return f
def download(text_):
    async def f(pg):
        try: return await dl(pg, lambda: pg.locator('button:visible', has_text=text_).first.click())
        except Exception as e: return 'DLERR ' + str(e)[:80]
    return f
async def main():
    import os; os.makedirs('/tmp/dl', exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        ctx = await b.new_context(viewport={'width': 1300, 'height': 1000}, accept_downloads=True, permissions=['microphone', 'camera'])
        which = sys.argv[1].split(',') if len(sys.argv) > 1 and sys.argv[1] else None
        jobs = {
          'pdf-editor': lambda: t_pdf_editor(ctx, 'pdf-editor', ['White-out', 'Highlight', 'Box', 'Draw', 'Text']),
          'pdf-sign': lambda: t_pdf_editor(ctx, 'pdf-sign', ['Signature', 'Date']),
          'pdf-redact': lambda: t_pdf_editor(ctx, 'pdf-redact', ['Redact']),
          'pdf-annotate': lambda: t_pdf_editor(ctx, 'pdf-annotate', ['Highlight', 'Draw']),
          'pdf-organizer': lambda: t_organizer(ctx, 'pdf-organizer'),
          'pdf-studio': lambda: t_organizer(ctx, 'pdf-studio'),
          'pdf-viewer': lambda: t_simple(ctx, 'pdf-viewer', 'sample.pdf', [text('.dt-tool-b .dt-muted')]),
          'pdf-presentation': lambda: t_simple(ctx, 'pdf-presentation', 'sample.pdf', [click('Next'), text('.dt-tool-b')]),
          'audio-trimmer': lambda: t_simple(ctx, 'audio-trimmer', 'sample.wav', [click('Play selection', 500), click('Stop', 200), click('Save audio', 3000), text('.dt-out')]),
          'hex-viewer': lambda: t_simple(ctx, 'hex-viewer', 'test.png', [text('pre')]),
          'video-player': lambda: t_simple(ctx, 'video-player', 'sample.mp4', [click('Set A'), download('Capture frame')]),
          'tone-generator': lambda: t_simple(ctx, 'tone-generator', None, [click('Play'), click('Stop'), download('Download WAV')]),
          'noise-generator': lambda: t_simple(ctx, 'noise-generator', None, [click('Play'), click('Stop'), download('Download WAV')]),
          'binaural-beats': lambda: t_simple(ctx, 'binaural-beats', None, [click('Play'), click('Stop'), download('Download WAV')]),
          'frequency-sweep': lambda: t_simple(ctx, 'frequency-sweep', None, [click('Play', 1500), text('.dt-box'), click('Stop')]),
          'dtmf-generator': lambda: t_simple(ctx, 'dtmf-generator', None, [click('Play digits'), download('Download WAV')]),
          'metronome': lambda: t_simple(ctx, 'metronome', None, [click('Start', 1500), click('Stop'), click('Tap tempo', 300), click('Tap tempo', 300), text('.dt-box')]),
          'tap-tempo': lambda: t_simple(ctx, 'tap-tempo', None, [click('Tap', 400), click('Tap', 400), click('Tap', 400), text('.dt-box')]),
          'voice-recorder': lambda: t_simple(ctx, 'voice-recorder', None, [click('Start recording', 2500), click('Stop', 1500), text('.dt-box'), download('Save MP3')]),
          'webcam-recorder': lambda: t_simple(ctx, 'webcam-recorder', None, [click('Start camera', 2500), click('Stop', 1500), download('Download')]),
          'webcam-test': lambda: t_simple(ctx, 'webcam-test', None, [click('Start camera test', 2000), text('.dt-kv')]),
          'mic-test': lambda: t_simple(ctx, 'mic-test', None, [click('Start mic test', 1500), text('.dt-tool-b')]),
          'instrument-tuner': lambda: t_simple(ctx, 'instrument-tuner', None, [click('Start tuner', 1500), text('.dt-box')]),
          'sound-meter': lambda: t_simple(ctx, 'sound-meter', None, [click('Start measuring', 1500), text('.dt-box')]),
          'speaker-test': lambda: t_simple(ctx, 'speaker-test', None, [click('Left'), click('Phase test')]),
          'text-to-speech': lambda: t_simple(ctx, 'text-to-speech', None, [click('Speak', 500), click('Stop')]),
          'latex-editor': lambda: t_simple(ctx, 'latex-editor', None, [text('.dt-html')]),
          'ringtone-maker': lambda: t_simple(ctx, 'ringtone-maker', 'sample.mp3', [click('Save ringtone', 3000), text('.dt-out')]),
        }
        sem = asyncio.Semaphore(4)
        async def run(k):
            async with sem:
                try: await jobs[k]()
                except Exception as e: results[k] = (['EXC ' + str(e)[:300]], '')
        await asyncio.gather(*[run(k) for k in jobs if not which or k in which])
        await b.close()
    for k in sorted(results):
        e, o = results[k]
        print(('!! ' if e else 'ok ') + k + ': ' + o[:220] + ('\n     ' + ' || '.join(e)[:600] if e else ''))
import urllib.request
try:
    urllib.request.urlopen((BASE if 'BASE' in globals() else B.rsplit('/tools/', 1)[0]) + '/', timeout=5)
except Exception as e:
    sys.exit('Test server not reachable: %s' % e)
asyncio.run(main())
