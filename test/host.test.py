import subprocess, time, sys
from playwright.sync_api import sync_playwright
import pathlib
root=str(pathlib.Path(__file__).resolve().parent.parent)
srv=[subprocess.Popen(['node',f'{root}/node_modules/@dasl/tile-server/dist/server.js','localhost','4321'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL), subprocess.Popen(['node',f'{root}/host/serve.mjs','8200'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)]
time.sleep(3)
msgs=[]
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--no-sandbox'])
        ctx=b.new_context(viewport={'width':900,'height':1000},timezone_id='Europe/London')
        ext=[]
        ctx.on('request', lambda r: ext.append(r.url) if 'localhost' not in r.url and '127.0.0.1' not in r.url else None)
        pg=ctx.new_page(); pg.on('console', lambda m: msgs.append(f'{m.type}: {m.text}'[:300])); pg.on('pageerror', lambda e: msgs.append(f'pageerror: {e}'))
        pg.goto('http://localhost:8200/' + (sys.argv[1] if len(sys.argv)>1 else ''))
        pg.wait_for_function('window.hostState && window.hostState.done', timeout=20000)
        pg.wait_for_timeout(int(sys.argv[2]) if len(sys.argv)>2 else 4000)
        pg.set_default_timeout(2500)
        print('log:', pg.inner_text('#log').replace('\n',' | '))
        for f in pg.frames:
            if f is pg.main_frame: continue
            try:
                t=f.title(); 
                if t in ('Daily Nonogram','Sun and Moon','Local Weather'): print('tile frame', t, '| origin', f.evaluate('location.origin'), '| text:', f.inner_text('main')[-330:].replace('\n',' '))
            except Exception as e: pass
        print('frame sizes', pg.evaluate("[...document.querySelectorAll('.slot iframe')].map(f=>f.getBoundingClientRect().height)"))
        pg.screenshot(path=f'{root}/out/' + (sys.argv[3] if len(sys.argv)>3 else 'host') + '.png', full_page=True)
        print('external requests:', ext or 'none')
        b.close()
finally:
    for s in srv: s.terminate()
print('console:', [m for m in msgs][:12] or 'none')
