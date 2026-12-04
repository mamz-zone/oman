#!/usr/bin/env python3
"""
render_previews.py -- renders the preview images in DCTL/previews/ by running
CinematicFilmPro.dctl itself (compiled for the CPU by harness.py) on the
synthetic scenes from scenes.py.  Nothing is painted by hand: what you see is
exactly what the DCTL computes.

    python3 render_previews.py
"""
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import derive_constants as ref
import scenes
from harness import Harness, build

OUT = Path(__file__).resolve().parent.parent / "previews"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

LOOKS = ["None (DRT only)", "Classic Warm Print", "Blockbuster Teal Orange", "Cool Fuji Style Print",
         "Bleach Bypass", "Vintage 70s Fade", "Noir Thriller", "Golden Hour", "Day for Night",
         "Black and White Film"]


def encode_di(scene_dwg):
    return ref.di_enc(scene_dwg).astype(np.float32)


def run(H, scene_di, **params):
    H.defaults()
    H.set(InSpace="IN_DWG", OutSpace="OUT_709_24", **params)
    return H.render(scene_di)


def to8(img):
    return Image.fromarray((np.clip(img, 0, 1) * 255.0 + 0.5).astype(np.uint8))


def label(im, text, size=26, pad=10, bar=True):
    im = im.copy()
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT_B, size)
    box = d.textbbox((0, 0), text, font=f)
    tw, th = box[2] - box[0], box[3] - box[1]
    if bar:
        d.rectangle([0, im.height - th - 3 * pad, im.width, im.height], fill=(0, 0, 0))
    d.text(((im.width - tw) // 2, im.height - th - 2 * pad), text, fill=(235, 235, 235), font=f)
    return im


def grid(tiles, cols, gap=6, bg=(16, 16, 16)):
    w, h = tiles[0].size
    rows = (len(tiles) + cols - 1) // cols
    out = Image.new("RGB", (cols * w + (cols + 1) * gap, rows * h + (rows + 1) * gap), bg)
    for i, t in enumerate(tiles):
        r, c = divmod(i, cols)
        out.paste(t, (gap + c * (w + gap), gap + r * (h + gap)))
    return out


def save(im, name, q=90):
    OUT.mkdir(exist_ok=True)
    p = OUT / name
    im.save(p, quality=q, optimize=True, progressive=True)
    print(f"  wrote {p.relative_to(OUT.parent)}  {im.size[0]}x{im.size[1]}  {p.stat().st_size // 1024} KB")


def main():
    t0 = time.time()
    build(opencl=False)
    H = Harness()
    sun = encode_di(scenes.sunset_spheres())
    night = encode_di(scenes.night_street())
    chart = encode_di(scenes.tech_chart())

    # 1. hero: default settings (Classic look, halation, grain, vignette)
    hero = to8(run(H, sun))
    save(hero.resize((1600, 900), Image.LANCZOS), "01_default_classic.jpg")

    # 2. every look, same scene
    tiles = []
    for i, name in enumerate(LOOKS):
        im = to8(run(H, sun, Look=i, GrainAmt=0.0))
        tiles.append(label(im.resize((640, 360), Image.LANCZOS), f"{i}  {name}", size=22, pad=8))
    save(grid(tiles, 2), "02_looks.jpg", q=88)

    # 3. before / after split (Blockbuster)
    im = to8(run(H, sun, Look="LOOK_BLOCKBUSTER", View="VIEW_SPLIT", Split=0.5))
    im = im.resize((1600, 900), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT_B, 30)
    d.text((24, 20), "Before: DRT only", fill=(240, 240, 240), font=f)
    d.text((824, 20), "After: Blockbuster look", fill=(240, 240, 240), font=f)
    save(im, "03_split_before_after.jpg")

    # 4. night: halation + bloom off / on
    off = to8(run(H, night, Look="LOOK_NONE", HalAmt=0, BloomAmt=0, GrainAmt=0, VigAmt=0))
    on = to8(run(H, night, Look="LOOK_NONE", HalAmt=0.8, HalRadius=16, BloomAmt=0.35, BloomRadius=80,
                 GrainAmt=0, VigAmt=0, GlowQ=2))
    crop = (80, 150, 1040, 690)
    pair = [label(off.crop(crop), "Halation & Bloom OFF"), label(on.crop(crop), "Halation 0.8 + Bloom 0.35")]
    save(grid(pair, 2), "04_halation_bloom.jpg")

    # 5. display rendering vs. a plain clip on a hue x exposure sweep
    sweep = scenes.hue_sweep(1200, 480)
    sweep_di = encode_di(scenes.to_dwg(sweep))
    drt = to8(run(H, sweep_di, Look="LOOK_NONE", HalAmt=0, GrainAmt=0, VigAmt=0))
    clip = to8(np.clip(sweep, 0, 1) ** (1 / 2.4))              # what a plain Rec.709 clip does
    pair = [label(clip, "Plain clip (no tone mapping): hues break and clip"),
            label(drt, "CinematicFilmPro DRT: smooth roll-off to white")]
    save(grid(pair, 1), "05_drt_vs_clip.jpg")

    # 6. technical chart through the DRT, and the false-colour view of the hero scene
    save(to8(run(H, chart, Look="LOOK_NONE", HalAmt=0, GrainAmt=0, VigAmt=0)).resize((1600, 900), Image.LANCZOS),
         "06_chart_drt.jpg")
    fc = to8(run(H, sun, View="VIEW_FALSE")).resize((1600, 900), Image.LANCZOS)
    save(fc, "07_false_color.jpg")

    # 7. grain stocks, 200 % crops of the hero scene
    tiles = []
    for gtype, name in enumerate(["Fine 35mm", "Standard 35mm", "Coarse 16mm", "Super 8"]):
        im = to8(run(H, sun, GrainType=gtype, GrainAmt=0.8, GrainAnim=0))
        c = im.crop((860, 470, 1180, 650)).resize((640, 360), Image.NEAREST)
        tiles.append(label(c, f"Grain: {name}", size=22, pad=8))
    save(grid(tiles, 2), "08_grain_stocks.jpg", q=92)

    # 8. aspect ratio mattes
    tiles = []
    for a, name in ((1, "Scope 2.39"), (5, "Flat 1.85"), (4, "Univisium 2.00"), (7, "Academy 1.33")):
        im = to8(run(H, sun, Aspect=a, GrainAmt=0.0))
        tiles.append(label(im.resize((640, 360), Image.LANCZOS), name, size=22, pad=8))
    save(grid(tiles, 2), "09_aspect_mattes.jpg", q=88)
    print(f"done in {time.time() - t0:.0f}s, out-of-bounds texture reads: {H.oob_reads()}")


if __name__ == "__main__":
    main()
