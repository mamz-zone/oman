"""Tutup bırakan sürtünme: aynı denklem hem tebeşir gıcırtısı hem yaylı çalgı.
Tel iki gecikme hattıdır (yay-köprü, yay-parmak); yay noktasında sürtünme eğrisi kapalı formda çözülür (histerezisli)."""
import numpy as np, scipy.signal as ss, scipy.fft as sf
from numba import njit
from dsp import SR, R, evris, yum, yavas, db
OS = 2; SRO = SR * OS                       # çekirdek 96 kHz'de çalışır

@njit(cache=True, fastmath=True)
def _oku(b, m, w, d):                       # 3. derece Lagrange ile kesirli gecikme
    i = int(d); f = d - i; a = b[(w - i + 1) & m]; c = b[(w - i) & m]; e = b[(w - i - 1) & m]; g = b[(w - i - 2) & m]
    return -f * (f - 1) * (f - 2) / 6 * a + (f + 1) * (f - 1) * (f - 2) / 2 * c - (f + 1) * f * (f - 2) / 2 * e + (f + 1) * f * (f - 1) / 6 * g

@njit(cache=True, fastmath=True)
def tel(n, f0, vb, fb, beta, Z, ZT, mus, mud, v0, gk, ak, gp, ap, gt, dok, dokyer, gur, tohum, eki=np.zeros(1), sus=np.zeros(1)):
    """n örnek (96 kHz). f0 Hz, vb yay hızı (m/s), fb yay kuvveti (N), beta köprüye uzaklık (0..0.5), dok: hepsi 1 kHz denetim dizisi. gk/ak köprü kaybı ve yumuşatması,
    gp/ap parmak ucu, gt burulma dalgasının yansıması. sus: ek sönüm hızı (1/T60, sn^-1; parmağın teli susturması), eki: denetim dizisi, sıfır olmayan yerde o hızda Helmholtz köşesi eklenir. dok: parmak dokunuşu 0..1 (dokyer: telin kesri, düğüm). gur: reçine gürültüsü. Döner: köprü kuvveti."""
    M = 8191; KD = SRO // 1000; mk = f0.size - 1; B = np.zeros(M + 1); N1 = np.zeros(M + 1); N2 = np.zeros(M + 1); N3 = np.zeros(M + 1); T1 = np.zeros(M + 1); T2 = np.zeros(M + 1); y = np.zeros(n); lb = 0.0; ln = 0.0; kay = 0; w = 0; s = np.uint32(tohum * 2654435761 + 1); gz = 0.0
    K = 1.0 / (1.0 / (2 * Z) + 1.0 / (2 * ZT)); g2 = 0.0; l1 = 0.0; l2 = 0.0; fark = 2.0 + ak / (1 - ak) + ap / (1 - ap)
    ne = eki.size; ns = sus.size
    for i in range(n):
        if i % KD == 0 and i // KD < ne and eki[i // KD] != 0.0:      # Helmholtz köşesi ek: ob(t) testere dişi, on(t) = -ob(t - pb)
            A = eki[i // KD]; j = min(i // KD, mk); P = SRO / f0[j]; pb = max(4.0, beta[j] * P); pn = max(4.0, P - fark - pb); T_ = pb + pn; J = A / beta[j]; k = 0
            while k < pb + 3: B[(w - k) & M] += J * (((-k + 8 * T_) % T_) / T_ - 0.5); k += 1
            k = 0
            while k < pn + 3: N1[(w - k) & M] -= J * (((-k - pb + 8 * T_) % T_) / T_ - 0.5); k += 1
        s = np.uint32(s ^ np.uint32(s << np.uint32(13))); s = np.uint32(s ^ (s >> np.uint32(17))); s = np.uint32(s ^ np.uint32(s << np.uint32(5))); r = s / 4294967296.0 * 2 - 1; gz += 0.35 * (r - gz)
        j = min(i // KD, mk); j2 = min(j + 1, mk); e = (i % KD) / KD; P = SRO / (f0[j] + (f0[j2] - f0[j]) * e); be = beta[j] + (beta[j2] - beta[j]) * e; vbi = vb[j] + (vb[j2] - vb[j]) * e; fbi = fb[j] + (fb[j2] - fb[j]) * e; pb = max(4.0, be * P); pn = max(4.0, P - fark - pb)          # toplam gecikme (gidiş dönüş)
        gs = 1.0 if ns < 2 or sus[min(j, ns - 1)] <= 0 else np.exp(-6.9 * sus[min(j, ns - 1)] * P / SRO)
        h = _oku(B, M, w, pb); lb = gs * gk * ((1 - ak) * h + ak * lb); vib = -lb
        dk = dok[j]
        if dk > 1e-4:                         # yay ile parmak arasında, dokunulan noktada kısmi yansıma ve kayıp
            pt = max(3.0, (dokyer - be) * P); pu = max(3.0, pn - pt); a = _oku(N1, M, w, pt * 0.5); h2 = _oku(N3, M, w, pu); g2 = gp * ((1 - ap) * h2 + ap * g2); c = -g2; q = dk * 0.5 * (a + c); N2[w & M] = c - q; N3[(w + 1) & M] = a - q; vin = _oku(N2, M, w, pt * 0.5)
        else: h = _oku(N1, M, w, pn); ln = gp * ((1 - ap) * h + ap * ln); vin = -ln
        l1 = gt * (0.6 * _oku(T1, M, w, max(3.0, pb / 5.2)) + 0.4 * l1); l2 = gt * (0.6 * _oku(T2, M, w, max(3.0, pn / 5.2)) + 0.4 * l2); ti = -l1; tn = -l2
        vh = vib + vin; vt = ti + tn; D = vbi - vh - vt; F = max(0.0, fbi * (1 + gur * gz)); f = 0.0
        if F > 1e-7:
            sg = 1.0 if D >= 0 else -1.0; D = abs(D); kap = 0
            if K * D <= mus * F: kap = 1
            if kay == sg or kap == 0:         # önce kayıyorsa ve kayma kökü varsa kaymayı sürdür (histerezis)
                b1 = K * D - K * v0 - F * mud; c1 = v0 * (K * D - F * mus); dis = b1 * b1 + 4 * K * c1; dv = -1.0
                if dis >= 0: dv = (b1 + np.sqrt(dis)) / (2 * K)
                if dv > 0: f = sg * F * (mud + (mus - mud) * v0 / (v0 + dv)); kay = int(sg)
                else: kay = 0; f = sg * K * D if kap == 1 else sg * mud * F
            else: kay = 0; f = sg * K * D
        else: kay = 0
        v = vh + f / (2 * Z); u = vt + f / (2 * ZT); w += 1; B[w & M] = v - vib; N1[w & M] = v - vin; T1[w & M] = u - ti; T2[w & M] = u - tn
        y[i] = v - vib
    return y

# Çalgılar: Z tel empedansı, köprü/parmak kayıpları, gövde
CALGI = {  # f alt/üst, Z, gk, ak, beta, gövde ölçeği, hız (m/s), atak (sn)
    'keman':  dict(Z=0.22, gk=0.992, ak=0.30, gp=0.990, ap=0.18, beta=0.118, govde=1.00, v=0.34, atak=0.055),
    'viyola': dict(Z=0.30, gk=0.991, ak=0.36, gp=0.989, ap=0.22, beta=0.122, govde=0.80, v=0.32, atak=0.070),
    'cello':  dict(Z=0.62, gk=0.990, ak=0.46, gp=0.988, ap=0.30, beta=0.125, govde=0.46, v=0.30, atak=0.090),
    'bas':    dict(Z=1.20, gk=0.988, ak=0.58, gp=0.985, ap=0.40, beta=0.135, govde=0.27, v=0.28, atak=0.130),
}
def fmaks(c, v, b, mus=0.8, mud=0.35): return 2 * c['Z'] * v / (b * (mus - mud))   # Schelleng üst sınırı

def govde(olcek, tohum, sure=0.16, tur='yayli'):
    """Çalgı gövdesi: bilinen alt kipler (hava A0, B1-, B1+) + yoğun rastgele kipler, köprü tepesi 2-3 kHz, 5 kHz üstü düşüş."""
    q = R(tohum); n = int(sure * SR); t = np.arange(n) / SR; h = np.zeros(n); s = olcek; kip = [(275 * s, 0.55, 22), (405 * s, 0.30, 24), (452 * s, 0.90, 32), (545 * s, 1.0, 36), (690 * s, 0.35, 30)]
    f = 760 * s
    while f < 14000: f += q.exponential(38 * (s ** 0.8) * (1 + f / 9000)) + 6 * s; kip.append((f, None, q.uniform(26, 52)))
    for f, a, Q in kip:
        f *= q.normal(1, 0.018)
        if a is None:
            k = f / s if s > 0.6 else f / s * 0.92; hf = np.exp(-0.5 * (np.log2(f / (2500 * s ** 0.25)) / 0.62) ** 2); a = (0.20 + 0.62 * hf) * q.rayleigh(0.8) * min(1, (3800 / f) ** 1.6 if f > 3800 else 1) * q.choice([-1, 1]); Q *= 1 + f / 9000
        w = 2 * np.pi * f; al = w / (2 * Q); h += a * np.exp(-al * t) * np.sin(w * t + q.uniform(0, 0.5)) * w / 2000 / (1 + (f / 5200) ** 2) ** 0.5
    H = sf.rfft(h, 2 * n); ff = sf.rfftfreq(2 * n, 1 / SR); H *= 1 / np.sqrt(1 + (170 * s / np.maximum(ff, 1)) ** 4); h = sf.irfft(H)[:n]; h *= np.minimum(1, (n - np.arange(n)) / (0.02 * SR)); m = (ff > 200 * s) & (ff < 3000); return h / np.sqrt((np.abs(H[m]) ** 2).mean())

def ince(x): return ss.resample_poly(x, 1, OS, window=('kaiser', 8.0))
def ust(a): return np.repeat(a, OS) if OS > 1 else a
def kal(n): return np.linspace(0, 1, n)
