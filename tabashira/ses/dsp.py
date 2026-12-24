"""Ortak ses araçları: süzgeç, yankı, karışım kanalı, ölçüm. Hepsi 48 kHz, kayan noktalı, (2, n) stereo ya da (n,) mono."""
import os, sys, json, subprocess, numpy as np, scipy.signal as ss, scipy.fft as sf
from numba import njit
SR = 48000; KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); EK = {'en': '-en', 'ar': '-ar'}.get(os.environ.get('TEB_DIL'), ''); ARA = os.path.join(KOK, 'ses', '_ara' + EK); os.makedirs(ARA, exist_ok=True)   # TEB_DIL=en: İngilizce sürümün sesi ayrı klasörlere
R = lambda tohum: np.random.Generator(np.random.PCG64(tohum))
db = lambda d: 10 ** (d / 20)
def desibel(x): return 20 * np.log10(np.maximum(np.abs(x), 1e-12))
def yum(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def ara(x, noktalar, us=False):
    """noktalar: [(t, değer), ...] arasında doğrusal (us=True: üstel) ara değer."""
    t = np.array([p[0] for p in noktalar], float); v = np.array([p[1] for p in noktalar], float)
    return np.exp(np.interp(x, t, np.log(np.maximum(v, 1e-9)))) if us else np.interp(x, t, v)
def zaman(sure): return np.arange(int(round(sure * SR))) / SR
OKT = np.array([31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000])
# ---- süzgeçler ----
def _w(f): return min(max(f / (SR / 2), 1e-5), 0.999)
def alcak(x, f, n=2): return ss.sosfilt(ss.butter(n, _w(f), 'low', output='sos'), x)
def yuksek(x, f, n=2): return ss.sosfilt(ss.butter(n, _w(f), 'high', output='sos'), x)
def bant(x, a, b, n=2): return ss.sosfilt(ss.butter(n, [_w(a), _w(b)], 'band', output='sos'), x)
def raf(x, f, d, tur='yuksek', S=0.7):
    """Raf süzgeci (RBJ): f üstünü ya da altını d dB kaldırır."""
    A = 10 ** (d / 40); w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w); al = s / 2 * np.sqrt((A + 1 / A) * (1 / S - 1) + 2); q = 2 * np.sqrt(A) * al; k = 1 if tur == 'yuksek' else -1
    b = [A * ((A + 1) + k * (A - 1) * c + q), -2 * k * A * ((A - 1) + k * (A + 1) * c), A * ((A + 1) + k * (A - 1) * c - q)]; a = [(A + 1) - k * (A - 1) * c + q, 2 * k * ((A - 1) - k * (A + 1) * c), (A + 1) - k * (A - 1) * c - q]
    return ss.lfilter(np.array(b) / a[0], np.array(a) / a[0], x)
def tepe(x, f, d, Q=1.0):
    A = 10 ** (d / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * Q); c = np.cos(w); a0 = 1 + al / A
    return ss.lfilter(np.array([1 + al * A, -2 * c, 1 - al * A]) / a0, np.array([1, -2 * c / a0, (1 - al / A) / a0]), x)
@njit(cache=True, fastmath=True)
def _svf(x, fc, q, sr, y, tur):
    a = 0.0; b = 0.0
    for i in range(x.size):
        g = np.tan(np.pi * min(fc[i], sr * 0.45) / sr); k = 1.0 / q[i]; h = 1.0 / (1.0 + g * (g + k)); v3 = x[i] - b; v1 = h * a + g * h * v3; v2 = b + g * h * a + g * g * h * v3; a = 2 * v1 - a; b = 2 * v2 - b
        y[i] = v2 if tur == 0 else (v1 * k if tur == 1 else x[i] - k * v1 - v2)
def svf(x, fc, q=0.707, tur='alcak'):
    """Zamanla değişen süzgeç (fc, q dizi olabilir). tur: alcak | bant | yuksek"""
    x = np.asarray(x, np.float64)
    if x.ndim == 2: return np.stack([svf(c, fc, q, tur) for c in x])
    n = x.size; y = np.empty(n); _svf(x, np.broadcast_to(np.asarray(fc, float), n).copy(), np.broadcast_to(np.asarray(q, float), n).copy(), SR, y, {'alcak': 0, 'bant': 1, 'yuksek': 2}[tur]); return y
def renkli(n, egim, tohum, alt=20.0):
    """Güç yoğunluğu f^-egim olan gürültü (birim RMS). egim 0 beyaz, 1 pembe, 2 kahverengi; alt: bu frekansın altında düz."""
    X = sf.rfft(R(tohum).standard_normal(n)); f = sf.rfftfreq(n, 1 / SR); X *= np.maximum(f, alt) ** (-egim / 2); X[0] = 0; y = sf.irfft(X, n); return y / (y.std() + 1e-12)
def sekilli(n, egri, tohum):
    """Gürültüyü frekans eğrisiyle biçimlendirir. egri: [(Hz, dB), ...] (log frekansta doğrusal). RMS=1"""
    X = sf.rfft(R(tohum).standard_normal(n)); f = np.maximum(sf.rfftfreq(n, 1 / SR), 5); X *= db(np.interp(np.log(f), np.log([p[0] for p in egri]), [p[1] for p in egri])); X[0] = 0; y = sf.irfft(X, n); return y / (y.std() + 1e-12)
def donen(n, egri, tohum):
    """sekilli ile aynı ama dairesel dikişsiz (rfft zaten dairesel): döngü yataklarında kullan."""
    return sekilli(n, egri, tohum)
def yavas(n, hz, tohum, dongu=False):
    """-1..1 arası yavaş, yumuşak rastgele dalgalanma. dongu: uçları birleşir."""
    m = max(4, int(np.ceil(n / SR * hz))) if dongu else int(np.ceil(n / SR * hz)) + 4; v = R(tohum).uniform(-1, 1, m); x = np.arange(n) / n * m if dongu else np.arange(n) / SR * hz + 1
    i = x.astype(int); f = x - i; g = lambda k: v[(i + k) % m]; return 0.5 * (2 * g(0) + (g(1) - g(-1)) * f + (2 * g(-1) - 5 * g(0) + 4 * g(1) - g(2)) * f ** 2 + (3 * g(0) - g(-1) - 3 * g(1) + g(2)) * f ** 3)
def evris(x, h, mod='full'): return ss.oaconvolve(x, h, mode=mod, axes=-1) if x.shape[-1] > 4 * h.shape[-1] else ss.fftconvolve(x, h, mode=mod, axes=-1)
def minfaz(gen, n=2048):
    """Genlik eğrisinden (rfft, 2n nokta) en küçük fazlı FIR (n katsayı)."""
    N = (gen.size - 1) * 2; L = np.log(np.maximum(gen, 1e-7)); c = sf.irfft(L, N); w = np.zeros(N); w[0] = 1; w[1:N // 2] = 2; w[N // 2] = 1; h = sf.irfft(np.exp(sf.rfft(c * w)), N)[:n].copy(); h[-n // 8:] *= np.linspace(1, 0, n // 8); return h
def egri_fir(noktalar, n=2048):
    """[(Hz, dB), ...] eğrisini uygulayan en küçük fazlı süzgeç"""
    f = np.maximum(sf.rfftfreq(2 * n, 1 / SR), 10); return minfaz(db(np.interp(np.log(f), np.log([p[0] for p in noktalar]), [p[1] for p in noktalar])), n)
def bant_guc(x, c=OKT):
    m = np.atleast_2d(x); n = m.shape[1]; P = (np.abs(sf.rfft(m, axis=1)) ** 2).mean(0); f = sf.rfftfreq(n, 1 / SR); return np.array([10 * np.log10(P[(f > q / 2 ** .5) & (f <= q * 2 ** .5)].sum() + 1e-20) for q in c])
def hedefe(x, hedef, enc=24.0):
    """x'in oktav tayfını hedefe (OKT başına dB) götüren süzgeç; kazanç ±enc dB ile sınırlı, ortalama 0"""
    d = np.asarray(hedef, float) - bant_guc(x); d -= np.average(d, weights=db(np.asarray(hedef, float) * 0.5)); return egri_fir(list(zip(OKT, np.clip(d, -enc, enc))))
# ---- karışım kanalı ----
def panla(p):
    """Eşit güçlü yayma: p -1 sol, 1 sağ"""
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4; return np.cos(a) * np.sqrt(2) * 0.7071, np.sin(a) * np.sqrt(2) * 0.7071
class Kanal:
    """Sabit uzunlukta stereo kanal; koy() ile sesler zamana yerleştirilir."""
    def __init__(s, sure): s.n = int(round(sure * SR)); s.a = np.zeros((2, s.n))
    def koy(s, x, t, g=1.0, pan=0.0):
        x = np.asarray(x); i = int(round(t * SR)); j = 0
        if i < 0: j = -i; i = 0
        m = min(x.shape[-1] - j, s.n - i)
        if m <= 0: return s
        if x.ndim == 2: s.a[:, i:i + m] += x[:, j:j + m] * g
        else: l, r = panla(pan); s.a[0, i:i + m] += x[j:j + m] * (g * l); s.a[1, i:i + m] += x[j:j + m] * (g * r)
        return s
    def yanki(s, h, g=1.0, on=None):
        """Kanalın h odasındaki yankısı (kanal boyuna kesilir)."""
        a = s.a if on is None else on(s.a); return np.stack([evris(a[c], h[c])[:s.n] for c in (0, 1)]) * g
def stereo(x, pan=0.0):
    if np.ndim(x) == 2: return x
    l, r = panla(pan); return np.stack([x * l, x * r])
def solma(x, gir=0.0, cik=0.0, us=1.0):
    """Baş ve sona eşit güçlü yumuşatma (sn)."""
    y = np.array(x, float); n = y.shape[-1]; a, b = int(gir * SR), int(cik * SR)
    if a > 1: y[..., :a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** us
    if b > 1: y[..., n - b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** us
    return y
def doyur(x, esik=0.5, ust=1.0):
    """Yumuşak doyma: esik altı aynen geçer, üstü ust'e yaslanır (bant gibi)."""
    a = np.abs(x); k = ust - esik; return np.where(a <= esik, x, np.sign(x) * (esik + k * np.tanh((a - esik) / k)))
# ---- yankı odaları ----
def kuyruk(rt, sure, tohum, yap=0.02, tut=None, birles=180.0, egri=None):
    """Yayık yankı kuyruğu: bant başına RT60 (rt: OKT ile aynı boyda), yapışma (ilk yoğunlaşma) süresi. Birim enerji, stereo."""
    n = int(sure * SR); t = np.arange(n) / SR; f = sf.rfftfreq(n, 1 / SR); lf = np.log2(np.maximum(f, 10)); c = np.log2(OKT); y = np.zeros((2, n)); g = np.zeros(len(OKT)) if egri is None else np.asarray(egri, float)
    X = np.stack([sf.rfft(R(tohum + k).standard_normal(n)) for k in (0, 1)]); X[1] = np.where(f < birles, X[0], 0) + np.where(f < birles, 0, X[1]) if birles else X[1]
    if birles: k = 1 / (1 + (f / birles) ** 4); Y = sf.rfft(R(tohum + 9).standard_normal(n)); A = np.sqrt(k); B = np.sqrt(1 - k); X = np.stack([A * Y + B * sf.rfft(R(tohum + 1 + q).standard_normal(n)) for q in (0, 1)])
    for i, r in enumerate(rt):
        w = np.clip(1 - np.abs(lf - c[i]), 0, 1); 
        if i == 0: w = np.where(lf < c[0], 1, w)
        if i == len(rt) - 1: w = np.where(lf > c[-1], 1, w)
        w = np.sin(w * np.pi / 2); b = sf.irfft(X * w, n, axis=-1); y += b * np.exp(-6.9078 * t / r) * db(g[i])
    y *= 1 - np.exp(-t / max(yap, 1e-4)); m = int(0.05 * SR); y[:, -m:] *= np.linspace(1, 0, m); return y / np.sqrt((y ** 2).sum(1).mean())
def ilk_yansima(boyut, kaynak, dinle, yut=0.35, derece=3, tohum=1, ear=0.09, en=0.12, hava=9000.0):
    """Kutu odanın görüntü kaynakları (sn = en'e kadar). boyut (x,y,z), konumlar köşeden. Doğrudan ses HARİÇ."""
    n = int(en * SR); h = np.zeros((2, n + 64)); d0 = np.linalg.norm(np.subtract(kaynak, dinle)); q = R(tohum)
    for i in range(-derece, derece + 1):
        for j in range(-derece, derece + 1):
            for k in range(-derece, derece + 1):
                for u in (0, 1):
                    for v in (0, 1):
                        for w in (0, 1):
                            say = abs(2 * i - u) // 1 + abs(2 * j - v) + abs(2 * k - w)
                            if say == 0 or say > 2 * derece: continue
                            p = [(1 - 2 * u) * kaynak[0] + 2 * i * boyut[0], (1 - 2 * v) * kaynak[1] + 2 * j * boyut[1], (1 - 2 * w) * kaynak[2] + 2 * k * boyut[2]]; fark = np.subtract(p, dinle); d = np.linalg.norm(fark); t = (d - d0) / 343
                            if t >= en or t < 0.0004: continue
                            g = (1 - yut) ** (say / 2) * (d0 / d) * q.uniform(0.7, 1.15) * q.choice([1, 1, 1, -1]); s = fark[0] / max(d, 1e-6)
                            for c, e in ((0, -1), (1, 1)): a = t - e * s * ear / 343; m = a * SR; o = int(np.floor(m)); r = m - o; gg = g * (0.75 + 0.35 * e * s); 
                                                         # sağ kulak +x yönüne yakındır
                            for c, e in ((0, -1), (1, 1)):
                                m = (t + 0.0004 - e * s * ear / 343) * SR; o = int(np.floor(m)); r = m - o; gg = g * (0.72 + 0.38 * e * s)
                                if 0 <= o < n: h[c, o] += gg * (1 - r); h[c, o + 1] += gg * r
    return np.stack([alcak(h[c, :n], hava, 1) for c in (0, 1)])
# ---- kayıt ----
def yaz_wav(yol, x, bit='f32'):
    x = np.atleast_2d(np.asarray(x, np.float32)); x = np.repeat(x, 2, 0) if x.shape[0] == 1 else x
    kod = {'f32': 'pcm_f32le', 's24': 'pcm_s24le', 's16': 'pcm_s16le'}[bit]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', kod, yol], input=x.T.astype('<f4').tobytes(), check=True)
def oku_ses(yol): b = subprocess.run(['ffmpeg', '-v', 'error', '-i', yol, '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-'], capture_output=True, check=True).stdout; return np.frombuffer(b, '<f4').reshape(-1, 2).T.astype(float)
