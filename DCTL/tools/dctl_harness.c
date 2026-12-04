/*
 * dctl_harness.c -- runs CinematicFilmPro.dctl on the CPU.
 *
 * build/CinematicFilmPro_gen.h is produced by dctl2c.py (the DCTL body,
 * unchanged, plus a C prelude).  This file adds a few entry points that the
 * Python tests (run_tests.py) and the preview renderer call through ctypes.
 */
#include "CinematicFilmPro_gen.h"

long dctl_oob_reads = 0;

/* render a whole interleaved RGB float image through transform() */
void h_render(const float *rgb, int w, int h, float *out)
{
    dctl_texture tr, tg, tb;
    tr.data = rgb; tr.w = w; tr.h = h; tr.ch = 0;
    tg = tr; tg.ch = 1;
    tb = tr; tb.ch = 2;
#ifdef _OPENMP
#pragma omp parallel for schedule(dynamic, 2)
#endif
    for (int y = 0; y < h; y++) {
        for (int x = 0; x < w; x++) {
            float3 c = transform(w, h, x, y, tr, tg, tb);
            float *o = out + ((size_t)y * (size_t)w + (size_t)x) * 3;
            o[0] = c.x; o[1] = c.y; o[2] = c.z;
        }
    }
}

static float3 h_ld(const float *v) { return make_float3(v[0], v[1], v[2]); }
static void h_st(float3 c, float *o) { o[0] = c.x; o[1] = c.y; o[2] = c.z; }

float h_curve_dec(float v, int s) { return cf_curve_dec(v, s); }
float h_curve_enc(float v, int s) { return cf_curve_enc(v, s); }
void h_decode(const float *in, int s, float *out) { h_st(cf_decode(h_ld(in), s), out); }
void h_encode_scene(const float *in, int s, float *out) { h_st(cf_encode_scene(h_ld(in), s), out); }
void h_rgc(const float *in, float *out) { h_st(cf_aces_rgc(h_ld(in)), out); }
void h_wb(const float *in, float temp, float tint, float *out) { h_st(cf_white_balance(h_ld(in), temp, tint), out); }
void h_oklab(const float *in, float *out) { h_st(cf_dwg_to_oklab(h_ld(in)), out); }
void h_oklab_inv(const float *in, float *out) { h_st(cf_oklab_to_dwg(h_ld(in)), out); }
float h_luma(const float *in) { return cf_luma(h_ld(in)); }
void h_rec709_inverse(const float *in, float *out) { h_st(cf_rec709_inverse(h_ld(in)), out); }
float h_noise(float gx, float gy, unsigned int seed) { return cf_noise(gx, gy, seed); }
float h_contrast(float x, float con) { return cf_contrast(x, con); }

float h_ts(float x, float peak, float con, float toe, float white)
{
    return cf_ts_apply(x, cf_ts_make(peak, con, toe, white));
}
float h_ts_inv(float y, float peak, float con, float toe, float white)
{
    return cf_ts_inverse(y, cf_ts_make(peak, con, toe, white));
}
void h_ts_params(float peak, float con, float toe, float white, float *out)
{
    cf_ts T = cf_ts_make(peak, con, toe, white);
    cf_ts D = cf_ts_default_sdr();
    out[0] = T.m; out[1] = T.s; out[2] = T.g; out[3] = T.t1; out[4] = T.peak;
    out[5] = D.m; out[6] = D.s; out[7] = D.g; out[8] = D.t1; out[9] = D.peak;
}

/* display-linear DRT output (before encoding) */
void h_drt(const float *in, float peak, float con, float toe, float white, int prim, float hueLock, int exact,
           float *out)
{
    h_st(cf_drt(h_ld(in), cf_ts_make(peak, con, toe, white), prim, hueLock, exact), out);
}

/* the complete output stage, exactly as cf_render uses it */
void h_output(const float *in, int outSpace, int inSpace, float peak, float con, float toe, float white,
              float hueLock, float *out)
{
    int o = (outSpace == CF_OUT_SAME && inSpace == CF_IN_REC709) ? CF_OUT_709_24 : outSpace;
    cf_ts T = cf_is_hdr(o) ? cf_ts_make(peak, con, toe, white) : cf_ts_make(100.0f, con, toe, white);
    h_st(cf_output(h_ld(in), outSpace, inSpace, T, hueLock, peak), out);
}
