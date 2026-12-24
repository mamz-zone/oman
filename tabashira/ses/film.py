"""Kurgu ve paketleme: adımları plan.js'in filmde() eşlemesine göre dizer, ortak kazancı bulur, sınırlar, m4a ve film.wav yazar, denetler."""
import os, json, time, subprocess, numpy as np, scipy.signal as ss
from concurrent.futures import ThreadPoolExecutor
from numba import njit
from dsp import *
from sahne import dok
from ortam import saat_tik, oda, kece
import tebesir as T, olc
HEDEF_LUFS, TEPE = -15.0, -1.0
GECIS_CIK, YATAK_GIR = 1.0, 2.5            # yatak yeni adımda 1 sn'de kapanır, durakta 2.5 sn'de açılır (adimlar.py GIR/CIK ile aynı)
VAR = os.path.join(KOK, 'varlik', 'ses' + EK); PAY = 0.25   # döngülerin iki ucuna eklenen dairesel pay (sn): AAC gecikmesi ne olursa olsun dikiş duyulmaz
# Duvar saati ayrı bir katman: adımlar arasında hiç atlamaz. ad: [(adım içi sn, kazanç), ...]; son değer durakta sürer
SAAT = {'bos': [(0, 1)], 'soru': [(0, 1), (1.2, .55), (4, .7), (9, 1)], 'varmis': [(0, 1), (3.6, 1.25)], 'yokmus': [(0, 1.1), (7, 1)], 'taskin': [(0, 1), (8, 1), (11.38, .8), (11.40, 0), (99, 0)], 'arpa': [(0, 0), (4.2, 0), (5.6, 1)], 'az': [(0, 1), (4.5, .7)], 'uz': [(0, .7), (4, .35), (8, .2)], 'dere': [(0, .2), (1.2, 0)], 'karsi': [(0, 0)], 'kendi': [(0, 0)], 'suru': [(0, 0)], 'delik': [(0, 0)], 'masal': [(0, 0)], 'donus': [(0, 0), (5.2, 0), (6.6, 1)], 'silgi': [(0, 1)], 'sil': [(0, 1)], 'ayet': [(0, 1), (3, .5)], 'zil': [(0, 1), (3.1, 1), (3.2, 0)]}
SAAT_G = db(-33.5)

@njit(cache=True)
def _sinir(p, tavan, n0, c):
    n = p.size; g = np.empty(n); r = np.empty(n); 
    for i in range(n): r[i] = min(1.0, tavan / max(p[i], 1e-9))
    # ileri bakan en küçük (pencere n0), sonra yumuşatma ve yavaş bırakma
    q = np.empty(n, np.int64); a = 0; b = 0; m = np.empty(n)
    for i in range(n + n0):
        if i < n:
            while b > a and r[q[b - 1]] >= r[i]: b -= 1
            q[b] = i; b += 1
        j = i - n0
        if j >= 0:
            while q[a] < j - 0: a += 1
            m[j] = r[q[a]]
    s = 1.0
    for i in range(n): s = m[i] if m[i] < s else s + (m[i] - s) * c; g[i] = s
    return g
def _tepe4(x): o = np.abs(ss.resample_poly(x, 4, 1, axis=1)); o = o[:, :x.shape[1] * 4].reshape(2, -1, 4).max(2).max(0); return np.maximum(o, np.abs(x).max(0))
def _uygula(x, p, tavan, bak, birak):
    n0 = int(bak * SR); g = _sinir(p, tavan, n0, 1 - np.exp(-1 / (birak * SR))); w = np.hanning(n0 + 2)[1:-1]; w /= w.sum(); g = np.minimum(1, np.convolve(np.concatenate([g, np.ones(n0)]), w, 'full')[n0 - 1:n0 - 1 + g.size]); return x * g, g
def sinirla(x, tepe=TEPE):
    """Üç kademe: tavanın 4 dB üstünde yavaş sınırlayıcı, kısa tepelere yumuşak doyma (4x), en sonda ileri bakan gerçek tepe sınırlayıcı."""
    p = np.abs(x).max(0); T0 = db(tepe)
    if p.max() < T0 * .80: sinirla.g = np.ones(x.shape[1]); return x, 0.0
    x, g1 = _uygula(x, p, T0 * db(4.0), .006, .22); y = ss.resample_poly(x, 4, 1, axis=1); y = ss.resample_poly(doyur(y, T0 * .56, T0 * 1.02), 1, 4, axis=1)[:, :x.shape[1]]; y, g2 = _uygula(y, _tepe4(y), db(tepe - .15), .003, .08); sinirla.g = g1 * g2; return y, float(-20 * np.log10(sinirla.g.min()))
def saat_kanali(n, kazanc, bas=0.0):
    """Tik-tak; bas: ilk örneğin saat içindeki saniyesi (tık, tam saniyelerde). kazanc(t): t bu kanalın saniyesi"""
    y = np.zeros((2, n + SR)); h = oda('sinif'); z = [saat_tik(c) for c in (1, 0)]; w = [np.stack([np.concatenate([a, np.zeros(SR // 2)]) * .55 + .60 * evris(np.concatenate([a, np.zeros(SR // 2)]), h[e])[:a.size + SR // 2] for e in (0, 1)]) for a in z]
    for k in range(int(np.ceil(bas)), int(bas + n / SR) + 1): i = int(round((k - bas) * SR)); g = float(kazanc(k - bas)); a = w[k % 2]; m = min(a.shape[1], y.shape[1] - i); y[:, i:i + m] += a[:, :m] * g if m > 0 and g > 0 else 0
    return y[:, :n] * SAAT_G
def yukle(k, ad): f = os.path.join(ARA, f'{k}_{ad}.npy'); return np.load(f).astype(float) if os.path.exists(f) else None
def kur_film():
    D = dok(); n = int(round(D['FILM_SURE'] * SR)); y = np.zeros((2, n)); f = -D['FILM_BAS']; A = D['adimlar']; saat = []
    for i, a in enumerate(A):
        g = yukle('gecis', a['ad']); 
        if g is not None: j = int(round(f * SR)); k = max(0, -j); m = min(g.shape[1] - k, n - max(j, 0)); y[:, max(j, 0):max(j, 0) + m] += g[:, k:k + m]
        for t, v in SAAT.get(a['ad'], [(0, 0)]): 
            if t <= a['sure'] + 1e-6: saat.append((f + t, v))
        f += a['sure']; saat.append((f, SAAT[a['ad']][-1][1] if SAAT[a['ad']][-1][0] <= a['sure'] else np.interp(a['sure'], *zip(*SAAT[a['ad']]))))
        if a['bekle'] > 0:
            b = yukle('yatak', a['ad']); son = i == len(A) - 1; S = a['bekle'] + (0 if son else GECIS_CIK); m = int(S * SR); t = np.arange(m) / SR; z = np.sin(np.clip(t / YATAK_GIR, 0, 1) * np.pi / 2); z = np.where(t > a['bekle'], np.sin(min(1, a['bekle'] / YATAK_GIR) * np.pi / 2) * np.cos(np.clip((t - a['bekle']) / GECIS_CIK, 0, 1) * np.pi / 2), z); j = int(round(f * SR)); b = np.tile(b, (1, m // b.shape[1] + 1))[:, :m] * z; k = max(0, -j); q = min(m - k, n - max(j, 0)); y[:, max(j, 0):max(j, 0) + q] += b[:, k:k + q] if q > 0 else 0
        f += a['bekle']
    st, sv = zip(*saat); y += saat_kanali(n, lambda t: np.interp(t, st, sv), -D.get('zilFilm', 0.0)); m = int(.004 * SR); y[:, :m] *= np.linspace(0, 1, m); m = int(.05 * SR); y[:, -m:] *= np.linspace(1, 0, m); return y
def m4a(ad, x, kbps):
    f = os.path.join(VAR, ad + '.m4a'); kod = ['-c:a', 'aac_at', '-aac_at_mode', 'cvbr'] if _aac_at() else ['-c:a', 'aac']; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *kod, '-b:a', f'{kbps}k', '-map_metadata', '-1', '-movflags', '+faststart', f], input=np.asarray(x, '<f4').T.tobytes(), check=True); return os.path.getsize(f)
_AT = None
def _aac_at():
    global _AT
    if _AT is None: _AT = b'aac_at' in subprocess.run(['ffmpeg', '-hide_banner', '-encoders'], capture_output=True).stdout
    return _AT
def dongu_payi(y): m = int(PAY * SR); return np.concatenate([y[:, -m:], y, y[:, :m]], 1)
def el_sesleri():
    """Sunanın eli için ham maddeler: 12 tık (0.25 sn aralıklı), pürüz döngüsü (2 sn), keçe döngüsü (2 sn), 4 gıcırtı (0.30 sn aralıklı). Çalışma anında hız = çalma hızı."""
    q = R(3000); h1, h2 = T.suz('tahta', .078); ir = T.ir_izgara(); c = T.cubuk_ir(.078, 3, .0045); K = int(.25 * SR); tik = np.zeros((2, K * 12))
    for i in range(12): d = T.darbe(q.uniform(.00024, .00044)); a = evris(d, ir[(i * 5) % 18][2]); b = evris(d, c); a[:b.size] += .5 * b; z = evris(a, h1)[:K - 200]; z = .42 * np.tanh(z / .42) * 1.25; z[-600:] *= np.linspace(1, 0, 600); tik[:, i * K:i * K + z.size] += stereo(z)
    n, x = 2 * SR, SR // 2; m = n + x; w = np.linspace(0, np.pi / 2, x)
    def dongu(y): o = y[x:].copy(); o[n - x:] = y[n:n + x] * np.cos(w) + y[:x] * np.sin(w); return stereo(o)
    pur = evris(yuksek(T.surtme(np.full(m + 9600, 1.1), np.full(m + 9600, .9), 'tahta', bas=2.0), 220, 2), h2)[9600:9600 + m] * .085; kc = kece(np.full(m + 9600, .9), np.ones(m + 9600), 7)[9600:9600 + m] * .032; G = int(.30 * SR); gic = np.zeros((2, G * 4))
    for i, (fr, su, ky) in enumerate(((2349, .10, -.6), (1760, .13, .5), (2637, .08, -1), (2093, .11, .3))): z = T.gicirti(fr, su, 3010 + i, kay=ky); z = z / np.abs(z).max() * .22; gic[:, i * G:i * G + z.size] += stereo(z)
    return tik, dongu(pur), dongu(kc), gic
def bitir(t0):
    os.makedirs(VAR, exist_ok=True); D = dok(); y = kur_film(); kg = 1.0
    kg = db(HEDEF_LUFS - olc.r128(y)['I']); z, red = sinirla(y * kg); kg *= db(HEDEF_LUFS - olc.r128(z)['I']); z, red = sinirla(y * kg); yaz_wav(os.path.join(KOK, 'ses', f'film{EK}.wav'), z, 's24'); r = olc.r128(z); print(f'film.wav {z.shape[1] / SR:.2f} sn  I {r["I"]} LUFS  LRA {r["LRA"]}  TP {r["TP"]} dBTP  kazanç {20 * np.log10(kg):+.1f} dB  sınırlama en çok {red:.1f} dB')
    g = sinirla.g; h = int(.5 * SR); m = g[:len(g) // h * h].reshape(-1, h).min(1); k = np.argsort(m)[:14]; yr = adim_yerleri(D); print('en çok sınırlanan anlar:', ', '.join(f"{max(q for q in yr if q[0] <= i * .5)[1]}+{i * .5 - max(q for q in yr if q[0] <= i * .5)[0]:.1f}: {-20 * np.log10(m[i]):.1f} dB" for i in sorted(k)))
    json.dump({'kazanc': kg}, open(os.path.join(ARA, 'kazanc.json'), 'w')); isler = []; bilgi = {'yatakGir': YATAK_GIR, 'gecisCik': GECIS_CIK, 'gecis': {}, 'yatak': {}, 'saat': {'faz': D.get('saatFaz', 0.0), 'tur': SAAT}, 'pay': PAY}
    for f in os.listdir(VAR): os.unlink(os.path.join(VAR, f)) if f.endswith('.m4a') else None
    for a in D['adimlar']:
        g, b = yukle('gecis', a['ad']), yukle('yatak', a['ad'])
        if g is not None:
            g = sinirla(g * kg)[0]; e = np.abs(g).max(0); k = np.where(e > db(-78))[0]; m = min(g.shape[1], int((a['sure'] + 6) * SR), (k[-1] if k.size else 0) + int(.05 * SR)); g = solma(g[:, :m], 0, .05); isler.append((f'gecis_{a["ad"]}', g, 144)); bilgi['gecis'][a['ad']] = {'sure': a['sure'], 'boy': round(m / SR, 4)}
        if b is not None and np.abs(b).max() > db(-80): isler.append((f'yatak_{a["ad"]}', dongu_payi(sinirla(b * kg)[0]), 128)); bilgi['yatak'][a['ad']] = {'boy': round(b.shape[1] / SR, 6)}
    s = saat_kanali(6 * SR, lambda t: 1.0)[:, 2 * SR:4 * SR] * kg; isler.append(('saat', dongu_payi(np.asarray(s)), 96)); bilgi['saat']['boy'] = 2.0
    tik, pur, kc, gic = el_sesleri(); G = kg * .42 * db(1.5); P = PAY; bilgi['el'] = {'tik': [P, 12, .25], 'surt': [P + 3 + P, 2.0], 'kece': [P + 3 + 3 * P + 2, 2.0], 'gicir': [P + 3 + 4 * P + 4, 4, .30]}
    isler.append(('el', np.concatenate([np.zeros((2, int(P * SR))), tik * G, dongu_payi(pur * G), dongu_payi(kc * G), gic * G, np.zeros((2, SR // 10))], 1), 128))
    with ThreadPoolExecutor(6) as h: boy = list(h.map(lambda q: m4a(*q), isler))
    json.dump(bilgi, open(os.path.join(VAR, 'bilgi.json'), 'w'), ensure_ascii=False); adlar = [q[0] for q in isler]
    open(os.path.join(VAR, 'liste.js'), 'w').write('// ses/uret.py tarafından üretilir. Bütün ses varlıkları: { ad: Uint8Array }  ->  new Ses(SES)\n' + '\n'.join(f"import {a} from './{a}.m4a';" for a in adlar) + '\nexport const SES = { ' + ', '.join(adlar) + ' };\nexport default SES;\n')
    print(f'{len(isler)} m4a, toplam {sum(boy) / 1e6:.2f} MB ({sum(q[1].shape[1] for q in isler) / SR:.0f} sn)'); denetle(z, D); print(f'bitti: {time.time() - t0:.1f} sn')
def adim_yerleri(D):
    o = []; f = -D['FILM_BAS']
    for a in D['adimlar']: o.append((f, a['ad'], a['sure'], a['bekle'])); f += a['sure'] + a['bekle']
    return o
def denetle(z, D=None):
    D = D or dok(); t, l = olc.lufs_egri(z, .4, .1); t3, l3 = olc.lufs_egri(z, 3, .1); print('adım      film sn   anlık en çok   kısa süreli en çok   durakta')
    for f, ad, s, b in adim_yerleri(D):
        k = (t >= f) & (t < f + s); k3 = (t3 >= f) & (t3 < f + s); d = (t >= f + s) & (t < f + s + b); print(f'{ad:8s} {f:7.2f}  {l[k].max() if k.any() else -99:8.1f}  {l3[k3].max() if k3.any() else -99:10.1f}  {l[d].mean() if d.any() else -99:14.1f}')
    x = np.abs(z).max(); print(f'örnek tepe {20 * np.log10(x):.2f} dBFS, kırpılan örnek {(np.abs(z) >= .9999).sum()}, DC {z.mean(1).round(6).tolist()}, L/R ilinti {np.corrcoef(z)[0, 1]:.2f}')
    olc.spektro(z, os.path.join(KOK, '_on', f'ses_film{EK}.jpg'), 'film.wav', isaret=[(max(0, f), ad) for f, ad, _, _ in adim_yerleri(D)], en=1900, boy=520)
if __name__ == '__main__': bitir(time.time())
