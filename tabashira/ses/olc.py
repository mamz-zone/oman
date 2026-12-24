"""Ölçüm: spektrogram resmi, LUFS/tepe, tıklama ve kırpılma denetimi. Kulak yerine geçer."""
import sys, os, json, subprocess, re, numpy as np, scipy.signal as ss
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import SR, ARA, KOK, desibel, oku_ses, alcak, yuksek
from PIL import Image, ImageDraw, ImageFont
_yazi = {}
def yazi(b): 
    if b not in _yazi: _yazi[b] = ImageFont.load_default(b)
    return _yazi[b]
def _renk(v):   # 0..1 -> siyah, mor, turuncu, sarı, beyaz
    k = np.array([[0, 0, 0], [28, 16, 68], [79, 18, 123], [129, 37, 129], [181, 54, 122], [229, 80, 100], [251, 135, 97], [254, 194, 135], [252, 253, 191]], float); x = np.clip(v, 0, 1) * (len(k) - 1); i = np.minimum(x.astype(int), len(k) - 2); f = (x - i)[..., None]; return (k[i] * (1 - f) + k[i + 1] * f).astype(np.uint8)
def spektro(x, yol, baslik='', t0=0.0, en=1500, boy=520, fmin=30, fmax=20000, alt=-110, ust=-20, pen=None, isaret=(), dalga=True):
    """Log frekanslı spektrogram + dalga + kısa süreli yükseklik. isaret: [(t, ad)]"""
    m = x if x.ndim == 1 else x.mean(0); N = pen or (4096 if len(m) > SR * 3 else 2048); hop = max(32, len(m) // (en * 2)); f, t, S = ss.stft(np.pad(m, (0, N)), SR, 'hann', N, N - hop, padded=False); P = np.abs(S) ** 2 * 2
    fy = np.geomspace(fmin, fmax, boy); kenar = np.geomspace(fmin * (fmin / fmax) ** (0.5 / boy), fmax * (fmax / fmin) ** (0.5 / boy), boy + 1); C = np.concatenate([np.zeros((1, P.shape[1])), np.cumsum(P, 0)]); df = f[1]; idx = lambda q: np.interp(np.clip(q / df + 0.5, 0, len(f)), np.arange(len(f) + 1), np.arange(len(f) + 1))
    def al(q): j = np.clip(q / df + 0.5, 0, len(f)); a = np.floor(j).astype(int); r = (j - a)[:, None]; b = np.minimum(a + 1, len(f)); return C[a] * (1 - r) + C[b] * r
    B = al(kenar); G = np.maximum(B[1:] - B[:-1], 1e-20); G = 10 * np.log10(G); xi = np.clip((np.arange(en) / en * len(m) / hop).astype(int), 0, G.shape[1] - 1); I = G[::-1][:, xi]; res = _renk((I - alt) / (ust - alt))
    W, sol, ust_, alt_ = en, 52, 24, (110 if dalga else 20); im = Image.new('RGB', (W + sol + 8, boy + ust_ + alt_), (12, 12, 14)); im.paste(Image.fromarray(res), (sol, ust_)); d = ImageDraw.Draw(im); d.text((sol, 4), baslik, fill=(255, 255, 255), font=yazi(14)); T = len(m) / SR
    for q in (50, 100, 200, 500, 1000, 2000, 5000, 10000): 
        if fmin < q < fmax: y = ust_ + boy * (1 - np.log(q / fmin) / np.log(fmax / fmin)); d.line((sol - 5, y, sol, y), fill=(150, 150, 150)); d.text((4, y - 7), f'{q if q < 1000 else str(q // 1000) + "k"}', fill=(170, 170, 170), font=yazi(12))
    ad = next(a for a in (0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20) if T / a <= 16)
    for k in range(int(T / ad) + 1): X = sol + W * k * ad / T; d.line((X, ust_ + boy, X, ust_ + boy + 4), fill=(150, 150, 150)); d.text((X + 2, ust_ + boy + 3), f'{t0 + k * ad:g}', fill=(170, 170, 170), font=yazi(11))
    for tt, a in isaret: X = sol + W * (tt - t0) / T; d.line((X, ust_, X, ust_ + boy), fill=(90, 160, 160)); d.text((X + 2, ust_ + 2), a, fill=(140, 220, 220), font=yazi(11))
    if dalga:
        Y = ust_ + boy + 60; k = len(m) // W + 1; mm = np.pad(m, (0, k * W - len(m) if k * W > len(m) else 0))[:k * W].reshape(W, k); hi, lo = mm.max(1), mm.min(1); 
        for i in range(W): d.line((sol + i, Y - 40 * min(1, hi[i]), sol + i, Y - 40 * max(-1, lo[i])), fill=(120, 190, 150))
        r = np.sqrt(ss.fftconvolve(m ** 2, np.ones(4800) / 4800, 'same').clip(1e-12)); q = 20 * np.log10(r[(np.arange(W) / W * len(m)).astype(int)]); py = Y + 42 - 80 * np.clip((q + 80) / 80, 0, 1); d.line([(sol + i, py[i]) for i in range(W)], fill=(240, 200, 90)); d.text((4, Y - 7), 'dalga', fill=(120, 190, 150), font=yazi(11)); d.text((4, Y + 8), 'dB -80..0', fill=(240, 200, 90), font=yazi(10))
    im.save(yol, quality=90); return yol
def r128(x):
    """EBU R128: entegre LUFS, aralık, gerçek tepe (dBTP), en yüksek anlık ve kısa süreli"""
    b = np.atleast_2d(x); b = np.repeat(b, 2, 0) if b.shape[0] == 1 else b; p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], input=b.T.astype('<f4').tobytes(), capture_output=True).stderr.decode(); g = lambda k: float((re.findall(k, p) or ['nan'])[-1]); return dict(I=g(r'I:\s+(-?[\d.]+|-inf) LUFS'), LRA=g(r'LRA:\s+(-?[\d.]+)'), TP=g(r'Peak:\s+(-?[\d.]+|-inf) dBFS'))
_K = None
def kagirlik(x):
    global _K
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]; b2, a2 = [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]; return ss.lfilter(b2, a2, ss.lfilter(b1, a1, np.atleast_2d(x), axis=-1), axis=-1)
def lufs_egri(x, pen=0.4, adim=0.1):
    """Kayan yükseklik (LUFS) eğrisi: pen 0.4 anlık, 3.0 kısa süreli"""
    y = (kagirlik(x) ** 2); y = y.sum(0) if y.shape[0] == 2 else y[0] * 2; c = np.concatenate([[0], np.cumsum(y)]); n = int(pen * SR); h = int(adim * SR); i = np.arange(0, max(1, len(y) - n + 1), h); return i / SR + pen / 2, -0.691 + 10 * np.log10(np.maximum((c[np.minimum(i + n, len(y))] - c[i]) / n, 1e-12))
def tiklama(x, esik=14.0, pay=0.004):
    """Dalgadaki kopukluk: 3. farkın yerel gürültüsüne göre aşırı sivri tek örnekler. Gerçek vuruşlar da düşebilir; sayıyı kıyasla."""
    m = np.atleast_2d(x); s = []
    for c in m: d = np.abs(np.diff(c, 3)); y = ss.fftconvolve(d, np.ones(960) / 960, 'same') + 1e-6; k = np.where(d > esik * y)[0]; s += [q / SR for i, q in enumerate(k) if i == 0 or q - k[i - 1] > pay * SR]
    return sorted(s)
def perde(x, fmin=60, fmax=1200, a=None, b=None):
    """Temel frekans (öz ilinti, parabolik ince ayar)"""
    m = (x if x.ndim == 1 else x.mean(0))[int((a or 0) * SR):None if b is None else int(b * SR)]; m = m - m.mean(); n = len(m); F = np.fft.rfft(m * np.hanning(n), 2 * n); r = np.fft.irfft(np.abs(F) ** 2)[:n]; r /= r[0] + 1e-20; w = np.fft.irfft(np.abs(np.fft.rfft(np.hanning(n), 2 * n)) ** 2)[:n]; r /= np.maximum(w / w[0], 1e-3); lo, hi = int(SR / fmax), min(int(SR / fmin), n // 2); s = r[lo:hi]; tep = s.max(); i = lo + int(np.argmax(s > 0.93 * tep)); 
    while i + 1 < hi and r[i + 1] > r[i]: i += 1
    y0, y1, y2 = r[i - 1], r[i], r[i + 1]; return SR / (i + 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-12)), float(y1)
def tayf(x, bantlar=None):
    """Üçte bir oktav bantlarında ortalama seviye (dB)"""
    m = x if x.ndim == 1 else x.mean(0); f, P = ss.welch(m, SR, nperseg=min(8192, len(m))); c = bantlar or [31.5 * 2 ** (k / 1) for k in range(10)]; return [(round(q), round(10 * np.log10(P[(f > q / 2 ** .5) & (f <= q * 2 ** .5)].sum() * (f[1]) + 1e-20), 1)) for q in c]
if __name__ == '__main__':
    for y in sys.argv[1:]:
        x = oku_ses(y); print(y, f'{x.shape[1] / SR:.2f} sn', r128(x), 'tepe', round(float(desibel(np.abs(x).max())), 2), 'tiklama', len(tiklama(x))); print(spektro(x, os.path.join(KOK, '_on', 'ses_' + os.path.basename(y).rsplit('.', 1)[0] + '.jpg'), os.path.basename(y)))
