import subprocess, sys, time, pathlib
from playwright.sync_api import sync_playwright
root = str(pathlib.Path(__file__).resolve().parent.parent)
srv = subprocess.Popen(['node', f'{root}/test/serve.mjs', f'{root}/src/local-weather', '8103'])
time.sleep(1)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', args=['--no-sandbox'])
        for w, scheme in ((640, 'light'), (560, 'dark'), (360, 'light'), (320, 'dark')):
            pg = b.new_context(viewport={'width': w, 'height': 300}, device_scale_factor=2, color_scheme=scheme, timezone_id='Europe/London').new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto('http://127.0.0.1:8103/'); pg.wait_for_selector('#days li'); pg.wait_for_timeout(300)
            if len(sys.argv) > 1: pg.select_option('#city', sys.argv[1]); pg.wait_for_timeout(200)
            h = pg.evaluate('document.documentElement.getBoundingClientRect().height'); sw = pg.evaluate('document.documentElement.scrollWidth')
            print(w, scheme, 'height', round(h), 'ratio %.2f' % (w / h), 'overflow' if sw > w else 'fits', errs or '')
            pg.screenshot(path=f'{root}/out/land-{w}.png', full_page=True)
        b.close()
finally:
    srv.terminate()
