#!/usr/bin/env python3
"""
harness.py -- build CinematicFilmPro.dctl for the CPU and drive it from Python.

build() runs the linter, translates the DCTL with dctl2c.py and compiles it:
  * gcc   (C99)          -> shared library used by the tests / previews
  * g++   (C++14)        -> syntax check, close to Metal's C++ dialect
  * clang (OpenCL C 1.2) -> syntax check of the OpenCL backend
Every compiler must finish without a single warning.
"""
import ctypes
import os
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

TOOLS = Path(__file__).resolve().parent
DCTL = TOOLS.parent / "CinematicFilmPro.dctl"
BUILD = TOOLS / "build"
sys.path.insert(0, str(TOOLS))
import dctl2c  # noqa: E402
import dctl_lint  # noqa: E402

WARN = ["-Wall", "-Wextra", "-Wshadow", "-Wdouble-promotion", "-Wno-unused-parameter",
        "-Wno-unused-function", "-Werror"]


def _run(cmd, label):
    r = subprocess.run(cmd, capture_output=True, text=True)
    ok = r.returncode == 0 and not r.stderr.strip()
    print(f"  {'ok  ' if ok else 'FAIL'} {label}")
    if not ok:
        print("     $ " + " ".join(cmd))
        print("     " + (r.stderr or r.stdout).strip().replace("\n", "\n     "))
    return ok


def build(verbose=True, opencl=True):
    BUILD.mkdir(exist_ok=True)
    (BUILD / ".gitignore").write_text("*\n")
    src = DCTL.read_text()
    print("lint:")
    if dctl_lint.main(DCTL) != 0:
        raise SystemExit("lint failed")
    c_text, _ = dctl2c.convert(src, "c")
    (BUILD / "CinematicFilmPro_gen.h").write_text(c_text)
    cl_text, _ = dctl2c.convert(src, "opencl")
    (BUILD / "CinematicFilmPro_gen.cl").write_text(cl_text)

    print("compile:")
    lib = BUILD / "libcfp.so"
    ok = _run(["gcc", "-std=c99", "-O2", "-fPIC", "-shared", "-fopenmp", *WARN, "-I", str(BUILD),
               str(TOOLS / "dctl_harness.c"), "-o", str(lib), "-lm"], "gcc   C99   (shared library)")
    cpp = BUILD / "harness_cpp.cpp"
    cpp.write_text('#include "CinematicFilmPro_gen.h"\nlong dctl_oob_reads = 0;\n')
    ok &= _run(["g++", "-std=c++14", "-fsyntax-only", "-fno-exceptions", *WARN, "-I", str(BUILD), str(cpp)],
               "g++   C++14 (Metal-like dialect)")
    if opencl and shutil.which("clang"):
        for std in ("CL1.2", "CL2.0"):
            ok &= _run(["clang", "-x", "cl", f"-cl-std={std}", "-Xclang", "-finclude-default-header",
                        "-fsyntax-only", *WARN, str(BUILD / "CinematicFilmPro_gen.cl")],
                       f"clang OpenCL C {std[2:]}")
    if not ok:
        raise SystemExit("compilation failed")
    return lib


class Harness:
    """thin ctypes wrapper around build/libcfp.so"""

    def __init__(self, lib_path=None):
        lib_path = lib_path or (BUILD / "libcfp.so")
        self.lib = ctypes.CDLL(str(lib_path))
        self.ui = dctl_lint.parse_ui(dctl_lint.strip_comments(DCTL.read_text()))
        self.by_var = {p["var"]: p for p in self.ui}
        F, I, P = ctypes.c_float, ctypes.c_int, ctypes.c_void_p
        sig = {
            "h_render": (None, [P, I, I, P]),
            "h_curve_dec": (F, [F, I]), "h_curve_enc": (F, [F, I]),
            "h_decode": (None, [P, I, P]), "h_encode_scene": (None, [P, I, P]),
            "h_rgc": (None, [P, P]), "h_wb": (None, [P, F, F, P]),
            "h_oklab": (None, [P, P]), "h_oklab_inv": (None, [P, P]), "h_luma": (F, [P]),
            "h_rec709_inverse": (None, [P, P]), "h_noise": (F, [F, F, ctypes.c_uint]),
            "h_contrast": (F, [F, F]),
            "h_ts": (F, [F, F, F, F, F]), "h_ts_inv": (F, [F, F, F, F, F]),
            "h_ts_params": (None, [F, F, F, F, P]),
            "h_drt": (None, [P, F, F, F, F, I, F, I, P]),
            "h_output": (None, [P, I, I, F, F, F, F, F, P]),
        }
        for name, (res, args) in sig.items():
            fn = getattr(self.lib, name)
            fn.restype, fn.argtypes = res, args
        self.defaults()

    # ---- parameters ------------------------------------------------------
    def set(self, **kw):
        for k, v in kw.items():
            var = k if k.startswith("p_") else "p_" + k
            p = self.by_var[var]
            if p["kind"] == "DCTLUI_SLIDER_FLOAT":
                ctypes.c_float.in_dll(self.lib, var).value = float(v)
            else:
                if isinstance(v, str):
                    v = p["enums"].index(v)
                ctypes.c_int.in_dll(self.lib, var).value = int(v)

    def get(self, var):
        var = var if var.startswith("p_") else "p_" + var
        p = self.by_var[var]
        t = ctypes.c_float if p["kind"] == "DCTLUI_SLIDER_FLOAT" else ctypes.c_int
        return t.in_dll(self.lib, var).value

    def defaults(self):
        for p in self.ui:
            self.set(**{p["var"]: float(p["args"][0]) if p["kind"] == "DCTLUI_SLIDER_FLOAT" else int(p["args"][0])})

    def neutral(self):
        """every creative control off: the DCTL must then be a pure colour-space transform"""
        self.defaults()
        self.set(Look="LOOK_NONE", HalAmt=0, BloomAmt=0, GrainAmt=0, VigAmt=0, CA=0, Skin=0, RGC=0)

    # ---- calls ---------------------------------------------------------------
    @staticmethod
    def _f3(v):
        return np.ascontiguousarray(np.asarray(v, dtype=np.float32).reshape(3))

    def _call3(self, fn, v, *args):
        a = self._f3(v)
        o = np.zeros(3, np.float32)
        fn(a.ctypes.data, *args, o.ctypes.data) if args else fn(a.ctypes.data, o.ctypes.data)
        return o

    def render(self, img):
        img = np.ascontiguousarray(img, dtype=np.float32)
        h, w, _ = img.shape
        out = np.zeros_like(img)
        self.lib.h_render(img.ctypes.data, w, h, out.ctypes.data)
        return out

    def oob_reads(self):
        return ctypes.c_long.in_dll(self.lib, "dctl_oob_reads").value

    def decode(self, v, s):
        return self._call3(self.lib.h_decode, v, s)

    def encode_scene(self, v, s):
        return self._call3(self.lib.h_encode_scene, v, s)

    def rgc(self, v):
        return self._call3(self.lib.h_rgc, v)

    def wb(self, v, temp, tint):
        return self._call3(self.lib.h_wb, v, temp, tint)

    def oklab(self, v):
        return self._call3(self.lib.h_oklab, v)

    def oklab_inv(self, v):
        return self._call3(self.lib.h_oklab_inv, v)

    def rec709_inverse(self, v):
        return self._call3(self.lib.h_rec709_inverse, v)

    def drt(self, v, peak=100.0, con=1.0, toe=0.04, white=9.47393119, prim=0, hue_lock=0.0, exact=0):
        a = self._f3(v)
        o = np.zeros(3, np.float32)
        self.lib.h_drt(a.ctypes.data, peak, con, toe, white, prim, hue_lock, exact, o.ctypes.data)
        return o

    def output(self, v, out_space, in_space, peak=1000.0, con=1.0, toe=0.04, white=9.47393119, hue_lock=0.6):
        a = self._f3(v)
        o = np.zeros(3, np.float32)
        self.lib.h_output(a.ctypes.data, out_space, in_space, peak, con, toe, white, hue_lock, o.ctypes.data)
        return o

    def ts_params(self, peak=100.0, con=1.0, toe=0.04, white=9.47393119):
        o = np.zeros(10, np.float32)
        self.lib.h_ts_params(peak, con, toe, white, o.ctypes.data)
        return o


if __name__ == "__main__":
    build()
    print("built", BUILD / "libcfp.so")
