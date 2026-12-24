"""Yüksek örnekli eski pişirmeyi yeni geometriye taşı: konumu ve normali aynı köşe temiz değeri alır, kalanı taslaktan gelir.
  python3 bake/aktar.py isik1 isik2t isik3"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
YER = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(YER, '_cikti'); iyi, kaba, cik = sys.argv[1:4]
def dunya(yol):
    D = np.load(yol); M = json.loads(str(D['meta'])); P, N = [D['esya_P']], [D['esya_N']]; dy = lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    for ad in ('sira', 'petek'):
        for q in M[ad]: R = dy(q[3]); P.append(D[ad + '_P'] @ R.T + q[:3]); N.append(D[ad + '_N'] @ R.T)
    return np.concatenate(P), np.concatenate(N)
Pe, Ne = dunya(os.path.join(C, 'eski', 'model_eski.npz')); Py, Ny = dunya(os.path.join(C, 'model.npz')); A, B = np.load(os.path.join(C, iyi + '.npz')), np.load(os.path.join(C, kaba + '.npz')); assert len(A['esya_gok']) == len(Pe) and len(B['esya_gok']) == len(Py), (len(A['esya_gok']), len(Pe), len(B['esya_gok']), len(Py))
ag = cKDTree(np.c_[Pe, Ne * 0.004]); u, i = ag.query(np.c_[Py, Ny * 0.004], distance_upper_bound=0.0004); var = np.isfinite(u); print(f'tasinan kose %{100 * var.mean():.1f}'); o = {}
for k in ('gok', 'gunes'):
    v = B['esya_' + k].astype(np.float64).copy(); e = A['esya_' + k]; s = v[var].mean(0) / np.maximum(e[i[var]].mean(0), 1e-9); print(k, 'renk duzeltmesi', s.round(3)); v[var] = e[i[var]] * s; o['esya_' + k] = v.astype(np.float32)
    r = B['kabuk_' + k][..., :3].reshape(-1, 3).mean(0) / A['kabuk_' + k][..., :3].reshape(-1, 3).mean(0); h = A['kabuk_' + k].copy(); h[..., :3] *= r; o['kabuk_' + k] = h; q = B['sonda_' + k].mean(0) / A['sonda_' + k].mean(0); o['sonda_' + k] = (A['sonda_' + k] * q).astype(np.float32)
np.savez(os.path.join(C, cik + '.npz'), yeni=~var, **o); print('yazildi', cik)
