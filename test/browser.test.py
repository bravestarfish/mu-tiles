import json, subprocess, sys, time
from playwright.sync_api import sync_playwright
import pathlib
root = str(pathlib.Path(__file__).resolve().parent.parent)
srv = [subprocess.Popen(['node', f'{root}/test/serve.mjs', f'{root}/src/{d}', str(p)]) for d, p in (('daily-nonogram', 8101), ('sun-and-moon', 8102))]
time.sleep(1)
sol = json.loads(subprocess.run(['node', '-e', "import('" + root + "/src/daily-nonogram/puzzle.js').then(p=>console.log(JSON.stringify(p.generate(p.dayNumber()).solution)))"], capture_output=True, text=True).stdout)
problems = []
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for scheme in ('light', 'dark'):
            ctx = b.new_context(viewport={'width': 400, 'height': 700}, device_scale_factor=2, color_scheme=scheme, timezone_id='Europe/London')
            # Any request leaving the tile's own origin is a failure.
            ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1:810') else (problems.append('external request ' + r.request.url), r.abort()))
            pg = ctx.new_page()
            pg.on('console', lambda m: problems.append(f'console {m.type}: {m.text}') if m.type in ('error', 'warning') else None)
            pg.on('pageerror', lambda e: problems.append(f'pageerror: {e}'))
            # --- nonogram
            pg.goto('http://127.0.0.1:8101/'); pg.wait_for_selector('.cell')
            cells = pg.locator('.cell')
            assert cells.count() == 49
            pg.screenshot(path=f'{root}/out/shot-nonogram-{scheme}-start.png')
            if scheme == 'light':
                cells.nth(0).click(); cells.nth(0).click()            # fill then clear
                assert cells.nth(0).get_attribute('data-v') == '0'
                pg.click('#mode-cross'); cells.nth(1).click(); assert cells.nth(1).get_attribute('data-v') == '2'
                cells.nth(1).click(); pg.click('#mode-fill')
                # drag across row 3
                box0, box6 = cells.nth(14).bounding_box(), cells.nth(20).bounding_box()
                pg.mouse.move(box0['x'] + 5, box0['y'] + 5); pg.mouse.down(); pg.mouse.move(box6['x'] + 5, box6['y'] + 5, steps=12); pg.mouse.up()
                assert all(cells.nth(i).get_attribute('data-v') == '1' for i in range(14, 21)), 'drag paint'
                pg.click('#reset')
                assert pg.locator('.cell[data-v="1"]').count() == 0
                # keyboard: fill first cell, move right, mark
                cells.nth(0).focus(); pg.keyboard.press('Space'); pg.keyboard.press('ArrowRight'); pg.keyboard.press('x')
                assert cells.nth(0).get_attribute('data-v') == '1' and cells.nth(1).get_attribute('data-v') == '2', 'keyboard'
                pg.click('#reset')
                assert pg.locator('#result').is_hidden()
            for i, v in enumerate(sol):
                if v: cells.nth(i).click()
            pg.wait_for_selector('#result:not([hidden])')
            print(scheme, 'nonogram result:', pg.inner_text('#result-text'), '|', pg.inner_text('#next'))
            assert pg.locator('.clue.ok').count() == 14
            pg.screenshot(path=f'{root}/out/shot-nonogram-{scheme}-solved.png', full_page=True)
            pg.reload(); pg.wait_for_selector('#result:not([hidden])')   # progress restored where storage exists
            print(scheme, 'nonogram height', pg.evaluate('document.documentElement.getBoundingClientRect().height'))
            # --- sun and moon
            pg.goto('http://127.0.0.1:8102/'); pg.wait_for_selector('#sun-list dd')
            assert pg.input_value('#city') == 'London', pg.input_value('#city')
            print(scheme, 'sun:', pg.inner_text('#date'), '|', pg.inner_text('#sun-list').replace('\n', ' '), '|', pg.inner_text('#moon-list').replace('\n', ' '))
            pg.screenshot(path=f'{root}/out/shot-sun-{scheme}.png', full_page=True)
            print(scheme, 'sun height', pg.evaluate('document.documentElement.getBoundingClientRect().height'))
            if scheme == 'light':
                pg.click('#next'); assert pg.locator('#today').is_visible(); pg.click('#today'); assert pg.locator('#today').is_hidden()
                for city in ('Tromsø', 'Reykjavik', 'Athens'):
                    pg.select_option('#city', city)
                    print('  ', city, '|', pg.inner_text('#sun-list').replace('\n', ' '), '|', pg.inner_text('#sun-note') if pg.locator('#sun-note').is_visible() else '')
                pg.select_option('#city', 'Tromsø')
                for _ in range(10): pg.click('#next')
                print('   Tromsø +10d |', pg.inner_text('#date'), '|', pg.inner_text('#sun-note'), '|', pg.inner_text('#sun-list').replace('\n', ' '))
                pg.screenshot(path=f'{root}/out/shot-sun-polar.png', full_page=True)
                for _ in range(8): pg.click('#prev')
                pg.select_option('#city', 'Lisbon'); pg.screenshot(path=f'{root}/out/shot-sun-crescent.png', full_page=True)
                pg.set_viewport_size({'width': 280, 'height': 600}); pg.screenshot(path=f'{root}/out/shot-sun-narrow.png', full_page=True)
                pg.goto('http://127.0.0.1:8101/'); pg.wait_for_selector('.cell'); pg.screenshot(path=f'{root}/out/shot-nonogram-narrow.png', full_page=True)
                print('   narrow overflow', pg.evaluate('document.documentElement.scrollWidth'))
            ctx.close()
        b.close()
finally:
    for s in srv: s.terminate()
print('PROBLEMS:', problems or 'none')
