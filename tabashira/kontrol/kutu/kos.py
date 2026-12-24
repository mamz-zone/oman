"""GPU kutusunda bassız Chrome ile kare çeker. Aynı klasördeki k.js'i (paket.mjs) açar, boştaki parçaları kilit dosyasıyla kapar; yarım kalan iş kaldığı yerden sürer.
  KART=0 NO=0 CIK=/tmp/film FPS=60 ALT=12 PARCA=120 N=11499 MBIT=50 [SIRA=0,120,...] [HIZLI=3960,4080:24] python kos.py
HIZLI: şu parçalar başka alt örnek sayısıyla.
Tuzak: Chrome açılışta ekran kartı bağlamını kaybedip kendiliğinden geri kurabiliyor; açılışta bir kez basılan dokular (ışık haritası, duvar yazısı) boş kalıyor, film karanlık çıkıyor. Bu yüzden kayıp görülünce sayfa yeniden açılır, o parça atılır."""
import os, time, base64
from playwright.sync_api import sync_playwright
E = os.environ; KART, NO = E.get('KART', '0'), E.get('NO', '0'); CIK, FPS, ALT, PARCA, N, MBIT = E['CIK'], int(E['FPS']), int(E['ALT']), int(E['PARCA']), int(E['N']), float(E['MBIT']); os.makedirs(CIK, exist_ok=True)
D = os.path.dirname(os.path.abspath(__file__)); JS = open(D + '/k.js', 'rb').read(); HZ, HA = (E.get('HIZLI', ':0').split(':') + ['0'])[:2]; HZ = {int(x) for x in HZ.split(',') if x}
def yaz(*a): print(time.strftime('%H:%M:%S'), 'n' + NO, 'k' + KART, *a, flush=True)
def cevap(y):
    u = y.request.url.split('?')[0]
    if u.endswith('/k.js'): y.fulfill(status=200, content_type='text/javascript; charset=utf-8', body=JS)
    elif u.rstrip('/').endswith('localhost'): y.fulfill(status=200, content_type='text/html; charset=utf-8', body='<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><script src="/k.js"></script>')
    else: y.fulfill(status=404, body='')
def al(k):
    if os.path.exists(f'{CIK}/p{k:06d}.h264'): return False
    try: os.close(os.open(f'{CIK}/p{k:06d}.kilit', os.O_CREAT | os.O_EXCL)); return True
    except FileExistsError: return False
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel='chromium', args=['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface', '--ignore-gpu-blocklist', '--enable-gpu', '--no-sandbox', '--disable-gpu-watchdog', '--mute-audio', '--disable-dev-shm-usage'])
    s = b.new_page(viewport={'width': 640, 'height': 360}); s.on('pageerror', lambda e: yaz('HATA', str(e)[:300])); kayip = []
    def konsol(m):
        if 'CONTEXT_LOST' in m.text: kayip.append(1)
        if m.type in ('error', 'warning'): yaz('konsol', m.type, m.text[:200])
    s.on('console', konsol)
    s.route('**/*', cevap); s.set_default_timeout(1200000)
    def ac():
        for d in range(8):
            kayip.clear(); s.goto('http://localhost/', timeout=240000); s.wait_for_function('window.TEB', timeout=240000); s.evaluate('window.TEB.then(() => 1)'); s.wait_for_timeout(500)
            if not kayip: return
            yaz('baglam kayboldu, sayfa yeniden aciliyor', d + 1)
        raise SystemExit('baglam durmadan kayboluyor')
    t = time.time(); ac()
    yaz('hazir', round(time.time() - t, 1), 'sn', s.evaluate("(()=>{const g=document.createElement('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()"))
    for k in ([int(x) for x in E['SIRA'].split(',')] if E.get('SIRA') else range(0, N, PARCA)):
        if not al(k): continue
        t = time.time(); n = min(N, k + PARCA) - k
        while True:
            h = base64.b64decode(s.evaluate('([a,b,c,d,e]) => window.parcaCek(a,b,c,d,e)', [k, k + n, int(HA) if k in HZ else ALT, FPS, MBIT]))
            if not kayip: break
            yaz('parca bozuk, yeniden', k); ac()
        open(f'{CIK}/p{k:06d}.tmp', 'wb').write(h); os.replace(f'{CIK}/p{k:06d}.tmp', f'{CIK}/p{k:06d}.h264'); yaz('p', k, n, 'kare', round((time.time() - t) / n * 1000), 'ms/kare', round(len(h) / 1e6, 1), 'MB')
    b.close(); yaz('bitti')
