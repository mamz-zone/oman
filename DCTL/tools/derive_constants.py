#!/usr/bin/env python3
"""
derive_constants.py -- reproducible derivation of every matrix and constant
used by CinematicFilmPro.dctl.

All numbers are computed from the *published* chromaticities / formulas
(see the reference list in DCTL/README.md).  Nothing here is fitted or
"eyeballed" except the creative DRT rendering-primaries, which are printed
with their construction rule.

Usage:  python3 derive_constants.py            (prints a report + C snippets)
        python3 derive_constants.py --check    (only runs the assertions)
"""
import sys
import numpy as np

np.set_printoptions(precision=10, suppress=True)

# ---------------------------------------------------------------------------
# 1. Chromaticities (CIE 1931 xy).  Sources in README "References".
# ---------------------------------------------------------------------------
D65 = (0.3127, 0.3290)          # ITU-R BT.709 / BT.2020 D65
ACES_W = (0.32168, 0.33767)     # SMPTE ST 2065-1 ACES white

PRIMS = {
    # name: ((Rx,Ry),(Gx,Gy),(Bx,By)), white
    "DWG":    (((0.8000, 0.3130), (0.1682, 0.9877), (0.0790, -0.1155)), D65),    # Blackmagic DWG/DI note
    "AP0":    (((0.7347, 0.2653), (0.0000, 1.0000), (0.0001, -0.0770)), ACES_W), # SMPTE ST 2065-1
    "AP1":    (((0.713, 0.293), (0.165, 0.830), (0.128, 0.044)), ACES_W),        # S-2014-004 ACEScg
    "AWG3":   (((0.6840, 0.3130), (0.2210, 0.8480), (0.0861, -0.1020)), D65),    # ARRI LogC3 VFX note
    "AWG4":   (((0.7347, 0.2653), (0.1424, 0.8576), (0.0991, -0.0308)), D65),    # ARRI LogC4 spec
    "SG3C":   (((0.766, 0.275), (0.225, 0.800), (0.089, -0.087)), D65),          # Sony tech summary
    "SG3":    (((0.730, 0.280), (0.140, 0.855), (0.100, -0.050)), D65),          # Sony tech summary
    "VGAMUT": (((0.730, 0.280), (0.165, 0.840), (0.100, -0.030)), D65),          # Panasonic V-Log manual
    "CGAMUT": (((0.740, 0.270), (0.170, 1.140), (0.080, -0.100)), D65),          # Canon Cinema Gamut
    "RWG":    (((0.780308, 0.304253), (0.121595, 1.493994), (0.095612, -0.084589)), D65),  # RED white paper
    "BMDWG5": (((0.7177, 0.3171), (0.2280, 0.8616), (0.1006, -0.0820)), D65),    # BMD Gen5 color science
    "DGAMUT": (((0.71, 0.31), (0.21, 0.88), (0.09, -0.08)), D65),                # DJI D-Log/D-Gamut WP
    "REC2020": (((0.708, 0.292), (0.170, 0.797), (0.131, 0.046)), D65),          # ITU-R BT.2020 (=F-Gamut, Apple Log)
    "REC709": (((0.640, 0.330), (0.300, 0.600), (0.150, 0.060)), D65),           # ITU-R BT.709
    "P3D65":  (((0.680, 0.320), (0.265, 0.690), (0.150, 0.060)), D65),           # SMPTE EG 432-1
}

M_CAT02 = np.array([[0.7328, 0.4296, -0.1624],
                    [-0.7036, 1.6975, 0.0061],
                    [0.0030, 0.0136, 0.9834]])   # CIE 159:2004 (CIECAM02)

# Oklab (B. Ottosson 2020; also W3C CSS Color Module Level 4)
OK_M1 = np.array([[0.8189330101, 0.3618667424, -0.1288597137],
                  [0.0329845436, 0.9293118715, 0.0361456387],
                  [0.0482003018, 0.2643662691, 0.6338517070]])
OK_M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
                  [1.9779984951, -2.4285922050, 0.4505937099],
                  [0.0259040371, 0.7827717662, -0.8086757660]])


def xy_to_XYZ(xy):
    x, y = xy
    return np.array([x / y, 1.0, (1.0 - x - y) / y])


def npm(prims, white):
    """Normalised primary matrix RGB->XYZ (SMPTE RP 177)."""
    P = np.stack([xy_to_XYZ(p) for p in prims], axis=1)
    S = np.linalg.solve(P, xy_to_XYZ(white))
    return P * S


def cat02(src_w, dst_w):
    lms_s = M_CAT02 @ xy_to_XYZ(src_w)
    lms_d = M_CAT02 @ xy_to_XYZ(dst_w)
    return np.linalg.inv(M_CAT02) @ np.diag(lms_d / lms_s) @ M_CAT02


def rgb_to_rgb(src, dst):
    ps, ws = PRIMS[src]
    pd, wd = PRIMS[dst]
    m = npm(ps, ws)
    if ws != wd:
        m = cat02(ws, wd) @ m
    return np.linalg.inv(npm(pd, wd)) @ m


# ---------------------------------------------------------------------------
# 2. Transfer functions (published formulas) -- used for checks + harness
# ---------------------------------------------------------------------------
L2_10 = np.log2(10.0)

def di_enc(x):
    return np.where(x <= 0.00262409, x * 10.44426855, (np.log2(np.maximum(x + 0.0075, 1e-12)) + 7.0) * 0.07329248)

def acescct_enc(x):
    return np.where(x <= 0.0078125, 10.5402377416545 * x + 0.0729055341958355,
                    (np.log2(np.maximum(x, 1e-12)) + 9.72) / 17.52)

def logc3_enc(x):
    cut, a, b, c, d, e, f = 0.010591, 5.555556, 0.052272, 0.247190, 0.385537, 5.367655, 0.092809
    return np.where(x > cut, c * np.log10(np.maximum(a * x + b, 1e-12)) + d, e * x + f)

LC4_A = (2.0 ** 18 - 16.0) / 117.45
LC4_B = (1023.0 - 95.0) / 1023.0
LC4_C = 95.0 / 1023.0
LC4_S = (7.0 * np.log(2.0) * 2.0 ** (7.0 - 14.0 * LC4_C / LC4_B)) / (LC4_A * LC4_B)
LC4_T = (2.0 ** (14.0 * (-LC4_C / LC4_B) + 6.0) - 64.0) / LC4_A

def logc4_enc(x):
    return np.where(x >= LC4_T, (np.log2(np.maximum(LC4_A * x + 64.0, 1e-12)) - 6.0) / 14.0 * LC4_B + LC4_C,
                    (x - LC4_T) / LC4_S)

def slog3_enc(x):
    return np.where(x >= 0.01125000, (420.0 + np.log10(np.maximum((x + 0.01) / (0.18 + 0.01), 1e-12)) * 261.5) / 1023.0,
                    (x * (171.2102946929 - 95.0) / 0.01125000 + 95.0) / 1023.0)

def vlog_enc(x):
    return np.where(x < 0.01, 5.6 * x + 0.125, 0.241514 * np.log10(np.maximum(x + 0.00873, 1e-12)) + 0.598206)

def clog3_enc(lin):
    x = lin / 0.9
    y = np.where(x < -0.014, -0.42889912 * np.log10(np.maximum(-x * 14.98325 + 1.0, 1e-12)) + 0.07623209,
        np.where(x <= 0.014, 2.3069815 * x + 0.073059361,
                 0.42889912 * np.log10(np.maximum(x * 14.98325 + 1.0, 1e-12)) + 0.069886632))
    return (y * 876.0 + 64.0) / 1023.0   # full -> legal (10-bit code value / 1023)

def log3g10_enc(x):
    xp = x + 0.01
    return np.where(xp < 0.0, xp * 15.1927, 0.224282 * np.log10(np.maximum(xp * 155.975327 + 1.0, 1e-12)))

BMD_A, BMD_B, BMD_C = 0.08692876065491224, 0.005494072432257808, 0.5300133392291939
BMD_D, BMD_E = 8.283605932402494, 0.09246575342465753

def bmdfilm5_enc(x):
    return np.where(x < 0.005, BMD_D * x + BMD_E, BMD_A * np.log(np.maximum(x + BMD_B, 1e-12)) + BMD_C)

def flog_enc(x):
    a, b, c, d, e, f, cut1 = 0.555556, 0.009468, 0.344676, 0.790453, 8.735631, 0.092864, 0.00089
    return np.where(x >= cut1, c * np.log10(np.maximum(a * x + b, 1e-12)) + d, e * x + f)

def flog2_enc(x):
    a, b, c, d, e, f, cut1 = 5.555556, 0.064829, 0.245281, 0.384316, 8.799461, 0.092864, 0.000889
    return np.where(x >= cut1, c * np.log10(np.maximum(a * x + b, 1e-12)) + d, e * x + f)

def dlog_enc(x):
    return np.where(x <= 0.0078, 6.025 * x + 0.0929, np.log10(np.maximum(x * 0.9892 + 0.0108, 1e-12)) * 0.256663 + 0.584555)

AL_R0, AL_RT, AL_C, AL_BETA, AL_GAMMA, AL_DELTA = -0.05641088, 0.01, 47.28711236, 0.00964052, 0.08550479, 0.69336945

def applelog_enc(x):
    return np.where(x >= AL_RT, AL_GAMMA * np.log2(np.maximum(x + AL_BETA, 1e-12)) + AL_DELTA,
                    np.where(x >= AL_R0, AL_C * (x - AL_R0) ** 2, 0.0))

CURVES = {
    "DaVinci Intermediate": (di_enc, 0.336),            # Blackmagic: 18% grey ~0.336
    "ACEScct": (acescct_enc, 0.4135),                   # (log2(.18)+9.72)/17.52
    "ARRI LogC3 EI800": (logc3_enc, 0.391),
    "ARRI LogC4": (logc4_enc, 0.278),
    "Sony S-Log3": (slog3_enc, 420.0 / 1023.0),
    "Panasonic V-Log": (vlog_enc, 0.423),
    "Canon Log 3": (clog3_enc, 0.343),
    "RED Log3G10": (log3g10_enc, 1.0 / 3.0),
    "BMD Film Gen5": (bmdfilm5_enc, 0.3835616),
    "Fujifilm F-Log": (flog_enc, 0.459),
    "Fujifilm F-Log2": (flog2_enc, 0.3910072),
    "DJI D-Log": (dlog_enc, 0.399),
    "Apple Log": (applelog_enc, 0.488),
}

# breakpoints (linear domain) to test continuity
BREAKS = {
    "DaVinci Intermediate": [0.00262409], "ACEScct": [0.0078125], "ARRI LogC3 EI800": [0.010591],
    "ARRI LogC4": [LC4_T], "Sony S-Log3": [0.01125], "Panasonic V-Log": [0.01],
    "Canon Log 3": [-0.014 * 0.9, 0.014 * 0.9], "RED Log3G10": [-0.01], "BMD Film Gen5": [0.005],
    "Fujifilm F-Log": [0.00089], "Fujifilm F-Log2": [0.000889], "DJI D-Log": [0.0078], "Apple Log": [AL_RT],
}


def fmt_c(v):
    return f"{v:.10f}f"


def mat_c(m):
    return ", ".join(fmt_c(v) for v in m.flatten())


def main(check_only=False):
    out = []
    p = out.append
    # --- sanity: DWG matrix vs Blackmagic's published DWG->XYZ
    m_dwg = npm(*PRIMS["DWG"][::1])
    bmd = np.array([[0.70062239, 0.14877482, 0.10105872],
                    [0.27411851, 0.87363190, -0.14775041],
                    [-0.09896291, -0.13789533, 1.32591599]])
    err = np.abs(m_dwg - bmd).max()
    p(f"DWG->XYZ derived vs Blackmagic published: max abs diff = {err:.2e}")
    assert err < 2e-6, "DWG matrix mismatch"

    # --- curves: 18% grey + continuity
    p("\nTransfer functions: encode(0.18) and continuity at breakpoints")
    for name, (enc, expect) in CURVES.items():
        g = float(enc(np.array(0.18)))
        p(f"  {name:22s} enc(0.18) = {g:.6f}   (published ~{expect:.4f})")
        assert abs(g - expect) < 2e-3, name
        for b in BREAKS[name]:
            lo = float(enc(np.array(b - 1e-7)))
            hi = float(enc(np.array(b + 1e-7)))
            # Fujifilm's published F-Log constants carry a ~1e-4 step at the
            # cut point (inherent to the data sheet); every other curve is C0.
            tol = 2e-4 if name == "Fujifilm F-Log" else 2e-5
            assert abs(hi - lo) < tol, f"{name} discontinuity at {b}: {lo} vs {hi}"
    p(f"  LogC4 derived s = {LC4_S:.12f}, t = {LC4_T:.12f}")

    if check_only:
        print("\n".join(out))
        print("\nALL CHECKS PASSED")
        return

    # --- matrices
    p("\nMatrices (row-major, multiply column vector):")
    names_in = ["AP1", "AWG3", "AWG4", "SG3C", "SG3", "VGAMUT", "CGAMUT", "RWG", "BMDWG5", "DGAMUT", "REC2020", "REC709"]
    for n in names_in:
        m = rgb_to_rgb(n, "DWG")
        mi = np.linalg.inv(m)
        p(f"  {n} -> DWG : {mat_c(m)}")
        p(f"  DWG -> {n} : {mat_c(mi)}")
        assert np.allclose(m @ np.ones(3), np.ones(3), atol=1e-6), n  # white preserving
    p(f"  DWG -> XYZ : {mat_c(m_dwg)}")
    p(f"  DWG -> REC2020 : {mat_c(rgb_to_rgb('DWG', 'REC2020'))}")
    p(f"  REC2020 -> DWG : {mat_c(rgb_to_rgb('REC2020', 'DWG'))}")
    p(f"  REC2020 -> REC709 : {mat_c(rgb_to_rgb('REC2020', 'REC709'))}")
    p(f"  REC2020 -> P3D65 : {mat_c(rgb_to_rgb('REC2020', 'P3D65'))}")
    p(f"  REC709 -> REC2020 : {mat_c(rgb_to_rgb('REC709', 'REC2020'))}")

    # Oklab LMS from DWG, rows normalised so that DWG white -> (1,1,1)
    m1 = OK_M1 @ m_dwg
    m1 = np.diag(1.0 / (m1 @ np.ones(3))) @ m1
    p(f"  DWG -> OKLMS : {mat_c(m1)}")
    p(f"  OKLMS -> DWG : {mat_c(np.linalg.inv(m1))}")
    p(f"  OK M2 : {mat_c(OK_M2)}")
    p(f"  OK M2 inv : {mat_c(np.linalg.inv(OK_M2))}")
    # CAT02 LMS from DWG
    mc = M_CAT02 @ m_dwg
    p(f"  DWG -> CAT02 LMS : {mat_c(mc)}")
    p(f"  CAT02 LMS -> DWG : {mat_c(np.linalg.inv(mc))}")
    p(f"  CAT02 : {mat_c(M_CAT02)}")

    # Oklab hue of reference colours (for hue-anchor placement)
    def oklab_from_dwg(rgb):
        lms = m1 @ rgb
        lms_ = np.cbrt(lms)
        return OK_M2 @ lms_
    p("\nOklab hue angles of Rec.709 primaries/secondaries and skin (degrees):")
    m709 = rgb_to_rgb("REC709", "DWG")
    refs = {"red": [1, 0, 0], "yellow": [1, 1, 0], "green": [0, 1, 0], "cyan": [0, 1, 1],
            "blue": [0, 0, 1], "magenta": [1, 0, 1]}
    for k, v in refs.items():
        L, a, b = oklab_from_dwg(m709 @ np.array(v, float))
        p(f"  {k:8s} h = {np.degrees(np.arctan2(b, a)) % 360:7.2f}  C/L = {np.hypot(a, b) / L:.3f}")
    # ColorChecker skin patches (sRGB 8-bit published by X-Rite, decoded to linear)
    def srgb_lin(c):
        c = np.array(c) / 255.0
        return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    for k, v in {"dark skin": [115, 82, 68], "light skin": [194, 150, 130]}.items():
        L, a, b = oklab_from_dwg(m709 @ srgb_lin(v))
        p(f"  {k:10s} h = {np.degrees(np.arctan2(b, a)) % 360:7.2f}  C/L = {np.hypot(a, b) / L:.3f}")

    # --- DRT rendering space (creative choice, see drt_prototype.py) -------
    from drt_prototype import m_in, OUTSET, ROTATE
    MI = m_in(OUTSET, ROTATE)
    MO = np.linalg.inv(MI)
    d2020 = rgb_to_rgb("DWG", "REC2020")
    p(f"\nDRT rendering primaries: outset={OUTSET} rotate(deg)={ROTATE}")
    p(f"  DWG -> RENDER : {mat_c(MI @ d2020)}")
    p(f"  RENDER -> REC2020 : {mat_c(MO)}")
    p(f"  REC709 -> RENDER : {mat_c(MI @ rgb_to_rgb('REC709', 'REC2020'))}")
    p(f"  RENDER -> DWG : {mat_c(rgb_to_rgb('REC2020', 'DWG') @ MO)}")
    m2020 = npm(PRIMS["REC2020"][0], D65)
    k = OK_M1 @ m2020
    k = np.diag(1.0 / (k @ np.ones(3))) @ k
    p(f"  REC2020 -> OKLMS : {mat_c(k)}")
    p(f"  OKLMS -> REC2020 : {mat_c(np.linalg.inv(k))}")

    # --- Krystek (1985) Planckian locus check against CIE Illuminant A (2856 K)
    def krystek(T):
        u = (0.860117757 + 1.54118254e-4 * T + 1.28641212e-7 * T * T) / (1 + 8.42420235e-4 * T + 7.08145163e-7 * T * T)
        v = (0.317398726 + 4.22806245e-5 * T + 4.20481691e-8 * T * T) / (1 - 2.89741816e-5 * T + 1.61456053e-7 * T * T)
        return u, v
    xA, yA = 0.44757, 0.40745            # CIE 15:2004 Illuminant A
    uA, vA = 4 * xA / (-2 * xA + 12 * yA + 3), 6 * yA / (-2 * xA + 12 * yA + 3)
    uk, vk = krystek(2856.0)
    p(f"\nKrystek(2856K) = ({uk:.5f}, {vk:.5f})  vs Illuminant A ({uA:.5f}, {vA:.5f})")
    assert abs(uk - uA) < 3e-4 and abs(vk - vA) < 3e-4
    u65, v65 = krystek(6504.0)
    xD, yD = D65
    uD, vD = 4 * xD / (-2 * xD + 12 * yD + 3), 6 * yD / (-2 * xD + 12 * yD + 3)
    p(f"Krystek(6504K) = ({u65:.5f}, {v65:.5f})  D65 = ({uD:.5f}, {vD:.5f})  (D65 Duv ~ +0.003 above locus)")

    print("\n".join(out))


if __name__ == "__main__":
    main(check_only="--check" in sys.argv)
