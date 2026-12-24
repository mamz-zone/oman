"""Yordamsal ağ kitaplığı (numpy). Ölçü metre, eksenler three.js ile aynı: +x sağ, +y yukarı, +z öğrencilere doğru.
Köşe başına: konum, normal, uv1 (metre: u damar boyunca, v enine), K = (malzeme, tohum, kenara uzaklık 0..4 cm, ek)."""
import numpy as np

EK_UC, EK_TABLA = 1, 2          # ek bitleri: uç damar, sıra tablasının üstü
KENAR_MAX = 0.04

def birim(v, eps=1e-12):
    v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), eps)

def don(eksen, a):
    x, y, z = birim(np.array(eksen, float)); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])

class Ag:
    def __init__(s, ad): s.ad = ad; s.P, s.N, s.U, s.K, s.F = [], [], [], [], []; s.n = 0; s.araliklar = []
    def ekle(s, P, N, U, F, mal, tohum=0, kenar=None, ek=0, ad=None):
        P = np.asarray(P, float).reshape(-1, 3); m = len(P); N = np.asarray(N, float).reshape(-1, 3); U = np.asarray(U, float).reshape(-1, 2)
        K = np.zeros((m, 4), np.uint8); K[:, 0] = mal; K[:, 1] = tohum % 256
        k = np.full(m, KENAR_MAX) if kenar is None else np.clip(np.asarray(kenar, float).reshape(-1), 0, KENAR_MAX); K[:, 2] = np.round(k / KENAR_MAX * 255); K[:, 3] = ek
        s.P.append(P); s.N.append(birim(N)); s.U.append(U); s.K.append(K); F = np.asarray(F, np.int64).reshape(-1, 3); s.F.append(F + s.n); s.araliklar.append((ad or '', s.n, s.n + m)); s.n += m; return s
    def dizi(s):
        P, N, U, K, F = np.concatenate(s.P), np.concatenate(s.N), np.concatenate(s.U), np.concatenate(s.K), np.concatenate(s.F)
        a = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1); F = F[a > 1e-12]          # yozlaşmış üçgen kalmasın
        n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ters = np.einsum('ij,ij->i', n, N[F].sum(1)) < 0; F[ters] = F[ters][:, [0, 2, 1]]  # yön normalle aynı
        return dict(P=P, N=N, U=U, K=K, F=F)
    def tasi(s, i0, R=None, t=(0, 0, 0)):
        """i0. eklemeden sonrakileri döndürüp taşı"""
        for i in range(i0, len(s.P)):
            if R is not None: s.P[i] = s.P[i] @ R.T; s.N[i] = s.N[i] @ R.T
            s.P[i] = s.P[i] + np.asarray(t, float)
    @property
    def sira(s): return len(s.P)

def izgara_yuz(nu, nv):
    a = np.arange(nu * nv).reshape(nu, nv); q = np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4)
    return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])

def eksen(A, r, seg, h, ek=()):
    ic = A - r; th = np.linspace(0, np.pi / 4, seg + 1)[1:]; e = r * np.tan(th); n = max(2, int(np.ceil(2 * ic / h)) + 1)
    o = np.linspace(-ic, ic, n)
    if len(ek): o = np.unique(np.concatenate([o, np.clip(np.asarray(ek, float), -ic, ic)])); o = o[np.concatenate([[True], np.diff(o) > 2e-4])]
    return np.concatenate([-(ic + e)[::-1], o, ic + e])

def kutu(g, m, y, r=0.003, seg=2, h=0.045, R=None, mal=0, tohum=0, damar=None, ek=0, atla=(), bicim=None, ekler=(None, None, None), ad=None):
    """Yuvarlatılmış kutu. m orta, y yarım boylar. damar: ağaç damarının ekseni. bicim(P,N)->P,N: son biçimleme (yerel)."""
    y = np.asarray(y, float); r = min(r, y.min() * 0.95); ic = y - r; dm = int(np.argmax(y)) if damar is None else damar
    E = [eksen(y[i], r, seg, h, ekler[i] if ekler[i] is not None else ()) for i in range(3)]
    for n in range(3):
        for s in (-1, 1):
            if (n, s) in atla: continue
            u, v = (n + 1) % 3, (n + 2) % 3; A, B = np.meshgrid(E[u], E[v], indexing='ij'); q = np.zeros(A.shape + (3,)); q[..., n] = s * y[n]; q[..., u] = A; q[..., v] = B
            c = np.clip(q, -ic, ic); N = birim(q - c); P = c + r * N
            kn = np.minimum(y[u] - np.abs(A), y[v] - np.abs(B))
            if dm == n: U = np.stack([P[..., u] * 0.5, P[..., v]], -1); e = ek | EK_UC
            else: o = v if dm == u else u; U = np.stack([P[..., dm], P[..., o] + s * (y[n] + y[o])], -1); e = ek
            P, N = P.reshape(-1, 3), N.reshape(-1, 3)
            if bicim: P, N = bicim(P, N)
            if R is not None: P, N = P @ R.T, N @ R.T
            g.ekle(P + np.asarray(m, float), N, U.reshape(-1, 2) + np.array([(tohum * 0.731) % 5, (tohum * 1.377) % 3]) * (0 if ek & EK_TABLA else 1), izgara_yuz(*A.shape), mal, tohum, kn.reshape(-1), e, ad)

def aralik(g, a, b, **k):
    """İki köşesi verilen kutu"""
    a, b = np.asarray(a, float), np.asarray(b, float); kutu(g, (a + b) / 2, np.abs(b - a) / 2, **k)

def yuvarla(P, rb, aci=np.radians(18)):
    """Köşeleri rb yarıçaplı yayla dön"""
    P = [np.asarray(p, float) for p in P]; o = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; d0, d1 = birim(a - b), birim(c - b); cs = np.clip(np.dot(d0, d1), -1, 1); f = np.arccos(cs); don_ = np.pi - f
        if don_ < 0.03 or rb <= 0: o.append(b); continue
        t = min(rb / np.tan(f / 2), 0.48 * np.linalg.norm(a - b), 0.48 * np.linalg.norm(c - b)); rr = t * np.tan(f / 2); m = b + birim(d0 + d1) * rr / np.sin(f / 2); p0 = b + d0 * t; e0 = birim(p0 - m); e1 = birim((b + d1 * t) - m); k = max(2, int(np.ceil(don_ / aci)))
        w = np.arccos(np.clip(np.dot(e0, e1), -1, 1))
        for j in range(k + 1): s = j / k; o.append(m + rr * (np.sin((1 - s) * w) * e0 + np.sin(s * w) * e1) / np.sin(w))
    o.append(P[-1]); return np.array(o)

def bol(P, h):
    o = [P[0]]
    for a, b in zip(P[:-1], P[1:]):
        n = max(1, int(np.ceil(np.linalg.norm(b - a) / h)))
        for i in range(1, n + 1): o.append(a + (b - a) * i / n)
    return np.array(o)

def tup(g, P, r, rb=0.0, seg=10, h=0.06, mal=1, tohum=0, kapak=(True, True), kesit=None, ad=None, ek=0):
    """Boru süpürme. kesit: (seg,2) birim çember yerine başka kesit (metre)."""
    Y = bol(yuvarla(P, rb), h); t = np.gradient(Y, axis=0); t = birim(t); n = len(Y); up = np.array([0, 1.0, 0]) if abs(t[0][1]) < 0.9 else np.array([1.0, 0, 0]); a = birim(np.cross(up, t[0])); A, B = [], []
    for i in range(n):
        a = birim(a - t[i] * np.dot(a, t[i])); A.append(a); B.append(np.cross(t[i], a))
    A, B = np.array(A), np.array(B); th = np.linspace(0, 2 * np.pi, seg + 1); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Y, axis=0), axis=1))]); rr = np.broadcast_to(np.asarray(r, float), (n,))
    if kesit is None: C, S = np.cos(th), np.sin(th); D = A[:, None] * C[None, :, None] + B[:, None] * S[None, :, None]; Pn = Y[:, None] + D * rr[:, None, None]; N = D
    else:
        K = np.vstack([kesit, kesit[:1]]); e = np.gradient(K, axis=0); e[0] = e[-1] = K[1] - K[-2]; nn = birim(np.stack([e[:, 1], -e[:, 0]], -1)); Pn = Y[:, None] + A[:, None] * K[None, :, :1] + B[:, None] * K[None, :, 1:]; N = A[:, None] * nn[None, :, :1] + B[:, None] * nn[None, :, 1:]; seg = len(kesit)
    U = np.stack(np.broadcast_arrays(s[:, None], th[None, :] * (rr.mean()) if kesit is None else np.linspace(0, 0.1, seg + 1)[None]), -1); kn = np.minimum(s, s[-1] - s)[:, None] * np.ones(seg + 1); g.ekle(Pn, N, U, izgara_yuz(n, seg + 1), mal, tohum, kn, ek, ad)
    for uc, k in ((0, kapak[0]), (n - 1, kapak[1])):
        if not k: continue
        M = Y[uc]; nr = -t[0] if uc == 0 else t[-1]; q = np.vstack([M[None], Pn[uc]]); m = len(q); F = [(0, i, i + 1) for i in range(1, m - 1)]; g.ekle(q, np.broadcast_to(nr, q.shape), np.zeros((m, 2)), F, mal, tohum, np.zeros(m), ek, ad)

def torna(g, prof, seg=32, m=(0, 0, 0), R=None, mal=0, tohum=0, kir=np.radians(38), ad=None, ek=0, uv=None, ic=False):
    """Döndürme yüzeyi. prof: [(r, y)...]; kırıklık açısını geçen köşede normal ayrılır. ic: normal içe."""
    q = np.asarray(prof, float); d = np.diff(q, axis=0); L = np.linalg.norm(d, axis=1); q = q[np.concatenate([[True], L > 1e-7])]; d = np.diff(q, axis=0); L = np.linalg.norm(d, axis=1); nn = np.stack([d[:, 1], -d[:, 0]], -1) / L[:, None]
    x, y = q[:, 0], q[:, 1]; alan = np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y); nn = -nn if alan < 1e-9 else nn        # profil hangi yönde yazılırsa yazılsın normal dışa; düz disk yukarı bakar
    par, bas = [], 0
    for i in range(1, len(q)):
        if i == len(q) - 1 or np.arccos(np.clip(np.dot(nn[i - 1], nn[i]), -1, 1)) > kir: par.append((bas, i)); bas = i
    th = np.linspace(0, 2 * np.pi, seg + 1); s = np.concatenate([[0], np.cumsum(L)])
    for a, b in par:
        k = q[a:b + 1]; w = np.zeros_like(k); w[:-1] += nn[a:b]; w[1:] += nn[a:b]; w = birim(w) * (-1 if ic else 1); C, S = np.cos(th), np.sin(th)
        P = np.stack([k[:, None, 0] * C, np.broadcast_to(k[:, None, 1], (len(k), seg + 1)), k[:, None, 0] * S], -1); N = np.stack([w[:, None, 0] * C, np.broadcast_to(w[:, None, 1], (len(k), seg + 1)), w[:, None, 0] * S], -1)
        U = np.stack(np.broadcast_arrays(s[a:b + 1][:, None], th[None] * max(0.004, k[:, 0].mean())), -1) if uv is None else uv(P); kn = np.minimum(s[a:b + 1] - s[a], s[b] - s[a:b + 1])[:, None] * np.ones(seg + 1); P, N = P.reshape(-1, 3), N.reshape(-1, 3)
        if R is not None: P, N = P @ R.T, N @ R.T
        g.ekle(P + np.asarray(m, float), N, U, izgara_yuz(len(k), seg + 1), mal, tohum, kn, ek, ad)

def yuzey(g, f, nu, nv, kalin=0.0, mal=0, tohum=0, ad=None, ek=0, olcek=(1, 1)):
    """Parametrik yüzey f(u,v)->(...,3), isteğe bağlı kalınlık (iki yüz + kenar)."""
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); P = f(u, v); du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = birim(np.cross(du, dv)); U = np.stack([u * olcek[0], v * olcek[1]], -1); kn = np.minimum(np.minimum(u, 1 - u) * olcek[0], np.minimum(v, 1 - v) * olcek[1]); F = izgara_yuz(nu, nv)
    if kalin <= 0: g.ekle(P, N, U, F, mal, tohum, kn, ek, ad); return
    A, B = P + N * kalin / 2, P - N * kalin / 2; g.ekle(A, N, U, F, mal, tohum, kn, ek, ad); g.ekle(B, -N, U + 0.37, F, mal, tohum, kn, ek, ad)
    for c in (np.s_[0, :], np.s_[-1, :], np.s_[:, 0], np.s_[:, -1]):
        a, b = A[c], B[c]; n = len(a); q = np.stack([a, b], 1); t = birim(np.gradient(a, axis=0)); nn = np.cross(t, N[c]); ort = (a - P.reshape(-1, 3).mean(0)); nn = nn * np.sign((nn * ort).sum(-1).mean() or 1); g.ekle(q, np.repeat(nn[:, None], 2, 1), np.stack([np.repeat(U[c][:, :1], 2, 1), np.tile([0, kalin], (n, 1))], -1).reshape(-1, 2), izgara_yuz(n, 2), mal, tohum, np.zeros(2 * n), ek, ad)

def yuzey_agi(f, X, Y, Z):
    """Düzgün olmayan ızgarada yüzey ağı (surface nets). f: (...,3)->işaretli uzaklık. Dönen: P, N, F."""
    G = np.stack(np.meshgrid(X, Y, Z, indexing='ij'), -1); V = f(G); ic = V < 0; nx, ny, nz = V.shape
    top = np.zeros((nx - 1, ny - 1, nz - 1, 3)); say = np.zeros((nx - 1, ny - 1, nz - 1)); k = [(i, j, l) for i in (0, 1) for j in (0, 1) for l in (0, 1)]
    al = lambda A, o: A[o[0]:nx - 1 + o[0], o[1]:ny - 1 + o[1], o[2]:nz - 1 + o[2]]
    for a in k:
        for e in range(3):
            if a[e]: continue
            b = tuple(1 if i == e else a[i] for i in range(3)); va, vb = al(V, a), al(V, b); kes = (va < 0) != (vb < 0); t = np.where(kes, va / np.where(kes, va - vb, 1), 0); p = al(G, a) + (al(G, b) - al(G, a)) * t[..., None]; top += np.where(kes[..., None], p, 0); say += kes
    var = say > 0; idx = -np.ones(var.shape, int); idx[var] = np.arange(var.sum()); P = top[var] / say[var][:, None]; F = []
    for e in range(3):
        u, v = (e + 1) % 3, (e + 2) % 3; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[e], s1[e] = slice(0, -1), slice(1, None); a, b = ic[tuple(s0)], ic[tuple(s1)]; d = np.argwhere(a != b); d = d[(d[:, u] > 0) & (d[:, v] > 0) & (d[:, u] < [nx, ny, nz][u] - 1) & (d[:, v] < [nx, ny, nz][v] - 1)]
        def hc(du, dv): q = d.copy(); q[:, u] -= du; q[:, v] -= dv; return idx[q[:, 0], q[:, 1], q[:, 2]]
        q = np.stack([hc(1, 1), hc(0, 1), hc(0, 0), hc(1, 0)], -1); F += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    F = np.concatenate(F); e = 4e-4; N = np.stack([f(P + np.eye(3)[i] * e) - f(P - np.eye(3)[i] * e) for i in range(3)], -1); return P, birim(N), F

# işaretli uzaklıklar
def s_kapsul(p, a, b, r): a, b = np.asarray(a, float), np.asarray(b, float); pa, ba = p - a, b - a; h = np.clip((pa @ ba) / (ba @ ba), 0, 1); return np.linalg.norm(pa - ba * h[..., None], axis=-1) - r
def s_kutu(p, m, y, r=0.0): q = np.abs(p - np.asarray(m, float)) - (np.asarray(y, float) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def s_birles(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

class Rast:
    """Tohumlu üreteç"""
    def __init__(s, t): s.g = np.random.default_rng(t)
    def __call__(s, a=0.0, b=1.0, n=None): return s.g.uniform(a, b, n)
