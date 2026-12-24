"""Sınıfın bütün geometrisi. Çıktı: bake/_cikti/model.npz (pisir.py ve paketle.py bunu okur).
Ölçüler bake/olculer.json'dan (src/cekirdek/dunya.js'in dökümü) gelir."""
import json, os, sys
import numpy as np
YER = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, YER)
from ag import *
O = json.load(open(os.path.join(YER, 'olculer.json')))
S, TH, OL, PN, KP, SR, MS, SA = (O[k] for k in ('SINIF', 'TAHTA', 'OLUK', 'PENCERE', 'KAPI', 'SIRA', 'MASA', 'SAAT'))
# malzemeler
AHSAP, BORU, DOKUM, DOGRAMA, KAPI, PIRINC, CELIK, EMAYE, FLORESAN, KURE, KADRAN, KAGIT, KOVA, SAKSI, YAPRAK, TOPRAK, DEFTER, LASTIK, MOZAIK, PLASTIK, SUPURGE, AKREP, CAY, PORSELEN = range(24)
R = Rast(7)
esya, sira, petek, kabuk, engel, vekil, bardak = (Ag(a) for a in ('esya', 'sira', 'petek', 'kabuk', 'engel', 'vekil', 'bardak'))
camlar = []                                                     # [4 köşe], normal, tür

# ---- Kabuk: duvarlar, tavan, zemin, pencere yanakları (ışık haritalı) ---------------------------
YUZ = dict(on=0, pencere=1, sag=2, arka=3, tavan=4, zemin=5, yanak=6)
uv2, yuzler = [], []                                            # her parça için piksel dikdörtgeni
def yuz(ad, o, u, v, eu, ev, bu, bv, pxm, delik=()):
    """o + u*a + v*b düzlemi; bu, bv kesme çizgileri. delik: [(u0,u1,v0,v1)]"""
    o, u, v = (np.asarray(k, float) for k in (o, u, v)); n = np.cross(u, v); bu, bv = np.unique(bu), np.unique(bv); P, F, UV = [], [], []
    for a0, a1 in zip(bu[:-1], bu[1:]):
        for b0, b1 in zip(bv[:-1], bv[1:]):
            if any(d[0] - 1e-6 <= a0 and a1 <= d[1] + 1e-6 and d[2] - 1e-6 <= b0 and b1 <= d[3] + 1e-6 for d in delik): continue
            k = len(P); P += [o + u * a0 + v * b0, o + u * a1 + v * b0, o + u * a1 + v * b1, o + u * a0 + v * b1]; UV += [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    kabuk.ekle(P, np.broadcast_to(n, (len(P), 3)), UV, F, YUZ[ad]); yuzler.append(dict(ad=ad, en=eu, boy=ev, pxm=pxm, n0=kabuk.n - len(P), n1=kabuk.n))
w, L, H, by = S['x1'] - S['x0'], S['z1'], S['h'], S['boyaY']; X0, X1 = S['x0'], S['x1']; goz = PN['goz']; y0, y1 = PN['y0'], PN['y1']; d = S['duvar']
yuz('on', (X0, 0, 0), (1, 0, 0), (0, 1, 0), w, H, [0, w], [0, by, H], 110)
yuz('pencere', (X0, 0, L), (0, 0, -1), (0, 1, 0), L, H, [0, L] + [L - z for g in goz for z in g], [0, y0, by, y1, H], 110, [(L - b, L - a, y0, y1) for a, b in goz])
yuz('zemin', (X0, 0, L), (1, 0, 0), (0, 0, -1), w, L, [0, w], [0, L], 100)
yuz('tavan', (X0, H, 0), (1, 0, 0), (0, 0, 1), w, L, [0, w], [0, L], 56)
yuz('sag', (X1, 0, 0), (0, 0, 1), (0, 1, 0), L, H, [0, L], [0, by, H], 60)
yuz('arka', (X1, 0, L), (-1, 0, 0), (0, 1, 0), w, H, [0, w], [0, by, H], 44)
for a, b in goz:
    yuz('yanak', (X0 - d, 0, a), (1, 0, 0), (0, 1, 0), d, H, [0, d], [y0, by, y1], 64); yuz('yanak', (X0, 0, b), (-1, 0, 0), (0, 1, 0), d, H, [0, d], [y0, by, y1], 64); yuz('yanak', (X0 - d, y1, a), (1, 0, 0), (0, 0, 1), d, b - a, [0, d], [0, b - a], 64)
# engeller (yalnız pişirmede): dolu duvarlar
def eng(a, b): aralik(engel, a, b, r=0.0005, seg=1, h=50)
eng((X0 - d, 0, -d), (X1 + d, H, -0.001)); eng((X0 - d, 0, L + 0.001), (X1 + d, H, L + d)); eng((X1 + 0.001, 0, -d), (X1 + d, H, L + d)); eng((X0 - d, H + 0.001, -d), (X1 + d, H + 0.3, L + d)); eng((X0 - d, -0.3, -d), (X1 + d, -0.001, L + d))
eng((X0 - d, 0, 0), (X0 - 0.001, y0 - 0.04, L)); eng((X0 - d, y1 + 0.001, 0), (X0 - 0.001, H, L)); z = 0
for a, b in goz + [[L, L]]: eng((X0 - d, y0 - 0.05, z), (X0 - 0.001, y1 + 0.01, a - 0.001 if a < L else L)); z = b + 0.001

# ---- Tahta vekili (yalnız pişirmede; tahtanın kendisi başka modülün) ------------------------------
aralik(vekil, (TH['x0'], TH['y0'], 0.001), (TH['x1'], TH['y1'], TH['z']), r=0.001, h=0.3, mal=0); c = TH['cerceve']; cz = TH['cerceveZ']
aralik(vekil, (TH['x0'] - c, TH['y1'], 0.001), (TH['x1'] + c, TH['y1'] + c, cz), mal=1, h=0.3); aralik(vekil, (TH['x0'] - c, TH['y0'] - c, 0.001), (TH['x1'] + c, TH['y0'], cz), mal=1, h=0.3)
aralik(vekil, (TH['x0'] - c, TH['y0'], 0.001), (TH['x0'], TH['y1'], cz), mal=1, h=0.3); aralik(vekil, (TH['x1'], TH['y0'], 0.001), (TH['x1'] + c, TH['y1'], cz), mal=1, h=0.3); aralik(vekil, (TH['x0'], OL['y'] - 0.012, 0.03), (TH['x1'], OL['y'], OL['z1']), mal=1, h=0.3)

# ---- Süpürgelik ----------------------------------------------------------------------------------
sy, st = 0.10, 0.014
for a, b in (((X0, 0, 0), (X1, sy, st)), ((X0, 0, L - st), (X1, sy, L)), ((X0, 0, 0), (X0 + st, sy, L)), ((X1 - st, 0, 0), (X1, sy, KP['z0'] - 0.09)), ((X1 - st, 0, KP['z1'] + 0.09), (X1, sy, L))): aralik(esya, a, b, r=0.005, seg=2, h=0.10, mal=SUPURGE, tohum=3, ad='supurge')

# ---- Pencereler ----------------------------------------------------------------------------------
KX = (-4.250, -4.155); KW = 0.055; ORT = 0.035; KAYIT = (2.15, 2.21); KANX = (-4.200, -4.140); KANW = 0.055; ARA = 0.003; CAMX = -4.180; UST = 2.695
def kanat(g, zl, zh, yl, yh, w=KANW, tohum=0, cam=True, kol=0, R_=None, mer=None):
    """Kapalı kanat (z aralığında). R_ verilirse mer çevresinde döndürülür."""
    i0 = g.sira; xm, xy = (KANX[0] + KANX[1]) / 2, (KANX[1] - KANX[0]) / 2
    for a, b, dm in (((zl, yl), (zl + w, yh), 1), ((zh - w, yl), (zh, yh), 1), ((zl + w - 0.002, yl), (zh - w + 0.002, yl + w), 2), ((zl + w - 0.002, yh - w), (zh - w + 0.002, yh), 2)):
        kutu(g, (xm, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), (xy, (b[1] - a[1]) / 2, (b[0] - a[0]) / 2), r=0.004, h=0.10, mal=DOGRAMA, tohum=tohum, damar=dm, ad='kanat'); tohum += 5
    c0, c1 = zl + w, zh - w; e0, e1 = yl + w, yh - w; t = 0.010   # cam çıtası (içte eğimli macun payı)
    for a, b in (((c0, e0), (c0 + t, e1)), ((c1 - t, e0), (c1, e1)), ((c0, e0), (c1, e0 + t)), ((c0, e1 - t), (c1, e1))): kutu(g, (CAMX + 0.011, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), (0.009, (b[1] - a[1]) / 2, (b[0] - a[0]) / 2), r=0.004, seg=1, h=0.16, mal=DOGRAMA, tohum=tohum + 9, ad='cita')
    q = np.array([[CAMX, e0, c1], [CAMX, e0, c0], [CAMX, e1, c0], [CAMX, e1, c1]]); nn = np.array([1.0, 0, 0])
    if kol:                                                      # ispanyolet: rozet, kol, boydan çubuk
        zk = (zl + w / 2) if kol < 0 else (zh - w / 2); yk = (yl + yh) / 2 - 0.05; xk = KANX[1]
        kutu(g, (xk + 0.002, yk, zk), (0.003, 0.055, 0.014), r=0.0025, mal=CELIK, tohum=4, ad='kol'); torna(g, [(0.0001, 0.030), (0.0075, 0.030), (0.0085, 0.026), (0.0085, 0.002), (0.012, 0.0)], 14, (xk + 0.004, yk + 0.02, zk), don((0, 0, 1), -np.pi / 2), CELIK, 5, ad='kol'); tup(g, [(xk + 0.028, yk + 0.02, zk), (xk + 0.036, yk + 0.00, zk), (xk + 0.036, yk - 0.085, zk)], [0.007], 0.012, 10, 0.02, CELIK, 6, ad='kol')
        for yk2 in (yl + 0.10, yh - 0.10): kutu(g, (xk + 0.001, yk2, zk), (0.003, 0.022, 0.011), r=0.002, mal=CELIK, tohum=7, ad='kol')
    if R_ is not None:
        mer = np.asarray(mer, float); g.tasi(i0, None, -mer); g.tasi(i0, R_, mer); q = (q - mer) @ R_.T + mer; nn = R_ @ nn
    if cam: camlar.append(dict(q=q.tolist(), n=nn.tolist(), tur='acik' if R_ is not None else 'kapali'))
KANAT = dict(aci=float(np.radians(98)))
for i, (a, b) in enumerate(goz):
    mz = (a + b) / 2; t = 20 * i; o = lambda p, q, dm, tt: aralik(esya, (KX[0], p[1], p[0]), (KX[1], q[1], q[0]), r=0.004, h=0.10, mal=DOGRAMA, tohum=tt, damar=dm, ad='kasa')
    o((a, y0), (a + KW, y1), 1, t + 1); o((b - KW, y0), (b, y1), 1, t + 2); o((a + KW, UST), (b - KW, y1), 2, t + 3); o((mz - ORT, y0), (mz + ORT, UST), 1, t + 4); o((a + KW, KAYIT[0]), (mz - ORT, KAYIT[1]), 2, t + 5); o((mz + ORT, KAYIT[0]), (b - KW, KAYIT[1]), 2, t + 6)
    for s, (zl, zh) in enumerate(((a + KW + ARA, mz - ORT - ARA), (mz + ORT + ARA, b - KW - ARA))):
        kanat(esya, zl, zh, KAYIT[1] + ARA, UST - ARA, 0.045, t + 30 + 7 * s)
        if i == 0 and s == 0:
            mer = (KANX[1] - 0.004, 0, zh + 0.001); kanat(esya, zl, zh, y0 + 0.006, KAYIT[0] - ARA, KANW, t + 60, True, -1, don((0, 1, 0), -KANAT['aci']), mer); KANAT.update(mx=mer[0], mz=mer[2], en=zh - zl, y0=y0 + 0.006, y1=KAYIT[0] - ARA, w=KANW)
        else: kanat(esya, zl, zh, y0 + 0.002, KAYIT[0] - ARA, KANW, t + 60 + 7 * s, True, 1 if s == 0 else -1)
        for ym in (y0 + 0.22, KAYIT[0] - 0.22):                   # menteşe
            zm = (mz - ORT - 0.001) if (i == 0 and s == 0) else (a + KW + 0.002 if s == 0 else b - KW - 0.002); torna(esya, [(0.0001, 0.045), (0.004, 0.044), (0.0055, 0.040), (0.0055, -0.040), (0.004, -0.044), (0.0001, -0.045)], 10, (KANX[1] + 0.002, ym, zm), None, CELIK, 9, ad='mentese')
    # denizlik: mozaik, içe 4.5 cm taşar, dışa cephenin 4 cm dışına
    aralik(esya, (-4.392, y0 - 0.040, a), (-3.99, y0, b), r=0.0025, h=0.05, mal=MOZAIK, tohum=i * 3 + 1, atla=((2, 1), (2, -1)), ad='denizlik'); aralik(esya, (-4.0, y0 - 0.040, a - 0.055), (-3.955, y0, b + 0.055), r=0.007, seg=3, h=0.05, mal=MOZAIK, tohum=i * 3 + 1, ad='denizlik')

# ---- Kalorifer: dilim (ilki petek ağında, kopyaları yerinde), borular, vana ----------------------
def sdf_dilim(p):
    d_ = None
    for i, x in enumerate((-0.054, -0.018, 0.018, 0.054)):
        q = p.copy(); k = s_kutu(q, (x, 0.30, 0), (0.0115, 0.235, 0.0205), 0.0105); d_ = k if d_ is None else np.minimum(d_, k)
    for y in (0.055, 0.545): d_ = s_birles(d_, s_kutu(p, (0, y, 0), (0.066, 0.026, 0.0235), 0.0225), 0.020); d_ = s_birles(d_, s_kapsul(p, (0, y, -0.034), (0, y, 0.034), 0.0215), 0.008)
    return d_
yk_ = np.unique(np.concatenate([np.linspace(0.018, 0.125, 12), np.linspace(0.125, 0.475, 6), np.linspace(0.475, 0.582, 12)])); kes = lambda a, b, n: np.linspace(a, b, n)
Pp, Np, Fp = yuzey_agi(sdf_dilim, kes(-0.074, 0.074, 21), yk_, kes(-0.0312, 0.0312, 9)); petek.ekle(Pp, Np, np.stack([Pp[:, 1], Pp[:, 0] + Pp[:, 2]], -1), Fp, DOKUM, 0, None, ad='dilim')
DILIM, PET = 0.060, []; PX = -3.868; PY = 0.115
for i, (a, b) in enumerate(goz):
    mz = (a + b) / 2 + (0.06, -0.10, 0.04)[i]; n = (25, 22, 24)[i]
    for k in range(n): PET.append((PX + R(-1, 1) * 0.0012, PY + R(-1, 1) * 0.0008, mz + (k - (n - 1) / 2) * DILIM, R(-1, 1) * 0.004, i))
    zu, zs = mz - n * DILIM / 2, mz + n * DILIM / 2
    for z in (zu + 0.09, zs - 0.09):                             # ayak ve askı
        for x in (-0.045, 0.045): tup(esya, [(PX + x, 0.0, z), (PX + x * 0.8, PY + 0.03, z)], [0.013], 0, 10, 0.05, DOKUM, 2, ad='ayak')
        torna(esya, [(0.0001, 0.012), (0.019, 0.010), (0.021, 0.0)], 12, (PX - 0.045, 0.0, z), None, DOKUM, 2, ad='ayak'); torna(esya, [(0.0001, 0.012), (0.019, 0.010), (0.021, 0.0)], 12, (PX + 0.045, 0.0, z), None, DOKUM, 2, ad='ayak')
    for z, s in ((zu, -1), (zs, 1)):                             # kör tapa / rakor
        for y in (PY + 0.055, PY + 0.545): torna(esya, [(0.0001, 0.014), (0.017, 0.013), (0.019, 0.010), (0.024, 0.009), (0.024, 0.0)], 8, (PX, y, z + s * 0.002), don((1, 0, 0), s * np.pi / 2), DOKUM, 5, kir=0.5, ad='tapa')
    torna(esya, [(0.0001, 0.030), (0.006, 0.030), (0.0075, 0.026), (0.0075, 0.010), (0.004, 0.006), (0.004, 0)], 12, (PX, PY + 0.545, zs + 0.012), don((1, 0, 0), np.pi / 2), PIRINC, 3, ad='purjor')
    # vana ve bağlantılar: gidiş üstte (y .19), dönüş altta (y .075)
    vz = zu - 0.075; tup(esya, [(PX, PY + 0.545, zu + 0.005), (PX, PY + 0.545, vz), (PX, 0.19, vz), (-3.945, 0.19, vz)], [0.0135], 0.030, 12, 0.05, DOKUM, 8, ad='boru'); tup(esya, [(PX, PY + 0.055, zu + 0.005), (PX, PY + 0.055, vz + 0.02), (PX, 0.075, vz + 0.02), (-3.945, 0.075, vz + 0.02)], [0.0135], 0.030, 12, 0.05, DOKUM, 8, ad='boru')
    torna(esya, [(0.0001, -0.03), (0.018, -0.03), (0.019, -0.025), (0.019, 0.02), (0.012, 0.028), (0.007, 0.034), (0.007, 0.048), (0.026, 0.050), (0.029, 0.054), (0.029, 0.066), (0.026, 0.071), (0.0001, 0.073)], 20, (PX, PY + 0.43, vz), don((0, 0, 1), -np.pi / 2), CELIK, 11, ad='vana'); torna(esya, [(0.017, -0.024), (0.021, -0.022), (0.021, 0.022), (0.017, 0.024)], 6, (PX, PY + 0.50, vz), None, PIRINC, 5, kir=0.4, ad='rakor'); torna(esya, [(0.017, -0.024), (0.021, -0.022), (0.021, 0.022), (0.017, 0.024)], 6, (PX, PY + 0.36, vz), None, PIRINC, 6, kir=0.4, ad='rakor')
for y in (0.075, 0.19):                                          # duvar boyunca iki hat, kelepçeler
    tup(esya, [(-3.945, -0.02, 0.62), (-3.945, y, 0.62), (-3.945, y, L - 0.05)], [0.017], 0.045, 14, 0.09, DOKUM, 12, ad='hat')
    for z in np.arange(1.0, L, 1.15): torna(esya, [(0.0175, -0.009), (0.0205, -0.008), (0.0205, 0.008), (0.0175, 0.009)], 14, (-3.945, y, z), don((1, 0, 0), np.pi / 2), DOKUM, 13, ad='kelepce'); aralik(esya, (-4.0, y - 0.006, z - 0.006), (-3.96, y + 0.006, z + 0.006), r=0.002, mal=DOKUM, tohum=13, ad='kelepce')
torna(esya, [(0.017, 0.012), (0.034, 0.010), (0.036, 0.0)], 18, (-3.945, 0, 0.62), None, DOKUM, 14, ad='rozet')

# ---- Sıra (tek model, 15 kopya) -------------------------------------------------------------------
en, boy, yk = SR['en'] / 2, SR['boy'], SR['yuk']; OY, OB, OA = SR['oturakYuk'], SR['oturakBoy'], SR['oturakAra']; T_ = 0.027
def oluk(P, N):   # kalemlik: x=±(.09...50), z .034-.048 arası 5 mm çukur; ortada hokka yuvası düz kalır. P yerel (orta: tabla ortası)
    z = P[:, 2] + boy / 2; ust = (P[:, 1] > T_ / 2 - 1e-6) & (N[:, 1] > 0.99); ax = np.abs(P[:, 0]); a = np.clip((ax - 0.085) / 0.006, 0, 1) * np.clip((0.505 - ax) / 0.006, 0, 1); t = np.clip(1 - np.abs(z - 0.041) / 0.0075, 0, 1); dz = 0.0048 * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * a * ust; P = P.copy(); P[:, 1] -= dz
    e = np.sign(0.041 - z) * np.where(t > 0, np.clip((1 - t) / np.maximum(np.sqrt(np.clip(1 - (1 - t) ** 2, 1e-4, 1)), 1e-2), 0, 1.6), 0) * a * ust; N = birim(N + np.stack([0 * e, 0 * e, e], -1)); return P, N
zl = [0.0335, 0.0345, 0.0362, 0.0385, 0.041, 0.0435, 0.0458, 0.0475, 0.0485]; xl = [s * v for s in (-1, 1) for v in (0.085, 0.091, 0.499, 0.505)]
kutu(sira, (0, yk - T_ / 2, boy / 2), (en, T_ / 2, boy / 2), r=0.0045, seg=3, h=0.045, mal=AHSAP, tohum=1, damar=0, ek=EK_TABLA, atla=((0, 1), (0, -1), (2, 1), (2, -1), (1, -1)), bicim=oluk, ekler=(xl, None, [v - boy / 2 for v in zl]), ad='tabla')
sira.U[-1] = np.stack([sira.P[-1][:, 0] + en, sira.P[-1][:, 2]], -1)
kutu(sira, (0, yk - T_ / 2, boy / 2), (en, T_ / 2, boy / 2), r=0.0045, seg=3, h=0.045, mal=AHSAP, tohum=1, damar=0, atla=((1, 1),), ad='tabla')
aralik(sira, (-0.545, 0.600, 0.040), (0.545, 0.610, 0.345), r=0.002, h=0.05, mal=AHSAP, tohum=2, ad='goz'); aralik(sira, (-0.545, 0.610, 0.040), (0.545, 0.722, 0.050), r=0.002, h=0.05, mal=AHSAP, tohum=3, ad='goz')
for s in (-1, 1): aralik(sira, (s * 0.545 - 0.006, 0.600, 0.040), (s * 0.545 + 0.006, 0.723, 0.345), r=0.002, h=0.05, mal=AHSAP, tohum=4 + s, damar=2, ad='goz')
aralik(sira, (-0.006, 0.609, 0.050), (0.006, 0.723, 0.340), r=0.002, h=0.05, mal=AHSAP, tohum=8, damar=2, ad='goz')
oz = boy + OA; egim = lambda P, N: (P + np.stack([0 * P[:, 0], -0.006 * np.cos(P[:, 2] / (OB / 2) * 1.5) * (P[:, 1] > 0) * np.clip(1.15 - np.abs(P[:, 0]) / en, 0, 1), 0 * P[:, 0]], -1), N)
kutu(sira, (0, OY - 0.010, oz + OB / 2), (en, 0.010, OB / 2), r=0.007, seg=3, h=0.045, mal=AHSAP, tohum=11, damar=0, bicim=egim, ad='oturak')
B = don((1, 0, 0), np.radians(9)); kav = lambda P, N: (P + np.stack([0 * P[:, 0], 0 * P[:, 0], 0.010 * (P[:, 0] / en) ** 2 * -1], -1), N)
kutu(sira, (0, 0.735, oz + OB + 0.030), (en, 0.055, 0.0085), r=0.006, seg=3, h=0.045, R=B, mal=AHSAP, tohum=13, damar=0, bicim=kav, ad='sirtlik')
rb = 0.045; q = 0.0125
for s in (-1, 1):
    x = s * 0.50; yu = yk - T_ - q - 0.001
    tup(sira, [(x, 0.018, 0.055), (x, yu, 0.070), (x, yu, 0.355), (x, 0.018, 0.370)], [q], rb, 12, 0.045, BORU, 1 + (s > 0), ad='ayak')
    ya = OY - 0.020 - q - 0.001; tup(sira, [(x, 0.018, oz + 0.040), (x, ya, oz + 0.040), (x, ya, oz + OB - 0.02), (x, ya + 0.01, oz + OB + 0.004), (x, 0.80 - 0.02, oz + OB + 0.040)], [q], 0.035, 12, 0.045, BORU, 3 + (s > 0), ad='ayak'); tup(sira, [(x, ya, oz + OB - 0.045), (x, 0.018, oz + OB + 0.010)], [q], 0, 12, 0.045, BORU, 5 + (s > 0), ad='ayak')
    tup(sira, [(x, 0.125, 0.058), (x, 0.125, oz + OB - 0.004)], [q * 0.92], 0, 12, 0.05, BORU, 7 + (s > 0), ad='baglanti')
    for z in (0.055, 0.370, oz + 0.040, oz + OB + 0.010): torna(sira, [(0.0001, 0.030), (0.0135, 0.030), (0.0162, 0.026), (0.0165, 0.004), (0.0150, 0.0), (0.0001, 0.0)], 12, (x, 0.0, z), None, LASTIK, 1, ad='lastik')
    for (y, z, n) in ((yk, 0.085, 0), (yk, 0.335, 0), (OY - 0.0035, oz + 0.075, 0), (OY - 0.0035, oz + OB - 0.055, 0)): torna(sira, [(0.0001, 0.0022), (0.0030, 0.0020), (0.0056, 0.0010), (0.0066, -0.0006)], 14, (x, y, z), None, CELIK, 2, ad='civata')
    for y in (0.715, 0.757): torna(sira, [(0.0001, 0.0022), (0.0030, 0.0020), (0.0056, 0.0010), (0.0066, -0.0010)], 14, np.array([x, 0.735, oz + OB + 0.030]) + B @ np.array([0, y - 0.735, -0.0085 - 0.0082]), don((1, 0, 0), -np.pi / 2), CELIK, 2, ad='civata')
tup(sira, [(-0.50, 0.125, 0.300), (0.50, 0.125, 0.300)], [q * 0.92], 0, 12, 0.06, BORU, 9, ad='baglanti'); tup(sira, [(-0.50, 0.125, oz + 0.10), (0.50, 0.125, oz + 0.10)], [q * 0.92], 0, 12, 0.06, BORU, 10, ad='baglanti')

# ---- Öğretmen masası ------------------------------------------------------------------------------
i0 = esya.sira; e_, b_, h_ = MS['en'] / 2, MS['boy'] / 2, MS['yuk']
kutu(esya, (0, h_ - 0.015, 0), (e_, 0.015, b_), r=0.006, seg=3, h=0.045, mal=AHSAP, tohum=40, damar=0, ad='masa')
for sx in (-1, 1):
    for sz in (-1, 1): aralik(esya, (sx * (e_ - 0.075) - 0.024, 0, sz * (b_ - 0.055) - 0.024), (sx * (e_ - 0.075) + 0.024, h_ - 0.03, sz * (b_ - 0.055) + 0.024), r=0.004, h=0.05, mal=AHSAP, tohum=42 + sx + 3 * sz, damar=1, ad='masa')
fx, fz = e_ - 0.099, b_ - 0.046; yl, yh = 0.20, h_ - 0.030
for a, b in (((-fx, yh - 0.075), (fx, yh)), ((-fx, yl), (fx, yl + 0.075))): aralik(esya, (a[0], a[1], fz - 0.022), (b[0], b[1], fz), r=0.003, h=0.05, mal=AHSAP, tohum=50, damar=0, ad='masa')
for x in (-fx + 0.03, 0.0, fx - 0.03): aralik(esya, (x - 0.035, yl + 0.074, fz - 0.022), (x + 0.035, yh - 0.074, fz - 0.0005), r=0.003, h=0.05, mal=AHSAP, tohum=52 + int(x * 10), damar=1, ad='masa')
aralik(esya, (-fx, yl + 0.05, fz - 0.018), (fx, yh - 0.05, fz - 0.009), r=0.001, h=0.045, mal=AHSAP, tohum=55, damar=0, ad='masa')
for s in (-1, 1): aralik(esya, (s * (e_ - 0.070) - 0.008, yl, -b_ + 0.07), (s * (e_ - 0.070) + 0.008, h_ - 0.03, b_ - 0.07), r=0.002, h=0.05, mal=AHSAP, tohum=56 + s, damar=2, ad='masa')
aralik(esya, (0.18, yl, -b_ + 0.06), (0.20, h_ - 0.03, b_ - 0.07), r=0.002, h=0.06, mal=AHSAP, tohum=58, damar=2, ad='masa')
for k in range(3): aralik(esya, (0.203, yl + 0.01 + k * 0.173, -b_ + 0.045), (e_ - 0.081, yl + 0.175 + k * 0.173, -b_ + 0.063), r=0.003, h=0.05, mal=AHSAP, tohum=60 + k, damar=0, ad='masa')
# masanın üstü: küre, yoklama defteri, defter destesi, kalemlik
gx, gz = -0.41, -0.10; g0 = h_ - 0.0; kr = 0.128; ky = g0 + 0.052 + kr + 0.028; eg = np.radians(23.4)
torna(esya, [(0.0001, 0.034), (0.012, 0.034), (0.020, 0.030), (0.034, 0.022), (0.052, 0.019), (0.070, 0.017), (0.078, 0.012), (0.080, 0.004), (0.078, 0.0), (0.0001, 0.0)], 40, (gx, g0, gz), None, AHSAP, 70, ad='kure'); torna(esya, [(0.0065, 0.058), (0.0065, 0.036), (0.010, 0.034)], 14, (gx, g0, gz), None, PIRINC, 70, ad='kure')
Rk = don((0, 1, 0), np.radians(-28)) @ don((0, 0, 1), -eg); seg = 64; la, lo = np.meshgrid(np.linspace(-np.pi / 2, np.pi / 2, 33), np.linspace(0, 2 * np.pi, seg + 1), indexing='ij'); Nk = np.stack([np.cos(la) * np.cos(lo), np.sin(la), -np.cos(la) * np.sin(lo)], -1); esya.ekle((Nk * kr).reshape(-1, 3) @ Rk.T + np.array([gx, ky, gz]), Nk.reshape(-1, 3) @ Rk.T, np.stack([lo / (2 * np.pi), la / np.pi + 0.5], -1), izgara_yuz(33, seg + 1), KURE, 0, ad='kure')
th = np.linspace(-np.pi / 2 - 0.10, np.pi / 2 + 0.10, 40); yay = np.stack([-np.cos(th) * (kr + 0.013), np.sin(th) * (kr + 0.013), 0 * th], -1) @ Rk.T + np.array([gx, ky, gz]); tup(esya, yay, 1, 0, 8, 1, PIRINC, 71, kesit=np.array([[0.0022, -0.0075], [0.0022, 0.0075], [-0.0022, 0.0075], [-0.0022, -0.0075]]), ad='kure')
for s in (-1, 1): torna(esya, [(0.0001, 0.012), (0.004, 0.011), (0.0055, 0.007), (0.0045, 0.002), (0.0065, 0.0), (0.0065, -0.006)], 12, np.array([gx, ky, gz]) + Rk @ np.array([0, s * (kr + 0.012), 0]), Rk if s > 0 else Rk @ don((1, 0, 0), np.pi), PIRINC, 72, ad='kure')
def defter(m, en_, boy_, kal, aci, tohum, kap=DEFTER):
    Q = don((0, 1, 0), aci); m = np.asarray(m, float); kutu(esya, m + np.array([0, kal / 2, 0]), (en_ / 2 - 0.003, kal / 2 - 0.0012, boy_ / 2 - 0.003), r=0.0006, seg=1, h=0.06, R=Q, mal=KAGIT, tohum=tohum, ad='defter')
    for y in (0.0007, kal - 0.0007): kutu(esya, m + np.array([0, y, 0]), (en_ / 2, 0.0009, boy_ / 2), r=0.0006, seg=1, h=0.05, R=Q, mal=kap, tohum=tohum, ad='defter')
    kutu(esya, m + Q @ np.array([-en_ / 2 + 0.0005, kal / 2, 0]), (0.0010, kal / 2, boy_ / 2), r=0.0006, seg=1, h=0.05, R=Q, mal=kap, tohum=tohum, ad='defter')
defter((0.02, g0, 0.02), 0.26, 0.36, 0.026, 0.13, 5); yy = g0
for k in range(6): kl = R(0.006, 0.011); defter((0.36 + R(-1, 1) * 0.006, yy, 0.03 + R(-1, 1) * 0.008), 0.168, 0.235, kl, -0.12 + R(-1, 1) * 0.10, 10 + k * 9); yy += kl + 0.0004
tup(esya, [(-0.03, g0 + 0.0305, 0.14), (0.08, g0 + 0.0305, 0.06)], [0.0040], 0, 10, 0.02, PLASTIK, 4, ad='kalem')
kx, kz = 0.555, -0.16; torna(esya, [(0.0001, 0.004), (0.036, 0.004), (0.0375, 0.006), (0.0375, 0.098), (0.0388, 0.1), (0.0388, 0.0), (0.0001, 0.0)], 28, (kx, g0, kz), None, CELIK, 20, ad='kalemlik')
for k in range(5): a = k * 1.35 + 0.4; tup(esya, [(kx - 0.012 * np.cos(a), g0 + 0.006, kz - 0.012 * np.sin(a)), (kx + 0.030 * np.cos(a), g0 + 0.150 + 0.02 * np.sin(k * 2.1), kz + 0.030 * np.sin(a))], [0.0037], 0, 6, 0.03, PLASTIK, 30 + k * 11, ad='kalem')
# ince belli bardakta yarım çay, tabağı ve kaşığı
cx, cz_ = -0.225, -0.060; bg = lambda y: np.interp(y, [0.0, 0.004, 0.012, 0.024, 0.036, 0.050, 0.064, 0.078, 0.090], [0.0195, 0.0212, 0.0245, 0.0256, 0.0236, 0.0200, 0.0204, 0.0238, 0.0268]); ty_ = g0 + 0.0125
torna(esya, [(0.0001, 0.0), (0.030, 0.0), (0.036, 0.003), (0.052, 0.0105), (0.0555, 0.0135), (0.0550, 0.0148), (0.049, 0.0118), (0.034, 0.0066), (0.022, 0.0058), (0.0001, 0.0058)], 40, (cx, g0, cz_), None, PORSELEN, 0, ad='cay')
yy_ = np.linspace(0.006, 0.055, 12); torna(esya, [(0.0001, 0.006)] + [(bg(y) - 0.0021, y) for y in yy_] + [(0.0001, 0.055)], 28, (cx, ty_ - 0.0066, cz_), None, CAY, 0, ad='cay')
yy_ = np.linspace(0.0, 0.090, 22); torna(bardak, [(0.0001, 0.0)] + [(bg(y), y) for y in yy_] + [(bg(0.09) - 0.0006, 0.0909), (bg(0.09) - 0.0014, 0.0900)] + [(bg(y) - 0.0014, y) for y in yy_[::-1][1:4]], 36, (cx, ty_ - 0.0066, cz_), None, 0, 0, ad='bardak')
tup(esya, [(cx - 0.050, g0 + 0.0172, cz_ + 0.030), (cx + 0.030, g0 + 0.0138, cz_ + 0.040)], [0.0013], 0, 8, 0.02, CELIK, 90, ad='cay'); torna(esya, [(0.0001, -0.0014), (0.0050, -0.0008), (0.0062, 0.0004), (0.0050, 0.0010), (0.0001, 0.0002)], 14, (cx + 0.037, g0 + 0.0138, cz_ + 0.041), None, CELIK, 91, ad='cay')
esya.tasi(i0, don((0, 1, 0), 0.012), (MS['x'], 0, MS['z'])); bardak.tasi(0, don((0, 1, 0), 0.012), (MS['x'], 0, MS['z']))

# ---- Öğretmen sandalyesi (masanın arkasında, çekilmiş) ---------------------------------------------
i0 = esya.sira; sw, sd, sh = 0.205, 0.200, 0.452
canak = lambda P, N: (P + np.stack([0 * P[:, 0], -0.007 * (1 - np.clip(np.hypot(P[:, 0] / sw, P[:, 2] / sd), 0, 1) ** 2), 0 * P[:, 0]], -1), N)
kutu(esya, (0, sh - 0.009, 0), (sw, 0.009, sd), r=0.007, seg=3, h=0.035, mal=AHSAP, tohum=90, damar=2, bicim=canak, ad='sandalye')
for s in (-1, 1):
    kutu(esya, (s * (sw - 0.025), (sh - 0.018) / 2, sd - 0.03), (0.0165, (sh - 0.018) / 2, 0.0165), r=0.004, h=0.05, mal=AHSAP, tohum=92 + s, damar=1, ad='sandalye')
    f = lambda P, N: (P + np.stack([0 * P[:, 0], 0 * P[:, 0], -0.085 * np.clip((P[:, 1] + 0.43 - sh) / 0.43, 0, 1) ** 1.4 - 0.03 * np.clip((sh - 0.43 - P[:, 1]) / 0.45, 0, 1) ** 2], -1), N); kutu(esya, (s * (sw - 0.022), 0.43, -sd + 0.012), (0.0145, 0.43, 0.018), r=0.005, h=0.035, mal=AHSAP, tohum=95 + s, damar=1, bicim=f, ad='sandalye')
    aralik(esya, (s * (sw - 0.024) - 0.009, sh - 0.075, -sd + 0.02), (s * (sw - 0.024) + 0.009, sh - 0.019, sd - 0.03), r=0.003, h=0.05, mal=AHSAP, tohum=98 + s, damar=2, ad='sandalye'); aralik(esya, (s * (sw - 0.024) - 0.007, 0.16, -sd + 0.02), (s * (sw - 0.024) + 0.007, 0.185, sd - 0.03), r=0.003, h=0.05, mal=AHSAP, tohum=101 + s, damar=2, ad='sandalye')
aralik(esya, (-sw + 0.03, sh - 0.075, sd - 0.039), (sw - 0.03, sh - 0.019, sd - 0.021), r=0.003, h=0.05, mal=AHSAP, tohum=104, damar=0, ad='sandalye'); aralik(esya, (-sw + 0.03, 0.20, -0.008), (sw - 0.03, 0.225, 0.006), r=0.003, h=0.05, mal=AHSAP, tohum=105, damar=0, ad='sandalye')
for (yc, yh_, zc, ka) in ((0.800, 0.048, -sd - 0.062, 0.026), (0.660, 0.026, -sd - 0.030, 0.022)):
    f = lambda P, N, ka=ka: (P + np.stack([0 * P[:, 0], 0.010 * (1 - (P[:, 0] / sw) ** 2) * (P[:, 1] > 0), -ka * (1 - (P[:, 0] / sw) ** 2)], -1), birim(N + np.stack([-2 * ka * P[:, 0] / sw ** 2 * -np.sign(N[:, 2]) * (np.abs(N[:, 2]) > 0.5), 0 * P[:, 0], 0 * P[:, 0]], -1))); kutu(esya, (0, yc, zc), (sw - 0.022, yh_, 0.0085), r=0.006, seg=3, h=0.03, R=don((1, 0, 0), np.radians(-13)), mal=AHSAP, tohum=106 + int(yc * 10), damar=0, bicim=f, ad='sandalye')
esya.tasi(i0, don((0, 1, 0), np.radians(24)), (2.18, 0, 0.66))

# ---- Duvar saati ----------------------------------------------------------------------------------
sr = SA['r']; D = don((1, 0, 0), np.pi / 2); sm = np.array([SA['x'], SA['y'], 0.0])
torna(esya, [(sr - 0.010, 0.0), (sr - 0.004, 0.004), (sr, 0.014), (sr, 0.026), (sr - 0.004, 0.036), (sr - 0.011, 0.041), (sr - 0.017, 0.040), (sr - 0.020, 0.034), (sr - 0.0205, 0.022)], 72, sm, D, EMAYE, 9, ad='saat')
torna(esya, [(q_, 0.0225) for q_ in (0.0001, 0.016, 0.035, 0.065, 0.10, 0.13, sr - 0.026, sr - 0.019)], 72, sm, D, KADRAN, 0, ad='saat', uv=lambda P: np.stack([P[..., 0] / (sr - 0.02), P[..., 2] / -(sr - 0.02)], -1)); torna(esya, [(0.0001, 0.0325), (0.0045, 0.032), (0.0062, 0.029), (0.0062, 0.0225)], 18, sm, D, AKREP, 0, ad='saat')
SAATP = dict(m=[SA['x'], SA['y'], 0.0], r=sr - 0.02, z=0.0225)

# ---- Flüoresan armatürler (sönük) ------------------------------------------------------------------
for x in (-1.95, 1.95):
    for z in (1.95, 4.70, 7.45):
        i0 = esya.sira; kes_ = np.array([(-0.082, 0.0), (-0.082, 0.008), (-0.040, 0.052), (0.040, 0.052), (0.082, 0.008), (0.082, 0.0)])
        for a, b in zip(kes_[:-1], kes_[1:]):
            t = birim(b - a); n = np.array([-t[1], t[0]]); nz = 14; zz = np.linspace(-0.62, 0.62, nz); P = np.array([[(p[0], p[1], k) for p in (a, b)] for k in zz]); esya.ekle(P, np.broadcast_to((n[0], n[1], 0), P.shape), np.zeros((2 * nz, 2)), izgara_yuz(nz, 2), EMAYE, 20, np.tile([0, 0], nz), ad='armatur')
        P = np.array([[(sx * 0.082, 0, k) for sx in (-1, 1)] for k in np.linspace(-0.62, 0.62, 14)]); esya.ekle(P, np.broadcast_to((0, -1.0, 0), P.shape), np.zeros((28, 2)), izgara_yuz(14, 2), EMAYE, 20, np.zeros(28), ad='armatur')
        for s in (-1, 1):
            q_ = np.array([(p[0], p[1], s * 0.62) for p in kes_]); m_ = q_.mean(0); esya.ekle(np.vstack([m_[None], q_, q_[:1]]), np.broadcast_to((0, 0, float(s)), (8, 3)), np.zeros((8, 2)), [(0, i, i + 1) for i in range(1, 7)], EMAYE, 20, np.zeros(8), ad='armatur')
            for xx in (-0.042, 0.042): aralik(esya, (xx - 0.013, -0.040, s * 0.600 - 0.010), (xx + 0.013, 0.0, s * 0.600 + 0.010), r=0.003, mal=PLASTIK, tohum=200, ad='armatur')
            tup(esya, [(0, 0.045, s * 0.40), (0, 0.130, s * 0.40)], [0.0045], 0, 8, 0.05, EMAYE, 21, kapak=(False, False), ad='armatur')
        for xx in (-0.042, 0.042):
            tup(esya, [(xx, -0.026, -0.592), (xx, -0.026, 0.592)], [0.0130], 0, 16, 0.09, FLORESAN, int(R(0, 250)), kapak=(False, False), ad='tup')
            for s in (-1, 1): tup(esya, [(xx, -0.026, s * 0.592), (xx, -0.026, s * 0.572)], [0.0133], 0, 16, 0.01, CELIK, 22, kapak=(False, False), ad='tup')
        esya.tasi(i0, don((0, 0, 1), R(-1, 1) * 0.006) @ don((0, 1, 0), R(-1, 1) * 0.010), (x + R(-1, 1) * 0.01, H - 0.130, z + R(-1, 1) * 0.02))
        for s in (-1, 1): torna(esya, [(0.0001, -0.010), (0.016, -0.009), (0.022, -0.004), (0.023, 0.0)], 16, (x, H, z + s * 0.40), None, EMAYE, 21, ad='armatur')

# ---- Kapı, anahtar, kablo kanalı -------------------------------------------------------------------
k0, k1, kh = KP['z0'], KP['z1'], KP['h']; xk = X1
for a, b in (((xk - 0.028, 0, k0 - 0.09), (xk, kh + 0.09, k0)), ((xk - 0.028, 0, k1), (xk, kh + 0.09, k1 + 0.09)), ((xk - 0.028, kh, k0 - 0.001), (xk, kh + 0.09, k1 + 0.001))): aralik(esya, a, b, r=0.006, h=0.06, mal=KAPI, tohum=5, ad='kapi')
aralik(esya, (xk - 0.010, 0.006, k0 + 0.003), (xk + 0.01, kh - 0.003, k1 - 0.003), r=0.002, h=0.06, mal=KAPI, tohum=8, ad='kapi')
for (ya, yb) in ((0.16, 0.86), (1.02, 1.94)):
    for (za, zb) in ((k0 + 0.11, (k0 + k1) / 2 - 0.045), ((k0 + k1) / 2 + 0.045, k1 - 0.11)):
        for a, b in (((ya, za), (yb, za + 0.018)), ((ya, zb - 0.018), (yb, zb)), ((ya, za), (ya + 0.018, zb)), ((yb - 0.018, za), (yb, zb))): aralik(esya, (xk - 0.018, a[0], a[1]), (xk - 0.009, b[0], b[1]), r=0.004, seg=1, h=0.12, mal=KAPI, tohum=9, ad='kapi')
kutu(esya, (xk - 0.012, 1.02, k1 - 0.055), (0.003, 0.085, 0.018), r=0.0025, mal=PIRINC, tohum=30, ad='kapi'); tup(esya, [(xk - 0.012, 1.05, k1 - 0.055), (xk - 0.062, 1.05, k1 - 0.055), (xk - 0.062, 1.045, k1 - 0.175)], [0.0085], 0.016, 12, 0.02, PIRINC, 31, ad='kapi')
kutu(esya, (3.62, 1.32, 0.008), (0.041, 0.041, 0.009), r=0.006, seg=3, mal=PLASTIK, tohum=210, ad='anahtar'); kutu(esya, (3.62, 1.32, 0.018), (0.024, 0.027, 0.004), r=0.003, R=don((1, 0, 0), 0.10), mal=PLASTIK, tohum=212, ad='anahtar')
aralik(esya, (3.612, 1.362, 0.0), (3.628, H, 0.011), r=0.002, h=0.08, mal=PLASTIK, tohum=214, ad='anahtar'); kutu(esya, (3.62, 0.36, 0.008), (0.041, 0.041, 0.009), r=0.006, seg=3, mal=PLASTIK, tohum=211, ad='anahtar')

# ---- Tavan kablosu, elektrikli zil ------------------------------------------------------------------
for x in (-1.95, 1.95): tup(esya, [(x, H - 0.006, 0.9), (x, H - 0.006, 7.45)], [0.0075], 0, 8, 0.14, PLASTIK, 216, ad='kablo')
tup(esya, [(3.62, H - 0.006, 0.006), (3.62, H - 0.006, 0.9), (-1.95, H - 0.006, 0.9)], [0.0075], 0.02, 8, 0.14, PLASTIK, 216, ad='kablo')
for x, z in ((1.95, 0.9), (-1.95, 0.9), (3.62, 0.9)): torna(esya, [(0.0001, -0.028), (0.034, -0.028), (0.038, -0.024), (0.038, 0.0)], 20, (x, H, z), None, PLASTIK, 218, ad='kablo')
zm_ = np.array([3.10, 2.90, 0.0]); kutu(esya, zm_ + [0, -0.075, 0.022], (0.034, 0.052, 0.022), r=0.006, seg=3, h=0.03, mal=EMAYE, tohum=44, ad='zil')
torna(esya, [(0.0001, 0.058), (0.012, 0.0575), (0.034, 0.054), (0.054, 0.046), (0.068, 0.034), (0.075, 0.022), (0.077, 0.014), (0.074, 0.013), (0.066, 0.024), (0.0001, 0.040)], 44, zm_, D, CELIK, 60, ad='zil'); torna(esya, [(0.0001, 0.066), (0.0055, 0.065), (0.0075, 0.061), (0.0075, 0.057)], 12, zm_, D, CELIK, 61, ad='zil'); torna(esya, [(0.011, 0.0), (0.011, 0.045)], 12, zm_, D, CELIK, 62, ad='zil')
tup(esya, [zm_ + [0.012, -0.060, 0.030], zm_ + [0.030, -0.074, 0.030], zm_ + [0.052, -0.066, 0.028]], [0.0018], 0.01, 6, 0.02, CELIK, 63, ad='zil'); torna(esya, [(0.0001, 0.0075), (0.0055, 0.005), (0.0075, 0.0), (0.0055, -0.005), (0.0001, -0.0075)], 12, zm_ + [0.054, -0.066, 0.028], None, CELIK, 64, ad='zil'); tup(esya, [zm_ + [0, -0.127, 0.006], zm_ + [0.0, -0.22, 0.006], (3.612, 2.68, 0.006)], [0.0032], 0.02, 6, 0.08, PLASTIK, 219, ad='zil')
# ---- Unutulmuş defter: orta sütun, ikinci sıra -------------------------------------------------------
s_ = O['SIRALAR'][6]; i0 = esya.sira; ty = SR['yuk'] + 0.0008
def sayfa(yan, kat):
    def f(u, v): x = u * 0.150; k = 0.0016 + 0.0052 * np.exp(-((x - 0.028) / 0.030) ** 2) * (1 - 0.25 * kat) + 0.0040 * kat * (x / 0.15) ** 3 * (0.4 + 0.6 * v) - 0.0050 * np.exp(-x / 0.006); return np.stack([yan * x, 0.0012 + np.maximum(k, 0) - 0.0006 * kat, (v - 0.5) * 0.205 + 0 * x], -1)
    return f
for yan in (-1, 1):
    a = np.linspace(0, 1, 26); fu = sayfa(yan, 0 if yan < 0 else 0.6); u, v = np.meshgrid(a, np.linspace(0, 1, 9), indexing='ij'); P = fu(u, v); du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1); N_ = birim(np.cross(dv, du)); N_ = np.where(N_[..., 1:2] < 0, -N_, N_); esya.ekle(P, N_, np.stack([0.5 + yan * u * 0.5, v], -1), izgara_yuz(26, 9), KAGIT, 200, np.minimum(1 - u, np.minimum(v, 1 - v)) * 0.15, 4, 'acikdefter')
    alt = P.copy(); alt[..., 1] = 0.0003; q = np.stack([P[-1], alt[-1]], 1); esya.ekle(q, np.broadcast_to((yan, 0.0, 0.0), q.shape), np.zeros((q.shape[0], 2, 2)), izgara_yuz(9, 2), KAGIT, 201, np.zeros(18), 0, 'acikdefter')
    for c_, nz in ((0, -1), (-1, 1)): q = np.stack([P[:, c_], alt[:, c_]], 1); esya.ekle(q, np.broadcast_to((0.0, 0.0, float(nz)), q.shape), np.zeros((26, 2, 2)), izgara_yuz(26, 2), KAGIT, 201, np.zeros(52), 0, 'acikdefter')
kutu(esya, (0, 0.0004, 0), (0.1535, 0.0005, 0.1055), r=0.0004, seg=1, h=0.05, mal=DEFTER, tohum=10, ad='acikdefter')
tup(esya, [(0.055, 0.0100, -0.055), (0.118, 0.0088, 0.082)], [0.0036], 0, 6, 0.02, PLASTIK, 1, kapak=(False, True), ad='kursunkalem'); esya.ekle(*(lambda t, a: (np.vstack([[np.array([0.055, 0.0100, -0.055]) - t * 0.016], [np.array([0.055, 0.0100, -0.055]) + 0.0036 * (np.cos(q) * a + np.sin(q) * np.cross(t, a)) for q in np.linspace(0, 2 * np.pi, 9)]]), np.vstack([[-t], [np.cos(q) * a + np.sin(q) * np.cross(t, a) - 0.2 * t for q in np.linspace(0, 2 * np.pi, 9)]]), np.zeros((10, 2)), [(0, i, i + 1) for i in range(1, 9)]))(birim(np.array([0.063, -0.0012, 0.137])), birim(np.cross(np.array([0.063, -0.0012, 0.137]), np.array([0, 1.0, 0])))), AHSAP, 7, None, 0, 'kursunkalem')
kutu(esya, (0.205, 0.0062, -0.02), (0.019, 0.006, 0.0095), r=0.0025, seg=3, h=0.01, R=don((0, 1, 0), 0.5), mal=PLASTIK, tohum=207, ad='silgi')
esya.tasi(i0, don((0, 1, 0), s_['aci'] - 0.17), (s_['x'] + 0.245, ty, s_['z'] + 0.245))

# ---- Askılık (sağ duvar), pano (arka duvar) --------------------------------------------------------
aralik(esya, (xk - 0.020, 1.52, 1.95), (xk, 1.62, 4.35), r=0.005, h=0.06, mal=AHSAP, tohum=120, damar=2, ad='aski')
for z in np.arange(2.10, 4.30, 0.19):
    tup(esya, [(xk - 0.020, 1.585, z), (xk - 0.070, 1.590, z), (xk - 0.085, 1.640, z)], [0.0042], 0.02, 8, 0.02, CELIK, 40, ad='aski'); torna(esya, [(0.0001, 0.007), (0.006, 0.005), (0.008, 0), (0.006, -0.005), (0.0001, -0.007)], 10, (xk - 0.086, 1.645, z), None, CELIK, 41, ad='aski'); tup(esya, [(xk - 0.020, 1.555, z), (xk - 0.045, 1.535, z), (xk - 0.052, 1.560, z)], [0.0042], 0.012, 8, 0.02, CELIK, 42, ad='aski')
pz = L; aralik(esya, (-1.6, 1.05, pz - 0.012), (1.6, 2.25, pz), r=0.001, h=0.12, mal=DEFTER, tohum=60, ad='pano')
for a, b, dm in (((-1.65, 2.25), (1.65, 2.30), 0), ((-1.65, 1.0), (1.65, 1.05), 0), ((-1.65, 1.05), (-1.6, 2.25), 1), ((1.6, 1.05), (1.65, 2.25), 1)): aralik(esya, (a[0], a[1], pz - 0.028), (b[0], b[1], pz), r=0.004, h=0.08, mal=AHSAP, tohum=130 + dm, damar=dm, ad='pano')
for k in range(9): x, y = -1.35 + (k % 5) * 0.62 + R(-1, 1) * 0.06, 1.38 + (k // 5) * 0.50 + R(-1, 1) * 0.03; kutu(esya, (x, y, pz - 0.0135), (0.105, 0.1485, 0.0006), r=0.0004, seg=1, h=0.06, R=don((0, 0, 1), R(-1, 1) * 0.05), mal=KAGIT, tohum=140 + k, ad='pano')

# ---- Köşe: çöp kovası, cetvel, gönye ---------------------------------------------------------------
kv = (-3.62, 0, 0.36); torna(esya, [(0.0001, 0.006), (0.098, 0.006), (0.102, 0.010), (0.128, 0.285), (0.1305, 0.292), (0.1345, 0.294), (0.137, 0.290), (0.136, 0.285), (0.1315, 0.283), (0.1235, 0.205), (0.1262, 0.200), (0.1235, 0.195), (0.1135, 0.090), (0.1162, 0.085), (0.1135, 0.080), (0.106, 0.004), (0.103, 0.0), (0.0001, 0.0)], 48, kv, None, KOVA, 0, ad='kova')
def burusuk(m, r, t):
    q = Rast(t); la, lo = np.meshgrid(np.linspace(-np.pi / 2, np.pi / 2, 19), np.linspace(0, 2 * np.pi, 29), indexing='ij'); N = np.stack([np.cos(la) * np.cos(lo), np.sin(la), np.cos(la) * np.sin(lo)], -1); f = np.zeros(la.shape)
    for _ in range(16): e = birim(q(-1, 1, 3)); f += np.abs(((N @ e) * q(1.2, 3.4) + q(0, 1)) % 1.0 - 0.5) * q(0.10, 0.26)
    f = 1 + (f - f.mean()) * 0.9; P = N * f[..., None] * r; P[:, -1] = P[:, 0]; du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1); nn = birim(np.cross(dv, du)); nn = np.where((nn * N).sum(-1, keepdims=True) < 0, -nn, nn); nn[0], nn[-1] = (0, -1, 0), (0, 1, 0); esya.ekle(P + np.asarray(m, float), nn, np.stack([lo, la], -1) * r, izgara_yuz(19, 29), KAGIT, t, ad='burusuk')
for k, (x, y, z, r) in enumerate(((-3.66, 0.20, 0.33, 0.045), (-3.57, 0.21, 0.40, 0.040), (-3.61, 0.265, 0.35, 0.043), (-3.68, 0.25, 0.42, 0.036), (-3.30, 0.035, 0.62, 0.036))): burusuk((x, y, z), r, 300 + k)
def egik(p0, p1, y2, y3, donme=0.0):   # p0'dan p1'e uzanan ince tahta: yerel x boyuna
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float); X = birim(p1 - p0); Z = birim(np.cross(X, np.array([0.0, 1, 0]) if abs(X[1]) < 0.9 else np.array([0, 0, 1.0]))); Z = Z if Z[2] > 0 or abs(X[1]) < 0.9 else -Z; Y = np.cross(Z, X); return np.stack([X, Y, Z], -1), (p0 + p1) / 2
Rc, mc = egik((-3.115, 0.012, 0.150), (-3.050, 0.985, 0.020), 0, 0); kutu(esya, mc, (0.50, 0.0045, 0.0240), r=0.0015, h=0.04, R=Rc, mal=AHSAP, tohum=150, damar=0, ad='cetvel'); kutu(esya, mc + Rc @ np.array([0, 0.012 * np.sign(Rc[2, 1]), 0]), (0.055, 0.010, 0.009), r=0.005, seg=3, h=0.03, R=Rc, mal=AHSAP, tohum=152, damar=0, ad='cetvel')
def gonye(m, a, b, w_, t, R_, tohum):    # dik kenarları a (x) ve b (y), içi boş üçgen; w_ çerçeve eni
    hip = np.hypot(a, b); r_ic = w_; A = np.array([[0, 0], [a, 0], [0, b]], float); k = r_ic; ib = lambda x, y: (x, y); I = np.array([[k, k], [a - k * (hip + a) / b, k], [k, b - k * (hip + b) / a]])
    for s, z in ((1, t / 2), (-1, -t / 2)):
        P, F = [], []
        for i in range(3):
            j = (i + 1) % 3; n = 12; tt = np.linspace(0, 1, n)[:, None]; q0, q1 = A[i] + (A[j] - A[i]) * tt, I[i] + (I[j] - I[i]) * tt; bz = len(P); P += [q for pr in zip(q0, q1) for q in pr]; F += (izgara_yuz(n, 2) + bz).tolist()
        P = np.array(P); esya.ekle(np.c_[P, np.full(len(P), z)] @ R_.T + m, np.broadcast_to(R_ @ np.array([0, 0, s]), (len(P), 3)), P[:, ::-1] * 1.0, F, AHSAP, tohum, None, ad='gonye')
    for Q, yon in ((A, 1), (I, -1)):
        for i in range(3):
            j = (i + 1) % 3; e = birim(Q[j] - Q[i]); nn = np.array([e[1], -e[0]]) * yon; n = 12; q = Q[i] + (Q[j] - Q[i]) * np.linspace(0, 1, n)[:, None]; P = np.array([[(*p, -t / 2), (*p, t / 2)] for p in q]).reshape(-1, 3); esya.ekle(P @ R_.T + m, np.broadcast_to(R_ @ np.array([*nn, 0]), (len(P), 3)), np.stack([np.repeat(np.linspace(0, 0.5, n), 2), np.tile([0, t], n)], -1), izgara_yuz(n, 2), AHSAP, tohum, np.zeros(len(P)), ad='gonye')
gonye(np.array([2.72, 1.560, 0.010]), 0.36, 0.60, 0.052, 0.008, don((0, 0, 1), np.radians(1.6)), 160); torna(esya, [(0.0001, 0.030), (0.0035, 0.0295), (0.0035, 0.027), (0.0014, 0.0265), (0.0014, 0.0)], 10, (2.748, 2.094, 0), D, CELIK, 50, ad='civi')
# pergel (tahta pergeli): iki tahta kol, pirinç mafsal; gönyenin yanında asılı
pm = np.array([3.30, 2.135, 0.016])
for s, a in ((-1, 0.115), (1, 0.105)):
    Q = don((0, 0, 1), s * a); kutu(esya, pm + Q @ np.array([0, -0.235, s * 0.005]), (0.0125, 0.235, 0.0050), r=0.003, h=0.04, R=Q, mal=AHSAP, tohum=170 + s, damar=1, ad='pergel'); torna(esya, [(0.0001, -0.020), (0.0012, -0.018), (0.0055, 0.0), (0.0075, 0.004), (0.0075, 0.030)], 12, pm + Q @ np.array([0, -0.485, s * 0.005]), Q, CELIK, 52, ad='pergel')
torna(esya, [(0.0001, 0.030), (0.008, 0.029), (0.0125, 0.024), (0.0135, 0.018), (0.0135, 0.004), (0.010, 0.0)], 22, pm * [1, 1, 0], D, PIRINC, 53, ad='pergel'); torna(esya, [(0.0001, 0.036), (0.0035, 0.0355), (0.0035, 0.033), (0.0014, 0.0325), (0.0014, 0.0)], 10, pm * [1, 1, 0] + [0, 0.016, 0], D, CELIK, 54, ad='civi')

# ---- Saksılar --------------------------------------------------------------------------------------
def saksi(m, r, h, n, t, boy_):
    m = np.asarray(m, float); q = Rast(t); torna(esya, [(0.0001, 0.010), (r * 1.18, 0.010), (r * 1.24, 0.018), (r * 1.28, 0.018), (r * 1.22, 0.002), (r * 1.18, 0.0), (0.0001, 0.0)], 36, m, None, SAKSI, t, ad='saksi'); r0 = r * 0.72; torna(esya, [(r0, 0.011), (r * 0.965, h - 0.028), (r * 1.06, h - 0.028), (r * 1.09, h - 0.024), (r * 1.09, h - 0.003), (r * 1.06, h), (r * 0.985, h), (r * 0.96, h - 0.004), (r * 0.94, h - 0.03)], 36, m, None, SAKSI, t + 1, ad='saksi'); torna(esya, [(0.0001, h - 0.016), (r * 0.5, h - 0.018), (r * 0.95, h - 0.022)], 24, m, None, TOPRAK, t, ad='saksi')
    for k in range(n):
        a = k * 2.399 + q(-0.3, 0.3); d0 = r * 0.62 * np.sqrt((k + 0.5) / n); hb = boy_ * q(0.62, 1.05) * (1 - 0.35 * (k / n)); wd = q(0.022, 0.031); eg_ = 0.06 + 0.24 * k / n + q(0, 0.08); tw = q(-0.9, 0.9); ya_ = q(0, 6.28)
        def yaprak(u, v, a=a, d0=d0, hb=hb, wd=wd, eg_=eg_, tw=tw, ya_=ya_):
            s = u; prof = np.interp(s, [0, 0.15, 0.5, 0.8, 0.93, 1.0], [0.62, 0.78, 1.0, 0.78, 0.42, 0.02]) * wd; th = ya_ + tw * s; x = (v - 0.5) * 2; c = np.stack([np.cos(a) * (d0 + eg_ * hb * s ** 1.7), hb * s * (1 - 0.10 * eg_ * s), np.sin(a) * (d0 + eg_ * hb * s ** 1.7)], -1); yan = np.stack([np.cos(th), 0 * th, np.sin(th)], -1); on = np.stack([-np.sin(th), 0 * th, np.cos(th)], -1); return c + yan * (x * prof)[..., None] + on * (0.35 * prof * x * x + 0.0035 * np.sin(s * 17 + ya_ + x * 1.2))[..., None]
        i0_ = esya.sira; yuzey(esya, yaprak, 22, 7, 0.0022, YAPRAK, t + k * 13, ad='yaprak', olcek=(hb, wd * 2)); esya.tasi(i0_, None, m + np.array([0, h - 0.022, 0]))
saksi((-4.075, y0, 3.16), 0.078, 0.140, 10, 400, 0.40); saksi((-4.085, y0, 4.62), 0.070, 0.125, 8, 430, 0.32); saksi((-4.080, y0, 5.72), 0.082, 0.150, 12, 460, 0.46)

# ---- Kaydet ----------------------------------------------------------------------------------------
# ışık haritası yerleşimi: raf paketi
AT = 2048; pad = 3; ks = []
for i, f in enumerate(yuzler): ks.append([i, int(np.ceil(f['en'] * f['pxm'])) + 1, int(np.ceil(f['boy'] * f['pxm'])) + 1, False])
for k in ks:
    if yuzler[k[0]]['ad'] == 'zemin' or (yuzler[k[0]]['ad'] == 'yanak' and k[2] > k[1]): k[1], k[2], k[3] = k[2], k[1], True
sirali = sorted(ks, key=lambda k: -k[2]); raf = []; yb = 0
for k in sirali:
    for rf in raf:
        if rf['x'] + k[1] + pad <= AT and k[2] <= rf['h']: k += [rf['x'], rf['y']]; rf['x'] += k[1] + pad; break
    else: raf.append(dict(x=k[1] + pad, y=yb, h=k[2])); k += [0, yb]; yb += k[2] + pad
# rafların boş sağ uçlarına üst üste küçükleri yerleştirmek yerine yükseklik yeterli
AH = int(np.ceil(yb / 4) * 4); K = kabuk.dizi(); UV2 = np.zeros((kabuk.n, 2))
for i, wd, hg, dn, px, py in ks:
    f = yuzler[i]; s_ = slice(f['n0'], f['n1']); u = np.concatenate(kabuk.U)[s_] * f['pxm'] + 0.5
    if dn: u = u[:, ::-1]
    UV2[s_] = (u + np.array([px, py])) / np.array([AT, AH]); f.update(px=px, py=py, w=wd, h=hg, don=dn)
print('atlas', AT, AH, [(f['ad'], f['px'], f['py'], f['w'], f['h']) for f in yuzler if f['ad'] != 'yanak'])
K['uv2'] = UV2
c = {}
for ad, a in (('kabuk', K), ('esya', esya.dizi()), ('sira', sira.dizi()), ('petek', petek.dizi()), ('engel', engel.dizi()), ('vekil', vekil.dizi()), ('bardak', bardak.dizi())):
    for k, v in a.items(): c[f'{ad}_{k}'] = v
    print(f"{ad:7s} kose {len(a['P']):7d} ucgen {len(a['F']):7d}")
adet = {}
for ad, a, b in esya.araliklar: adet[ad] = adet.get(ad, 0) + b - a
print('esya:', dict(sorted(adet.items(), key=lambda k: -k[1])))
meta = dict(atlas=[AT, AH], yuzler=yuzler, sira=[[s['x'], 0, s['z'], s['aci']] for s in O['SIRALAR']], petek=[list(map(float, p)) for p in PET], camlar=camlar, kanat=KANAT, saat=SAATP, pencere=dict(KX=KX, KW=KW, ORT=ORT, KAYIT=KAYIT, KANX=KANX, KANW=KANW, ARA=ARA, CAMX=CAMX, UST=UST), araliklar=dict(esya=esya.araliklar, sira=sira.araliklar))
os.makedirs(os.path.join(YER, '_cikti'), exist_ok=True); np.savez(os.path.join(YER, '_cikti', 'model.npz'), meta=json.dumps(meta), **c)
