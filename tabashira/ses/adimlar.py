"""Filmin partisyonu: her adımın geçiş sesi ve durak yatağı. Zamanlar adımın yerel saniyesi; hepsi plan.js/yazilar.js/kalem.js dökümünden ya da zaman.json'dan.
Ezgi tekerlemenin hecelerinden gelir:  Bir var-mış (1 1 2) | bir yok-muş (1 1 2) | ev-vel za-man i-çin-de (1 1 1 1 1 1 2)
Aynı ezgi 1, 2, 4, 8 kat hızla üst üste çalınır (ölçülü kanon); perdeler her birleşimde uyumlu seçildi. "Dere te-pe düz git-ti" = 7/8 (2+2+3)."""
import json, numpy as np
from dsp import *
from sahne import *
import tebesir as T
from orkestra import *
from ortam import *
from yay import tel, SRO, ince, CALGI, fmaks
from olc import lufs_egri
HV = db(-1.0)                                          # ortam seslerinin ortak kazancı
AR = os.environ.get('TEB_DIL') == 'ar'
GIR, CIK = 1.0, 2.5                                   # sürekli katmanlar: geçiş başında açılma, durakta yatağa devretme (sn)
_Z = json.load(open(os.path.join(KOK, 'ses', 'zaman.json')))
def zam(ad, k, v=None): return _Z.get(ad, {}).get(k, v)
def anlik(x): t, l = lufs_egri(x if x.shape[-1] > SR // 2 else np.pad(x, ((0, 0), (0, SR // 2)) if x.ndim == 2 else (0, SR // 2)), 0.4, 0.05); return l.max()
def sev(x, L):
    """x'i en yüksek anlık yüksekliği L LUFS olacak biçimde ölçekle"""
    return x * db(L - anlik(x))
def pencere(n, sure, gir=GIR, cik=CIK, bas=0.0):
    """Sürekli katmanların zarfı: bas'tan açılır, adım bitince (sure) cik saniyede devreder."""
    t = np.arange(n) / SR; return np.sin(np.clip((t - bas) / max(gir, 1e-3), 0, 1) * np.pi / 2) * np.cos(np.clip((t - sure) / cik, 0, 1) * np.pi / 2)
def hava(s, kent=1.0, kus=0.5, g=1.0, gir=GIR, bas=0.0, tohum=0):
    y = sinif_havasi(s.n, 10 + s.no * 3 + tohum, kent) + (avlu(s.n, 30 + s.no + tohum, kus, False) if kus > 0 else 0); s.ort += y * g * HV * pencere(s.n, s.sure, gir, CIK, bas); return s
def yatak_sinif(ad, sure=12.0, kent=1.0, kus=0.5, g=1.0, tohum=0): n = int(sure * SR); k = sum(map(ord, ad)) + tohum; return (sinif_havasi(n, 400 + k, kent) + (avlu(n, 500 + k, kus, True) if kus > 0 else 0)) * g * HV
def dongule(x, sure, xf=2.0):
    """Uzun kayıttan dikişsiz döngü: son xf saniye baştan önceki xf ile eşit güçlü karışır. x en az sure + xf olmalı."""
    n, m = int(sure * SR), int(xf * SR); y = x[:, m:m + n].copy(); w = np.linspace(0, np.pi / 2, m); y[:, n - m:] = x[:, n:n + m] * np.cos(w) + x[:, :m] * np.sin(w); return y
def oda_karis(x, ad, g): h = oda(ad); return x + g * np.stack([evris(x[c], h[c])[:x.shape[1]] for c in (0, 1)])
EZGI = [(0, 1, 62), (1, 1, 65), (2, 2, 69), (4, 1, 72), (5, 1, 69), (6, 2, 67), (8, 1, 65), (9, 1, 67), (10, 1, 69), (11, 1, 67), (12, 1, 65), (13, 1, 64), (14, 2, 62)]      # (birim, süre, perde): D F A . | C A G . | F G A G F E D .

# ==== SINIF ======================================================================================
def bos():
    return None, yatak_sinif('bos', 14, 1.0, 0.75)
def soru():
    s = Sahne('soru', 3.0); hava(s, 1.0, 0.5); v = s.yazi(['soru'], g=0.40, kir=0.012, giy=0.075); t0 = v[0][0]
    # İLK TOK: filmin ilk sesi. Panelin karnı, tahtanın ahşabı, tebeşirin ucu; kuru, yakın, tok. Doyurulmaz, diğer dokunuşların 6-8 dB önünde durur.
    h = T.ir_izgara()[2][2]; d = T.darbe(.00042); a_ = evris(d, h); a_ = evris(a_, egri_fir([(40, -10), (90, 2), (180, 6), (350, 3), (800, 1), (2000, 4), (5000, 7), (9000, 4), (16000, -8)])); a_ /= np.abs(a_).max(); c_ = evris(T.darbe(.00026), T.cubuk_ir(.08, 3, .005)); c_ /= np.abs(c_).max(); p_ = panel_davul(1, 128, .12, 3, 0.15); p_ /= np.abs(p_).max(); m = max(a_.size, p_.size); tok = np.pad(a_, (0, m - a_.size)) * .52 + np.pad(p_, (0, m - p_.size)) * .34; tok[:c_.size] += c_ * .55; q = R(30); e_ = q.standard_normal(1600) * (np.exp(-np.arange(1600) / (.0042 * SR)) + .35 * np.exp(-np.abs(np.arange(1600) - 430) / 70)); e_ = bant(e_, 1700, 9500, 1); e_[:20] *= np.linspace(0, 1, 20); tok[12:12 + e_.size] += e_ / np.abs(e_).max() * .85; tok /= np.abs(tok).max();      # ucun ezilişi: kısa çıtırtı
    s.koy(tok, t0 - 0.0006, .66, -.04, oda=.10); q = R(31)
    for _ in range(26): s.koy(kipler_([q.uniform(3800, 11000)], q.uniform(0.0015, 0.005)), t0 + 0.012 + q.gamma(1.6, 0.075), 0.010 * q.lognormal(-0.2, 0.7), q.uniform(-0.6, 0.6), oda=0.15)
    return s.karistir(), yatak_sinif('soru', 12, 1.0, 0.45)
def varmis():
    s = Sahne('varmis', 3.0); hava(s, 0.9, 0.25); s.yazi(['varmis'], g=0.46, giy=0.05); return s.karistir(), yatak_sinif('varmis', 12, 0.8, 0.12, 0.9)
def yokmus():
    s = Sahne('yokmus', 3.0); hava(s, 0.9, 0.2); q = R(61)
    # elden silkinme: parmaklar arasında titrer, tahtaya hafif hafif değer, sonra kurtulur
    sallan = lambda t: np.exp(-((t - 0.35) / 0.24) ** 2)
    for k in range(8): t = 0.09 + k * np.pi / 46 + q.normal(0, 0.004); a = sallan(t); s.koy(evris(T.darbe(0.0003), T.ir_izgara()[9][2]) * 0.12 + np.pad(kipler_(T.cubuk(0.078)[:2] * q.normal(1, .02), 0.006) * 0.25, (0, 0))[:1] * 0, t, 0.55 * a * q.uniform(0.6, 1), 0.1, oda=0.25); s.koy(kipler_(T.cubuk(0.078)[:2] * q.normal(1, .02), 0.005), t, 0.060 * a, 0.1, oda=0.25)
    n = int(0.85 * SR); t = np.arange(n) / SR; s.koy(sekilli(n, [(200, -30), (700, -8), (1600, 0), (3500, -6), (9000, -20)], 62) * sallan(t) * (0.6 + 0.4 * np.abs(np.sin(46 * t))), 0, 0.010, 0.1, oda=0.3)          # deri sürtmesi
    s.koy(kipler_([1250, 2700], 0.010), 0.72, 0.05, 0.1, oda=0.4); n = int(0.26 * SR); u = np.arange(n) / n; s.koy(svf(renkli(n, 0.3, 63), 500 + 2600 * np.sin(np.pi * u), 1.2, 'bant') * np.sin(np.pi * u) ** 2, 0.70, 0.016, 0.1, oda=0.3)       # kurtulup havalanır
    s.yazi(['yokmus'], g=0.52, giy=0.0, taklar=1.05); s.yazi(['tahmin'], g=0.40, giy=0.035, tohum=5)
    # kendi kendine yazan tebeşirin üstünde, duyulur duyulmaz bir çınlama: masal başladı
    for i, (t0, m) in enumerate(((s.D['yazi']['yokmus']['T'] - s.T0, 86), (s.D['yazi']['yokmus']['T'] - s.T0 + 0.75, 93))): s.koy(cubuk_vur(m, 1, 0.9, 70 + i, 0.2), t0, 0.006, 0.15, oda=1.2)
    return s.karistir(), yatak_sinif('yokmus', 12, 0.9, 0.2)

def karalama(s, t0, t1, kat, gen, hizlar, g, tohum, oda_=0.4):
    """Aynı anda yazan kat tane görünmez el: her biri kendi vuruş dizisi (sürtme)."""
    n = s.n; q = R(tohum); h1, h2 = T.suz('siva', 0.07); y = np.zeros((2, n))
    for k in range(kat):
        e = np.zeros(n); t = t0 + (t1 - t0) * (k / kat) ** 0.8 * 0.85; p = q.uniform(-0.9, 0.9) * gen; t = t0 + (t1 - t0) * (max(0, k - 2) / kat) ** 0.8 * 0.85
        while t < t1: u = (t - t0) / (t1 - t0); d = q.uniform(0.045, 0.16) * (1 - 0.5 * u); m = int(d * SR); i = int(t * SR); m = min(m, n - i); w = np.sin(np.pi * np.arange(m) / m) ** 0.5; e[i:i + m] += T.surtme(hizlar(t) * w * q.uniform(0.7, 1.3), w, 'siva', bas=q.uniform(0, 20)) * q.uniform(0.5, 1); t += d + q.uniform(0.008, 0.035)
        z = evris(yuksek(e, 220, 2), h2)[:n] * 0.085; l, r = panla(p); y[0] += z * l; y[1] += z * r
    z = g(s.t); s.kuru.a += y * z; s.g['oda'].a += y * z * oda_
def taskin():
    s = Sahne('taskin', 2.5); dur = zam('taskin', 'dur', 11.4); don = dur + 0.62; q = R(700); t = s.t; ys = s.D['yazi']['evvel']; t1 = ys['T'] - s.T0 + ys['sure'] - 0.2
    hv = sinif_havasi(s.n, 71, 0.8) * HV * pencere(s.n, 99, GIR, 1) * (1 - yum(8, 10, t) * 0.4); s.ort += hv
    s.yazi(['evvel'], g=0.34, giy=0.05, us=0.35)
    # dolu: tek tek tıklar sıklaşır, kükremeye döner. Tık bankası panelin ve duvarın değişik yerlerinden
    ba = [evris(evris(T.darbe(q.uniform(0.00024, 0.0005)), h), T.suz('tahta', 0.07)[0])[:9000] for _, _, h in T.ir_izgara()] + [evris(evris(T.darbe(0.0004), T.tahta_ir(q.uniform(-1.8, 1.8), q.uniform(1, 2), 40 + k, tur='siva')), T.suz('siva', 0.07)[0])[:9000] for k in range(12)] + [tahta_tik(1, 0.6, 50 + k, q.uniform(260, 700), 0.05)[:9000] * 0.5 for k in range(10)]
    ba = [b * np.concatenate([np.ones(max(0, b.size - 800)), np.linspace(1, 0, min(800, b.size))]) for b in ba]
    lam = lambda x: np.where((x > t1 - 0.6) & (x < dur), 26 * np.exp(np.clip(x - t1 + 0.6, 0, 99) / ((dur - t1 + 0.6) / 4.75)), 0); ev = olaylar(lam, dur, 701); u = (ev - t1) / (dur - t1); pan = np.clip(0.55 * (1 - u) + q.normal(0, 0.25 + 0.5 * u.clip(0)), -1, 1); G = 0.16 * q.lognormal(-0.25, 0.55, ev.size) * db(ara(ev, [(t1 - 1, -5), (t1 + 1.5, -3), (dur - 2.5, -6.5), (dur, -8.0)])); y = doyur(yagdir(s.n, ba, ev, G, pan, 702) * 4.0, .6, 1.5); s.olc('evvel'); s.kuru.a += y; s.g['oda'].a += y * 0.45; s.olc('dolu')
    karalama(s, t1 - 0.3, dur, 14, 1.0, lambda x: 3 + 9 * np.clip((x - t1) / (dur - t1), 0, 1), lambda x: db(ara(x, [(t1 - 0.3, -10), (t1 + 2, -13), (dur - 1.5, -12.5), (dur, -11)])) * 0.8, 710)
    s.olc('karalama')
    # oda titreşir: duvarların ve sıraların pes gümbürtüsü
    z = db(ara(t, [(0, -90), (t1, -60), (t1 + 2, -40), (dur - 2, -24), (dur, -16.5)])) * (t < dur + .05); s.kuru.a += np.stack([sekilli(s.n, [(18, -14), (32, 0), (55, 0), (95, -5), (200, -15), (600, -32), (3000, -60)], 720 + c) * 0.6 + sekilli(s.n, [(25, -3), (45, 0), (80, -6), (200, -20)], 725) * 0.8 for c in (0, 1)]) * z * (1 + 0.35 * yavas(s.n, 9, 727))
    s.olc('gumbur')
    # gıcırtılar çoğalır, sonda hepsi birden tırmanır
    for k in range(38): x = t1 + 0.8 + (dur - t1 - 1.0) * q.beta(2.6, 1.0); d = q.uniform(0.05, 0.16); G_ = T.gicirti(q.uniform(1650, 3300), d, int(q.integers(1, 1e6)), kay=q.uniform(-1, 2.5)); s.koy(G_ / np.abs(G_).max(), x, 0.050 * db(ara(x, [(t1, -6), (dur, 5)])), q.uniform(-0.9, 0.9), oda=0.6)
    for k in range(9):
        d = q.uniform(1.6, 2.6); m = int((d + .03) * 1000) + 2; tt = np.arange(m) / 1000; f0 = 740 * 2 ** (k * 0.19 + q.uniform(-.04, .04)); f = f0 * 2 ** ((tt / d) ** 2.2 * q.uniform(0.7, 1.25)) * (1 + 0.004 * np.sin(2 * np.pi * q.uniform(5, 8) * tt)); w = np.minimum(1, tt / (0.8 * d)) ** 1.6; vb = 0.3 * w + .004; G_ = ince(tel(int(d * SRO), f, vb, 2 * .22 * vb / (.2 * .45) * .28, np.full(m, .2), .22, .6, .8, .35, .1, .965, .15, .95, .10, .9, np.zeros(m), .4, .35, 760 + k)); G_ = alcak(G_, 5200, 1); s.koy(G_ / np.abs(G_).max() * np.linspace(0, 1, G_.size) ** 1.5, dur - d, 0.115, q.uniform(-0.9, 0.9), oda=0.7)
    s.olc('gicirti'); y = s.karistir(); i, j = int(dur * SR), int(don * SR); y[:, i:] = 0; g_ = -10.6 - anlik(y[:, :i]); y *= db(ara(t, [(0, 0), (t1 - 1, 0), (t1 + .8, g_ - 5.5), (dur - 2.2, g_ - 3.5), (dur, g_)])); y[:, i - 260:i] *= np.linspace(1, 0, 260)              # bıçak gibi: oda tınısı bile susar
    s2 = Sahne('taskin', 2.5); s2.yazi(['okudun'], g=0.13, tur='gok', giy=0.0, us=0.35, oda=0.30, tohum=3); h = sinif_havasi(s.n, 73, 0.25) * 0.8 * HV * pencere(s.n, s.sure, 1.1, CIK, don); return y + s2.karistir() + h, yatak_sinif('taskin', 12, 0.25, 0, 0.8)

def arpa():
    s = Sahne('arpa', 3.0); t = s.t; hava(s, 1.0, 0.0, 1.0, 1.0); q = R(800); s.ort += HV * avlu(s.n, 811, 0.45, False) * yum(3.2, 5.0, t) * np.cos(np.clip((t - s.sure) / CIK, 0, 1) * np.pi / 2)
    # yazı toza döner: ince, uzun bir kum yağmuru; sıralara düşen iri taneler
    orn = lambda x: 5200 * yum(0.02, 0.9, x) * np.exp(-np.clip(x - 1.7, 0, 99) / 0.72) + 60 * yum(0.3, 1, x) * np.exp(-np.clip(x - 2.4, 0, 99) / 1.1); y = kum(6.8, orn, lambda x: 0 * x + 1, 801); y = np.pad(y, ((0, 0), (0, s.n)))[:, :s.n]; y = np.stack([raf(c, 7000, -7) for c in y]); s.yatay(sev(y, -27.5), 1.0, oda=0.45)
    ev = olaylar(lambda x: 95 * yum(0.5, 1.4, x) * np.exp(-np.clip(x - 1.9, 0, 99) / 0.62), 6, 803); ba = [tahta_tik(1, 0.8, 820 + k, q.uniform(500, 1500), 0.02)[:4000] for k in range(16)]; y = yagdir(s.n, ba, ev, 0.010 * q.lognormal(-.4, .8, ev.size), q.uniform(-.8, .8, ev.size), 804); s.yatay(y, 1.0, oda=0.6)
    n = int(3.2 * SR); u = np.arange(n) / SR; w = np.stack([svf(renkli(n, 0.6, 830 + c), 1700 * np.exp(-u / 0.75) + 170, 0.8, 'bant') for c in (0, 1)]) * (yum(0, 0.55, u) * np.exp(-np.clip(u - 0.6, 0, 9) / 0.75)); s.koy(sev(w, -31), 0.05, 1, 0, oda=0.5)            # bütün yazının bıraktığı nefes
    # toz korosu: kum gürültüsü çok dar süzgeçlerden geçer, uzak bir ışık gibi; ilk perde duygusu (D, A, E, F#)
    N = int(6.5 * SR); e = np.zeros((2, N)); zf = yum(0.8, 2.6, np.arange(N) / SR) * (1 - yum(3.6, 6.3, np.arange(N) / SR))
    for k, (m, g) in enumerate(((62, .8), (69, 1), (74, 1), (78, .55), (81, .7), (88, .4), (93, .25))): 
        for c in (0, 1): e[c] += svf(renkli(N, 0, 840 + k * 2 + c), float(hz(m)), 95, 'bant') * g * (1 + 0.5 * yavas(N, 1.1, 860 + k))
    s.koy(sev(e * zf, -37.5), 0, 1, 0, salon=1.0)
    # temiz tahtada 1 santimlik tek çizgi: tık, incecik sürtme, bir tek küçük gıcırtı (D7: birazdan yay olacak ses)
    cizgi(s, 'arpa', 0.34, us=0.45, tak=0.95); a, b = [x - s.T0 for x in s.D['cizgi']['arpa']]; G_ = T.gicirti(float(hz(98)) * 1.003, 0.13, 870, kay=0.15, kuv=0.27); s.koy(alcak(G_ / np.abs(G_).max(), 9000, 1), (a + b) / 2 - 0.02, 0.026, -0.05, oda=0.5)
    s.yazi([y['id'] for y in s.D['yazilar'] if y['id'].startswith('arpa')], g=0.19, giy=0.0, us=0.45, tohum=4, surt=.85); return s.karistir(), yatak_sinif('arpa', 12, 0.9, 0.4)

SURF = {'tahta': 'tahta', 'cerceve': 'ahsap', 'siva': 'siva', 'denizlik': 'ahsap', 'cephe': 'siva', 'asfalt': 'siva', 'su': 'siva'}
def cizgi(s, ad, g, us=0.5, tak=1.0, tur=None, oda_=0.22, son=None):
    """Ölçekli çizginin sürtmesi: gerçek hız, geçtiği yüzeye göre tını; çerçeve ve köşede küçük çarpma."""
    v = s.D['izv']; a, b = [x - s.T0 for x in s.D['cizgi'][ad]]; b = min(b, son or b); n = s.n; m = int((b - a) * SR); tt = a + np.arange(m) / SR; Sm = np.interp(tt + s.T0, v[:, 0], v[:, S_S]); hz_ = np.gradient(np.interp(np.arange(m), np.arange(0, m, 480), Sm[::480])) * SR; w = np.hanning(961); w /= w.sum(); hz_ = np.maximum(np.convolve(np.pad(hz_, 480, 'edge'), w, 'valid'), 0); L = float(np.interp(s.T0 + a, v[:, 0], v[:, S_L])); T_ = np.arange(s.T0, s.T0 + s.boy, 0.01); P = np.stack([np.interp(T_, v[:, 0], v[:, 1 + i]) for i in range(3)]); u, p = s.bakis(P, np.minimum(T_, s.T0 + s.sure)); gd = np.interp(s.t, T_ - s.T0, (0.35 / np.maximum(u, 0.15)) ** us); pn = np.interp(s.t, T_ - s.T0, p * 0.7); yz = s.D['yuzey']; top = np.zeros(n); q = R(900 + s.no); vur = []
    for i, (s0, y_) in enumerate(yz):
        s1 = yz[i + 1][0] if i + 1 < len(yz) else 1e9; k = np.where((Sm >= s0) & (Sm < s1))[0]
        if k.size < 200: continue
        i0, i1 = k[0], k[-1] + 1; f = T.surtme(hz_[i0:i1], 0.62 + 0.18 * yavas(i1 - i0, 7, 910 + i) + 0.1 * yavas(i1 - i0, 31, 920 + i), 'siva' if SURF[y_] != 'tahta' else 'tahta', bas=i * 3.0, ref=1.1, us=0.42); x = 160; f[:x] *= np.linspace(0, 1, x); f[-x:] *= np.linspace(1, 0, x); h2 = T.suz(SURF[y_], L)[1]; z = evris(yuksek(f, 220, 2), h2)[:f.size] * 0.085; j = int(a * SR) + i0; top[j:j + z.size] += z[:n - j]
        if i0 > 0: vur.append((a + i0 / SR, y_))
    d = np.zeros(n + 9000); h1 = T.suz('tahta', L)[0]
    for t_, G, yv in [(a, tak, None)] + [(x, 0.75 * tak, y_) for x, y_ in vur if y_ in ('cerceve', 'siva', 'denizlik')] + [(b, 0.30 * tak, None)]:
        z = evris(T.darbe(0.00034), T.ir_izgara('ahsap' if yv in ('cerceve', 'denizlik') else 'tahta')[int(q.integers(0, 18))][2]) if True else 0; z = evris(z, h1) * G; j = int(t_ * SR); d[j:j + z.size] += z[:d.size - j]
    x = (top + d[:n]) * g; l, r = panla(pn); s.kuru.a += np.stack([x * gd * l, x * gd * r]); s.g['oda'].a += np.stack([x, x]) * oda_ * 0.9; return a, b

# ==== YAY SESİ DOĞAR ============================================================================
def az():
    s = Sahne('az', 5.0); hava(s, 0.9, 0.3); a, b = cizgi(s, 'az', 0.30, us=0.4); s.yazi(['az', 'az2'], g=0.19, giy=0.0, us=0.4, surt=.8)
    # Gıcırtı -> yay. Telin 3/8 düğümüne dokunan parmak kalkar: 8. harmonik (D7) D4'e çöker, çizgi uzadıkça A4'e kayar.
    S = s.sure + 1.6; n = int(S * 1000) + 2; t = np.arange(n) / 1000; c = CALGI['keman']; Lm = b - a; kal = yum(a + 0.05 * Lm, a + 0.98 * Lm, t); m = 62 + 7 * kal; m = m + 0.11 * np.sin(2 * np.pi * 5.4 * t) * yum(b + 0.1, b + 1.1, t) + 0.04 * np.interp(t, np.arange(0, S + 1, .4), R(1).uniform(-1, 1, int((S + 1) / .4) + 1)[:np.arange(0, S + 1, .4).size]); cik = s.sure - 0.35
    vb = 0.34 * ara(t, [(0, 0), (a, 0), (a + 0.10, .55), (a + 0.6 * Lm, .75), (b, 0.95), (b + 0.8, .72), (cik, .42), (cik + 1.0, .20), (cik + 1.45, 0)]); be = ara(t, [(a, .066), (a + .32 * Lm, .070), (a + .75 * Lm, .115), (S, .122)]); k = ara(t, [(a, .10), (a + .30 * Lm, .13), (a + .62 * Lm, .27), (S, .28)]); dk = 1 - yum(a + .28 * Lm, a + .55 * Lm, t); E = np.zeros(n); E[int((a + .56 * Lm) * 1000)] = 0.13
    y = ince(tel(int(S * SRO), hz(m), vb, fmaks(c, vb + .004, be) * k * (vb > 1e-4), be, c['Z'], c['Z'] * 2.6, .8, .35, .12, c['gk'], c['ak'], c['gp'], c['ap'], .93, dk, .25, .20, 5, E)); tt = np.arange(y.size) / SR
    # gövde: önce tahtanın kendisi çınlar, sonra keman gövdesine döner
    from orkestra import _govde
    A = evris(y, T.tahta_ir(-1.2, 1.5, 4))[:y.size]; B = evris(y, _govde('keman', 0))[:y.size]; w = yum(a + .35 * Lm, b + .3, tt); A *= B[int(b * SR):].std() / (A[int(b * SR):].std() + 1e-9) * 0.9; x = A * (1 - w) + B * w; x = x * db(ara(tt, [(0, 5), (a + .5 * Lm, 2), (b, 0)])); x = sev(x, -24.5)
    s.koy(x, 0, 1.0, -0.12, oda=0.42, salon=0.16)
    # yatak: aynı tel, çok yumuşak, nefes alarak; A4 ve altında uzak bir D
    Y = 12.0; z = solo('keman', [Nota(0, 4.7, 69, .30, 'yum', atak=1.2), Nota(4.7, 4.8, 69, .26, 'yum', atak=1.4), Nota(9.5, 5.2, 69, .32, 'yum', atak=1.3)], Y + 2.8, 91, 1, -0.12, vibd=.7, nefes=[(0, .5), (2.4, 1), (4.7, .45), (7, 1), (9.5, .4), (12, 1), (14.8, .6)]) + 0.55 * solo('viyola', [Nota(0, 7.2, 62, .22, 'yum', atak=2), Nota(7.2, 7.6, 62, .22, 'yum', atak=2)], Y + 2.8, 92, 1, .15, vibd=.5)
    z = oda_karis(oda_karis(z, 'sinif', .45), 'salon', .22); return s.karistir(), dongule(sev(z, -40), Y, 2.6) + yatak_sinif('az', Y, 0.8, 0.25, 0.9)
def esitle(y, nt, hedef):
    """Nota düzeylerini hedefe (dB) çeker: keman gövdesi her perdede başka güçte tınlar, iyi oyuncu bunu yayıyla kapatır."""
    x, g = [0.0], []; z = yuksek(y, 180, 2)
    for N, h in zip(nt, hedef): a, b = int((N.t + min(.14, N.d * .3)) * SR), int((N.t + min(N.d, 1.6) * .92) * SR); g.append(h - 10 * np.log10((z[:, a:b] ** 2).mean() + 1e-12))
    P = [(0, g[0])] + [q for i, N in enumerate(nt[1:], 1) for q in ((N.t - .02, g[i - 1]), (N.t + .10, g[i]))]; e = np.interp(np.arange(y.shape[1]) / SR, *zip(*P)); return y * db(e)
def uz():
    s = Sahne('uz', 5.5); hava(s, 1.0, 0.35); a, b = cizgi(s, 'uz', 0.26, us=0.35); v = s.D['izv']; T_S = lambda q: float(np.interp(q, v[:, S_S], v[:, 0])) - s.T0; kosele = T_S(3.75); cer = T_S(s.D['yuzey'][1][0]); kos = T_S(10.05); den = T_S(s.D['yuzey'][3][0]); S = s.sure + 2.6; son = s.sure
    # tek yay yükselir: A4 -> C5 -> D5 -> E5 -> A5; her dönemeçte bir çalgı katılır; denizlikte güneş: re majör
    ez = [Nota(max(0.02, a - .35), kosele - a + .35, 69, (.42, .5), 'yum', atak=.4), Nota(kosele, (cer + kosele) / 2 - kosele, 72, .52, 'leg', .16), Nota((cer + kosele) / 2, cer - (cer + kosele) / 2, 74, .56, 'leg', .14), Nota(cer, kos - cer, 76, (.58, .64), 'leg', .15), Nota(kos, den - kos, 78, (.64, .70), 'leg', .15), Nota(den, son + .4 - den, 81, (.72, .30), 'leg', .30)]
    y = solo('keman', ez, S, 95, 1.15, -.10, vibd=1.15); q = kesim('keman', [Nota(cer, kos - cer, 69, (.2, .4), 'yum'), Nota(kos, den - kos, 69, (.4, .55), 'leg'), Nota(den, son + .6 - den, 74, (.62, .25), 'leg', .2)], S, 5, 96, .75, YER['keman2']); q += kesim('viyola', [Nota(kosele + .2, cer - kosele - .2, 62, (.15, .35), 'yum', atak=1), Nota(cer, kos - cer, 60, (.35, .45), 'leg'), Nota(kos, den - kos, 64, (.45, .55), 'leg'), Nota(den, son + .6 - den, 66, (.60, .25), 'leg')], S, 4, 97, .8); q += kesim('cello', [Nota(cer - .1, kos - cer + .1, 53, (.2, .45), 'yum', atak=.9), Nota(kos, den - kos, 57, (.45, .6), 'leg'), Nota(den, son + .7 - den, 50, (.70, .28), 'det')], S, 4, 98, .9); q += kesim('bas', [Nota(den - .05, son + .8 - den, 38, (.6, .25), 'yum', atak=.35)], S, 2, 99, .8)
    s.olc('ortam+cizgi'); y = sev(esitle(y, ez, (-7.5, -6.2, -4.9, -3.4, -1.8, 0)), -20.5); s.yatay(np.pad(y, ((0, 0), (0, max(0, s.n - y.shape[1]))))[:, :s.n], 1, oda=.30, salon=.30); s.olc('solo'); q = sev(q, -22.5) * db(ara(np.arange(q.shape[1]) / SR, [(0, 0), (den + .8, 0), (son + .5, -5), (son + 2.5, -9)])); s.yatay(np.pad(q, ((0, 0), (0, max(0, s.n - q.shape[1]))))[:, :s.n], 1, oda=.12, salon=.55); s.olc('kesimler'); s.yazi(['uz', 'uz2'], g=0.18, tur='siva', giy=0.0, us=0.35, surt=.8)
    n = s.n; s.kuru.a += ruzgar(n, .16 * yum(den - .8, den + .6, s.t) * (1 + .3 * yavas(n, .5, 5)), 981) * .012 * np.cos(np.clip((s.t - s.sure) / CIK, 0, 1) * np.pi / 2)        # pencereden giren hava
    Y = 14.0; L = Y + 3; z = kesim('keman', [Nota(0, 6, 74, .22, 'yum', atak=2), Nota(6, 6, 74, .2, 'yum', atak=2), Nota(11.5, 5.4, 74, .22, 'yum', atak=2)], L, 5, 981, .7, YER['keman2']) + kesim('viyola', [Nota(0, 8, 66, .2, 'yum', atak=2.4), Nota(8, 9, 69, .2, 'yum', atak=2.4)], L, 4, 982, .8) + kesim('cello', [Nota(0, 8.5, 57, .22, 'yum', atak=2), Nota(8.5, 8.5, 57, .2, 'yum', atak=2)], L, 4, 983, .8) + kesim('bas', [Nota(0, L, 38, .22, 'yum', atak=2)], L, 2, 984, .7) + solo('keman', [Nota(3, 5, 81, .15, 'yum', atak=2), Nota(10, 5, 78, .15, 'yum', atak=2)], L, 985, .5, -.1)
    return s.karistir(), dongule(sev(oda_karis(z, 'salon', .8), -39.5), Y, 3.0) + yatak_sinif('uz', Y, 1.0, 0.5, 1.0) + ruzgar(int(Y * SR), .15 * (1 + .3 * yavas(int(Y * SR), .4, 6, True)), 986) * .010 * 0

# ==== DERE TEPE DÜZ GİTTİ: 7/8, sekiz ölçü, bas her ölçüde bir basamak çıkar =======================
AKOR = [(38, [62, 69, 74, 77]), (40, [64, 67, 72, 76]), (41, [65, 69, 72, 77]), (43, [67, 70, 74, 79]), (45, [69, 74, 77, 81]), (46, [70, 74, 77, 82]), (48, [72, 76, 79, 84]), (49, [73, 76, 81, 85])]     # Dm C/E F Gm Dm/A Bb C A/C#  -> D
def dere():
    s = Sahne('dere', 6.0); D = s.D; v = D['izv']; a, b = [x - s.T0 for x in D['cizgi']['dere']]; q = R(1000); t = s.t; S = s.sure + 3.5
    NB = 16 if AR else 8; w = np.interp(np.linspace(0, 7, NB), np.arange(8), [1.18, 1.10, 1.03, .97, .92, .88, .88, 1.04]); B = a + np.concatenate([[0], np.cumsum(w / w.sum())]) * (b - a); bir = lambda i, e: B[i] + (B[i + 1] - B[i]) * e / 7; gi = lambda i: i * 7 / (NB - 1) if AR else i; guc = lambda i: .42 + .075 * gi(i)
    ost, vla, vc, cb, ust, kt, pr = [], [], [], [], [], [], []
    for i, (bas, ak) in enumerate(AKOR * (NB // 8)):
        for e, k in enumerate((0, 1, 2, 1, 3, 2, 1)): vurgu = e in (0, 2, 4); ost.append(Nota(bir(i, e), bir(i, e + 1 if e < 6 else 7) - bir(i, e), ak[k], guc(i) + (.30 if vurgu else -.17), 'spi')); vla.append(Nota(bir(i, e), bir(i, e + 1 if e < 6 else 7) - bir(i, e), ak[0] - 12 + (0 if e not in (4,) else 7), guc(i) + (.26 if vurgu else -.20), 'spi'))
        for e, d, o in ((0, 2, 0), (2, 2, 0), (4, 3, 12)): vc.append(Nota(bir(i, e), (bir(i, min(7, e + d)) - bir(i, e)) * .52, bas + o, guc(i) + .25, 'det', atak=.022)); 
        for e in (0, 4): cb.append(Nota(bir(i, e), (bir(i, min(7, e + 3)) - bir(i, e)) * .62, bas, guc(i) + .28, 'det', atak=.028))
    ez = [(1, 0, 76), (2, 0, 77), (2, 4, 79), (3, 0, 79), (3, 4, 82), (4, 0, 81), (4, 4, 77), (5, 0, 82), (5, 4, 81), (6, 0, 84), (6, 4, 88), (7, 0, 85), (7, 4, 88)]
    if AR: ez = [(i, e, m - 12) for i, e, m in ez] + [(8, 0, 74)] + [(i + 8, e, m) for i, e, m in ez]
    for k, (i, e, m) in enumerate(ez): t0 = bir(i, e); t1 = bir(*ez[k + 1][:2]) if k + 1 < len(ez) else B[NB]; ust.append(Nota(t0, t1 - t0, m, .45 + .04 * k * 13 / len(ez), 'yum' if k == 0 else 'leg', .06, atak=.5))
    var = b; ust.append(Nota(var, 3.4, 86, (.95, .12), 'leg', .05)); ost.append(Nota(var, 3.2, 81, (.8, .1), 'det')); vla.append(Nota(var, 3.4, 69, (.8, .12), 'det')); vc.append(Nota(var, 3.6, 50, (.95, .15), 'det')); cb.append(Nota(var, 3.6, 38, (1.0, .15), 'det'))
    y = kesim('keman', ost, S, 6, 1010, .95) + kesim('viyola', vla, S, 5, 1020, .95) + kesim('cello', vc, S, 5, 1030, 1.15) + kesim('bas', cb, S, 3, 1040, 1.0) + kesim('keman', ust, S, 7, 1050, .72, (-.55, .1)); y = np.pad(y, ((0, 0), (0, max(0, s.n - y.shape[1]))))[:, :s.n]; s.yatay(sev(y, -14.5) * db(ara(t, [(0, 0), (var + .4, 0), (s.sure, -7), (s.sure + 3, -10)])), 1.0, salon=.30); s.olc('yaylilar')
    # atlayıştan önceki soluk: yaylılar geriye doğru kabarır
    r = kesim('viyola', [Nota(0, 1.0, 62, (.1, .6), 'tre'), Nota(0, 1.0, 57, (.1, .6), 'tre')], 1.05, 5, 1060); r = r * np.linspace(0, 1, r.shape[1]) ** 2.2; s.koy(sev(r, -25), max(0, a - 1.0), 1, 0, salon=.5)
    # vurmalı tebeşir: bütün vurmalılar sınıftan (tahta paneli, sıra kapağı, tebeşir)
    ir = T.ir_izgara(); h1 = T.suz('tahta', .055)[0]
    for i in range(NB):
        for e in range(7):
            x = bir(i, e); vr = e in (0, 2, 4); z = evris(evris(T.darbe(q.uniform(.00022, .0004)), ir[int(q.integers(0, 18))][2]), h1)[:7000]; s.koy(z, x + q.normal(0, .002), (.95 if e == 0 else .74 if vr else .26) * (.72 + .055 * gi(i)), .35 * (-1) ** e * .7, acik=.45)
            if i >= NB * 3 // 8: z = evris(evris(T.darbe(.0002), ir[int(q.integers(0, 18))][2]), h1)[:3500]; s.koy(z, x + (bir(i, 1) - bir(i, 0)) / 2, .14 + .018 * gi(i), q.uniform(-.6, .6), acik=.4)
        for e, g, f in ((0, 1.0, 62), (4, .72, 70)) + (((2, .45, 78),) if i >= NB // 2 else ()): s.koy(panel_davul(1, f, .42, 1070 + i * 3 + e, .35), bir(i, e), .60 * g * (.65 + .05 * gi(i)), 0, acik=.25, salon=.12)
        for e in (2, 5): s.koy(tahta_tik(1, .5, 1090 + i, 290, .07), bir(i, e), .26 * (.8 + .05 * gi(i)), .4, acik=.4)
    s.koy(panel_davul(1, 48, .95, 1099, .25), var, .52, 0, acik=.2, salon=.25)
    s.olc('vurmali')
    # tarihler yola düşer: her ölçümde bir damga
    for o in D.get('olcum', []):
        x = o['T'] - s.T0
        if not AR and a + .3 < x < b - .1: s.koy(evris(evris(T.darbe(.0005), ir[4][2]), h1)[:9000], x, .30, .2, acik=.6); s.koy(cubuk_vur(86 if x < 4 else 93, 1, .5, 1110, .6), x, .030, .2, acik=.5, salon=.4)
    cizgi(s, 'dere', .055, us=.12, tur='siva', oda_=0.0)
    s.olc('tarih+cizgi')
    # rüzgar ve hız: kameranın kendi hızından
    kam = v[:, S_K]; i0, i1 = [int(np.searchsorted(v[:, 0], s.T0 + x)) for x in (0, s.sure)]; hv = np.linalg.norm(np.gradient(kam[i0:i1], axis=0), axis=1) * 200; hv = np.convolve(np.pad(hv, 20, 'edge'), np.ones(41) / 41, 'valid'); si = np.interp(t, np.arange(hv.size) / 200, np.clip(hv, 0, 160) / 130) ** .7; r = ruzgar(s.n, si * (t < s.sure + .5), 1120); s.kuru.a += sev(r, -29.5) if np.abs(r).max() > 0 else 0
    lamba_yan(s)
    for x, u, h, p, gc in lambalar(s): z = gecis_vin(u, max(8, h), min(1.1, 16 * u / max(8, h) + .22), int(x * 1000) % 9999); s.koy(z / (np.abs(z).max() + 1e-9), x - z.size / SR / 2, .085 * gc * min(1.3, (h / 45) ** .5), p, acik=.35)
    s.olc('ruzgar+lamba')
    # gündüzden geceye: çıkışta kuşlar, sonda cırcır ve su
    s.ort += HV * (avlu(s.n, 1130, 1.6, False) * (yum(.3, 1.2, t) * (1 - yum(2.6, 4.2, t))) * db(6) + sinif_havasi(s.n, 1131, .9) * np.sin(np.clip(t, 0, 1) * np.pi / 2) * (1 - yum(.9, 2.0, t))); s.ort += HV * gece_kiyi(s.n, 1140, False) * yum(var - 1.2, var + 1.2, t) * np.cos(np.clip((t - s.sure) / CIK, 0, 1) * np.pi / 2)
    if AR:   # ماء وادي الأبيض وطيور النخيل
        su_ = sipirti(s.n, 1151, .9, False); s.ort += (sev(su_, -30) if np.abs(su_).max() > 0 else 0) * yum(13.6, 16.0, t) * (1 - yum(19.8, 22.4, t)); s.ort += HV * avlu(s.n, 1152, 1.4, False) * yum(11.8, 13.4, t) * (1 - yum(19, 21.5, t)) * db(4)
    s.olc('ortam'); s.koy(vapur(2.7, 146.83, 3), zam('dere', 'vapur', 24.4 if AR else 9.35), .020, .35, su=.8); s.koy(marti(7, 5, 900), zam('dere', 'marti', 22.6 if AR else 10.75), .0075, -.55, su=.7)
    s.olc('vapur+marti'); dr_ = ['dere', 'dere2', 'dere3'] + (['belde'] if AR else []); s.yazi(dr_, g=.12, tur='gok', giy=0, oda=0, surt=.8, gonder={'su': .30}, sabit=(1.4, 0.0), tohum=2); gok_cin(s, dr_); s.olc('yazi')
    return s.karistir(), yatak_kiyi()
def lambalar(s):
    """Sokak lambalarının (sokak/kurulum.js) yanından geçiş anları: (t, en yakın uzaklık, hız, yatay yer)"""
    v = s.D['izv']; i0, i1 = [int(np.searchsorted(v[:, 0], s.T0 + x)) for x in (1.2, 8.6)]; K = v[i0:i1, S_K]; tt = v[i0:i1, 0] - s.T0; o = []
    for P in s.D.get('lamba') or []: 
        d = np.linalg.norm(K - np.array(P[:3]), axis=1); j = int(np.argmin(d))
        if 4 < j < len(K) - 5: h = np.linalg.norm(K[j + 4] - K[j - 4]) * 200 / 8; k = max(0, j - 6); _, pn = s.bakis(P[:3], np.array([s.T0 + tt[k]])); o.append((float(tt[j]), float(max(2.0, d[j])), float(h), float(np.clip(np.sign(pn[0]) * .8, -.8, .8)), P[3]))
    return o
def lamba_yan(s):
    """Hava karardıkça lambalar sırayla yanar: çıt, titreme, vızıltı; dalga sokaktan aşağı kaçar."""
    d = s.D.get('lambaDalga'); q = R(1180)
    for i, P in enumerate(s.D.get('lamba') or []):
        if not d or P[3] < 1: continue
        x = d['t0'] + d['sure'] * (d['x0'] - P[0]) / d['yol']
        if not 0 < x < s.sure: continue
        u, pn = s.bakis(P[:3], np.array([s.T0 + x])); g = .16 * (12 / max(12, u[0])) ** .55
        for t, a in ((0, 1.0), (q.uniform(.03, .06), .5), (q.uniform(.09, .15), .35)): s.koy(kipler_([1900 * q.uniform(.9, 1.1), 4300 * q.uniform(.9, 1.1)], .012), x + t, g * a * .5, float(pn[0]) * .7, acik=.7)
        n = int(.45 * SR); w = np.arange(n) / SR; z = sum(np.sin(2 * np.pi * 100 * k * w + k) * a for k, a in ((2, 1), (4, .6), (6, .5), (8, .3), (12, .2))) * np.exp(-w / .16) * (1 - np.exp(-w / .004)); s.koy(z, x, g * .10, float(pn[0]) * .7, acik=.5)
def gece_kiyi(n, tohum, dongu=True): 
    y = sipirti(n, tohum, .55, dongu); y = sev(y, -36) if np.abs(y).max() > 0 else y; u = [(20, -14), (45, -2), (90, 0), (200, -5), (450, -13), (1000, -24), (2500, -36), (8000, -52)]; return y + np.stack([sekilli(n, u, tohum + 3 + c) for c in (0, 1)]) * db(-50) * (1 + .4 * yavas(n, .3, tohum + 5, True))
def gok_cin(s, idler, g=.010, perde=(74, 81, 86, 88, 93)):
    """Göğe yazarken her birkaç vuruşta çok hafif, akortlu bir çınlama: gece tahtası."""
    q = R(1300 + s.no); 
    for i in idler:
        for k, w in enumerate(s.D['yazi'][i]['vurus']):
            if k % 3 == 0: s.koy(cubuk_vur(perde[int(q.integers(0, len(perde)))], 1, .8, int(q.integers(1, 1e5)), .3), w['t'][0] - s.T0, g * q.uniform(.5, 1), q.uniform(-.5, .5), su=.8, salon=.5)
def yatak_kiyi(Y=16.0):
    L = Y + 3.2; z = kesim('keman', [Nota(0, 7, 81, .16, 'yum', atak=2.4), Nota(7, 6, 81, .14, 'yum', atak=2.4), Nota(12.6, 6.5, 81, .16, 'yum', atak=2.4)], L, 5, 1201, .55) + kesim('viyola', [Nota(1, 8, 69, .18, 'yum', atak=2.4), Nota(9, 10, 69, .18, 'yum', atak=2.4)], L, 4, 1202, .7) + kesim('cello', [Nota(0, 9.5, 50, .2, 'yum', atak=2.4), Nota(9.5, 9.6, 50, .2, 'yum', atak=2.4)], L, 3, 1203, .8) + kesim('bas', [Nota(0, L, 38, .2, 'yum', atak=2)], L, 2, 1204, .6); return dongule(sev(oda_karis(z, 'salon', .9), -42.5), Y, 3.0) + HV * gece_kiyi(int(Y * SR), 1210, True)

# ==== KARŞI KIYI: su üstünde geniş akor; kesik çizginin her parçası bir kanun teli ===============
def karsi():
    s = Sahne('karsi', 6.0); D = s.D; t = s.t; a, b = [x - s.T0 for x in D['cizgi']['karsi']]; S = s.sure + 3.4; q = R(1400); k2, k3 = a + .9, a + 2.7
    y = kesim('keman', [Nota(.1, k2 - .1, 81, (.18, .34), 'yum', atak=.9), Nota(k2, k3 - k2, 88, (.40, .58), 'leg', .12), Nota(k3, S - .6 - k3, 88, (.66, .14), 'leg')], S, 6, 1401, .58) + kesim('keman', [Nota(k2 - .3, k3 - k2 + .3, 84, (.2, .5), 'yum', atak=.6), Nota(k3, S - .6 - k3, 81, (.66, .15), 'leg', .12)], S, 6, 1402, .85, YER['keman2'])
    y += kesim('viyola', [Nota(.1, k2 - .1, 69, (.2, .36), 'yum', atak=.9), Nota(k2, k3 - k2, 77, (.4, .56), 'leg', .12), Nota(k3, S - .6 - k3, 74, (.68, .16), 'leg', .12)], S, 5, 1403, .95) + kesim('cello', [Nota(.1, k2 - .1, 50, (.2, .4), 'yum', atak=.9), Nota(k2, k3 - k2, 57, (.42, .6), 'det', atak=.12), Nota(k3, S - .5 - k3, 53, (.76, .18), 'det', atak=.12)], S, 5, 1404, 1.05) + kesim('bas', [Nota(.1, k3 - .1, 38, (.2, .55), 'yum', atak=1.2), Nota(k3, S - .4 - k3, 34, (.8, .2), 'det', atak=.14)], S, 3, 1405, .95)
    y = np.pad(y, ((0, 0), (0, max(0, s.n - y.shape[1]))))[:, :s.n]; s.yatay(sev(y, -18.5) * db(ara(t, [(0, 0), (b + .3, 0), (s.sure, -6), (s.sure + 3, -9)])), 1.0, salon=.85); s.olc('yaylilar')
    # kesikler: re minör beşli dizide kıvrılarak yükselen kanun; uzaklaştıkça incelir
    pent = [62, 65, 67, 69, 72]; kz = [x - s.T0 for x in D['kesik']]; bs = 0
    for i, x in enumerate(kz):
        d = (0, 2, 1, 3)[i % 4] + (i // 4) * 2; m = pent[d % 5] + 12 * (d // 5); u = i / len(kz); s.koy(kanun(m, 1.9, 1, 1420 + i, t60=1.5, parlak=.55 - .25 * u), x, .050 * (1 - .40 * u) * q.uniform(.85, 1.1), -.35 + .7 * u, su=.5, salon=.6)
        z = evris(evris(T.darbe(.0003), T.ir_izgara()[i % 18][2]), T.suz('tahta', .042)[0])[:7000]; s.koy(alcak(z, 5200 - 3000 * u, 1), x, .085 * (1 - .75 * u), .1, su=.35)
    s.olc('kanun+kesik'); s.ort += HV * gece_kiyi(s.n, 1440, False) * np.sin(np.clip(t / GIR, 0, 1) * np.pi / 2) * db(ara(t, [(0, 0), (1.2, 0), (5, -9), (20, -9)])) * np.cos(np.clip((t - s.sure) / CIK, 0, 1) * np.pi / 2); s.ort += sev(ruzgar(s.n, .30 * yum(1.2, 4.2, t) * (1 + .25 * yavas(s.n, .7, 9)), 1450), -36) * np.cos(np.clip((t - s.sure) / CIK, 0, 1) * np.pi / 2)
    s.yazi(['karsi', 'karsi2'], g=.12, tur='gok', giy=0, oda=0, surt=.8, gonder={'su': .30}, sabit=(1.4, 0.0), tohum=3); gok_cin(s, ['karsi', 'karsi2']); s.olc('su+yazi'); return s.karistir(), yatak_deniz()
def yatak_deniz(Y=16.0):
    L = Y + 3.2; z = kesim('keman', [Nota(0, 8, 88, .15, 'yum', atak=2.4), Nota(8, 11, 88, .15, 'yum', atak=2.4)], L, 5, 1461, .6) + kesim('viyola', [Nota(0, 7, 74, .18, 'yum', atak=2.4), Nota(7, 6, 74, .16, 'yum', atak=2.4), Nota(12.6, 6.5, 74, .18, 'yum', atak=2.4)], L, 4, 1462, .7) + kesim('cello', [Nota(0, 9.5, 53, .2, 'yum', atak=2.4), Nota(9.5, 9.6, 53, .2, 'yum', atak=2.4)], L, 4, 1463, .8) + kesim('bas', [Nota(0, L, 34, .2, 'yum', atak=2)], L, 2, 1464, .6)
    n = int(Y * SR); return dongule(sev(oda_karis(z, 'salon', 1.0), -42), Y, 3.0) + HV * gece_kiyi(n, 1470, True) * db(-9) + ruzgar(n, .28 * (1 + .25 * yavas(n, .5, 9, True)), 1471) * db(-36)

# ==== KANON =====================================================================================
def ezgi_koy(liste, an, f0, hizk, son_f, oktav, g, dur=.88, tek=None, bag=False):
    """Ezgiyi hizk kat hızla f0 biriminden son_f'e kadar üst üste ekler. an(f): birim -> sn. tek: tekrar başına çağrı"""
    L = 16 / hizk; f = f0
    while f < son_f - 1e-6:
        for (e, d, m) in EZGI:
            a, b = f + e / hizk, f + (e + d) / hizk
            if a >= son_f - 1e-6: break
            x0, x1 = float(an(a)), float(an(b)); D = x1 - x0; gg = g(a) if callable(g) else g; vurgu = 1.0 if e in (0, 4, 8) else .86; liste.append(Nota(x0, D * (dur if D > .16 else 1), m + oktav, min(1, gg * vurgu), 'leg' if bag and e not in (0, 4, 8) else ('det' if D > .16 else 'spi'), atak=min(.05, D * .3)))
        f += L
_BA = {}
def cin_banka(m, t60=.30, sert=.55): 
    k = (m, t60)
    if k not in _BA: _BA[k] = [cubuk_vur(m, 1, t60, 1500 + i, sert) for i in range(2)]
    return _BA[k]
def ezgi_cin(s, an, f0, hizk, son_f, oktav, g, pan, t60=.22, tohum=1, gon=.5, olas=1.0, sap=.0):
    """Aynı ezgi, akortlu tebeşir tıklarıyla (hızlı sesler)."""
    q = R(tohum); L = 16 / hizk; f = f0; ol = {}
    while f < son_f - 1e-6:
        for (e, d, m) in EZGI:
            a = f + e / hizk
            if a < son_f - 1e-6 and q.random() < olas: ol.setdefault(m + oktav, []).append((float(an(a)) + q.normal(0, sap), (g(a) if callable(g) else g) * (1 if e in (0, 4, 8) else .75) * q.uniform(.7, 1.1), np.clip(pan + q.normal(0, .35), -1, 1)))
        f += L
    y = np.zeros((2, s.n))
    for m, o in ol.items(): o = np.array(o); y += yagdir(s.n, cin_banka(m, t60), o[:, 0], o[:, 1], o[:, 2], tohum + m)
    s.kuru.a += y; s.g['salon'].a += y * gon; return y
def kendi():
    s = Sahne('kendi', 6.0); t = s.t; z_ = lambda k, v: zam('kendi', k, v); KD_ = s.D.get('kendi', {}); can = KD_['can2']['kop'][0] - s.T0 if KD_.get('can2') else z_('canli', 7.2); iki = z_('ikinci', can); S = s.sure + 3.2; son = s.sure - .10; F = 32; bas = .35; u = (son - bas) / F; an = lambda f: bas + np.asarray(f) * u; q = R(1600)
    V1, V2, V3 = [], [], []; ezgi_koy(V1, an, 0, 1, F, 0, lambda f: float(np.interp(f % 16, [0, 2, 4, 6, 8, 10, 13, 14], [.40, .56, .62, .48, .54, .72, .60, .50])), .97, bag=True); V1[-1].d += 1.3; V1[-1].g = (.5, .08); n2 = max(1, round((son - iki) / (8 * u))); ezgi_koy(V2, an, F - 8 * n2, 2, F, 12, .46, .95, bag=True); V2[-1].d += 1.1; V2[-1].g = (.45, .05); ezgi_koy(V3, an, F - 4, 4, F, 24, .42, 1); V3[-1].d += .8; V3[-1].g = (.4, .05); V3[-1].art = 'det'
    y1 = sev(solo('keman', V1, S, 1601, 1, -.18, 0, vibd=1.1), -21.5); y2 = sev(solo('keman', V2, S, 1602, 1, .22, 1, vibd=1.0, parlak=.15), -23.5); y3 = sev(solo('keman', V3, S, 1603, 1, .45, 2, parlak=.3), -25.5)
    for y, g in ((y1, .55), (y2, .7), (y3, .9)): s.koy(y, 0, 1, 0, salon=g)
    s.olc('ezgi')
    ezgi_cin(s, an, F - 8 * n2, 2, F, 24, .050, .3, .5, 1611, .9); ezgi_cin(s, an, F - 4, 4, F, 36, .050, .5, .4, 1612, .9)
    p = kesim('cello', [Nota(0, bas + 16 * u, 50, (.16, .30), 'yum', atak=1.6), Nota(bas + 16 * u, 8 * u, 46, (.3, .36), 'det', atak=.3), Nota(bas + 24 * u, 6 * u, 48, (.36, .44), 'det', atak=.3), Nota(bas + 30 * u, 2 * u + 2.4, 50, (.42, .10), 'det', atak=.2)], S, 4, 1604, 1) + kesim('viyola', [Nota(.8, 7.2 * u, 57, (.10, .24), 'yum', atak=1.6), Nota(bas + 8 * u, 8 * u, 57, .25, 'yum', atak=.8), Nota(bas + 16 * u, 8 * u, 58, (.26, .32), 'yum', atak=.7), Nota(bas + 24 * u, 6 * u, 60, (.32, .4), 'yum', atak=.5), Nota(bas + 30 * u, 2 * u + 2.2, 62, (.38, .08), 'yum', atak=.3)], S, 4, 1605, .8) + kesim('bas', [Nota(.2, 15.6 * u, 38, (.14, .26), 'yum', atak=2), Nota(bas + 16 * u, 8 * u, 34, .32, 'yum', atak=.5), Nota(bas + 24 * u, 6 * u, 36, .36, 'yum', atak=.4), Nota(bas + 30 * u, 2 * u + 2.4, 38, (.4, .1), 'yum', atak=.3)], S, 2, 1606, .8); s.olc('cin'); s.koy(sev(p, -27.5), 0, 1, 0, salon=.7); s.olc('esli')
    s.yazi(['kendi'], g=.11, tur='gok', giy=0, oda=0, surt=.8, gonder={'su': .3}, sabit=(1.4, 0.0), tohum=4)
    s.olc('yazi')
    # tebeşir bir tebeşir çizer (suru/cizim.js'in kendi vuruşları): önce ağzın elipsi, sonra dış çizgi, sonra 34 tarama; burnumuzun dibinde, el işi
    h1, h2 = T.suz('gok', .036); ir = T.ir_izgara('gok'); KD_ = s.D.get('kendi', {})
    def cizik(x0, x1, g, pn, hiz=1.5, tik=1.0, bas=0.0, bic=.5): m = max(200, int((x1 - x0) * SR)); w = np.sin(np.pi * (np.arange(m) + .5) / m) ** bic; f = T.surtme(hiz * w * (1 + .22 * np.sin(np.arange(m) / SR * 2 * np.pi * 11)), w * .9, 'tahta', bas=bas); z = np.tanh(evris(yuksek(f, 220, 2), h2)[:m] * .085 / .24) * .24; s.koy(z, x0, g, pn, su=.22, salon=.08); s.koy(evris(evris(T.darbe(.0003), ir[int(q.integers(0, 18))][2]), h1)[:11000], x0, g * .62 * tik, pn, su=.3, salon=.12)
    for i, v in enumerate(KD_.get('dis2', [])): cizik(v['t'][0] - s.T0, v['t'][-1] - s.T0, .30, -.12, 1.4, 1, i * 4.0, .35)
    for i, (x0, x1, _) in enumerate(KD_.get('tara2', [])): cizik(x0 - s.T0, max(x1 - s.T0, x0 - s.T0 + .010), .20 if i < 21 else .15, -.25 + .5 * (i % 21) / 21, 1.7, .75, i * .9)
    # ikinci tebeşirin çizgisi: tek nefes, pürüzsüz; ardından 24 turluk sarmal, dönüşler sıklaştıkça perdeye dönen bir vızıltı
    for v in KD_.get('dis3', []): cizik(v['t'][0] - s.T0, v['t'][-1] - s.T0, .20, .30, 2.4, .8, 9.0, .3)
    if KD_.get('sarmal'):
        x0, x1, tur = KD_['sarmal']; x0 -= s.T0; x1 -= s.T0; k = np.arange(1, int(tur) * 2) / 2; ev = x0 + (x1 - x0) * (k / tur) ** (1 / 1.35); ba = [np.pad(cubuk_vur(98 + (i % 3) * 0, 1, .06, 1660 + i, .7)[:3000], (0, 0)) for i in range(4)]; y = yagdir(s.n, ba, ev, .055 * (.6 + .6 * k / tur), np.full(ev.size, .32), 1665); s.kuru.a += y; s.g['salon'].a += y * .5; cizik(x0, x1, .14, .32, 3.0, 0, 2.0, .3)
    s.olc('cizim')
    # canlanma: gövde kıpırdar, kabuk çatlar, çizgiden kopar; toz ve küçük bir ışıltı
    for kn, on in (('can2', 0), ('can3', 1)):
        C = KD_.get(kn)
        if not C: continue
        kp = C['kipir'][0] - s.T0; kop = C['kop'][0] - s.T0
        for j in range(7 - 2 * on): s.koy(kipler_([q.uniform(2600, 5200) * (1 + .5 * on), q.uniform(6000, 9500)], .004), kp + (kop - kp) * (j / (7 - 2 * on)) ** .7, .030 * (1 + .2 * j), .1 + .25 * on, su=.3, salon=.2)
        s.koy(evris(evris(T.darbe(.0003), ir[7 + on][2]), h1)[:9000], kop, .16, .1 + .25 * on, su=.5, salon=.3); s.koy(kum(1.0, lambda x: 1100 * np.exp(-x / .16), lambda x: 0 * x + 1, 1630 + on), kop, .010, 0, su=.5)
    for i, m in enumerate((74, 81, 86, 93, 98)): s.koy(cubuk_vur(m, 1, 1.2, 1620 + i, .35), can + .055 * i, .055 * (.9 ** i), .1 + .08 * i, salon=1.0, su=.5)
    s.ort += HV * (gece_kiyi(s.n, 1640, False) * db(-11) + ruzgar(s.n, .26 * (1 + .25 * yavas(s.n, .6, 9)), 1641) * db(-37)) * pencere(s.n, s.sure); s.olc('cizim+ortam'); return s.karistir(), yatak_kendi()
def yatak_kendi(Y=16.0):
    L = Y + 3.2; z = kesim('cello', [Nota(0, 9.5, 50, .18, 'yum', atak=2.4), Nota(9.5, 9.6, 50, .18, 'yum', atak=2.4)], L, 4, 1651, .9) + kesim('viyola', [Nota(1, 8, 57, .16, 'yum', atak=2.4), Nota(9, 10, 57, .16, 'yum', atak=2.4)], L, 4, 1652, .7) + kesim('bas', [Nota(0, L, 38, .18, 'yum', atak=2)], L, 2, 1653, .7) + solo('keman', [Nota(2.2, 1.1, 62, .20, 'yum'), Nota(3.3, 1.1, 65, .20, 'leg'), Nota(4.4, 3.2, 69, (.24, .05), 'leg'), Nota(10.2, 1.1, 72, .20, 'yum'), Nota(11.3, 1.1, 69, .2, 'leg'), Nota(12.4, 3.2, 67, (.22, .05), 'leg')], L, 1654, .55, -.15); y = dongule(sev(oda_karis(z, 'salon', 1.1), -41.5), Y, 3.0); n = y.shape[1]; q = R(1655)
    for k in range(9): x = q.uniform(0, Y); c = np.pad(cubuk_vur([86, 93, 98, 89, 81][k % 5], .006 * q.uniform(.5, 1), 1.2, 1656 + k, .3), (0, n))[:n]; y += np.stack([np.roll(evris(c, oda('salon')[i])[:n] * 1.2 + c * .6, int(x * SR)) for i in (0, 1)])
    return y + HV * gece_kiyi(n, 1660, True) * db(-11) + ruzgar(n, .26 * (1 + .25 * yavas(n, .5, 9, True)), 1661) * db(-37)

F1 = 36.708                                            # re1: bütün seslerin birleştiği temel
def kismi(n): return 69 + 12 * np.log2(F1 * n / 440)
def suru():
    from scipy.interpolate import PchipInterpolator as Pc
    s = Sahne('suru', 5.0); t = s.t; q = R(1700); N = s.D['suru'].get('nesne') or [1.55, 2.5, 3.4, 4.2, 4.9, 5.5]; B = sorted(set(s.D['suru'].get('bilinmez') or [7, 7.8, 8.5, 9.2, 9.9])); dor = zam('suru', 'doruk', 12.5)
    # kanonun nabzı çizimlerin doğduğu anlara kilitli: aralıklar kısaldıkça ezgi kendiliğinden hızlanır
    tf = [.10] + N[:6] + B[:5] + [dor]; ff = [0, 6, 10, 14, 18, 22, 26] + [36, 42, 48, 54, 60][:min(5, len(B))] + [86]; an = Pc(ff, tf); SON = 86; S = s.sure + 1.0
    art = lambda f: .40 + .55 * (f / SON) ** 1.1; k1, k2, k3, k4 = [], [], [], []
    ezgi_koy(k1, an, 6, 1, SON, 0, art, .9); ezgi_koy(k2, an, 6, 2, 54, 12, lambda f: .34 + .4 * f / SON, .9); ezgi_koy(k3, an, 22, .5, SON, -12, art, .92); ezgi_koy(k4, an, 22, .25, SON, -24, lambda f: .55 + .45 * f / SON, .95)
    for (e, d, m) in ((0, 2, 62), (2, 2, 69), (4, 2, 67)): k1.append(Nota(float(an(e)), float(an(e + d) - an(e)), m, .34, 'det'))              # kendi'den gelen soluk
    f = 54
    while f < SON - 1: 
        for (e, d, m) in EZGI:
            if f + e < SON - .5: k2.append(Nota(float(an(f + e)), float(an(min(SON, f + e + d)) - an(f + e)), m + 12, .62 + .3 * (f + e - 54) / 32, 'tre'))
        f += 16
    y = kesim('viyola', k1, S, 5, 1701, 1.0) + kesim('keman', k1, S, 4, 1706, .75, (-.7, -.3)) + kesim('keman', k2, S, 6, 1702, .85, YER['keman2']) + kesim('cello', k3, S, 5, 1703, 1.2) + kesim('bas', k4, S, 3, 1704, 1.35) + kesim('cello', k4, S, 3, 1705, .9)
    # tanımadığımız çizimler: re'nin doğal armonikleri; 7, 11, 13, 17... bizim dizimizde olmayan perdeler
    for i, (x, ks) in enumerate(zip(B, ((7, 14), (11, 22), (13, 26), (17, 19), (21, 23, 29)))):
        for j, k in enumerate(ks): y += kesim('keman' if k > 9 else 'viyola', [Nota(x - .1, dor - 1.25 - x + .1, kismi(k), (.10, .45 + .06 * i), 'yum', atak=1.0), Nota(dor - 1.25, 1.25, kismi(k), (.5, .85), 'leg')], S, 2, 1720 + i * 5 + j, .62, (-.8 + .35 * i, -.5 + .35 * i))
    # hepsi tek sese akar: son 1,3 saniyede bütün sesler re1'in armoniklerine kayar (24 ayrı perde, tek bir ses duyulur)
    for k in range(2, 25):
        cal = 'bas' if k < 3 else 'cello' if k < 7 else 'viyola' if k < 10 else 'keman'; g0 = kismi(k) + q.uniform(-3.5, 3.5); x = dor - 1.9 + q.uniform(-.25, .25); y += kesim(cal, [Nota(x, dor - 1.30 - x, g0, (.12, .4), 'yum', atak=.4), Nota(dor - 1.30, 1.30, kismi(k), (.45, 1.0), 'leg', 1.15), Nota(dor, 1.1 + 1.3 * np.exp(-((np.log2(k / 8)) / 1.1) ** 2), kismi(k), (1.0, .04), 'det', vib=.2)], S, 1 if k > 12 else 2, 1740 + k, .60 / (1 + max(0, k - 10) * .055), None if k > 1 else None, vibd=.4)
    y = np.pad(y, ((0, 0), (0, max(0, s.n - y.shape[1]))))[:, :s.n]; y *= db(ara(t, [(0, 0), (float(an(6)), -4.0), (float(an(36)), -2.0), (float(an(70)), 0), (dor - .02, 1.5), (dor + .1, 2.0), (30, 2)])); G = db(-9.6 - anlik(y)); s.yatay(y * G, 1.0, salon=.40)
    s.olc('yaylilar')
    # hızlı sesler akortlu tebeşir tıkları: x4, x8, x16, x32 -> parıltı, sonra toz
    ezgi_cin(s, an, 10, 4, SON, 24, lambda f: .085 + .11 * f / SON, -.35, .26, 1751, .45); ezgi_cin(s, an, 18, 8, SON, 36, lambda f: .060 + .085 * f / SON, .35, .20, 1752, .5, sap=.002); ezgi_cin(s, an, 26, 16, SON, 43, lambda f: .034 + .060 * f / SON, 0, .14, 1753, .6, .8, .004); 
    ev = olaylar(lambda x: np.where(x < dor, 30 * np.exp(np.clip(x - N[0], 0, 99) / ((dor - N[0]) / 4.6)), 0) * (x > N[0]), dor, 1755); ba = [evris(evris(T.darbe(q.uniform(.0002, .0004)), h), T.suz('tahta', .036)[0])[:5000] for _, _, h in T.ir_izgara()]; ba = [b_ * np.concatenate([np.ones(max(0, b_.size - 600)), np.linspace(1, 0, min(600, b_.size))]) for b_ in ba]; y = yagdir(s.n, ba, ev, .075 * q.lognormal(-.3, .5, ev.size) * db(ara(ev, [(N[0], 0), (dor, -9)])), np.clip(q.normal(0, .6, ev.size), -1, 1), 1756); s.kuru.a += y; s.g['salon'].a += y * .25
    s.olc('cin+tik')
    # tahta paneli: çizimler doğdukça vurur, sıklaşır, sonda titreme
    f = 6.0
    while f < SON - .2: gg = .16 + .34 * (f / SON) ** 1.2; s.koy(doyur(panel_davul(1, 55 + (f % 8 > 3) * 9, .5, int(f * 7) + 1760, .4) * 1.5, .2, .5), float(an(f)), gg * .95 * (1 if f % 4 == 2 or f < 26 else .62), 0, salon=.18); f += 4 if f < 36 else 2 if f < 60 else 1 if f < 78 else .5
    s.olc('davul')
    # 2, 4, 8, 16 ... : her katlanmada iki kat tık, bir basamak yukarı; aralık kısala kısala tek bir ana sığar, sonra hepsi havalanır
    ka = s.D['suru'].get('kat') or [1.03 - .93 * .775 ** g for g in range(14)]; kl = s.D['suru'].get('kalkis') or 1.1
    for g_, x in enumerate(ka):
        ns_ = min(2 ** (g_ + 1), 420); son_ = ka[g_ + 1] if g_ + 1 < len(ka) else kl; ev = np.sort(x + (son_ - x) * q.random(ns_) ** 1.3) if g_ > 2 else x + np.arange(ns_) * min(.045, (son_ - x) / ns_ * .9); m = [74, 77, 81, 84, 86, 89, 93, 96, 98, 101, 105, 108, 110, 113][min(g_, 13)]; y = yagdir(s.n, cin_banka(m, .30 / (1 + .10 * g_), .6), ev, .105 / ns_ ** .36 * q.uniform(.6, 1.1, ns_), np.clip(q.normal(0, .12 + .06 * g_, ns_), -1, 1), 1757 + g_); s.kuru.a += y; s.g['salon'].a += y * .45
        s.koy(evris(evris(T.darbe(.0003), T.ir_izgara('gok')[g_][2]), T.suz('gok', .036)[0])[:9000], x, .15 * .93 ** g_, (-1) ** g_ * .05 * g_, salon=.2)
    m = int(1.5 * SR); u = np.arange(m) / m; s.koy(np.stack([svf(renkli(m, .4, 1758 + c), 500 + 3800 * np.sin(np.pi * u ** .6), .9, 'bant') for c in (0, 1)]) * np.sin(np.pi * u ** .62) ** 2, kl - .06, .055, 0, salon=.4)       # binlercesi birden havalanır
    s.olc('katlanma')
    # çizimlerin kendi izleri: yelken, saat, uçak, roket
    if len(N) >= 6:
        for i, x in enumerate(N): m = int(.95 * SR); w = np.sin(np.pi * np.linspace(0, 1, m) ** .7) ** .8; z = evris(yuksek(T.surtme(3.2 * w, w, 'tahta', bas=i * 3.3), 220, 2), T.suz('gok', .036)[1])[:m] * .085; s.koy(z, x, .13, (-.5, -.2, .2, .45, -.3, .6)[i], salon=.4)
        for k in range(6): s.koy(saat_tik(k % 2), N[3] + .16 * k, .055 * .9 ** k, .5, salon=.5)
        z = gecis_vin(30, 120, 1.9, 1770, 74); s.koy(z / np.abs(z).max(), N[4] + .05, .10, -.1, salon=.3); m = int(2.6 * SR); u = np.arange(m) / m; s.koy(np.stack([sekilli(m, [(25, -6), (50, 0), (110, -1), (260, -7), (700, -16), (2500, -28), (9000, -42)], 1771 + c) for c in (0, 1)]) * (u ** 1.4 * (1 - u) ** .5 * 1.7) * (1 + .25 * yavas(m, 23, 1773)), N[5], .095, .3)
    m = int(1.5 * SR); u = np.arange(m) / m; s.koy(np.stack([svf(renkli(m, .5, 1774 + c), 300 + 5200 * u ** 2.2, 1.0, 'bant') for c in (0, 1)]) * u ** 2.4 * np.clip((1 - u) / .03, 0, 1), B[0] - .25, .16, 0, salon=.4)          # tanıdıklar sökülüp emilir
    s.olc('izler'); fz = 2 * np.pi * F1 * t; z = (np.sin(fz) + .8 * np.sin(2 * fz + .4) + .25 * np.sin(3 * fz)); s.koy(z * db(ara(t, [(0, -90), (B[0], -40), (dor - 2, -22), (dor, -14.5), (dor + .9, -21), (dor + 2.4, -44), (dor + 3, -90)])), 0, 1)
    s.olc('pes')
    # DORUK
    s.koy(doyur(panel_davul(1, 41, 1.5, 1780, .3) * 1.6, .25, .55), dor, .60, 0, salon=.35); s.koy(doyur(panel_davul(1, 66, .6, 1781, .8) * 1.6, .25, .5), dor, .42, 0, salon=.4); n = int(2.4 * SR); u = np.arange(n) / SR; s.koy(np.stack([sekilli(n, [(150, -14), (600, -5), (2000, 0), (6000, -3), (12000, -10), (20000, -22)], 1782 + c) for c in (0, 1)]) * np.exp(-u / .34) * np.minimum(1, u / .002), dor, .085, 0, salon=.5); s.koy(kum(3.0, lambda x: 2600 * np.exp(-x / .7), lambda x: 0 * x + 1, 1784), dor + .05, .010, 0, salon=.4)
    s.olc('doruk')
    # "Tekillik." altında tek uzun ses: titremesiz bir re, bin sesten geriye kalan
    tek = np.pad(solo('keman', [Nota(dor + .15, s.n / SR - dor - .3, 74, .34, 'yum', vib=.12, atak=1.1)], s.n / SR, 1790, 1, 0, 0, vibd=.12, gur=.10), ((0, 0), (0, 9)))[:, :s.n]; s.yatay(sev(tek, -27.5) * np.cos(np.clip((t - s.sure) / 4.0, 0, 1) * np.pi / 2), 1.0, salon=.55, uzay=.35)
    s.yazi(['tekillik'] + (['faraz'] if AR else []), g=.17, surt=.75, tur='gok', giy=0, oda=0, gonder={'salon': .35, 'uzay': .15}, sabit=(1.2, 0.0), tohum=6); s.ort += HV * (gece_kiyi(s.n, 1795, False) * db(-13)) * pencere(s.n, s.sure) * (1 - .8 * yum(4, 8, t)); s.olc('tek+yazi'); return s.karistir(), yatak_tek()
def yatak_tek(Y=14.0):
    L = Y + 3.2; z = solo('keman', [Nota(0, L, 74, .26, 'yum', vib=.1, atak=2)], L, 1796, 1, 0, 0, vibd=.1, gur=.10, nefes=[(0, .8), (4, 1), (8, .7), (12, 1), (L, .8)]) + .35 * solo('viyola', [Nota(0, L, 62, .2, 'yum', vib=.1, atak=2)], L, 1797, 1, .1, 1, vibd=.1); n = int(Y * SR); hv = np.stack([sekilli(n, [(25, -12), (70, 0), (160, -4), (400, -14), (1200, -27), (4000, -42)], 1798 + c) for c in (0, 1)]) * db(-55); return hv + dongule(sev(oda_karis(oda_karis(z, 'salon', .6), 'uzay', .4), -40.5), Y, 3.0)

# ==== UZAY ======================================================================================
def derin(n, dongu=False, g=1.0, tohum=1):
    """Uzayın pes tabanı: re1 + la1 vuruları ve çok koyu gürültü; hoparlörde 73/110 Hz ile de duyulur."""
    Y = n / SR; t = np.arange(n) / SR; k = (lambda f: round(f * Y) / Y) if dongu else (lambda f: f); y = np.zeros((2, n))
    for f, a, w in ((F1, 1.0, .11), (F1 * 1.0035, .7, .07), (F1 * 1.5, .5, .13), (F1 * 2, .42, .09), (F1 * 2.004, .3, .12), (F1 * 3, .16, .10), (F1 * 4, .07, .08)):
        for c in (0, 1): m = 1 + .45 * yavas(n, w * 1.6, tohum + int(f * 7) + c, dongu); y[c] += a * m * np.sin(2 * np.pi * k(f) * t + (0 if f < 80 else c * 1.3) + f)
    e = [(16, -10), (28, 0), (60, -2), (110, -9), (220, -20), (500, -36), (1500, -56)]; return (y * .30 + np.stack([sekilli(n, e, tohum + 40 + c) for c in (0, 1)]) * .30) * g
def toz_isilti(sure, oran, tohum, taban=74, dongu=False, genis=.95):
    """Dönen toz: seyrek, incecik akortlu tanecikler; galaksinin dönüşüyle birlikte iki kulak arasında gezer."""
    q = R(tohum); ev = olaylar(oran, sure, tohum); pr = [0, 7, 12, 15, 19, 24, 27, 31, 36, 39]; n = int(round(sure * SR)); y = np.zeros((2, n)); pi_ = q.integers(0, len(pr), ev.size); pan = np.sin(2 * np.pi * (ev * .055 + q.random(ev.size) * .35)) * genis; g = q.lognormal(-.6, .7, ev.size)
    for k, d in enumerate(pr): j = pi_ == k; y += yagdir(n, cin_banka(taban + d, .9, .25), ev[j], g[j] * .9 ** k, pan[j], tohum + k) if j.any() else 0
    return y
def delik():
    s = Sahne('delik', 5.0); t = s.t; so = s.D['uzay'].get('otesi'); q = R(1900); yut = (so[0]['T'] - s.T0 if so else 8.9) - .22; S = yut + .4; n = int(S * SR); tt = np.arange(n) / SR; M = np.zeros((2, n))
    # tek ses batar: re, dört oktav boyunca ağır ağır aşağı kayar; tebeşirler toza döner
    for cal, m0, m1, g, sd in (('keman', 74, 57, .34, 1901), ('keman', 74, 62, .26, 1902), ('viyola', 62, 50, .3, 1903), ('cello', 62, 38, .36, 1904), ('bas', 50, 26, .4, 1905)): z = kesim(cal, [Nota(.02, 1.0, m0, g, 'yum', atak=.5), Nota(1.0, 5.2, m1, (g, g * .75), 'leg', 4.6)], S, 3, sd, .8, vibd=.3); M += z[:, :n]
    M = sev(M, -27) * (1 - yum(4.4, 7.4, tt)); H = oda('uzay'); W = np.stack([evris(M[c], H[c])[:n] for c in (0, 1)]) * .55; M = M * .7 + W
    y = toz_isilti(S, lambda x: 85 * np.exp(-x / 1.5) + 11 * yum(1.5, 4.5, x), 1910, 74); W = np.stack([evris(y[c], H[c])[:n] for c in (0, 1)]); M += sev(y * .8 + W * 1.3, -31.5); y = kum(S, lambda x: 1900 * np.exp(-x / 1.3) * yum(-.02, .22, x) + 60 * yum(0, .5, x), lambda x: 0 * x + 1, 1911); M += sev(y, -34); M += derin(n, False, 1, 1920) * db(-25) * yum(.5, 5.5, tt)
    # kara delik: ses çekilir. Önce her şey içeri doğru kabarır (ters yankı), sonra pesleşip kesilir
    ka = H[:, :int(4.2 * SR)][:, ::-1]; dk = np.zeros((2, int(.05 * SR))); ak = sum(np.sin(2 * np.pi * F1 * k * np.arange(int(.35 * SR)) / SR) / k ** .8 for k in (2, 3, 4, 6, 8, 12, 16)) * np.hanning(int(.35 * SR)); e = np.stack([evris(ak + .8 * renkli(ak.size, 1, 1930) * np.hanning(ak.size), ka[c]) for c in (0, 1)]); e *= np.linspace(0, 1, e.shape[1]) ** 1.2; e = np.stack([yuksek(c, 85, 2) for c in e]); e = sev(e, -22.5); j = n - int(.4 * SR) - e.shape[1]; M[:, max(0, j):max(0, j) + e.shape[1]] += e[:, max(0, -j):][:, :n - max(0, j)]
    c0 = yut - 2.3; hz_ = 1 - .72 * yum(c0 + .6, yut, tt) ** 1.4; yer_ = np.cumsum(hz_) / SR; M = np.stack([np.interp(yer_, tt, M[c]) for c in (0, 1)]); fc = np.exp(ara(tt, [(0, np.log(16000)), (c0, np.log(14000)), (yut - .5, np.log(1500)), (yut, np.log(90))])); M = svf(M, fc, .8); M *= 1 - yum(yut - .07, yut, tt); s.kuru.a[:, :n] += M
    s.koy(panel_davul(1, 27, 1.6, 1940, 0) , yut + .02, .42, 0)                                   # olay ufku: duyulmaktan çok hissedilen tek vuruş
    s.kuru.a += derin(s.n, False, 1, 1950) * db(-28) * yum(yut + .2, yut + 1.6, t) * np.cos(np.clip((t - s.sure) / CIK, 0, 1) * np.pi / 2)
    if so: s2 = Sahne('delik', 5.0); s2.yazi(so, g=.40, tur='gok', giy=0, oda=0, sabit=(1.0, -.42), tohum=7, gonder={'uzay': .05}); z = s2.karistir(False); s.kuru.a += np.stack([alcak(c, 1900, 4) for c in z])     # boşlukta yazı: yalnız elden kemiğe gelen ses
    return s.karistir(), yatak_delik('delik')
def yatak_delik(ad, Y=16.0, g=-33, isil=2.6):
    n = int(Y * SR); y = derin(n, True, 1, 1960 + len(ad)) * db(g); H = oda('uzay'); z = toz_isilti(Y, lambda x: 0 * x + isil, 1970 + len(ad), 81); N = n + H.shape[1]; w = np.stack([evris(z[c], H[c]) for c in (0, 1)]); o = np.zeros((2, n)); 
    for i in range(0, w.shape[1], n): p = w[:, i:i + n]; o[:, :p.shape[1]] += p
    return y + sev(o * 1.3 + z * .5, -45)
def masal():
    s = Sahne('masal', 5.0); t = s.t; U = s.D['uzay']; q = R(2000); s.kuru.a += derin(s.n, False, 1, 2001) * db(-29) * pencere(s.n, s.sure); z = toz_isilti(s.boy, lambda x: 0 * x + 2.6, 2002, 81); s.kuru.a += z * .004 * pencere(s.n, s.sure)[None]; s.g['uzay'].a += z * .012 * pencere(s.n, s.sure)[None]
    kon = dict(tur='tahta', giy=0, oda=0, tohum=8, gonder={'uzay': .13, 'salon': .10})
    for k, g in (('baslik', .19), ('takim', .12), ('alt', .12)):
        if U.get(k): s.yazi(U[k], g=g, sabit=(.9, -.25), surt=.8, **kon)
    # 189 çetele: her çizgi gerçek bir tık + kısa sürtme; her beşinci (çapraz) ezginin bir sonraki notası. Sayıldıkça hızlanan müzik kutusu
    C = U.get('cetele') or []; ir = T.ir_izgara(); h1, h2 = T.suz('tahta', .026); ez = [m for (_, _, m) in EZGI]; no = -1; ku = -1
    for i, c in enumerate(C):
        x = c['T0'] - s.T0; pn = np.clip((c['x'] + 1.0) * .9, -.8, .8); cap = c['i'] % 5 == 4; z = evris(evris(T.darbe(q.uniform(.00022, .00036)), ir[(i * 5) % 18][2]), h1)[:8000]; yog = 1 / (1 + (i / 95) ** 1.2) ** .5; s.koy(z, x, (.30 if cap else .19 if c['i'] % 5 == 0 else .15) * q.uniform(.85, 1.1) * yog, pn, salon=.12, uzay=.10)
        d = max(.012, c['T1'] - c['T0']); m = int(d * SR); w = np.sin(np.pi * np.arange(m) / m) ** .5; f = evris(yuksek(T.surtme(1.6 * w, w * .9, 'tahta', bas=(i * .37) % 20), 220, 2), h2)[:m] * .085; s.koy(f, x + .002, .15 * yog, pn, salon=.10)
        if c['kume'] != ku: ku = c['kume']; no = -1
        if cap: no += 1; s.koy(cubuk_vur(ez[no % 13] + 24, 1, .85, 2010 + i, .45), x, .060 * (.75 + .25 * yog), pn, salon=.55, uzay=.30); s.koy(cubuk_vur(ez[no % 13] + 12, 1, .7, 2300 + i, .2), x, .022, pn, salon=.5)
    return s.karistir(), yatak_delik('masal', 16.0, -34, 1.8)
def donus():
    s = Sahne('donus', 3.0); t = s.t; U = s.D['uzay']; z0, z1 = zam('donus', 'cokus', [2.6, 5.0]); nk = z1 - .12; q = R(2100); n = s.n
    y = derin(n, False, 1, 2101) * db(-29) * np.sin(np.clip(t / GIR, 0, 1) * np.pi / 2); H = oda('uzay'); w = toz_isilti(s.boy, lambda x: np.where(x < nk, 3 + 60 * yum(1.5, nk, x) ** 2, 0), 2102, 74); y += w * .010 + np.stack([evris(w[c], H[c])[:n] for c in (0, 1)]) * .010
    # bütün uzay geri sarar: orkestranın doruk akoru tersinden kabarır ve tek noktada (tebeşir ucunda) söner
    L = 4.6; m = int(L * SR); a = np.arange(m) / SR; ak = sum((np.sin(2 * np.pi * F1 * k * a * (1 + .0008 * np.sin(k)) + k) * np.exp(-a / (1.5 / k ** .35))) / k ** .75 for k in range(1, 25)); c = np.stack([ak + .30 * sekilli(m, [(200, -12), (900, 0), (4000, -4), (12000, -16)], 2110 + e) * np.exp(-a / .5) for e in (0, 1)]); c = np.stack([evris(c[e], np.concatenate([[1.0], .8 * H[e][:int(3 * SR)]]))[:m] for e in (0, 1)]); c = c[:, ::-1] * yum(0, .6, a)[None]; c = np.stack([raf(yuksek(o_, 95, 2), 1800, 5) for o_ in c]); c = sev(c, -19.5); i0 = int(nk * SR) - m; y[:, max(0, i0):int(nk * SR)] += c[:, max(0, -i0):]
    # çökerken genişlik de kapanır: iki kulak tek noktaya
    dar = yum(z0, nk, t); o = y.mean(0); y = y * (1 - dar) + o * dar; fc = np.exp(ara(t, [(0, np.log(9000)), (z0, np.log(9000)), (nk, np.log(15000)), (99, np.log(15000))])); y = svf(y, fc, .7) * (t < nk) * np.clip((nk - t) / .006, 0, 1); s.kuru.a += y
    if U.get('donup'): s.yazi(U['donup'], g=.19, tur='tahta', giy=0, oda=0, surt=.8, sabit=(.9, -.25), tohum=9, gonder={'uzay': .13, 'salon': .10})
    ir = T.ir_izgara(); s.koy(evris(evris(T.darbe(.00032), ir[8][2]), T.suz('tahta', .02)[0])[:14000], nk + .004, .20, .05, oda=.22)                                                           # uzayın sığdığı nokta: tebeşirin tahtaya değişi
    s.ort += HV * (sinif_havasi(n, 2120, 1.0)) * np.sin(np.clip((t - nk) / .9, 0, 1) * np.pi / 2) * np.cos(np.clip((t - s.sure) / CIK, 0, 1) * np.pi / 2); s.ort += HV * avlu(n, 2121, .5, False) * yum(nk + .8, nk + 2, t) * np.cos(np.clip((t - s.sure) / CIK, 0, 1) * np.pi / 2); return s.karistir(), yatak_sinif('donus', 12, 1.0, .35)

# ==== YİNE SINIF =================================================================================
def silgi():
    s = Sahne('silgi', 3.0); hava(s, 1.0, .3); s.yazi(['silgi'], g=.42, giy=.05, us=.45, tohum=11); d = s.D['dusus']; q = R(2200)
    # son parça oluğa düşer: üç sekme (kalem.js'teki gerçek anlar ve hızlar), sonra yuvarlanıp durur
    for k, (T_, v) in enumerate(d['vur'][:4]):
        x = T_ - s.T0; g = (v / 3.3) ** .8; s.koy(tahta_tik(1, .8, 2210 + k, 610, .055), x, .30 * g, .22, oda=.24); s.koy(kipler_([5200 * q.uniform(.95, 1.05), 9100], .0035), x, .10 * g, .22, oda=.2); s.koy(cubuk_vur((86, 89, 93, 86)[k], 1, .16, 2215 + k, .4), x, .055 * g ** .5, .22, oda=.6)
    if d.get('yuvar') and d['vur']:
        x0 = d['vur'][0][0] - s.T0; f = lambda x: 9 * (1 - np.exp(-(x - x0) * 2.2)); a = .9; 
        for k in range(1, 9):
            y = k * 1.02
            if y > 8.6: break
            x = x0 - np.log(1 - y / 9) / 2.2; hiz = 9 * 2.2 * np.exp(-(x - x0) * 2.2)
            if x > (d['vur'][min(2, len(d['vur']) - 1)][0] - s.T0) + .02: s.koy(tahta_tik(1, .7, 2230 + k, 700 + 40 * k, .022), x, .030 * (hiz / 12) ** .8, .22 + .01 * k, oda=.25)
    for _ in range(7): s.koy(kipler_([q.uniform(4000, 9000)], .002), d['vur'][0][0] - s.T0 + q.gamma(2, .06), .007, .2, oda=.2)
    return s.karistir(), yatak_sinif('silgi', 14, .95, .25)
def sil():
    s = Sahne('sil', 3.0); hava(s, 1.0, .35); t = s.t; I = np.array(s.D['sil']); x = I[:, 0] - s.T0; n = s.n; a, b = x[0], x[-1]; m = int((b - a) * SR); tt = a + np.arange(m) / SR; X, Y = np.interp(tt, x, I[:, 1]), np.interp(tt, x, I[:, 2]); w = np.hanning(1441); w /= w.sum(); dz = lambda v: np.convolve(np.pad(np.gradient(v) * SR, 720, 'edge'), w, 'valid'); v = np.hypot(dz(X), dz(Y)); q = R(2300)
    p = np.minimum(1, (tt - a) / .06) * np.clip((b - tt) / .10, 0, 1) * (.8 + .2 * yavas(m, 3, 2301)); z = kece(v, p, 2302); pn = np.clip((X - .2) * .55, -.8, .8); l, r = panla(pn); st = np.stack([alcak(z * l, 4200, 1), alcak(z * r, 4200, 1)]); st = sev(st, -26.5); s.koy(st, a, 1, 0, oda=.24)
    ir = T.ir_izgara(); 
    for tk, g, f in ((a, .16, 1), (b - .02, .05, 1)): s.koy(alcak(evris(T.darbe(.0022), ir[9][2]), 900, 2), tk, g, .3, oda=.3)                     # keçenin tahtaya basışı
    d2 = np.sign(np.gradient(X)); 
    for k in np.where(np.diff(d2) != 0)[0]: s.koy(alcak(evris(T.darbe(.0018), ir[int(q.integers(0, 18))][2]), 1100, 2), a + k / SR, .035, pn[min(k, m - 1)], oda=.3)
    s.koy(tahta_tik(1, .3, 2310, 330, .06), .07, .050, .35, oda=.3); s.koy(tahta_tik(1, .35, 2311, 300, .07), 5.93, .11, .35, oda=.3); s.koy(tahta_tik(1, .5, 2312, 520, .04), 5.985, .035, .35, oda=.3)
    y = kum(5.5, lambda x: 160 * yum(.2, 1.5, x) * np.exp(-np.clip(x - 4, 0, 9) / .5), lambda x: 0 * x + 1, 2320); s.koy(sev(y, -43), a, 1, .1, oda=.4); return s.karistir(), yatak_sinif('sil', 12, 1.0, .4)
def ayet():
    # الآيتان ورسم الجامع: صوت القلم وهدوء الفصل فقط، بلا موسيقى
    s = Sahne('ayet', 3.0); hava(s, .8, .30); s.yazi(['ayet1', 'ayet1k', 'ayet2', 'ayet2k'], g=.36, giy=.0, us=.45, tohum=12); s.yazi(['cami'], g=.26, giy=.0, us=.45, tohum=13, surt=.9); return s.karistir(), yatak_sinif('ayet', 12, .8, .30)
def zil_():
    s = Sahne('zil', 3.0); t = s.t; bz, sz, isik = s.D.get('zil', .2), zam('zil', 'sure', 1.6), zam('zil', 'isik', 3.2); hv = sinif_havasi(s.n, 2401, 1.0) + avlu(s.n, 2402, .5, False); s.ort += HV * hv * np.sin(np.clip(t / GIR, 0, 1) * np.pi / 2) * (1 - yum(isik + .01, isik + .9, t))
    z = zil(sz, 2410, 2.6); z = raf(z, 5200, -5); h = oda('koridor'); w = np.stack([evris(z, h[c])[:z.size + SR] for c in (0, 1)]); z = np.stack([np.pad(z, (0, SR)) * .70, np.pad(z, (0, SR)) * .92]) + .8 * w; s.koy(sev(z, -17), bz, 1, 0, oda=.30)      # koridordan, kapının üstünden (sağ)
    s.koy(dugme(2420), isik - .055, .30, .45, oda=.30); y = s.karistir(); return y * (1 - yum(isik + 1.0, isik + 2.2, t)), np.zeros((2, 8 * SR))
ADIM_ = dict(bos=bos, soru=soru, varmis=varmis, yokmus=yokmus, taskin=taskin, arpa=arpa, az=az, uz=uz, dere=dere, karsi=karsi, kendi=kendi, suru=suru, delik=delik, masal=masal, donus=donus, silgi=silgi, sil=sil, ayet=ayet, zil=zil_)
def _temiz(x): return None if x is None else np.stack([ss_yuksek(c) for c in x])
def ss_yuksek(c): return yuksek(c, 17, 1)
ADIM = {k: (lambda f: lambda: tuple(_temiz(x) if i == 0 else x for i, x in enumerate(f())))(f) for k, f in ADIM_.items()}
