#!/usr/bin/env python3
"""
drt_prototype.py -- numpy reference of the CinematicFilmPro display rendering
transform (DRT).  Used to (1) tune the rendering-primaries, (2) derive the
display gamut-compression limits, (3) verify the tonescale anchors.

Tonescale: Michaelis-Menten "spring" curve with flare toe (after D. Siragusano,
as adopted by the ACES 2.0 Output Transform), solved in closed form so that
  f(0.18)   -> exactly c_t (display grey, ~10 nits SDR)
  f(r_hit)  -> exactly peak white
"""
import numpy as np
from derive_constants import rgb_to_rgb, npm, PRIMS, D65, OK_M1, OK_M2

def tonescale_params(peak=100.0, contrast=1.0, toe=0.04, white_stops=None):
    n, n_r = peak, 100.0
    g = 1.15 * contrast
    c, c_d, w_g = 0.18, 10.013, 0.14
    t_1 = toe
    r_hit_sdr = 128.0 if white_stops is None else 0.18 * 2.0 ** white_stops
    # HDR: scene value that reaches peak scales 1x..7x between 100 and 10000 nits (ACES 2.0 range 128..896)
    r_hit = r_hit_sdr * (1.0 + 6.0 * np.log(n / n_r) / np.log(100.0))
    m_0 = n / n_r
    m_1 = 0.5 * (m_0 + np.sqrt(m_0 * (m_0 + 4.0 * t_1)))
    w_i = np.log2(n / 100.0)
    c_t = c_d / n_r * (1.0 + w_i * w_g)
    g_ip = 0.5 * (c_t + np.sqrt(c_t * (c_t + 4.0 * t_1)))
    K = (m_1 / g_ip) ** (1.0 / g)
    s = r_hit * c * (K - 1.0) / (r_hit - K * c)
    m = m_1 * ((r_hit + s) / r_hit) ** g
    return dict(m=m, s=s, g=g, t_1=t_1, n_r=n_r, n=n, r_hit=r_hit, c_t=c_t, m_1=m_1)

def tonescale(x, P):
    x = np.maximum(x, 0.0)
    f = P["m"] * (x / (x + P["s"])) ** P["g"]
    return np.maximum(0.0, f * f / (f + P["t_1"]))   # 1.0 == 100 nits

def tonescale_inv(h, P):
    h = np.maximum(h, 0.0)
    f = 0.5 * (h + np.sqrt(h * (h + 4.0 * P["t_1"])))
    q = np.minimum((f / P["m"]) ** (1.0 / P["g"]), 0.9999)
    return P["s"] * q / (1.0 - q)

def rot(v, deg):
    a = np.radians(deg)
    return np.array([v[0] * np.cos(a) - v[1] * np.sin(a), v[0] * np.sin(a) + v[1] * np.cos(a)])

def render_primaries(outset, rotate):
    base, w = PRIMS["REC2020"]
    W = np.array(w)
    out = []
    for i in range(3):
        P = np.array(base[i])
        out.append(tuple(W + (1.0 + outset[i]) * rot(P - W, rotate[i])))
    return tuple(out)

def m_in(outset, rotate):
    prims = render_primaries(outset, rotate)
    return np.linalg.inv(npm(prims, D65)) @ npm(PRIMS["REC2020"][0], D65)

# ---- RGC style compression (ACES RGC functional form) ------------------------
def compress(d, thr, lim, pwr=1.2):
    s = (lim - thr) / ((((1.0 - thr) / (lim - thr)) ** (-pwr) - 1.0) ** (1.0 / pwr))
    nd = (d - thr) / s
    return np.where(d < thr, d, thr + s * nd / (1.0 + np.maximum(nd, 0) ** pwr) ** (1.0 / pwr))

def gamut_compress(rgb, thr, lim, pwr=1.2):
    ach = np.max(rgb, axis=-1, keepdims=True)
    safe = np.where(np.abs(ach) < 1e-10, 1.0, np.abs(ach))
    d = (ach - rgb) / safe
    cd = np.stack([compress(d[..., i], thr[i], lim[i], pwr) for i in range(3)], axis=-1)
    return np.where(np.abs(ach) < 1e-10, rgb, ach - cd * safe)

# ---- full forward DRT ----------------------------------------------------------
OUTSET = (0.20, 0.12, 0.20)
ROTATE = (-2.0, 3.0, 5.0)

RENDER_LIM = (1.12, 1.12, 1.22)
DISP_LIM = {"REC709": (1.72, 1.25, 1.17), "P3D65": (1.44, 1.24, 1.07), "REC2020": (1.10, 1.21, 1.05)}

def drt(rgb_dwg, P, outset=OUTSET, rotate=ROTATE, disp="REC709", glim=None):
    M = m_in(outset, rotate)
    r2020 = rgb_dwg @ rgb_to_rgb("DWG", "REC2020").T
    r = r2020 @ M.T
    r = gamut_compress(r, (0.90, 0.90, 0.90), RENDER_LIM)   # guard: DWG extremes into rendering space
    t = tonescale(r, P)
    o2020 = t @ np.linalg.inv(M).T
    od = o2020 @ rgb_to_rgb("REC2020", disp).T if disp != "REC2020" else o2020
    if glim is not None:
        od = gamut_compress(od, (0.80, 0.80, 0.80), glim)
    return np.clip(od, 0.0, 1.0), od

def oklab_from_disp(rgb, disp="REC709"):
    xyz = rgb @ npm(PRIMS[disp][0], D65).T
    lms = np.cbrt(xyz @ OK_M1.T)
    return lms @ OK_M2.T

if __name__ == "__main__":
    P = tonescale_params()
    print("SDR tonescale:", {k: round(float(v), 6) for k, v in P.items()})
    for x in [0.0, 0.0045, 0.18, 1.0, 16.0, P["r_hit"]]:
        print(f"  x={x:9.4f}  display={tonescale(np.array(x), P):.5f}")
    for pk in (1000.0, 4000.0):
        Q = tonescale_params(peak=pk)
        print(f"HDR {pk:.0f}: grey={float(tonescale(np.array(0.18), Q))*100:.2f} nits, "
              f"peak={float(tonescale(np.array(Q['r_hit']), Q))*100:.1f} nits, r_hit={Q['r_hit']:.1f}")
    # inverse check
    xs = np.array([0.001, 0.01, 0.18, 2.0, 50.0])
    print("inverse round-trip max err:", np.max(np.abs(tonescale_inv(tonescale(xs, P), P) - xs) / xs))
