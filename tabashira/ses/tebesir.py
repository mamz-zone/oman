"""Tebeşir, tahta, silgi. Tahta: 4.2 x 1.4 m, 15 mm panelin eğilme kipleri. Tebeşir: 80 mm çubuğun kendi kipi (kısaldıkça tizleşir).
Sürtme: yüzey pürüzü KONUMUN fonksiyonudur; r(s(t)) okunur, hız arttıkça tayf kendiliğinden yukarı kayar."""
import numpy as np, scipy.signal as ss
from numba import njit
from dsp import *
from yay import tel, SRO, OS, ince, CALGI
TA = dict(a=4.2, b=1.4, x0=-2.1, y0=0.86)

@njit(cache=True, fastmath=True)
def _kipler(f, a, sn, fz, n, sr):
    y = np.zeros(n)
    for m in range(f.size):
        w = 2 * np.pi * f[m] / sr; r = np.exp(-6.9078 / (sn[m] * sr)); c = 2 * r * np.cos(w); y1 = a[m] * np.sin(fz[m]); y2 = a[m] * np.sin(fz[m] - w) / r; r2 = r * r; son = min(n, int(1.35 * sn[m] * sr) + 2)
        for i in range(son): y0 = y1; y[i] += y0; t = c * y1 - r2 * y2; y2 = y1; y1 = t
    return y
def kipler(f, a, sn, sure, fz=None): f = np.asarray(f, float); return _kipler(f, np.broadcast_to(np.asarray(a, float), f.shape).copy(), np.broadcast_to(np.asarray(sn, float), f.shape).copy(), np.zeros_like(f) if fz is None else np.broadcast_to(np.asarray(fz, float), f.shape).copy(), int(sure * SR), float(SR))

_T60 = ([40, 100, 250, 500, 1000, 2000, 4000, 9000], [0.30, 0.24, 0.150, 0.092, 0.058, 0.036, 0.022, 0.012])
def tahta_ir(x, y, tohum=4, sure=0.34, tur='tahta'):
    """Panelin (x, y) noktasındaki dürtü yanıtı (ışınan basınç)."""
    q = R(tohum); k = {'tahta': (15.4, 1.0, 1.0), 'siva': (46.0, 0.42, 0.5), 'gok': (10.5, 2.6, 0.9), 'ahsap': (95.0, 0.8, 1.0), 'tas': (140.0, 0.25, 0.6)}[tur]; a, b = TA['a'], TA['b']; u, v = np.clip((x - TA['x0']) / a, 0.02, 0.98), np.clip((y - TA['y0']) / b, 0.03, 0.97)
    m, n = np.meshgrid(np.arange(1, 90), np.arange(1, 32)); f = k[0] * ((m / a) ** 2 + (n / b) ** 2); s = (f > 38) & (f < 6500); m, n, f = m[s], n[s], f[s]; f = f * q.normal(1, 0.012, f.size); fi = np.sin(m * np.pi * u) * np.sin(n * np.pi * v); q2 = R(tohum + 77); isi = q2.normal(0, 1, f.size)
    kr = 1900.0; isin = np.where(f < kr, (f / kr) ** 0.62, 1.0) / (1 + (f / 5200) ** 2); hava = 1 + 1.6 * np.exp(-0.5 * (np.log2(f / 150) / 0.55) ** 2)     # arkadaki hava boşluğu 100-220 Hz'i besler
    t60 = np.interp(np.log(f), np.log(_T60[0]), _T60[1]) * k[1] * q.uniform(0.8, 1.2, f.size); h = kipler(f, fi * isi * isin * hava / np.sqrt(f.size) * k[2], t60, sure * (1.7 if tur == 'gok' else 1)); return h
# gerçek kayıtta tahtanın ~10 yerinden örnek almak gibi: konum ızgarası
_IR = {}
def ir_izgara(tur='tahta', nx=6, ny=3):
    if tur not in _IR: _IR[tur] = [(x, y, tahta_ir(x, y, 4, tur=tur)) for x in np.linspace(-1.8, 1.8, nx) for y in np.linspace(0.98, 2.12, ny)]
    return _IR[tur]
def cubuk(L):
    """L metrelik tebeşirin eğilme kipleri: f1 = 3.56/L² · (r/2) · c. 80 mm'de ~3 kHz"""
    f1 = 3.56 / L ** 2 * 0.0025 * 2150; return np.minimum(np.array([f1, 2.757 * f1, 5.4 * f1]), [7800, 12500, 16000])
def cubuk_ir(L, tohum=1, sn=0.013): q = R(tohum); f = cubuk(L); return kipler(f * q.normal(1, 0.01, 3), [1.0, 0.45, 0.22], np.array([1.0, 0.6, 0.4]) * sn, 0.05)

def darbe(tau, sekli=1.0):
    """Temas kuvveti darbesi: tau sn genişlikte, dik yükselen yumuşak inen."""
    n = max(4, int(tau * SR * 2.2)); t = np.arange(n) / SR / tau; return (np.maximum(np.sin(np.pi * np.clip(t, 0, 1) ** (0.8 * sekli)), 0)) ** 1.3
_PUR = {}
DX = 25e-6
def puruz(tur='tahta', m=24.0, tohum=2):
    """Yüzey pürüzü (konum, DX aralıklı, m metre): tane boyu süzgeci + seyrek kırıntı darbeleri. Birim RMS."""
    if tur in _PUR: return _PUR[tur]
    n = int(m / DX); q = R(tohum); tane = {'tahta': 0.17e-3, 'siva': 0.42e-3, 'asfalt': 1.1e-3, 'kece': 0.9e-3}[tur]; g = q.standard_normal(n); k = tane / DX; a = np.exp(-1 / k); g = ss.lfilter([1 - a], [1, -a], g); g = g - ss.lfilter([1 - np.exp(-1 / (k * 14))], [1, -np.exp(-1 / (k * 14))], g); g /= g.std()
    kir = np.zeros(n); sik = {'tahta': 1.1e-3, 'siva': 1.8e-3, 'asfalt': 5e-3, 'kece': 9e-3}[tur]; j = np.cumsum(q.exponential(sik / DX, int(m / sik * 1.2))).astype(int); j = j[j < n]; kir[j] = q.choice([-1, 1], j.size) * q.lognormal(0, 0.70, j.size); a2 = np.exp(-1 / (k * 0.45)); kir = ss.lfilter([1], [1, -a2], kir); kir /= kir.std()
    pay = {'tahta': 0.55, 'siva': 0.75, 'asfalt': 0.9, 'kece': 0.12}[tur]; buyuk = np.repeat(q.lognormal(0, 0.28, n // 400 + 1), 400)[:n]; buyuk = ss.lfilter([0.004], [1, -0.996], buyuk); y = (g + pay * kir) * (0.35 + 0.65 * buyuk / buyuk.mean()); _PUR[tur] = (y / y.std()).astype(np.float32); return _PUR[tur]
def hiz_sikis(v, ref=1.1, us=0.5):
    """Filmdeki harfler dev gibi: ortalama hız gerçek ele yaklaştırılır (sıkışır), harf içindeki yavaşlama ve hızlanma AYNEN kalır."""
    v = np.maximum(np.asarray(v, float), 0); n = v.size; m = min(n // 2 * 2 - 1, int(0.36 * SR) | 1)
    if m > 64: k = max(1, m // 2400); w = v[::k]; q = max(3, m // k | 1); o = np.convolve(np.pad(w, q // 2, 'edge'), np.ones(q) / q, 'valid')[:w.size]; o = np.interp(np.arange(n), np.arange(w.size) * k, o)
    else: o = np.full(n, v.mean())
    o = np.maximum(o, 1e-3); return ref * (o / ref) ** us * np.minimum(v / o, 2.2) ** 1.15
def surtme(v, p, tur='tahta', bas=0.0, ref=1.1, us=0.5):
    """v(t) m/s, p(t) basınç (0..1), 48 kHz. Döner: temas kuvveti gürültüsü."""
    ve = hiz_sikis(v, ref, us); pr = puruz(tur); s = bas + np.cumsum(ve) / SR; k = (s / DX) % (pr.size - 2); i = k.astype(int); f = k - i; e = pr[i] * (1 - f) + pr[i + 1] * f
    e = 0.45 * e + 0.55 * svf(e, 1100 + 6200 * (ve / ref) ** 1.1, 0.7) * 1.35                # yavaşken koyu, hızlıyken parlak
    return e * np.maximum(p, 0) ** 0.8 * (ve / ref) ** 0.85
def gicirti(f, sure, tohum, kuv=0.25, son=0.02, kay=0.0, titrek=0.004):
    """Tutup bırakan tebeşir: kısa, sert, kayıplı tel. f: perde (Hz). kay: sonda perdede kayma (yarım ses)."""
    n = int((sure + 0.03) * 1000) + 2; t = np.arange(n) / 1000; q = R(tohum); z = np.minimum(1, t / 0.012) * np.clip((sure - t) / son, 0, 1); pf = f * 2 ** ((kay * (t / sure) ** 1.5) / 12) * (1 + titrek * ss.lfilter([0.15], [1, -0.85], q.standard_normal(n)) * 2.2); v = 0.30 * z + 1e-4; be = 0.23; F = 2 * 0.22 * v / (be * 0.45) * kuv
    return ince(tel(int((sure + 0.03) * SRO), pf, v, F, np.full(n, be), 0.22, 0.6, .8, .35, .10, 0.955, 0.16, 0.95, 0.10, 0.9, np.zeros(n), 0.4, 0.30, tohum))

# ---- hedef tayflar: dokunuş gövdeli ve sivri, sürtme 2-8 kHz'de; ortalamaya göre bir kez hesaplanan süzgeçler ----
HEDEF = {'tik': [-26, -16, -6, -1, 0, -1.5, -3, -5, -11, -24], 'surt': [-60, -50, -38, -27, -18, -9, -2.5, 0, -5.5, -19]}
_S = {}
def suz(tur='tahta', L=0.08):
    """(dokunuş süzgeci, sürtme süzgeci): panel + çubuk karışımını hedefe oturtur"""
    k = (tur, round(L, 3))
    if k not in _S:
        q = R(9); iz = ir_izgara(tur); cb = cubuk_ir(L, 3, 0.0045); d = darbe(0.00034); X = np.zeros((len(iz), 48000)); y = [evris(d, h) for _, _, h in iz]; c = evris(d, cb)
        for i, v in enumerate(y): X[i, :len(v)] += v; X[i, :len(c)] += 0.5 * c
        ek = {'tahta': 0, 'siva': np.array([0, -4, -8, -7, -3, 0, 1, 1, -2, -5]), 'gok': np.array([0, 0, 0, 0, -1, -2, -1, 1, 3, 4]), 'ahsap': np.array([-9, -9, -9, -5, 0, 2, 2, 0, -2, -4]), 'tas': np.array([-9, -12, -12, -9, -3, 1, 2, 2, 0, -2])}[tur]; h1 = hedefe(X, np.array(HEDEF['tik']) + ek); g1 = 1 / np.abs(evris(X[len(iz) // 2], h1)).max()
        n = SR * 2; f = surtme(np.full(n, 1.8), np.full(n, 0.85), tur if tur in ('siva',) else 'tahta'); f = yuksek(f, 220, 2); h2 = hedefe(f[SR // 4:], np.array(HEDEF['surt']) + {'siva': np.array([0, 0, 6, 8, 8, 5, 1, -3, -7, -10]), 'gok': np.array([0, 0, -4, -4, -3, -2, 0, 1, 3, 4])}.get(tur, 0), 30); g2 = 1 / evris(f, h2)[SR // 2:].std(); _S[k] = (h1 * g1, h2 * g2)
    return _S[k]
