"""Odalar ve ortam sesleri: sınıf, avlu, kent, saat, rüzgar, su, martı, vapur, lamba, kum, uzay, zil, düğme."""
import numpy as np, scipy.signal as ss, scipy.fft as sf, os
from numba import njit
from dsp import *
from tebesir import kipler, tahta_ir, darbe, puruz, surtme
# ---- odalar ---------------------------------------------------------------------------------
_O = {}
def oda(ad):
    """Stereo oda yanıtı (doğrudan ses hariç, müzik bandında kazancı 1): gönderim çarpanı = yankının doğrudan sese oranı."""
    if ad in _O: return _O[ad]
    if ad == 'sinif':        # 8 x 9.4 x 3.3 m, sıva, ahşap sıralar, cam: orta frekansta ~0.8 sn
        e = ilk_yansima((8, 3.3, 9.4), (4.0, 1.6, 0.06), (4.2, 1.45, 4.3), 0.34, 3, 5, en=0.075, hava=7000); k = kuyruk([1.0, 1.0, 0.95, 0.88, 0.82, 0.78, 0.68, 0.52, 0.36, 0.24], 1.15, 21, 0.018, birles=220); n = k.shape[1]; h = np.zeros((2, n)); h[:, :e.shape[1]] += e * 0.9; h += np.sqrt((e ** 2).sum() / 2) * k * 0.95
    elif ad == 'yakin':      # tebeşirin burnunun dibi: ilk yansımalar, az kuyruk
        e = ilk_yansima((8, 3.3, 9.4), (2.4, 2.1, 0.06), (2.46, 2.11, 0.24), 0.34, 2, 6, en=0.06, hava=7000); k = kuyruk([1.0, 1.0, 0.95, 0.85, 0.8, 0.75, 0.65, 0.5, 0.35, 0.22], 1.0, 22, 0.022, birles=220); n = k.shape[1]; h = np.zeros((2, n)); h[:, :e.shape[1]] += e * 2.0; h += 0.055 * k
    elif ad == 'salon':      # orkestra: sıcak, 2.4 sn
        k = kuyruk([2.6, 2.7, 2.75, 2.6, 2.4, 2.2, 1.9, 1.45, 0.95, 0.55], 3.3, 31, 0.035, birles=140); q = R(77); n = k.shape[1]; h = k * 0.9; 
        for _ in range(26): t = q.uniform(0.012, 0.085); g = 0.11 * q.uniform(0.4, 1) * np.exp(-t / 0.05) * q.choice([-1, 1]); c = q.integers(0, 2); i = int(t * SR); h[c, i] += g; h[1 - c, i + q.integers(5, 40)] += g * 0.55
        h[:, :int(.09 * SR)] = np.stack([alcak(h[c, :int(.09 * SR)], 6500, 1) for c in (0, 1)]); h = np.pad(h, ((0, 0), (int(0.018 * SR), 0)))
    elif ad == 'uzay':       # sonsuz: 9 sn, koyu, geç açılan
        h = np.pad(kuyruk([9, 10, 10, 9.5, 8.5, 7.0, 5.2, 3.4, 2.0, 1.0], 9.5, 41, 0.35, birles=120, egri=[0, 0, 0, 0, 0, -1, -3, -6, -10, -16]), ((0, 0), (int(0.03 * SR), 0)))
    elif ad == 'acik':       # sokak: seyrek duvar yankıları, kısa puslu kuyruk
        q = R(51); n = int(1.6 * SR); h = 0.35 * np.pad(kuyruk([.9, .9, .8, .7, .65, .6, .5, .35, .2, .1], 1.2, 52, 0.05, birles=200), ((0, 0), (0, n - int(1.2 * SR)))); 
        for t, g in ((0.031, .34), (0.047, .28), (0.083, .22), (0.121, .17), (0.19, .13), (0.31, .09), (0.47, .06)):
            for c in (0, 1): i = int((t + q.uniform(-.004, .004)) * SR); y = q.standard_normal(420) * np.exp(-np.arange(420) / 90); h[c, i:i + 420] += g * alcak(y, 4200, 1) / np.sqrt((y ** 2).sum()) * q.uniform(.6, 1.1)
    elif ad == 'su':         # açık deniz: çok geç, zayıf yankı
        h = np.pad(kuyruk([3.5, 3.5, 3.4, 3.2, 3.0, 2.6, 2.0, 1.2, 0.6, 0.3], 3.6, 61, 0.22, birles=120, egri=[0, 0, 0, 0, -1, -2, -4, -7, -12, -20]), ((0, 0), (int(0.06 * SR), 0)))
    elif ad == 'koridor':    # taş koridor
        h = np.pad(kuyruk([1.9, 1.9, 1.9, 1.9, 1.85, 1.7, 1.4, 1.0, 0.6, 0.3], 2.1, 71, 0.03, birles=200), ((0, 0), (int(0.012 * SR), 0)))
    H = np.abs(sf.rfft(h, axis=1)) ** 2; f = sf.rfftfreq(h.shape[1], 1 / SR); _O[ad] = h / np.sqrt(H[:, (f > 200) & (f < 2000)].mean()); return _O[ad]      # 200-2000 Hz'te ortalama kazanç 1
# ---- yağdırma: çok sayıda küçük olayı tek geçişte toplar ------------------------------------
@njit(cache=True, fastmath=True)
def _yagdir(y, B, boy, i0, k, gl, gr):
    n = y.shape[1]
    for e in range(i0.size):
        a = i0[e]; b = B[k[e]]; m = min(boy[k[e]], n - a); l = gl[e]; r = gr[e]
        if a < 0: continue
        for j in range(m): y[0, a + j] += b[j] * l; y[1, a + j] += b[j] * r
def yagdir(n, banka, t, g, pan, tohum=1):
    """banka: [dizi, ...]; t (sn), g, pan: olay dizileri. Döner stereo."""
    L = max(b.size for b in banka); B = np.zeros((len(banka), L)); boy = np.array([b.size for b in banka]); 
    for i, b in enumerate(banka): B[i, :b.size] = b
    y = np.zeros((2, n)); l, r = panla(np.asarray(pan)); _yagdir(y, B, boy, (np.asarray(t) * SR).astype(np.int64), R(tohum).integers(0, len(banka), len(t)), np.asarray(g) * l, np.asarray(g) * r); return y
def olaylar(oran, sure, tohum):
    """Zamanla değişen Poisson süreci. oran(t dizisi) -> olay/sn"""
    q = R(tohum); t = np.arange(0, sure, 0.002); lam = np.maximum(oran(t), 0) * 0.002; k = q.poisson(lam); return np.sort(np.repeat(t, k) + q.uniform(0, 0.002, k.sum()))
# ---- sınıf ------------------------------------------------------------------------------------
def sinif_havasi(n, tohum=1, kent=1.0):
    """Boş sınıfın tınısı + pencereden sızan kent uğultusu. Dairesel (dikişsiz). Yaklaşık -52 dBFS."""
    e = [(20, -8), (40, 0), (80, -4), (160, -11), (315, -19), (630, -27), (1250, -34), (2500, -39), (5000, -43), (10000, -47), (20000, -54)]; a = sekilli(n, e, tohum); b = sekilli(n, e, tohum + 1); c = sekilli(n, e, tohum + 2); y = np.stack([0.75 * a + 0.66 * b, 0.75 * a + 0.66 * c]) * db(-53)
    u = [(20, -16), (50, -3), (90, 0), (180, -3), (350, -9), (700, -19), (1400, -32), (3000, -48), (20000, -80)]; m = 1 + 0.45 * yavas(n, 0.35, tohum + 5, True); l = sekilli(n, u, tohum + 6); r = sekilli(n, u, tohum + 7); return y + kent * db(-54.5) * m * np.stack([0.95 * l, 0.35 * l + 0.55 * r])
def saat_tik(cift, tohum=1):
    """Duvar saatinin tek adımı: kurtulma mandalı (iki çıt) + kasanın kısa tınısı."""
    q = R(200 + cift); n = int(0.09 * SR); y = np.zeros(n); f = np.array([1180, 1710, 2480, 3650, 5200]) * (1.0 if cift else 0.90)
    for t, g in ((0.0, 1.0), (0.0115 if cift else 0.0145, 0.5)): i = int(t * SR); k = kipler(f * q.normal(1, .004, 5), [.7, 1, .8, .55, .3], [.020, .016, .012, .008, .005], 0.07); d = darbe(0.00016); z = evris(k, d); m = min(n - i, z.size); y[i:i + m] += z[:m] * g
    return y / np.abs(y).max()
def serce(tohum):
    """Bir serçe cıvıltısı: hızlı kavisli frekans süpürmesi, 1-3 hece."""
    q = R(tohum); y = np.zeros(int(0.6 * SR)); x = 0.0
    for _ in range(q.integers(1, 4)):
        d = q.uniform(0.045, 0.10); n = int(d * SR); u = np.arange(n) / n; f0 = q.uniform(3300, 4600); f = f0 * (1 + q.uniform(0.10, 0.38) * np.sin(np.pi * u ** q.uniform(0.6, 1.4)) - 0.16 * u + 0.03 * np.sin(2 * np.pi * u * d * q.uniform(60, 110))); fz = 2 * np.pi * np.cumsum(f) / SR; z = (np.sin(fz) + 0.18 * np.sin(2 * fz) + 0.05 * np.sin(3 * fz)) * np.sin(np.pi * u) ** 0.7 * (1 - 0.3 * u); i = int(x * SR); y[i:i + n] += z * q.uniform(0.6, 1); x += d + q.uniform(0.03, 0.09)
        if x > 0.45: break
    return y
_pencere = lambda x: alcak(yuksek(x, 300, 1), 4300, 1)
def avlu(n, tohum=3, sik=0.5, dongu=True):
    """Pencereden gelen avlu: uzak serçeler ve seyrek tek tük sesler (sol taraf)."""
    q = R(tohum); y = np.zeros((2, n + 3 * SR)); S = n / SR; t = 0.4 * q.random()
    while True:
        t += q.exponential(1 / sik) + 0.15
        if t > S - (0.0 if dongu else 0.7): break
        for _ in range(q.integers(1, 5)):
            z = serce(int(q.integers(1, 1e6))) * q.uniform(0.25, 1); i = int(t * SR); m = min(z.size, y.shape[1] - i)
            if m > 0: l, r = panla(q.uniform(-0.95, -0.25)); y[0, i:i + m] += z[:m] * l; y[1, i:i + m] += z[:m] * r
            t += q.uniform(0.12, 0.5)
            if t > S: break
    h = oda('acik'); w = np.stack([evris(y[c], h[c])[:y.shape[1]] for c in (0, 1)]); y = _pencere(0.35 * y + 0.75 * w); 
    if dongu: y[:, :3 * SR] += y[:, n:n + 3 * SR]          # kuyruk başa sarılır
    return y[:, :n] * db(-47)
def surt_sesi(v, p, tur='tahta', L=0.08): from tebesir import suz; h1, h2 = suz(tur if tur != 'kece' else 'tahta', L); return evris(yuksek(surtme(v, p, 'siva' if tur == 'siva' else 'tahta'), 220, 2), h2)[:len(v)] * 0.085
def kece(v, p, tohum=1):
    """Silgi keçesi: koyu, yumuşak sürtme + tahtanın pes karnı. v m/s, p basınç; 48 kHz."""
    e = surtme(v, p, 'kece', bas=3.0 + tohum, ref=0.9, us=0.8); n = len(v); f = [(60, -26), (120, -12), (250, -4), (450, 0), (900, -2), (1800, -8), (3500, -17), (7000, -30), (16000, -50)]; a = evris(e, egri_fir(f))[:n]; a /= max(1e-9, a.std()); q = sekilli(n, [(300, -20), (900, -4), (2200, 0), (4500, -5), (9000, -14), (18000, -30)], 40 + tohum); m = np.maximum(p, 0) * (np.maximum(v, 0) / 0.9) ** 0.9; return 0.75 * a + 0.35 * q * m
# ---- kum / toz ---------------------------------------------------------------------------------
_KB = None
def kum_banka():
    global _KB
    if _KB is None:
        q = R(88); _KB = []
        for i in range(160): f = q.uniform(2200, 9500); k = q.uniform(0.0006, 0.0035); n = int(k * 5 * SR) + 40; t = np.arange(n) / SR; z = np.exp(-t / k) * (0.6 * np.sin(2 * np.pi * f * t + q.uniform(0, 6)) + 0.5 * q.standard_normal(n)); z[:6] *= np.linspace(0, 1, 6); _KB.append(yuksek(np.pad(z, (0, 30)), 1500, 1) * q.uniform(0.5, 1))
    return _KB
def kum(sure, oran, zarf, tohum=1, genis=0.9):
    """Yağan ince tanecikler. oran(t): tane/sn, zarf(t): kazanç"""
    q = R(tohum); t = olaylar(oran, sure, tohum); g = q.lognormal(-0.5, 0.75, t.size) * zarf(t); return yagdir(int(round(sure * SR)), kum_banka(), t, g, q.uniform(-genis, genis, t.size), tohum)
# ---- dışarısı ------------------------------------------------------------------------------------
def ruzgar(n, siddet, tohum=1):
    """Kulağın yanından geçen hava. siddet: 0..1 dizi (hızla artar): merkez frekansı ve kazanç birlikte yükselir."""
    s = np.clip(np.asarray(siddet, float), 0, 1.5); s = s if s.size == n else np.interp(np.arange(n), np.linspace(0, n, s.size), s); y = []
    for c in (0, 1):
        g = 1 + 0.35 * yavas(n, 3.1, tohum + 3 + c) + 0.25 * yavas(n, 7.7, tohum + 13 + c); x = renkli(n, 0.7, tohum + 20 + c); a = svf(x, 160 + 900 * s * g.clip(0.3), 1.1, 'bant'); b = svf(renkli(n, 0, tohum + 30 + c), 900 + 3800 * s, 0.7, 'bant'); y.append((a * 1.0 + 0.16 * b * s) * s ** 1.4 * g.clip(0.2))
    return np.stack(y)
@njit(cache=True, fastmath=True)
def _kabar(y, i0, f, g, sn, yk, pan):
    n = y.shape[1]
    for e in range(i0.size):
        fz = 0.0; m = min(int(sn[e] * 5 * 48000), n - i0[e])
        for j in range(m): t = j / 48000.0; fz += 6.283185307 * f[e] * (1 + yk[e] * t) / 48000.0; v = g[e] * np.exp(-t / sn[e]) * np.sin(fz) * min(1.0, j / 24.0); y[0, i0[e] + j] += v * (1 - pan[e]); y[1, i0[e] + j] += v * (1 + pan[e])
def sipirti(n, tohum=1, sik=0.55, dongu=True, hisirti=1.0):
    """Rıhtım taşına vuran küçük dalgalar: yumuşak, pes bir 'şlap', ardından geri çekilen su ve kabarcıklar (Minnaert: Q~60, yüzeye çıkarken tizleşir)."""
    q = R(tohum); S = n / SR; N = n + 5 * SR; y = np.zeros((2, N)); t = q.uniform(0, 1.0); I, F, G, K, Y, P = [], [], [], [], [], []
    def su(m, egri, z, g, p, i): w = sekilli(m, egri, int(q.integers(1, 1e6))) * z * g; l, r = panla(p); m = min(m, N - i); y[0, i:i + m] += w[:m] * l; y[1, i:i + m] += w[:m] * r
    while t < S - (0 if dongu else 1.5):
        g = float(np.clip(q.lognormal(-0.15, 0.28), 0.55, 1.5)); p = q.uniform(-0.6, 0.6); i = int(t * SR); m = int(q.uniform(1.0, 1.5) * SR); u = np.arange(m) / SR; a = q.uniform(0.06, 0.12)
        su(m, [(90, -20), (190, -5), (360, 0), (700, -6), (1400, -16), (3500, -31), (12000, -54)], np.sin(np.clip(u / a, 0, 1) * np.pi / 2) ** 2 * np.exp(-np.maximum(u - a, 0) / 0.20) * np.clip((m / SR - u) / 0.1, 0, 1), 0.17 * g, p, i)
        j = i + int(q.uniform(0.30, 0.55) * SR); m = int(1.5 * SR); u = np.arange(m) / m; su(m, [(150, -14), (320, -2), (650, 0), (1500, -7), (3500, -13), (8000, -20), (16000, -34)], np.sin(np.pi * u ** 0.55) ** 2, 0.052 * g * (0.4 + 0.6 * hisirti), p * 0.4, j)
        for _ in range(int(q.poisson(17 * g))): f = 10 ** q.uniform(2.56, 3.22); I.append(i + int(SR * (0.03 + q.gamma(1.8, 0.20)))); F.append(f); G.append(min(0.10, 0.034 * g * q.lognormal(0, 0.55)) * (600 / f) ** 0.4); K.append(q.uniform(7, 15) / f); Y.append(max(0, q.normal(3, 5))); P.append(np.clip(p + q.normal(0, 0.25), -0.9, 0.9))
        t += 0.55 / sik * (0.55 + q.exponential(0.75))
    if I: k = np.array(I) < N - 100; _kabar(y, np.array(I)[k], np.array(F)[k], np.array(G)[k], np.array(K)[k], np.array(Y)[k], np.array(P)[k])
    if dongu: y[:, :5 * SR] += y[:, n:n + 5 * SR]
    return y[:, :n]
def marti(tohum=1, hece=5, f0=880.0):
    """Martı: 'kyov kyov' - harmoniği bol, perdesi yükselip düşen, hafif çatlak heceler."""
    q = R(tohum); y = np.zeros(int((hece * 0.42 + 0.8) * SR)); x = 0.0
    for k in range(hece):
        d = q.uniform(0.24, 0.34) * (1.25 if k == 0 else 1); n = int(d * SR); u = np.arange(n) / n; f = f0 * (0.72 + 0.62 * np.sin(np.pi * np.clip(u * 1.12, 0, 1) ** 0.62) - 0.22 * u) * q.normal(1, 0.025); f *= 1 + 0.012 * ss.lfilter([.08], [1, -.92], q.standard_normal(n)) * 3; fz = 2 * np.pi * np.cumsum(f) / SR; z = np.zeros(n)
        for h in range(1, 9): fh = f * h; form = np.exp(-0.5 * (np.log2(fh / 1750) / 0.62) ** 2) + 0.55 * np.exp(-0.5 * (np.log2(fh / 3400) / 0.4) ** 2); z += form * np.sin(h * fz + h) / h ** 0.35
        z *= (1 + 0.22 * np.sin(fz * 0.5)) * np.minimum(1, u / 0.09) * np.clip((1 - u) / 0.28, 0, 1) ** 1.2 * (1 - 0.09 * k); i = int(x * SR); y[i:i + n] += z; x += d + q.uniform(0.07, 0.14)
    return y / np.abs(y).max()
def vapur(sure=2.6, f0=146.83, tohum=1):
    """Uzak vapur düdüğü: iki borulu buhar düdüğü; yavaş açılır, sonda perde sarkar. Uzaklık: tiz yok, karşı tepelerden yankı."""
    n = int(sure * SR); t = np.arange(n) / SR; q = R(tohum); z = yum(0, 0.32, t) * (1 - yum(sure - 0.42, sure - 0.03, t)); y = np.zeros(n)
    for f, g in ((f0, 1.0), (f0 * 1.4983, 0.62), (f0 * 2.004, 0.22)):
        pf = f * (1 - 0.030 * np.exp(-t / 0.16) - 0.045 * yum(sure - 0.45, sure, t)) * (1 + 0.0016 * yavas(n, 5, tohum + int(f))); fz = 2 * np.pi * np.cumsum(pf) / SR
        for h in range(1, 13): y += g * np.sin(h * fz + 0.7 * h) / h ** 1.05 * (0.35 + 0.65 * z ** (0.4 * h))
    y = y * z + 0.22 * z * bant(q.standard_normal(n), 250, 1500, 1); y = alcak(y, 620, 2); N = n + int(6 * SR); o = np.zeros((2, N))
    for d, g, p in ((0, 1, 0.1), (1.35, 0.30, -0.6), (2.15, 0.20, 0.7), (3.3, 0.10, -0.2)): i = int(d * SR); l, r = panla(p); v = alcak(y, 420, 1) if d else y; o[0, i:i + n] += v * g * l; o[1, i:i + n] += v * g * r
    return o / np.abs(o).max()
def gecis_vin(u, hiz, sure=0.9, tohum=1, f0=100.0):
    """Yanından geçilen direk/lamba: hava vuruşu + trafo vızıltısı, Doppler'li. u: en yakın uzaklık (m), hiz m/s. En yakın an sure/2."""
    n = int(sure * SR); t = np.arange(n) / SR - sure / 2; r = np.sqrt(u ** 2 + (hiz * t) ** 2); vr = hiz ** 2 * t / r; dop = 343 / (343 + np.clip(vr, -200, 300)); a = (u / r) ** 1.25; q = R(tohum); fz = 2 * np.pi * np.cumsum(f0 * dop) / SR; viz = sum(np.sin(k * fz + q.uniform(0, 6)) * g for k, g in ((2, 1), (4, .55), (6, .5), (8, .22), (10, .2), (14, .1))); x = renkli(n, 0.5, tohum + 2); hava = svf(x, np.clip(420 * dop ** 3 * (hiz / 25) ** 0.7, 80, 6000), 0.9, 'bant') + 0.35 * svf(renkli(n, 0, tohum + 4), np.clip(2300 * dop ** 3, 200, 12000), 0.8, 'bant'); w = np.hanning(n) ** 0.35; return (0.85 * hava * a ** 1.6 + 0.10 * viz * a) * w
# ---- sınıfın sonu ---------------------------------------------------------------------------------
def zil(sure=1.6, tohum=1, kuyruk=3.0):
    """Eski elektrikli okul zili: çelik kase (en pes kipi re5: film re'de kapanır), 15/sn çekiç, düzensiz vuruş; bobin uğultusu."""
    q = R(tohum); N = int((sure + kuyruk) * SR); f = np.array([621, 1489, 1503, 2618, 2641, 3942, 5410, 7020, 8870]) * 587.33 / 621; A = np.array([.55, 1, .85, .9, .7, .62, .45, .28, .14]); T6 = np.array([2.6, 2.1, 1.9, 1.5, 1.4, 1.0, .7, .45, .3]); y = np.zeros(N); k = kipler(f, A, T6, 2.8, 0.2); k *= 1 - np.exp(-np.arange(k.size) / 10); c = kipler([980, 1730, 2900, 4800], [1, .8, .6, .4], [.018, .012, .008, .005], .04); t = 0.0; i = 0
    vur = []
    while t < sure: vur.append((t, q.uniform(0.62, 1.0) * (0.78 if i % 2 else 1.0) * min(1, 0.45 + i * 0.2))); t += q.normal(1 / 14.4, 0.0026); i += 1
    for i, (t, g) in enumerate(vur):
        a = int(t * SR); m = min(k.size, N - a); z = np.arange(m) / SR; son = i == len(vur) - 1; y[a:a + m] += k[:m] * g * (1.0 if son else 0.62) * (np.ones(m) if son else 0.16 + 0.84 * np.exp(-z / 0.045)) * (1 if son else np.exp(-z / 0.55)); m = min(c.size, N - a); y[a:a + m] += c[:m] * g * 0.75
    t = np.arange(N) / SR; b = (np.sin(2 * np.pi * 100 * t) + .6 * np.sin(2 * np.pi * 200 * t + 1) + .5 * np.sin(2 * np.pi * 300 * t + 2) + .3 * np.sin(2 * np.pi * 500 * t)) * (t < sure) * np.minimum(1, t / 0.01) * np.clip((sure - t) / 0.01, 0, 1); y += 0.014 * b; return y / np.abs(y).max()
def dugme(tohum=1, kapat=True):
    """Eski bakalit ışık düğmesi: yay gerilir (küçük), mandal atar (sert), kasa tınlar."""
    q = R(tohum); y = np.zeros(int(0.25 * SR)); f = np.array([410, 760, 1240, 1980, 3100, 4700, 6900]); 
    for t, g, s in ((0.0, 0.16, 0.6), (0.055, 1.0, 1.0), (0.0665, 0.42, 1.1), (0.085, 0.07, 0.8)): k = kipler(f * s * q.normal(1, .01, 7), [.8, 1, .9, .7, .6, .4, .2], [.034, .026, .018, .012, .008, .005, .003], .1); z = evris(k, darbe(0.0002)); i = int(t * SR); y[i:i + z.size] += z * g
    return y / np.abs(y).max()
def tahta_tik(m_kg=0.002, sert=0.6, tohum=1, f0=520, sn=0.045):
    """Ahşap oluğa/masaya düşen küçük cisim"""
    q = R(tohum); f = np.sort(np.concatenate([f0 * np.array([1, 1.62, 2.41, 3.3]), q.uniform(f0 * 2, 7500, 22)])); a = np.concatenate([[1, .8, .6, .5], np.full(22, .38)]) * q.choice([-1, 1], 26); y = kipler(f, a / (1 + (f / 5500) ** 2), sn * (f0 / f) ** 0.55, sn * 2.2 + .02); y = evris(y, darbe(0.0002 + 0.0004 * (1 - sert))); return y / np.abs(y).max()
