#!/usr/bin/env python3
"""
dctl_lint.py -- static portability checks for CinematicFilmPro.dctl

DaVinci Resolve compiles a DCTL for CUDA, OpenCL or Metal depending on the
GPU, so code that works on one backend can fail on another.  This linter
catches the usual culprits before the file ever reaches Resolve:

  * non-ASCII characters
  * float literals without an 'f' suffix (silent double precision / OpenCL error)
  * 'double', pointers, '->', recursion, function overloading
  * identifiers that collide with CUDA / OpenCL / Metal built-ins or keywords
  * calls to functions that are neither defined in the file nor part of the
    documented DCTL math library
  * combo-box enum order vs. the CF_* #defines used inside helper functions
  * UI label characters, parameter count (Resolve limit: 64)

Usage:  python3 dctl_lint.py [path/to/file.dctl]     (exit code 1 on error)
"""
import re
import sys
from pathlib import Path

DEFAULT = Path(__file__).resolve().parent.parent / "CinematicFilmPro.dctl"

# documented DCTL intrinsics this file is allowed to call
ALLOWED_CALLS = {
    "_fabs", "_powf", "_logf", "_log2f", "_exp2f", "_expf", "_sqrtf", "_fmaxf",
    "_fminf", "_sinf", "_cosf", "_atan2f", "_tex2D", "make_float3",
}
C_KEYWORDS = {"if", "for", "while", "return", "sizeof", "switch", "else", "do"}
TYPE_WORDS = {"float", "int", "unsigned", "float3", "void", "char", "bool"}

# names that are built-ins, qualifiers or keywords on at least one backend
RESERVED = {
    # OpenCL C qualifiers / types
    "global", "local", "constant", "private", "kernel", "read_only", "write_only",
    "half", "half2", "half3", "half4", "uint", "uchar", "ushort", "ulong", "image2d_t",
    "sampler_t", "event_t", "int2", "int3", "int4", "float2", "float4",
    # Metal
    "device", "thread", "threadgroup", "vertex", "fragment", "texture", "sampler",
    "metal", "using", "namespace", "template", "class", "public", "new", "delete",
    "operator", "this",
    # common built-in functions (shadowing is legal C but confusing, and some
    # compilers treat them as intrinsics)
    "mix", "clamp", "smoothstep", "step", "sign", "saturate", "fract", "floor",
    "ceil", "round", "trunc", "min", "max", "abs", "dot", "cross", "length",
    "normalize", "distance", "degrees", "radians", "exp", "exp2", "log", "log2",
    "log10", "pow", "sqrt", "rsqrt", "sin", "cos", "tan", "atan", "atan2", "select",
    "any", "all", "fmod", "modf", "frexp", "ldexp", "y0", "y1", "j0", "j1",
    "texture2D", "lerp", "frac",
}

LABEL_OK = re.compile(r"^[A-Za-z0-9 .]+$")


def strip_comments(src):
    src = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), src, flags=re.S)
    return re.sub(r"//[^\n]*", "", src)


def split_top(s):
    """split a DEFINE_UI_PARAMS argument string on commas outside braces"""
    out, depth, cur = [], 0, ""
    for ch in s:
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
        if ch == "," and depth == 0:
            out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    out.append(cur.strip())
    return out


def parse_ui(code):
    params = []
    for m in re.finditer(r"DEFINE_UI_PARAMS\((.*)\)\s*$", code, flags=re.M):
        a = split_top(m.group(1))
        p = {"var": a[0], "label": a[1], "kind": a[2], "args": a[3:]}
        if p["kind"] == "DCTLUI_COMBO_BOX":
            p["enums"] = [e.strip() for e in a[4].strip("{} ").split(",")]
            p["labels"] = [e.strip() for e in a[5].strip("{} ").split(",")]
        params.append(p)
    return params


def main(path):
    raw = Path(path).read_text(encoding="utf-8", errors="replace")
    errors, warns = [], []

    # 1. ASCII only
    for i, line in enumerate(raw.splitlines(), 1):
        if any(ord(ch) > 127 for ch in line):
            errors.append(f"line {i}: non-ASCII character")

    code = strip_comments(raw)
    ui = parse_ui(code)
    body = re.sub(r"DEFINE_UI_PARAMS\(.*\)\s*$", "", code, flags=re.M)

    # 2. float literals need an f suffix (outside the UI definitions)
    for i, line in enumerate(body.splitlines(), 1):
        if line.lstrip().startswith("#"):
            # #define values are pasted into code, so they must be suffixed too
            pass
        for m in re.finditer(r"(?<![\w.])(\d+\.\d*|\.\d+|\d+[eE][-+]?\d+|\d+\.\d*[eE][-+]?\d+)([fF]?)(?![\w.])", line):
            if not m.group(2):
                errors.append(f"line {i}: float literal without f suffix: {m.group(0)}")
        if re.search(r"\b0x[0-9a-fA-F]+\b(?!U)", line):
            for h in re.finditer(r"\b0x[0-9a-fA-F]+([uU]?)", line):
                if not h.group(1):
                    warns.append(f"line {i}: hex literal without U suffix: {h.group(0)}")

    # 3. forbidden constructs
    for i, line in enumerate(body.splitlines(), 1):
        if re.search(r"\bdouble\b", line):
            errors.append(f"line {i}: 'double' is not portable")
        if "->" in line:
            errors.append(f"line {i}: pointer member access '->'")
        if re.search(r"\b(float|int|float3|unsigned int|cf_\w+)\s*\*\s*\w+\s*[,)=;]", line):
            errors.append(f"line {i}: pointer declaration")
        if re.search(r"&\s*[A-Za-z_]\w*\s*[,)]", line) and "&&" not in line:
            errors.append(f"line {i}: address-of operator")

    # 4. function definitions, overloading, calls, recursion
    func_re = re.compile(r"__DEVICE__\s+([\w ]+?)\s+(\w+)\s*\(([^)]*)\)\s*\{", re.S)
    funcs = {}
    for m in func_re.finditer(body):
        name = m.group(2)
        if name in funcs:
            errors.append(f"function '{name}' defined twice (no overloading in C/OpenCL)")
        start = m.end()
        depth, j = 1, start
        while depth and j < len(body):
            depth += {"{": 1, "}": -1}.get(body[j], 0)
            j += 1
        funcs[name] = body[start:j]
    if "transform" not in funcs:
        errors.append("no transform() entry point")

    types = set(re.findall(r"\}\s*(\w+)\s*;", body)) | TYPE_WORDS
    calls = {}
    for name, fbody in funcs.items():
        called = set(re.findall(r"\b([A-Za-z_]\w*)\s*\(", fbody))
        called -= C_KEYWORDS | types
        calls[name] = called & set(funcs)
        unknown = called - set(funcs) - ALLOWED_CALLS
        for u in sorted(unknown):
            errors.append(f"{name}(): call to unknown / non-portable function '{u}'")

    def has_cycle(n, stack):
        for c in calls.get(n, ()):
            if c in stack:
                return stack + [c]
            r = has_cycle(c, stack + [c])
            if r:
                return r
        return None

    for n in funcs:
        cyc = has_cycle(n, [n])
        if cyc:
            errors.append("recursion: " + " -> ".join(cyc))
            break

    # 4b. Resolve's own front-end check (Resolve 19.1+, "DCTL Build Error: main
    #     DCTL function's return value must be float3 to represent RGB").  It
    #     runs before the GPU compiler and finds the entry point and its return
    #     value with a simple text scan, so keep that scan unambiguous:
    #     the word "transform" only on the documented entry-point line, plain
    #     comments, and one canonical "return make_float3(...);" at the end.
    entry = ("__DEVICE__ float3 transform(int p_Width, int p_Height, int p_X, int p_Y, "
             "__TEXTURE__ p_TexR, __TEXTURE__ p_TexG, __TEXTURE__ p_TexB)")
    raw_lines = raw.splitlines()
    entry_lines = [i for i, line in enumerate(raw_lines, 1) if line.strip() == entry]
    word_lines = [i for i, line in enumerate(raw_lines, 1) if re.search(r"transform|transition", line, re.I)]
    if len(entry_lines) != 1:
        errors.append("entry point must be declared exactly once, on one line, as documented: " + entry)
    elif word_lines != entry_lines:
        others = [i for i in word_lines if i not in entry_lines]
        errors.append(f"lines {others}: 'transform'/'transition' may only appear on the entry-point line "
                      "(Resolve's check can take them for the main function)")
    for i, line in enumerate(raw_lines, 1):
        c = line.find("//")
        if c >= 0 and re.search(r"['\"]", line[c:]):
            errors.append(f"line {i}: quote or apostrophe in a comment (keep comments plain for Resolve's check)")
    tbody = funcs.get("transform", "").strip()
    tbody = tbody[:-1].rstrip() if tbody.endswith("}") else tbody
    if len(re.findall(r"\breturn\b", tbody)) != 1 or not re.search(r"\breturn\s+make_float3\s*\([^;]*\)\s*;$", tbody):
        errors.append("transform() must have exactly one return, as its last statement: return make_float3(...);")

    # 5. reserved identifiers
    idents = set(re.findall(r"\b([A-Za-z_]\w*)\b", body))
    for r in sorted(idents & RESERVED):
        errors.append(f"identifier '{r}' collides with a GPU backend built-in / keyword")

    # 6. UI checks
    if len(ui) > 64:
        errors.append(f"{len(ui)} UI parameters (Resolve limit is 64)")
    vars_seen = set()
    for p in ui:
        if p["var"] in vars_seen:
            errors.append(f"duplicate UI variable {p['var']}")
        vars_seen.add(p["var"])
        if not LABEL_OK.match(p["label"]):
            errors.append(f"{p['var']}: label has unsafe characters: '{p['label']}'")
        if p["kind"] == "DCTLUI_SLIDER_FLOAT":
            d, lo, hi, st = (float(x) for x in p["args"])
            if not lo <= d <= hi:
                errors.append(f"{p['var']}: default {d} outside [{lo}, {hi}]")
        elif p["kind"] == "DCTLUI_COMBO_BOX":
            if len(p["enums"]) != len(p["labels"]):
                errors.append(f"{p['var']}: {len(p['enums'])} enums vs {len(p['labels'])} labels")
            if not 0 <= int(p["args"][0]) < len(p["enums"]):
                errors.append(f"{p['var']}: default index out of range")
            for lab in p["labels"]:
                if not LABEL_OK.match(lab):
                    errors.append(f"{p['var']}: option label has unsafe characters: '{lab}'")
        elif p["kind"] == "DCTLUI_CHECK_BOX":
            if p["args"][0] not in ("0", "1"):
                errors.append(f"{p['var']}: checkbox default must be 0 or 1")
        else:
            errors.append(f"{p['var']}: unknown control {p['kind']}")
        if not re.search(r"\b" + re.escape(p["var"]) + r"\b", funcs.get("transform", "")):
            warns.append(f"{p['var']}: never read in transform()")

    # 7. combo enum order must match the CF_* defines used in helpers
    defines = {m.group(1): int(m.group(2)) for m in re.finditer(r"#define\s+(CF_\w+)\s+(\d+)\b", code)}
    all_enums = []
    for p in ui:
        if p["kind"] != "DCTLUI_COMBO_BOX":
            continue
        all_enums += p["enums"]
        for idx, e in enumerate(p["enums"]):
            key = "CF_" + e
            if key in defines and defines[key] != idx:
                errors.append(f"{key} = {defines[key]} but combo position is {idx}")
        mapped = [e for e in p["enums"] if "CF_" + e in defines]
        if mapped and len(mapped) != len(p["enums"]):
            missing = [e for e in p["enums"] if "CF_" + e not in defines]
            errors.append(f"{p['var']}: combo entries without CF_ define: {missing}")
    dup = {e for e in all_enums if all_enums.count(e) > 1}
    if dup:
        errors.append(f"duplicate enum identifiers: {sorted(dup)}")
    # enum identifiers must not be used outside transform() (not visible on all backends)
    for name, fbody in funcs.items():
        if name == "transform":
            continue
        for e in all_enums:
            if re.search(r"\b" + e + r"\b", fbody):
                errors.append(f"{name}(): uses combo enum '{e}' (use the CF_ define)")

    print(f"{path}: {len(ui)} UI parameters, {len(funcs)} functions")
    for w in warns:
        print("  warning:", w)
    for e in errors:
        print("  ERROR:", e)
    print("lint:", "FAILED" if errors else "passed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else DEFAULT))
