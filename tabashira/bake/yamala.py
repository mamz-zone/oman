"""Yüksek örnekli pişirmeyi olduğu gibi al, yalnız sonradan yeri değişen küçük eşyanın çevresini taslaktan tamamla.
  python3 bake/yamala.py <iyi> <taslak> <cikti> x,y,z,yaricap [x,y,z,yaricap ...]"""
import json, os, sys
import numpy as np
C = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_cikti'); iyi, kaba, cik = sys.argv[1:4]; D = np.load(os.path.join(C, 'model.npz')); M = json.loads(str(D['meta'])); P = [D['esya_P']]
for ad in ('sira', 'petek'):
    for q in M[ad]: a = q[3]; P.append(D[ad + '_P'] @ np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]).T + q[:3])
P = np.concatenate(P); A, B = np.load(os.path.join(C, iyi + '.npz')), np.load(os.path.join(C, kaba + '.npz')); assert len(A['esya_gok']) == len(P) == len(B['esya_gok']); w = np.zeros(len(P))
for s in sys.argv[4:]: x = np.array([float(v) for v in s.split(',')]); w = np.maximum(w, np.clip((1.35 - np.linalg.norm(P - x[:3], axis=1) / x[3]) / 0.35, 0, 1))
o = {k: A[k] for k in A.files}
for k in ('esya_gok', 'esya_gunes'): o[k] = (A[k] * (1 - w[:, None]) + B[k] * w[:, None]).astype(np.float32)
np.savez(os.path.join(C, cik + '.npz'), **o); print('yamalanan kose', int((w > 0).sum()), '/', len(P))
