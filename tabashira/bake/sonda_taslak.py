"""Pişirme bitene kadar kullanılan kaba sonda verisi (eski ortam() formülünden)."""
import numpy as np, os
YER = os.path.dirname(os.path.abspath(__file__)); X, Y, Z = np.meshgrid(np.linspace(-3.92, 3.92, 17), np.linspace(0.06, 3.24, 8), np.linspace(0.07, 9.33, 20), indexing='ij'); P = np.stack([X, Y, Z], -1)
ax = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float); o = np.zeros((20, 96, 17, 4), np.float16); o[..., 3] = 1
for k, n in enumerate(ax):
    x = P[..., 0] + 4; l = np.stack([np.full(X.shape, -4.0), np.full(X.shape, 1.9), np.clip(P[..., 2], 1.8, 8.6)], -1) - P; l /= np.linalg.norm(l, axis=-1, keepdims=True); w = np.maximum(0, (l @ n) * .6 + .4) / (1 + .16 * x * x)
    g = np.array([.55, .62, .70]) * w[..., None] * .85; s = np.array([.50, .36, .22]) * (.10 + .10 * max(0, -n[1]) + .05 * n[2]) * np.ones(X.shape)[..., None]
    for i in range(8): o[:, k * 8 + i, :, :3] = g[:, i, :].transpose(1, 0, 2); o[:, 48 + k * 8 + i, :, :3] = s[:, i, :].transpose(1, 0, 2)
os.makedirs(os.path.join(YER, '..', 'varlik'), exist_ok=True); o.tofile(os.path.join(YER, '..', 'varlik', 'sonda.bin')); print(o.nbytes)
