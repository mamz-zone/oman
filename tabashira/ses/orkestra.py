"""Orkestra: her oyuncu ayrı bir tel (yay.tel), ayrı gövde, ayrı vibrato, küçük zaman ve perde hatası. Nota listesinden denetim dizisi kurar."""
import numpy as np
from numba import njit
from dsp import *
from yay import tel, CALGI, govde, fmaks, ince, SRO, OS
from tebesir import kipler, darbe
hz = lambda m: 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)
_G = {}
# Gövdenin ortalama yanıtı (OKT başına dB): sıcak, film kaydı gibi; 2 kHz üstü yumuşak iner
GTON = {'keman': [-40, -34, -20, -3, 0, 0, -3.5, -8.5, -19, -34], 'viyola': [-38, -28, -11, 0, 0, -2, -6, -12, -24, -40], 'cello': [-26, -10, 0, 0, -2, -5, -9.5, -16, -30, -44], 'bas': [-7, 0, 0, -2, -6, -12, -19, -28, -40, -50]}
_SEV = {}
def _govde(calgi, k):
    a = (calgi, k)
    if a not in _G:
        h = govde(CALGI[calgi]['govde'] * (1 + 0.02 * ((k * 7) % 5 - 2)), 100 + 13 * k + {'keman': 0, 'viyola': 1000, 'cello': 2000, 'bas': 3000}[calgi]); h[0] += 0.35 * np.abs(h).max()      # kipler arasında da biraz yanıt
        e = hedefe(h, np.array(GTON[calgi]) + 3.01 * np.log2(OKT / 500), 30); h = evris(h, e)[:h.size]; h[-960:] *= np.linspace(1, 0, 960)
        if calgi not in _SEV:       # orta güçte tipik notanın ağırlıklı yüksekliği 1 olsun
            _SEV[calgi] = 1.0; m = {'keman': (69, 74, 79), 'viyola': (57, 62, 67), 'cello': (45, 50, 55), 'bas': (33, 38, 41)}[calgi]; r = [np.sqrt((evris(oyuncu(calgi, [Nota(0, 1.0, x, .5)], 1.0, 5 + x), h)[SR // 3:SR] ** 2).mean()) for x in m]; _SEV[calgi] = float(np.mean(r))
        _G[a] = h / _SEV[calgi]
    return _G[a]
class Nota:
    """t, d (sn), m (midi, kesirli olabilir), g (güç 0..1 ya da (baş, son)), art: 'leg' bağlı | 'det' yay değişir | 'spi' sıçrayan | 'yum' yumuşak giriş | 'tre' titrek yay | 'flaj' flajole
    kay: önceki perdeden kayma süresi (sn). vib: vibrato derinliği çarpanı"""
    __slots__ = ('t', 'd', 'm', 'g', 'art', 'kay', 'vib', 'atak')
    def __init__(s, t, d, m, g=0.5, art='det', kay=None, vib=1.0, atak=None): s.t, s.d, s.m, s.g, s.art, s.kay, s.vib, s.atak = t, d, m, g, art, kay, vib, atak
KR = 1000
def oyuncu(calgi, notalar, sure, tohum, sapma=0.014, akort=5.0, gur=0.16, nefes=None, parlak=0.0, vibd=1.0, vhiz=None, dok=None):
    """Tek oyuncu, gövdesiz tel sesi (48 kHz). nefes: bütün parçaya güç eğrisi [(t, çarpan)]. dok: flajole dokunuşu eğrisi [(t, 0..1)]"""
    c = CALGI[calgi]; q = R(tohum); n = int(round(sure * KR)) + 2; t = np.arange(n) / KR; f = np.full(n, np.nan); v = np.zeros(n); k = np.zeros(n); be = np.full(n, 0.12); vd = np.zeros(n); E = np.zeros(n); D_ = np.full(n, 1 / 0.45); yon = q.choice([-1.0, 1.0]); det = q.normal(0, akort); son = False; V = c['v']
    for N in sorted(notalar, key=lambda a: a.t):
        ks = sapma * (0.6 if N.art in ('spi', 'tre') else 1.0); a = max(0.0, N.t + np.clip(q.normal(0, ks), -2.5 * ks, 2.5 * ks)); e_ = min(sure - 0.01, N.t + N.d + (q.normal(0, ks) if N.art != 'spi' else 0)); i, j = int(a * KR), int(e_ * KR)
        if j - i < 8: continue
        u = np.arange(j - i) / KR; L = (j - i) / KR; g0, g1 = N.g if isinstance(N.g, tuple) else (N.g, N.g); g = g0 + (g1 - g0) * u / L; m = N.m + (det + q.normal(0, 2.5)) / 100; bag = N.art == 'leg' and son
        fm = np.full(j - i, m, float); ky = N.kay if N.kay is not None else (0.045 if bag else 0.0)
        if ky > 0 and son: w = yum(0, ky, u); fm = (69 + 12 * np.log2(f[max(i - 1, 0)] / 440)) * (1 - w) + m * w
        D_[i:j] = 0; f[i:j] = hz(fm); hv = V * (0.34 + 0.90 * g) * q.normal(1, 0.05); kv = 0.215 + 0.115 * g + 0.012 * q.normal(); bt = 0.129 - 0.020 * g - 0.03 * parlak
        if not bag: yon = -yon
        if N.art == 'spi': T_ = min(L, 0.080 + 0.022 * q.random() + 6 / hz(m)); w = np.clip(u / T_, 0, 1); z = np.where(u < T_, np.sin(np.pi * w) ** 0.5, 0); v[i:j] = yon * hv * 1.2 * z; k[i:j] = np.where(u < T_, kv * 1.25 * np.sin(np.pi * w ** 0.8) ** 0.7, 0); E[i + 4] = yon * hv.mean() * 0.62; D_[min(j - 1, i + int(T_ * KR)):j] = 1 / 0.17
        elif N.art == 'tre':
            fz = np.cumsum(11.5 * q.normal(1, 0.06) * (1 + 0.15 * np.interp(u, np.arange(0, L + 1, 0.25), q.normal(0, 1, np.arange(0, L + 1, 0.25).size)))) / KR + q.random(); s_ = np.sin(np.pi * fz); v[i:j] = hv * 1.1 * np.sign(s_) * np.abs(s_) ** 0.55 * np.minimum(1, u / 0.05) * np.clip((L - u) / 0.05, 0, 1); k[i:j] = kv * (0.6 + 0.4 * np.abs(s_)); 
            for p in np.where(np.diff(np.sign(s_)) != 0)[0]: E[min(i + p + 5, n - 1)] = np.sign(s_[min(p + 5, j - i - 1)]) * hv.mean() * 0.5
        else:
            at = N.atak if N.atak is not None else (c['atak'] * (1.2 - 0.5 * g0) if N.art != 'yum' else min(0.45 * L, 0.7)); z0 = 0.5 if N.art != 'yum' and at < 0.15 else 0.14
            z = np.ones(j - i) if bag else z0 * np.minimum(1, u / 0.006) + (1 - z0) * np.minimum(1, u / at) ** (1.0 if N.art != 'yum' else 1.25); s_ = np.full(j - i, yon)
            if not bag: E[i + 5] = yon * hv[0] * z0
            if L > (4.0 if bag else 2.6):      # uzun notada her oyuncu yayını başka anda değiştirir
                x = q.uniform(1.2, 2.4)
                while x < L - 0.7: p = int(x * KR); z = z * (0.14 + 0.86 * np.clip(np.abs(u - x) / 0.05, 0, 1) ** 0.8); s_[p:] *= -1; E[i + p + 6] = s_[-1] * hv[p] * 0.5; x += q.uniform(1.6, 3.0)
                yon = s_[-1]
            v[i:j] = s_ * hv * z; k[i:j] = kv * (0.72 + 0.28 * z) * np.where(u > L - 0.04, 0.45 + 0.55 * np.clip((L - u) / 0.04, 0, 1), 1)
        be[i:j] = bt; vd[i:j] = N.vib * vibd * (0.5 + 0.6 * g) * yum(0.10, 0.42, u) * (1 if L > 0.28 else 0.2); son = True
        if j < n: f[j:] = f[j - 1]; be[j:] = be[j - 1]
    if not son: return np.zeros(int(round(sure * SR)))
    i0 = np.argmax(~np.isnan(f)); f[:i0] = f[i0]; vh = (vhiz or 5.7) * q.normal(1, 0.06); dal = lambda h, d: np.interp(t, np.arange(0, sure + 2, 1 / h), R(tohum + d).uniform(-1, 1, np.arange(0, sure + 2, 1 / h).size)); fz = 2 * np.pi * (np.cumsum(vh * (1 + 0.10 * dal(0.9, 3))) / KR + q.random()); derin = {'keman': 15, 'viyola': 14, 'cello': 13, 'bas': 7}[calgi]
    f = f * 2 ** ((derin * vd * np.sin(fz) * (1 + 0.3 * dal(1.3, 5)) + 3.2 * dal(1.7, 7)) / 1200); w = np.hanning(7); w /= w.sum(); v = np.convolve(v, w, 'same'); k = np.convolve(k, w, 'same'); w = np.hanning(25); w /= w.sum(); be = np.convolve(np.pad(be, 12, 'edge'), w, 'valid'); v = v * (1 + 0.10 * dal(0.8, 11) + 0.05 * dal(2.6, 13)); e = None        # yay hiçbir zaman dümdüz çekilmez
    if nefes is not None: e = ara(t, nefes); v = v * (0.34 + 0.66 * e); E = E * (0.34 + 0.66 * e)
    F = fmaks(c, np.abs(v) + 0.006, be) * k; F[np.abs(v) < 1e-4] = 0; dk = np.zeros(n) if dok is None else ara(t, dok)
    y = ince(tel(int(round(sure * SR)) * OS, f, v, F, be, c['Z'], c['Z'] * 2.6, .8, .35, .12, c['gk'], c['ak'], c['gp'], c['ap'], 0.93, dk, 0.375, gur, int(tohum) % 100000 + 1, E, D_)) / (V / 0.12 * 0.25)
    return y if e is None else y * np.interp(np.arange(y.size) / SR, t, 0.10 + 0.90 * e)
YER = {'keman': (-0.62, -0.18), 'keman2': (-0.38, 0.06), 'viyola': (0.04, 0.42), 'cello': (0.26, 0.66), 'bas': (0.42, 0.72)}
def kesim(calgi, notalar, sure, kisi=6, tohum=1, g=1.0, yer=None, **ek):
    """Bir yaylı kesimi: kisi oyuncu, sahnede yayılmış. Döner stereo (2, n)."""
    n = int(round(sure * SR)); y = np.zeros((2, n)); a, b = yer or YER[calgi]
    for i in range(kisi):
        x = oyuncu(calgi, notalar, sure, tohum * 101 + i * 7919 % 9973, **ek); z = evris(x, _govde(calgi, i % 4))[:n]; p = a + (b - a) * (i + 0.5) / kisi; gec = int((((i * 3) % kisi) / max(1, kisi)) * 0.007 * SR); l, r = panla(p); z = np.concatenate([np.zeros(gec), z])[:n]; y[0, :z.size] += z * l; y[1, :z.size] += z * r
    return y * g / np.sqrt(kisi)
def solo(calgi, notalar, sure, tohum=1, g=1.0, pan=0.0, gov=0, **ek): x = oyuncu(calgi, notalar, sure, tohum, **ek); return stereo(evris(x, _govde(calgi, gov))[:int(round(sure * SR))] * g, pan)

@njit(cache=True, fastmath=True)
def _cek(n, P, g, a, uy, sert, s0):
    M = 16383; b = np.zeros(M + 1); y = np.zeros(n); N = int(P) + 2; l = 0.0; ap = 0.0; x1 = 0.0
    for i in range(N): b[i] = uy[i] if i < uy.size else 0.0
    w = N
    for i in range(n):
        d = P - a / (1 - a) - sert - 0.0; k = int(d); f = d - k; x = b[(w - k) & M] * (1 - f) + b[(w - k - 1) & M] * f; l = (1 - a) * x + a * l; y[i] = x; b[w & M] = g * l; w += 1
    return y
def cekme(m, sure, g=1.0, tohum=1, parlak=0.5, yer=0.17, t60=1.4, tel3=3):
    """Çekilen tel (kanun gibi: her perdede üç tel, hafif akortsuz)."""
    q = R(tohum); n = int(sure * SR); y = np.zeros(n)
    for k in range(tel3):
        f = float(hz(m + q.normal(0, 0.035))); P = SR / f; N = int(P) + 2; u = np.arange(N) / P; uc = np.where(u < yer, u / yer, (1 - u) / (1 - yer)); uy = np.diff(np.concatenate([[0], uc])) * P * 0.2; uy = alcak(np.pad(uy, (0, 8)), 1500 + 9000 * parlak, 1)[:N]; T6 = t60 * (220 / f) ** 0.35 * q.uniform(0.8, 1.2); y += _cek(n, P, 10 ** (-3 / (T6 * f)), 0.32 - 0.22 * parlak, uy, 0.0, 0) * q.uniform(0.7, 1)
    return y * g / tel3
_KG = None
def kanun(m, sure, g=1.0, tohum=1, **ek):
    global _KG
    if _KG is None: q = R(5); f = np.concatenate([[210, 330, 455, 610, 790], np.cumsum(q.exponential(95, 60)) + 850]); f = f[f < 9000]; _KG = kipler(f, np.where(f < 800, 1.0, 0.55) * q.choice([-1, 1], f.size) / (1 + (f / 4500) ** 2), np.where(f < 800, 0.07, 0.03), 0.12); _KG[0] += 0.9; _KG /= np.sqrt((_KG ** 2).sum())
    return evris(cekme(m, sure, g, tohum, **ek), _KG)[:int(sure * SR)]
def cubuk_vur(m, g=1.0, t60=0.32, tohum=1, sert=0.5):
    """Akortlu tebeşir: serbest çubuk kipleri 1 : 2.757 : 5.404 : 8.93 (ksilofon gibi)."""
    q = R(tohum); f = float(hz(m)); F = f * np.array([1, 2.757, 5.404, 8.933]) * q.normal(1, 0.002, 4); s = F < 17000; A = np.array([1, 0.42 * (0.6 + sert), 0.22 * (0.3 + sert), 0.10 * sert])[s]; y = kipler(F[s], A, t60 * np.array([1, 0.38, 0.2, 0.12])[s] * (1200 / max(f, 300)) ** 0.25, t60 * 1.4 + 0.02); d = darbe(0.00022 + 0.0005 * (1 - sert)); return evris(y, d / d.sum()) * g
def panel_davul(g=1.0, f0=58.0, t60=0.55, tohum=1, sert=0.3):
    """Tahta paneline yumrukla vuruş: birkaç büyük kip + yoğun ahşap tıkırtısı; perde hafif düşer."""
    q = R(tohum); n = int((t60 * 1.6) * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k, a, d in ((1, 1, 1), (1.52, .55, .7), (2.13, .42, .55), (2.86, .30, .42), (3.9, .2, .3), (5.3, .13, .22)): f = f0 * k * q.normal(1, 0.01); y += a * np.exp(-6.9 * t / (t60 * d)) * np.sin(2 * np.pi * (f * t + f * 0.10 * 0.03 * (1 - np.exp(-t / 0.03))) + 0.2)
    F = np.sort(q.uniform(300, 2600, 40)); w = kipler(F, q.normal(0, 1, 40) / (1 + (F / 900) ** 2), 0.05, 0.12); y[:w.size] += w * (0.10 + 0.5 * sert); y *= 1 - np.exp(-t / 0.0012); return y * g * 0.6
