#!/usr/bin/env python3
"""
scenes.py -- synthetic, physically plausible test scenes in scene-linear light
(DaVinci Wide Gamut), used for the preview images.  No photographs are needed,
so every pixel value is known and reproducible.

  sunset_spheres()  ray-traced spheres on sand at golden hour (skin tones,
                    saturated colours, bright speculars, soft sky light)
  night_street()    night city with lamps, neon, head/tail lights (halation)
  tech_chart()      grey-scale, hue x exposure sweep, ColorChecker, skin tones
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from derive_constants import rgb_to_rgb

M709_DWG = rgb_to_rgb("REC709", "DWG")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def to_dwg(img709):
    return (img709 @ M709_DWG.T).astype(np.float32)


def srgb_to_lin(v):
    v = np.asarray(v, float) / 255.0
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


# ColorChecker Classic, sRGB D65 8-bit (X-Rite / BabelColor published values)
COLORCHECKER = [
    (115, 82, 68), (194, 150, 130), (98, 122, 157), (87, 108, 67), (133, 128, 177), (103, 189, 170),
    (214, 126, 44), (80, 91, 166), (193, 90, 99), (94, 60, 108), (157, 188, 64), (224, 163, 46),
    (56, 61, 150), (70, 148, 73), (175, 54, 60), (231, 199, 31), (187, 86, 149), (8, 133, 161),
    (243, 243, 242), (200, 200, 200), (160, 160, 160), (122, 122, 121), (85, 85, 85), (52, 52, 52),
]
# a range of human skin reflectances (sRGB, light -> deep)
SKIN = [(255, 224, 196), (241, 194, 167), (224, 172, 138), (198, 134, 103), (161, 102, 74),
        (125, 78, 56), (94, 58, 42), (66, 41, 30)]


def _norm(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def sunset_spheres(w=1920, h=1080, seed=7):
    rng = np.random.default_rng(seed)
    fov = np.radians(30.0)
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float64)
    px = (xs + 0.5 - w / 2) / (h / 2) * np.tan(fov / 2)
    py = -(ys + 0.5 - h / 2) / (h / 2) * np.tan(fov / 2)
    cam = np.array([0.0, 0.15, 0.0])
    d = _norm(np.stack([px, py - 0.06, np.ones_like(px)], -1))

    # (centre, radius, albedo linear 709, specular)
    lin = srgb_to_lin
    spheres = [
        ((-2.55, -0.43, 7.2), 0.77, lin((194, 150, 130)), 0.06),   # light skin
        ((-0.85, -0.55, 6.2), 0.65, np.array([0.55, 0.035, 0.03]), 0.25),   # red
        ((0.75, -0.50, 6.8), 0.70, np.array([0.025, 0.07, 0.52]), 0.25),    # blue
        ((2.40, -0.45, 7.6), 0.75, np.array([0.80, 0.48, 0.035]), 0.35),    # gold
        ((-1.65, -0.86, 4.7), 0.34, lin((115, 82, 68)), 0.06),     # dark skin
        ((0.02, -0.88, 4.4), 0.32, np.array([0.82, 0.82, 0.80]), 0.15),     # white
        ((1.55, -0.86, 4.8), 0.34, np.array([0.05, 0.33, 0.07]), 0.20),     # green
        ((4.30, -0.05, 11.5), 1.15, np.array([0.02, 0.30, 0.32]), 0.20),    # teal
        ((-4.60, -0.15, 12.0), 1.05, np.array([0.38, 0.035, 0.28]), 0.20),  # magenta
    ]
    ground_y = -1.2
    sun_dir = _norm(np.array([0.72, 0.30, -0.55]))
    sun_rgb = np.array([3.1, 2.15, 1.25])            # low, warm sun
    sky_rgb = np.array([0.30, 0.40, 0.62])            # blue sky fill
    bounce = np.array([0.11, 0.085, 0.06])

    t_best = np.full((h, w), np.inf)
    obj = np.full((h, w), -1)
    for i, (c, r, _, _) in enumerate(spheres):
        oc = cam - np.array(c)
        b = np.einsum("ijk,k->ij", d, oc)
        cc = oc @ oc - r * r
        disc = b * b - cc
        t = np.where(disc > 0, -b - np.sqrt(np.maximum(disc, 0)), np.inf)
        hit = (t > 0) & (t < t_best)
        t_best[hit], obj[hit] = t[hit], i
    tg = np.where(d[..., 1] < -1e-6, (ground_y - cam[1]) / np.minimum(d[..., 1], -1e-6), np.inf)
    gh = (tg < t_best)
    t_best[gh], obj[gh] = tg[gh], 100

    out = np.zeros((h, w, 3))
    p = cam + d * np.where(np.isfinite(t_best), t_best, 0)[..., None]

    def shadow(pt):
        s = np.ones(pt.shape[:-1])
        for c, r, _, _ in spheres:
            oc = pt - np.array(c)
            b = np.einsum("...k,k->...", oc, sun_dir)
            cc = np.einsum("...k,...k->...", oc, oc) - r * r
            disc = b * b - cc
            t = -b - np.sqrt(np.maximum(disc, 0))
            # soft edge: penumbra from the closest approach distance
            closest = np.sqrt(np.maximum(cc + r * r - np.maximum(-b, 0) ** 2, 0)) - r
            soft = np.clip(closest / (0.06 + 0.04 * np.maximum(-b, 0)), 0, 1)
            s *= np.where((t > 1e-4) | (-b > 0), soft, 1.0)
        return s

    # spheres
    for i, (c, r, alb, ks) in enumerate(spheres):
        m = obj == i
        if not m.any():
            continue
        pt = p[m]
        n = _norm(pt - np.array(c))
        ndl = np.clip(n @ sun_dir, 0, 1)
        sh = shadow(pt + n * 1e-3)
        sky = (0.55 + 0.45 * n[:, 1])[:, None] * sky_rgb
        bnc = (0.5 - 0.5 * n[:, 1])[:, None] * bounce
        col = alb * (sun_rgb * (ndl * sh)[:, None] + sky + bnc)
        v = -d[m]
        hv = _norm(v + sun_dir)
        spec = np.clip(np.einsum("ij,ij->i", n, hv), 0, 1) ** 450 * (458 / 25.0) * ks * sh
        fres = ks * 0.5 * (1 - np.clip(np.einsum("ij,ij->i", n, v), 0, 1)) ** 4
        col += spec[:, None] * sun_rgb + fres[:, None] * sky_rgb * 2.0
        out[m] = col

    # ground: sand with ripples, contact occlusion, haze
    m = obj == 100
    pt = p[m]
    gx, gz = pt[:, 0], pt[:, 2]
    rip = 0.5 + 0.5 * np.sin(gz * 9.0 + np.sin(gx * 1.7) * 2.0)
    tex = 0.88 + 0.10 * rip + 0.06 * rng.standard_normal(gx.shape) * np.exp(-gz / 12)
    alb = np.array([0.36, 0.27, 0.18]) * tex[:, None]
    ao = np.ones(len(pt))
    for c, r, _, _ in spheres:
        dv = np.array(c) - pt
        dist = np.linalg.norm(dv, axis=1)
        ao *= 1 - np.clip(r * r / dist ** 2 * np.clip(dv[:, 1] / dist, 0, 1), 0, 0.9)
    sh = shadow(pt + np.array([0, 1e-3, 0]))
    col = alb * (sun_rgb * (sun_dir[1] * sh)[:, None] + sky_rgb * ao[:, None] * 0.9)
    fog = np.exp(-np.maximum(gz - 6, 0) / 30.0)[:, None]
    horizon = np.array([1.55, 1.05, 0.62])
    out[m] = col * fog + horizon * 0.55 * (1 - fog)

    # sky: warm horizon -> deep blue, a bright sunset glow and thin clouds
    m = obj == -1
    dd = d[m]
    elev = np.clip(dd[:, 1], 0, 1)
    e = elev[:, None]
    sky = np.array([1.75, 1.15, 0.66]) * np.exp(-e * 9) + np.array([0.22, 0.36, 0.78]) * (1 - np.exp(-e * 4))
    glow_dir = _norm(np.array([-0.42, 0.06, 1.0]))
    g = np.clip(dd @ glow_dir, 0, 1)
    sky += np.array([9.0, 5.2, 2.2]) * g[:, None] ** 900 + np.array([2.2, 1.3, 0.55]) * g[:, None] ** 40
    sky += np.array([60.0, 42.0, 22.0]) * (g > 0.99985)[:, None]     # the sun disc itself
    cl = np.sin(dd[:, 0] * 22 + np.sin(dd[:, 1] * 60) * 1.5) * np.exp(-((dd[:, 1] - 0.12) / 0.05) ** 2)
    sky *= (1 + 0.35 * np.clip(cl, 0, 1))[:, None]
    out[m] = sky
    return to_dwg(out)


def _text_mask(w, h, text, xy, size, stroke=0):
    im = Image.new("L", (w, h), 0)
    dr = ImageDraw.Draw(im)
    dr.text(xy, text, fill=255, font=ImageFont.truetype(FONT, size), stroke_width=stroke)
    return np.asarray(im, np.float32) / 255.0


def night_street(w=1920, h=1080, seed=3):
    rng = np.random.default_rng(seed)
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    yy = ys / h
    img = np.zeros((h, w, 3), np.float32)
    img[:] = (np.array([0.0035, 0.0055, 0.011]) * (1 - yy[..., None]) + np.array([0.008, 0.007, 0.009]) * yy[..., None])
    horizon = int(h * 0.62)
    # buildings with windows
    x = 0
    while x < w:
        bw = int(rng.uniform(140, 300))
        top = int(rng.uniform(0.12, 0.42) * h)
        img[top:horizon, x:x + bw] = np.array([0.004, 0.004, 0.005])
        for wy in range(top + 18, horizon - 30, 46):
            for wx in range(x + 14, x + bw - 30, 38):
                r = rng.uniform()
                if r < 0.45:
                    col = np.array([1.0, 0.70, 0.38]) * rng.uniform(0.6, 3.5)       # tungsten
                elif r < 0.55:
                    col = np.array([0.75, 0.95, 0.85]) * rng.uniform(0.8, 2.5)      # fluorescent
                else:
                    continue
                img[wy:wy + 24, wx:wx + 18] = col
        x += bw + int(rng.uniform(4, 30))
    # street + wet reflections
    img[horizon:] = np.array([0.006, 0.006, 0.007])
    # neon signs (thin strokes)
    m_red = _text_mask(w, h, "CINEMA", (int(w * 0.07), int(h * 0.20)), int(h * 0.13), stroke=0)
    edge = np.clip(m_red - _erode(m_red, 5), 0, 1)
    img += edge[..., None] * np.array([38.0, 1.6, 2.2])
    img += m_red[..., None] * np.array([1.2, 0.05, 0.07])
    m_blue = _text_mask(w, h, "OPEN", (int(w * 0.70), int(h * 0.30)), int(h * 0.09))
    edge = np.clip(m_blue - _erode(m_blue, 4), 0, 1)
    img += edge[..., None] * np.array([1.5, 5.0, 42.0])
    # magenta tube
    tube = np.exp(-((ys - h * 0.50) / 2.2) ** 2) * ((xs > w * 0.45) & (xs < w * 0.66))
    img += tube[..., None] * np.array([30.0, 2.0, 22.0])
    # street lamps with light pools
    for lx in (0.20, 0.50, 0.80):
        cx, cy = lx * w, h * 0.33
        img[int(cy):horizon + 40, int(cx) - 3:int(cx) + 3] = 0.003
        r2 = (xs - cx) ** 2 + (ys - cy) ** 2
        img += (r2 < 10 ** 2)[..., None] * np.array([150.0, 105.0, 55.0])
        pool = np.exp(-((xs - cx) / (w * 0.09)) ** 2 - ((ys - (horizon + 70)) / 45) ** 2) * (ys > horizon)
        img += pool[..., None] * np.array([0.55, 0.38, 0.20])
    # car: head lights and tail lights
    for cx in (0.33, 0.37):
        r2 = ((xs - cx * w) / 1.6) ** 2 + (ys - h * 0.70) ** 2
        img += (r2 < 9 ** 2)[..., None] * np.array([420.0, 400.0, 360.0])
    for cx in (0.62, 0.68):
        img += ((np.abs(xs - cx * w) < 14) & (np.abs(ys - h * 0.69) < 5))[..., None] * np.array([45.0, 0.6, 0.6])
    # wet-road reflection of everything above the horizon
    refl = img[horizon - (h - horizon):horizon][::-1] * 0.12
    img[horizon:] += refl[: h - horizon]
    return to_dwg(img)


def _erode(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r:
                out = np.minimum(out, np.roll(np.roll(m, dy, 0), dx, 1))
    return out


def hue_sweep(w, h, stops_lo=-4.0, stops_hi=8.0):
    """saturated Rec.709-boundary hues (x) at increasing exposure (y, bottom -> top)"""
    hue = (np.arange(w) + 0.5) / w
    rgb = np.clip(np.abs(((hue[:, None] * 6 + np.array([0, 4, 2])[None, :]) % 6) - 3) - 1, 0, 1)
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
    rgb = rgb / lum[:, None] * 0.18
    stops = np.linspace(stops_hi, stops_lo, h)
    return rgb[None, :, :] * (2.0 ** stops)[:, None, None]


def tech_chart(w=1920, h=1080):
    img = np.zeros((h, w, 3))
    img[:] = 0.18 * 0.25
    # grey ramp -8..+8 stops
    st = np.linspace(-8, 8, w - 80)
    img[30:120, 40:w - 40] = (0.18 * 2.0 ** st)[None, :, None]
    for s in range(-8, 9):
        x = int(40 + (s + 8) / 16 * (w - 81))
        img[120:132, x - 1:x + 2] = 0.18 * 4
    # hue x exposure sweep
    img[150:590, 40:w - 40] = hue_sweep(w - 80, 440)
    # ColorChecker
    pw, ph, gap = 150, 110, 14
    x0, y0 = 40, 620
    for i, c in enumerate(COLORCHECKER):
        r, q = divmod(i, 6)
        x, y = x0 + q * (pw + gap), y0 + r * (ph + gap)
        img[y:y + ph, x:x + pw] = srgb_to_lin(c) * (0.18 / srgb_to_lin(122))
    # skin tones at -1, 0, +1 stop
    x0 = 40 + 6 * (pw + gap) + 40
    sw = (w - 40 - x0) // len(SKIN)
    for j, e in enumerate((1, 0, -1)):
        for i, c in enumerate(SKIN):
            y = 620 + j * 150
            img[y:y + 130, x0 + i * sw:x0 + (i + 1) * sw - 6] = srgb_to_lin(c) * 0.9 * 2.0 ** e
    return to_dwg(img)


if __name__ == "__main__":
    import time
    for f in (sunset_spheres, night_street, tech_chart):
        t = time.time()
        im = f()
        print(f.__name__, im.shape, f"{time.time() - t:.1f}s", "min", im.min(), "max", im.max())
