"""model.npz + pişirme sonucu -> varlik/sinif.bin (geometri), varlik/sinif_isik.bin (ışık haritası, köşe ışığı), varlik/sonda.bin (ışık sondaları).
  python3 bake/paketle.py [isik_adi]"""
import json, os, struct, sys, zlib
import numpy as np
YER = os.path.dirname(os.path.abspath(__file__)); CIK = os.path.join(YER, '_cikti'); VAR = os.path.join(YER, '..', 'varlik'); D = np.load(os.path.join(CIK, 'model.npz')); M = json.loads(str(D['meta']))
def suz(a):   # uint16 dizi (n,k): sütun içi fark, zikzak, yüksek/alçak bayt ayrı düzlem
    a = np.asarray(a, np.uint16).reshape(len(a), -1); f = np.diff(a.astype(np.int32), axis=0, prepend=0); f = ((f + 32768) % 65536 - 32768); z = ((f << 1) ^ (f >> 31)).astype(np.uint16).T.copy(); return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()
def suz2(a):  # (y,x,k) harita: iki boyutlu fark
    a = np.asarray(a, np.int32); p = np.zeros_like(a); p[1:, 1:] = a[:-1, 1:] + a[1:, :-1] - a[:-1, :-1]; p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]; f = (a - p + 32768) % 65536 - 32768; z = ((f << 1) ^ (f >> 31)).astype(np.uint16).transpose(2, 0, 1); return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()
class Paket:
    def __init__(s): s.b, s.k, s.o = {}, [], 0
    def ekle(s, ad, tur, a, **ek):
        a = np.asarray(a); v = suz2(a) if tur == 'h16' else suz(a) if tur in ('f16', 'u32') else a.tobytes(); s.b[ad] = dict(tur=tur, boy=list(a.shape), o=s.o, n=len(v), **ek); s.k.append(v); s.o += len(v)
    def yaz(s, yol, **ust):
        j = json.dumps(dict(d=s.b, **ust), separators=(',', ':')).encode(); ham = struct.pack('<I', len(j)) + j + b''.join(s.k); c = zlib.compressobj(9, zlib.DEFLATED, -15); z = c.compress(ham) + c.flush(); open(yol + '.yeni', 'wb').write(z); print(os.path.basename(yol), f'{len(ham) / 1e6:.1f} -> {len(z) / 1e6:.2f} MB')
# ---- geometri ----
def okt(n):
    n = n / np.abs(n).sum(1, keepdims=True); p = n[:, :2].copy(); m = n[:, 2] < 0; q = (1 - np.abs(n[:, [1, 0]])) * np.where(n[:, :2] >= 0, 1, -1); p[m] = q[m]; return np.clip(np.round((p * 0.5 + 0.5) * 65535), 0, 65535).astype(np.uint16)
if len(sys.argv) < 2 or sys.argv[1] != 'yalniz-isik':
    g = Paket()
    for ad in ('kabuk', 'esya', 'sira', 'petek', 'bardak'):
        P, N, U, K, F = (D[f'{ad}_{k}'] for k in 'PNUKF'); lo, hi = P.min(0) - 1e-4, P.max(0) + 1e-4; g.ekle(ad + 'P', 'f16', np.round((P - lo) / (hi - lo) * 65535).astype(np.uint16), lo=lo.tolist(), hi=hi.tolist()); g.ekle(ad + 'N', 'f16', okt(N))
        U = D['kabuk_uv2'] if ad == 'kabuk' else U; lo, hi = U.min(0), U.max(0) + 1e-6; g.ekle(ad + 'U', 'f16', np.round((U - lo) / (hi - lo) * 65535).astype(np.uint16), lo=lo.tolist(), hi=hi.tolist()); g.ekle(ad + 'K', 'u8', K.T.astype(np.uint8))
        F = F.astype(np.uint32).reshape(-1); f = np.diff(F.astype(np.int64), prepend=0); z = ((f << 1) ^ (f >> 63)).astype(np.uint32); g.ekle(ad + 'F', 'z32', np.stack([(z >> (8 * i)) & 255 for i in range(3)]).astype(np.uint8))
    g.yaz(os.path.join(VAR, 'sinif.bin'), sira=M['sira'], petek=M['petek'], camlar=M['camlar'], saat=M['saat'], atlas=M['atlas'], kanat=M['kanat'])
# ---- ışık ----
ad = sys.argv[-1] if len(sys.argv) > 1 else 'isik'; yol = os.path.join(CIK, ad + '.npz')
if not os.path.exists(yol): print('isik verisi yok:', yol); sys.exit()
L = np.load(yol); p = Paket(); ne, ns, np_ = len(D['esya_P']), len(D['sira_P']), len(D['petek_P']); TAB, ADIM = -9.0, 0.0085                      # log2 kodu: değer = 2^(TAB + kod*ADIM)
kod = lambda x: np.clip(np.round((np.log2(np.maximum(x, 2.0 ** TAB)) - TAB) / ADIM), 0, 4095).astype(np.uint16)
import scipy.sparse as sp
def ag_suz(P, N, F, Ls, tur=3):
    """Ağ üstünde gürültü alma: aynı yerdeki köşeler birleşir, komşu ağırlığı normal ve uzaklıkla; gömülü (kapkara) köşeler komşudan dolar."""
    q = np.round(P / 2e-4).astype(np.int64); nn = np.round(N * 3).astype(np.int64); _, ix = np.unique(np.concatenate([q, nn], 1), axis=0, return_inverse=True); ix = ix.ravel(); m = ix.max() + 1; say = np.bincount(ix, minlength=m); Pm = np.stack([np.bincount(ix, P[:, i], m) / say for i in range(3)], 1); Nm = np.stack([np.bincount(ix, N[:, i], m) for i in range(3)], 1); Nm /= np.maximum(np.linalg.norm(Nm, axis=1, keepdims=True), 1e-9)
    e = ix[np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])]; e = np.concatenate([e, e[:, ::-1]]); e = np.unique(e[e[:, 0] != e[:, 1]], axis=0); d = np.linalg.norm(Pm[e[:, 0]] - Pm[e[:, 1]], axis=1); w = np.exp(-((1 - (Nm[e[:, 0]] * Nm[e[:, 1]]).sum(1)) / 0.12) ** 2) / (1 + (d / 0.03) ** 2); W = sp.csr_matrix((w, (e[:, 0], e[:, 1])), (m, m)); o = []
    V = [np.stack([np.bincount(ix, l[:, i], m) / say for i in range(3)], 1) for l in Ls]; par = sum(v.sum(1) for v in V); ort = np.asarray(W @ par) / np.maximum(np.asarray(W.sum(1)).ravel(), 1e-9); gomulu = par < 0.10 * ort
    for v in V:
        gc = (~gomulu).astype(float)
        for _ in range(3): t = W @ (v * gc[:, None]); b = np.asarray(W @ gc); dol = gomulu & (b > 1e-6) & (gc < 0.5); v[dol] = (t[dol] / b[dol][:, None]) * 0.55; gc[dol] = 1
        for _ in range(tur): t = W @ v; b = np.asarray(W.sum(1)).ravel(); v = np.where((b > 1e-6)[:, None], (v + 1.0 * t / np.maximum(b, 1e-6)[:, None]) / 2.0, v)
        o.append(v[ix])
    print('  suzuldu', m, 'gomulu', int(gomulu.sum())); return o
E = [L['esya_gok'], L['esya_gunes']]; dony = lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
a, b = ag_suz(D['esya_P'], D['esya_N'], D['esya_F'], [v[:ne] for v in E]); p.ekle('esyaA', 'f16', kod(a)); p.ekle('esyaB', 'f16', kod(b))
for ad2, n, ko, taban in (('sira', ns, M['sira'], ne), ('petek', np_, M['petek'], ne + ns * len(M['sira']))):
    A, B = [], []
    for k in range(len(ko)): s = slice(taban + k * n, taban + (k + 1) * n); a, b = ag_suz(D[ad2 + '_P'], D[ad2 + '_N'], D[ad2 + '_F'], [v[s] for v in E]) if k < 1 or True else 0; A.append(a); B.append(b)
    p.ekle(ad2 + 'A', 'f16', kod(np.concatenate(A))); p.ekle(ad2 + 'B', 'f16', kod(np.concatenate(B)))
AW, AH = M['atlas']; from scipy.ndimage import gaussian_filter, distance_transform_edt
for h, k in (('A', 'kabuk_gok'), ('B', 'kabuk_gunes')):
    v = L[k + '_temiz'] if k + '_temiz' in L else L[k]; al = L[k][..., 3] > 0.5; c = v[..., :3].astype(np.float64)
    if k + '_temiz' not in L:
        for f in M['yuzler']:                                      # OIDN yoksa: yüz içinde yumuşatma
            s = np.s_[f['py']:f['py'] + f['h'], f['px']:f['px'] + f['w']]; m = al[s].astype(float); w = gaussian_filter(m, 1.6); c[s] = np.stack([gaussian_filter(c[s][..., i] * m, 1.6) for i in range(3)], -1) / np.maximum(w, 1e-4)[..., None]
    ix = distance_transform_edt(~al, return_distances=False, return_indices=True); c = c[ix[0], ix[1]]; p.ekle('kabuk' + h, 'h16', kod(c))
p.yaz(os.path.join(VAR, 'sinif_isik.bin'), tab=TAB, adim=ADIM, atlas=[AW, AH])
S = np.stack([L['sonda_gok'], L['sonda_gunes']]).reshape(2, 17, 8, 20, 6, 4, 3).mean(5); par = S.sum((0, 4, 5))   # (ışık, x, y, z, yön, rgb)
# duvara ya da eşyaya gömülü sonda: komşu ortalamasına göre çok karanlıksa komşudan doldur
from scipy.ndimage import uniform_filter
ort = uniform_filter(par, 3, mode='nearest'); kotu = par < 0.28 * ort; print('bozuk sonda', int(kotu.sum()), '/', par.size)
if kotu.any(): ix = distance_transform_edt(kotu, return_distances=False, return_indices=True); S = S[:, ix[0], ix[1], ix[2]]
o = np.zeros((20, 96, 17, 4), np.float16); o[..., 3] = 1
for i in range(2):
    for k in range(6): o[:, (i * 6 + k) * 8:(i * 6 + k + 1) * 8, :, :3] = S[i, :, :, :, k].transpose(2, 1, 0, 3)
o.tofile(os.path.join(VAR, 'sonda.bin.yeni')); [os.replace(os.path.join(VAR, a + '.yeni'), os.path.join(VAR, a)) for a in ('sinif.bin', 'sinif_isik.bin', 'sonda.bin') if os.path.exists(os.path.join(VAR, a + '.yeni'))]   # üçü aynı anda değişsin
print('sonda ort gok', S[0].mean((0, 1, 2, 3)), 'gunes', S[1].mean((0, 1, 2, 3)))
