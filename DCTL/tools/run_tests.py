#!/usr/bin/env python3
"""
run_tests.py -- builds CinematicFilmPro.dctl (lint + gcc + g++ + clang/OpenCL)
and checks its numerics against independent references.

    python3 run_tests.py            # everything; exit code 1 on any failure

The references are the numpy formulas in derive_constants.py / drt_prototype.py,
written straight from the manufacturers' documents (see README.md).
"""
import sys
import time

import numpy as np

from harness import Harness, build
import derive_constants as ref
import drt_prototype as proto

RESULTS = []


def check(name, ok, detail=""):
    RESULTS.append((name, bool(ok)))
    print(f"  {'PASS' if ok else 'FAIL'}  {name}" + (f"   [{detail}]" if detail else ""))


# DCTL input index -> (reference encoder, published 18% grey code value, source gamut)
SPACES = {
    0: ("DaVinci Intermediate", ref.di_enc, 0.336, "DWG"),
    1: ("ACEScct", ref.acescct_enc, 0.4135, "AP1"),
    3: ("ARRI LogC3", ref.logc3_enc, 0.391, "AWG3"),
    4: ("ARRI LogC4", ref.logc4_enc, 0.278, "AWG4"),
    5: ("Sony S-Log3 / SG3.Cine", ref.slog3_enc, 420.0 / 1023.0, "SG3C"),
    6: ("Sony S-Log3 / SG3", ref.slog3_enc, 420.0 / 1023.0, "SG3"),
    7: ("Panasonic V-Log", ref.vlog_enc, 0.423, "VGAMUT"),
    8: ("Canon Log 3", ref.clog3_enc, 0.343, "CGAMUT"),
    9: ("RED Log3G10", ref.log3g10_enc, 1.0 / 3.0, "RWG"),
    10: ("Blackmagic Film Gen5", ref.bmdfilm5_enc, 0.3835616, "BMDWG5"),
    11: ("Fujifilm F-Log", ref.flog_enc, 0.459, "REC2020"),
    12: ("Fujifilm F-Log2", ref.flog2_enc, 0.3910072, "REC2020"),
    13: ("DJI D-Log", ref.dlog_enc, 0.399, "DGAMUT"),
    14: ("Apple Log", ref.applelog_enc, 0.488, "REC2020"),
}


def test_curves(H):
    print("\n[1] transfer functions vs. manufacturer formulas")
    lin = np.concatenate([-np.geomspace(1e-4, 0.01, 20), [0.0], np.geomspace(1e-5, 300.0, 400)])
    for idx, (name, enc, grey, _) in SPACES.items():
        e_dctl = np.array([H.lib.h_curve_enc(float(x), idx) for x in lin])
        e_ref = enc(lin)
        valid = e_ref > -0.5            # Apple Log clamps below its toe
        err_enc = np.max(np.abs(e_dctl - e_ref)[valid])
        back = np.array([H.lib.h_curve_dec(float(v), idx) for v in e_ref[valid]])
        x = lin[valid]
        keep = x >= (-0.05 if idx != 14 else -0.05641088)
        if idx == 11:   # F-Log: Fujifilm's published segments do not meet at the breakpoint
            keep &= (x < 0.00080) | (x > 0.00100)
        rt = np.max(np.abs(back[keep] - x[keep]) / np.maximum(np.abs(x[keep]), 1e-3))
        g = H.lib.h_curve_enc(0.18, idx)
        ok = err_enc < 2e-6 and rt < 2e-4 and abs(g - grey) < 2e-3
        check(f"{name:26s} encode/decode", ok, f"enc err {err_enc:.1e}, round-trip {rt:.1e}, grey {g:.4f} (pub. {grey:.4f})")


def test_matrices(H):
    print("\n[2] camera gamut -> DaVinci Wide Gamut (decode of reference-encoded colours)")
    rng = np.random.default_rng(1)
    for idx, (name, enc, _, gamut) in SPACES.items():
        M = ref.rgb_to_rgb(gamut, "DWG") if gamut != "DWG" else np.eye(3)
        worst = 0.0
        for _ in range(40):
            L = rng.uniform(0.002, 4.0, 3)
            code = enc(L)
            got = H.decode(code, idx)
            want = M @ L
            worst = max(worst, np.max(np.abs(got - want) / np.maximum(np.abs(want), 0.02)))
            back = H.encode_scene(got, idx)
            worst = max(worst, np.max(np.abs(back - code)) * 10)
        check(f"{name:26s} matrix + curve", worst < 1e-3, f"worst rel. err {worst:.1e}")


def test_identity(H):
    print("\n[3] neutral settings = pure colour-space transform (scene / LMT mode)")
    rng = np.random.default_rng(2)
    for idx in list(SPACES) + [2]:
        H.neutral()
        H.set(InSpace=idx, OutSpace="OUT_SAME")
        img = rng.uniform(0.05, 0.9, (6, 7, 3)).astype(np.float32)
        if idx == 2:
            img = rng.uniform(0.0, 4.0, (6, 7, 3)).astype(np.float32)
        out = H.render(img)
        err = np.max(np.abs(out - img) / np.maximum(np.abs(img), 0.05))
        check(f"input {idx:2d} -> same, identity", err < 2e-4, f"max rel. err {err:.1e}")


def test_tonescale(H):
    print("\n[4] tonescale anchors and inverse")
    p = H.ts_params()
    check("default SDR constants == closed-form solve", np.allclose(p[:5], p[5:], rtol=2e-6),
          f"m {p[0]:.7f}/{p[5]:.7f}  s {p[1]:.7f}/{p[6]:.7f}")
    g = H.lib.h_ts(0.18, 100, 1, 0.04, 9.47393119)
    w = H.lib.h_ts(0.18 * 2 ** 9.47393119, 100, 1, 0.04, 9.47393119)
    check("SDR: 18% grey -> 10.013 nits", abs(g - 0.10013) < 1e-5, f"{g * 100:.4f} nits")
    check("SDR: white point (128) -> 100 nits", abs(w - 1.0) < 1e-4, f"{w * 100:.3f} nits")
    g = H.lib.h_ts(0.18, 1000, 1, 0.04, 9.47393119)
    w = H.lib.h_ts(0.18 * 2 ** 9.47393119 * 4.0, 1000, 1, 0.04, 9.47393119)
    check("HDR 1000: grey ~14.7 nits, white -> 1000 nits", abs(g - 0.146706) < 2e-4 and abs(w - 10) < 2e-3,
          f"grey {g * 100:.2f} nits, white {w * 100:.1f} nits")
    xs = np.geomspace(1e-4, 100, 60)
    worst = 0.0
    for peak in (100.0, 600.0, 1000.0, 4000.0):
        for con, toe in ((1.0, 0.04), (0.6, 0.0), (1.6, 0.2)):
            for x in xs:
                y = H.lib.h_ts(float(x), peak, con, toe, 9.47393119)
                xb = H.lib.h_ts_inv(y, peak, con, toe, 9.47393119)
                worst = max(worst, abs(xb - x) / x)
    check("inverse(forward(x)) == x  (12 parameter sets)", worst < 2e-3, f"worst rel. err {worst:.1e}")
    mono = True
    for con in (0.6, 1.0, 1.6):
        ys = [H.lib.h_ts(float(x), 100, con, 0.04, 9.47393119) for x in np.geomspace(1e-5, 1e4, 300)]
        mono &= bool(np.all(np.diff(ys) >= 0))
    check("tonescale monotonic", mono)


def test_drt_vs_prototype(H):
    print("\n[5] DRT (DCTL) vs. numpy prototype used for tuning")
    rng = np.random.default_rng(3)
    P = proto.tonescale_params()
    worst = 0.0
    for _ in range(300):
        c = rng.uniform(-0.05, 1.0, 3) * 2 ** rng.uniform(-6, 7)
        _, od = proto.drt(c[None, :], P, disp="REC709", glim=proto.DISP_LIM["REC709"])
        want = np.maximum(od[0], 0)
        got = H.drt(c, prim=0, hue_lock=0.0)
        worst = max(worst, np.max(np.abs(got - want)))
    check("Rec.709 display-linear output matches prototype", worst < 2e-4, f"max abs err {worst:.1e}")

    H.neutral()
    grey = H.output([0.18] * 3, 3, 0)
    check("18% grey -> Rec.709 code 0.3833 (ACES-like 10 nits)", np.allclose(grey, 0.38333, atol=5e-4),
          f"{grey[0]:.4f}")
    srgb = H.output([0.18] * 3, 5, 0)
    check("18% grey -> sRGB 0.3494", np.allclose(srgb, 0.34941, atol=5e-4), f"{srgb[0]:.4f}")
    pq = H.output([0.18] * 3, 9, 0, peak=1000.0)
    m1, m2, c1, c2, c3 = 0.1593017578125, 78.84375, 0.8359375, 18.8515625, 18.6875
    y = (14.6706 / 10000) ** m1
    want_pq = ((c1 + c2 * y) / (1 + c3 * y)) ** m2
    check("18% grey -> PQ @1000 nits ~14.7 nits", abs(pq[0] - want_pq) < 1e-3, f"{pq[0]:.4f} vs {want_pq:.4f}")
    white = H.output([1e4] * 3, 9, 0, peak=1000.0)
    check("PQ: no value above the 1000-nit peak", white[0] <= 0.7518 + 1e-4, f"code {white[0]:.4f}")
    hlg = H.output([1e4] * 3, 11, 0, peak=1000.0)
    check("HLG: scene white -> HLG 1.0", abs(hlg[0] - 1.0) < 2e-3, f"{hlg[0]:.4f}")
    worst = 0.0
    for s in (0, 3, 9, 14):
        for o in (3, 4, 5, 6, 7, 8, 9, 10, 11):
            for v in (1e-4, 0.01, 0.18, 1.0, 20.0):
                out = H.output([v] * 3, o, s)
                worst = max(worst, float(np.ptp(out)))
    check("neutral stays neutral on every display output", worst < 1e-5, f"max chroma {worst:.1e}")


def test_rec709_roundtrip(H):
    print("\n[6] Rec.709 video input: inverse DRT -> forward DRT")
    H.neutral()
    H.set(InSpace="IN_REC709", OutSpace="OUT_SAME")
    g = np.linspace(0, 1, 9, dtype=np.float32)
    cube = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)
    img = cube.reshape(27, 27, 3)
    out = H.render(img)
    err = np.abs(out - img).reshape(-1, 3).max(1)
    check("9x9x9 cube round-trip (all of [0,1]^3)", err.max() < 2e-4,
          f"median {np.median(err):.1e}, p99 {np.percentile(err, 99):.1e}, max {err.max():.1e}")
    ramp = np.linspace(0, 1, 256, dtype=np.float32)
    img = np.repeat(ramp[None, :, None], 3, axis=2)
    out = H.render(img)
    check("grey ramp round-trip", np.max(np.abs(out - img)) < 5e-4, f"max {np.max(np.abs(out - img)):.1e}")


def test_robustness(H):
    print("\n[7] robustness: NaN / Inf / extreme values, bounds of every texture read")
    H.defaults()
    H.set(BloomAmt=1.0, BloomRadius=250, HalRadius=100, CA=12, GlowQ=3, View="VIEW_FINAL")
    bad = np.zeros((9, 11, 3), np.float32)
    bad[0, 0] = [np.nan, 0, 1]
    bad[1, 1] = [np.inf, -np.inf, np.nan]
    bad[2, 2] = [1e30, -1e30, 3e38]
    bad[3, 3] = [-5, -5, -5]
    bad[4, 4] = [65504, 65504, 65504]
    bad[5:] = 0.5
    finite = True
    for ins in range(16):
        for outs in range(12):
            H.set(InSpace=ins, OutSpace=outs)
            o = H.render(bad)
            finite &= bool(np.all(np.isfinite(o)))
    check("output finite for all 16 inputs x 12 outputs", finite)
    for view in range(4):
        for aspect in range(8):
            H.set(View=view, Aspect=aspect, InSpace=0, OutSpace=3)
            o = H.render(bad)
            finite &= bool(np.all(np.isfinite(o)))
    check("output finite in every view / matte", finite)
    oob0 = H.oob_reads()
    for w, h in ((1, 1), (2, 3), (3, 1), (17, 5), (64, 36)):
        H.set(View=1, Split=0.37)
        H.render(np.full((h, w, 3), 0.7, np.float32))
        H.set(View=0)
        H.render(np.full((h, w, 3), 0.7, np.float32))
    check("no out-of-bounds texture reads (any size, max radii, CA, split)", H.oob_reads() == oob0,
          f"{H.oob_reads() - oob0} reads")


def test_features(H):
    print("\n[8] creative features behave as specified")
    # white balance
    grey = np.array([0.18, 0.18, 0.18])
    check("white balance 0/0 is identity", np.allclose(H.wb(grey, 0, 0), grey, atol=1e-7))
    warm, cool = H.wb(grey, 0.5, 0), H.wb(grey, -0.5, 0)
    check("Temperature + warms, - cools", warm[0] > warm[2] and cool[2] > cool[0],
          f"+0.5 -> R/B {warm[0] / warm[2]:.3f}, -0.5 -> R/B {cool[0] / cool[2]:.3f}")
    mag = H.wb(grey, 0, 0.5)
    check("Tint + adds magenta", mag[1] < mag[0] and mag[1] < mag[2], f"{np.round(mag, 4)}")
    # contrast keeps grey and black, stays positive
    ok = abs(H.lib.h_contrast(0.18, 1.5) - 0.18) < 1e-6 and H.lib.h_contrast(0.0, 1.5) == 0.0
    xs = np.geomspace(1e-6, 100, 200)
    for con in (0.5, 1.5, 2.4):
        ys = np.array([H.lib.h_contrast(float(x), con) for x in xs])
        ok &= bool(np.all(ys > 0) and np.all(np.diff(ys) > 0))
    check("contrast: grey fixed, black fixed, positive, monotonic", ok)
    # ACES RGC: in-gamut untouched, out-of-gamut pulled in
    inside = np.array([0.3, 0.2, 0.1])
    out_ap1 = np.array([0.8, -0.05, 0.02]) @ ref.rgb_to_rgb("AP1", "DWG").T
    a = H.rgc(inside)
    b = ref.rgb_to_rgb("DWG", "AP1") @ H.rgc(out_ap1)
    check("RGC: in-gamut unchanged, negative AP1 component removed", np.allclose(a, inside, atol=1e-6) and b.min() >= -1e-6,
          f"AP1 after RGC {np.round(b, 4)}")
    # Oklab round trip and white
    lab = H.oklab([1, 1, 1])
    check("Oklab: DWG white -> L=1, a=b=0", np.allclose(lab, [1, 0, 0], atol=2e-6), f"{lab}")
    rng = np.random.default_rng(4)
    worst = max(np.max(np.abs(H.oklab_inv(H.oklab(c)) - c)) for c in rng.uniform(0, 2, (50, 3)))
    check("Oklab round trip", worst < 1e-5, f"{worst:.1e}")

    # grain statistics
    n = np.array([H.lib.h_noise(x * 0.37 + 0.11, y * 0.53 + 0.07, 12345) for x in range(160) for y in range(160)])
    check("grain noise: mean 0, unit variance", abs(n.mean()) < 0.03 and abs(n.std() - 1) < 0.03,
          f"mean {n.mean():+.3f}, std {n.std():.3f}")
    img = np.full((540, 96, 3), 0.336, np.float32)      # 540 lines: lattice = 0.5 px x size
    H.neutral()
    H.set(InSpace=0, OutSpace=1, GrainAmt=1.0, GrainSize=4.0, GrainColor=0.0, GrainAnim=0)
    o = H.render(img)
    lin = np.log2(np.maximum([[ref_di_dec(v) for v in row] for row in o[..., 1]], 1e-6) / 0.18)
    ac1 = np.corrcoef(lin[:, :-1].ravel(), lin[:, 1:].ravel())[0, 1]
    ac9 = np.corrcoef(lin[:, :-9].ravel(), lin[:, 9:].ravel())[0, 1]
    mono = np.allclose(o[..., 0], o[..., 2], atol=1e-6)
    check("grain: ~0.12 stop RMS at amount 1, soft clumps, monochrome at colour 0",
          abs(lin.std() - 0.12) < 0.02 and 0.3 < ac1 < 0.95 and abs(ac9) < 0.1 and mono,
          f"RMS {lin.std():.3f} st, autocorr lag1 {ac1:.2f}, lag9 {ac9:+.2f}")
    H.set(GrainAnim=1)
    o1 = H.render(img)
    img2 = img + np.random.default_rng(9).normal(0, 0.002, img.shape).astype(np.float32)  # sensor noise
    o2 = H.render(img2) - (img2 - img)
    check("grain re-rolls when the picture changes (no frame counter in DCTL)",
          np.mean(np.abs(o1 - o2) > 1e-6) > 0.5)

    # halation: impulse response
    H.neutral()
    H.set(InSpace=0, OutSpace=1, HalAmt=1.0, HalRadius=24, HalThresh=2.5, GlowQ=3)   # 12 px at 540 lines
    img = np.full((540, 160, 3), ref.di_enc(np.array(0.002)), np.float32)
    img[262:278, 72:88] = ref.di_enc(np.array(40.0))
    o = H.render(img)
    ring = np.array([ref_di_dec(v) for v in o[270, 89:99, 0]])
    ring_g = np.array([ref_di_dec(v) for v in o[270, 89:99, 1]])
    far = np.array([ref_di_dec(v) for v in o[270, 120:130, 0]])
    ring_b = np.array([ref_di_dec(v) for v in o[270, 89:99, 2]])
    halo709 = ref.rgb_to_rgb("DWG", "REC709") @ np.array([ring[0], ring_g[0], ring_b[0]])
    check("halation: red-orange halo (in Rec.709) that decays with distance",
          ring[0] > ring[-1] > far.mean() - 1e-4 and halo709[0] > 3 * halo709[1] > 3 * halo709[2]
          and far.mean() < 0.0025,
          f"R {ring[0]:.3f}->{ring[-1]:.3f}, 709 hue {np.round(halo709 / halo709[0], 3)}, far {far.mean():.4f}")
    H.set(HalAmt=0.0)
    o0 = H.render(img)
    check("halation 0 leaves the image untouched", np.allclose(o0, img, atol=1e-6))

    # vignette & mattes
    H.neutral()
    H.set(InSpace=0, OutSpace=1, VigAmt=0.5)
    o = H.render(np.full((54, 96, 3), 0.336, np.float32))
    check("vignette darkens corners, keeps centre", o[0, 0, 1] < o[27, 48, 1] - 0.03 and abs(o[27, 48, 1] - 0.336) < 2e-3,
          f"corner {o[0, 0, 1]:.3f}, centre {o[27, 48, 1]:.3f}")
    H.neutral()
    H.set(InSpace=0, OutSpace=3, Aspect="AR_239")
    o = H.render(np.full((108, 192, 3), 0.5, np.float32))
    bars = int(np.sum(o[:, 96, 1] == 0.0))
    check("2.39 matte: correct bar height", abs(bars - (108 - 192 / 2.39)) <= 2, f"{bars} matte rows of 108")

    # looks: grey stays (nearly) neutral, every preset renders, monotonic grey ramp
    H.neutral()
    ramp = np.geomspace(0.18 * 2 ** -9, 0.18 * 2 ** 9, 200)
    img = np.repeat(ref.di_enc(ramp)[None, :, None], 3, axis=2).astype(np.float32)
    ok_mono, worst_tint = True, 0.0
    for look in range(10):
        H.set(Look=look, OutSpace=3, InSpace=0)
        o = H.render(img)[0]
        y = 0.2126 * o[:, 0] + 0.7152 * o[:, 1] + 0.0722 * o[:, 2]
        ok_mono &= bool(np.all(np.diff(y) >= -1e-6))
    check("all 10 looks: luminance of a grey ramp is monotonic", ok_mono)
    H.neutral()
    H.set(Look="LOOK_CLASSIC", OutSpace=3, InSpace=0)
    o = H.render(np.full((4, 4, 3), 0.336, np.float32))[0, 0]
    check("Classic look keeps 18% grey within 0.03 code values", np.all(np.abs(o - 0.3833) < 0.03), f"{np.round(o, 4)}")

    # monitoring views must look the same whatever the output: in LMT mode the
    # project's output transform renders them, on HDR they must not be blinding
    H.neutral()
    img = np.repeat(ref.di_enc(ramp)[None, :, None], 3, axis=2).astype(np.float32)
    H.set(InSpace=0, OutSpace="OUT_709_24", View="VIEW_FALSE")
    direct = H.render(img)[0]
    H.set(OutSpace="OUT_SAME")
    lmt = H.render(img)[0]
    via = np.clip(np.array([H.drt(H.decode(v, 0), exact=1) for v in lmt]), 0, 1) ** (1 / 2.4)
    err = float(np.max(np.abs(via - direct)))
    check("false colour in LMT mode = same colours after a Rec.709 rendering", err < 1e-3, f"max err {err:.1e}")
    H.set(OutSpace="OUT_PQ_2020")
    pq = H.render(img)[0].astype(np.float64)
    p = pq ** (1 / 78.84375)
    nits = 10000.0 * (np.maximum(p - 0.8359375, 0) / (18.8515625 - 18.6875 * p)) ** (1 / 0.1593017578125)
    y = nits @ np.array([0.2627, 0.6780, 0.0593])
    g = y[np.argmin(np.abs(ramp - 0.18))]
    check("false colour on PQ: grey zone is a mid-tone, nothing above the peak", 10.0 < g < 150.0 and nits.max() <= 1000.5,
          f"grey zone {g:.1f} nits, max {nits.max():.0f} nits")


def ref_di_dec(t):
    t = float(t)
    return t / 10.44426855 if t <= 0.02740668 else 2 ** (t / 0.07329248 - 7) - 0.0075


def test_speed(H):
    print("\n[9] CPU timing (informative only: this CPU build says nothing about GPU speed in Resolve)")
    H.defaults()
    H.set(InSpace=3, OutSpace=3)
    img = np.full((270, 480, 3), 0.4, np.float32)
    t = time.time()
    H.render(img)
    dt = time.time() - t
    print(f"        480x270, default settings: {dt * 1000:.0f} ms on CPU -> {dt * 64 * 1000:.0f} ms for UHD")


def main():
    t0 = time.time()
    print("== build ==")
    build()
    H = Harness()
    test_curves(H)
    test_matrices(H)
    test_identity(H)
    test_tonescale(H)
    test_drt_vs_prototype(H)
    test_rec709_roundtrip(H)
    test_robustness(H)
    test_features(H)
    test_speed(H)
    failed = [n for n, ok in RESULTS if not ok]
    print(f"\n{len(RESULTS) - len(failed)}/{len(RESULTS)} checks passed in {time.time() - t0:.1f}s")
    for n in failed:
        print("  FAILED:", n)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
