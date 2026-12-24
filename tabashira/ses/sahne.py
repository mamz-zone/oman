"""Bir adımın ses sahnesi: kuru ses, oda gönderimleri, kameraya göre yer ve uzaklık; gerçek vuruşlardan tebeşir."""
import json, numpy as np
from dsp import *
import tebesir as T
from ortam import oda
# Adım düzeyleri (dB): film.wav'da her adımın en yüksek anlık yüksekliği hedefe otursun diye ölçülerek ayarlandı
DUZEY = dict(soru=-0.5, varmis=2.0, yokmus=0.5, taskin=5.6, arpa=-2.0, az=0.0, uz=-0.7, dere=1.8, karsi=-3.5, kendi=-1.0, suru=0.3, delik=-1.0, masal=0.0, donus=0.5, silgi=3.5, sil=-3.0, ayet=0.0, zil=-2.0)
_D = None
def dok():
    global _D
    if _D is None:
        _D = json.load(open(os.path.join(ARA, 'dok.json'))); z = _D['iz']; _D['izv'] = np.fromfile(os.path.join(ARA, 'iz.f32'), '<f4').reshape(z['n'], z['s']).astype(float); _D['ad'] = {a['ad']: a for a in _D['adimlar']}; _D['yazi'] = {y['id']: y for y in _D['yazilar']}
    return _D
S_T, S_P, S_TEMAS, S_HIZ, S_L, S_K, S_H, S_SP, S_ST, S_S = 0, slice(1, 4), 4, 5, 6, slice(7, 10), slice(10, 13), slice(13, 15), 15, 16
class Sahne:
    ODALAR = ('oda', 'salon', 'uzay', 'acik', 'su'); IRLER = {'oda': 'sinif', 'salon': 'salon', 'uzay': 'uzay', 'acik': 'acik', 'su': 'su'}
    def __init__(s, ad, kuyruk=6.0):
        s.D = dok(); a = s.D['ad'][ad]; s.ad = ad; s.T0, s.sure = a['T0'], a['sure']; s.boy = s.sure + kuyruk; s.n = int(round(s.boy * SR)); s.t = np.arange(s.n) / SR; s.kuru = Kanal(s.boy); s.g = {k: Kanal(s.boy) for k in s.ODALAR}; s.ort = np.zeros((2, s.n)); s.son = []; s.no = [x['ad'] for x in s.D['adimlar']].index(ad)
    def koy(s, x, t, g=1.0, pan=0.0, **gon):
        """x'i t anına koy; gon: oda=0.3, salon=0.5 ... oda gönderim çarpanları"""
        s.kuru.koy(x, t, g, pan)
        for k, v in gon.items(): s.g[k].koy(x, t, g * v, pan * 0.6)
        return s
    def olc(s, ad):
        """TEB_OLC=1 ise son çağrıdan beri eklenen katmanın en yüksek anlık yüksekliğini yazar."""
        if not os.environ.get('TEB_OLC'): return
        from olc import lufs_egri
        y = s.kuru.a + sum(c.a for c in s.g.values()) * 0; o = getattr(s, '_son', np.zeros_like(y)); t, l = lufs_egri(y - o, 0.4, 0.05); s._son = y.copy(); print(f'   {s.ad:8s} {ad:14s} {l.max():6.1f} LUFS (t={t[l.argmax()]:.1f})  orta {np.median(l[l > -60]) if (l > -60).any() else -99:.1f}', flush=True)
    def yatay(s, x, g=1.0, **gon): return s.koy(stereo(np.asarray(x)[..., :s.n]), 0.0, g, **gon)
    def karistir(s, duzey=True):
        """Adımın düzeyi (DUZEY) yalnız olaylara uygulanır; ortam (s.ort) adımdan adıma hiç oynamaz."""
        y = s.kuru.a.copy()
        for k, c in s.g.items():
            if np.abs(c.a).max() > 1e-9: y += c.yanki(oda(s.IRLER[k]))
        return y * (db(DUZEY.get(s.ad, 0)) if duzey else 1) + s.ort
    # ---- kamera ----
    def _iz(s, k): v = s.D['izv']; return v[:, k]
    def bakis(s, p, tt):
        """tt (film T) anlarında p noktasının kameraya uzaklığı ve yatay yeri (-1..1)"""
        v = s.D['izv']; T_ = v[:, 0]; K = np.stack([np.interp(tt, T_, v[:, 7 + i]) for i in range(3)]); H = np.stack([np.interp(tt, T_, v[:, 10 + i]) for i in range(3)]); f = H - K; f /= np.linalg.norm(f, axis=0) + 1e-9; sag = np.cross(f.T, [0, 1, 0]).T; sag /= np.linalg.norm(sag, axis=0) + 1e-9; P = np.asarray(p, float); P = P[:, None] if P.ndim == 1 else P; d = P - K; u = np.linalg.norm(d, axis=0) + 1e-6; return u, np.clip((d * sag).sum(0) / u, -1, 1)
    # ---- gerçek vuruşlardan tebeşir ----
    def yazi(s, idler, g=1.0, tur='tahta', taklar=1.0, surt=1.0, giy=0.06, oda=0.22, us=0.5, sabit=None, tohum=0, gonder=None, sure_son=None, perdeler=(2349.3, 2093.0, 1760.0, 2637.0, 1568.0), kir=0.0, ek=None):
        """idler: yazı adları. giy: gıcırtı olasılığı. us: uzaklık üssü. sabit: (uzaklık, pan) verilirse kamera yerine bu. ek(vuruş no, t, g, pan): müzik için geri çağrı"""
        D = s.D; q = R(1000 + tohum + s.no * 17); L = float(np.interp(s.T0 + 0.5, s._iz(0), s._iz(6))); n = s.n; F = {}; iz = T.ir_izgara(tur); C = np.array([(a, b) for a, b, _ in iz]); vno = 0; toplam = []
        say = [0]
        for y in [D['yazi'][i] for i in idler] if isinstance(idler[0], str) else idler:
            onc = None; olc = y['boy']
            for v in y['vurus']:
                t = np.asarray(v['t'], float) - s.T0; P = np.asarray(v['p'], float); b = np.asarray(v['b'], float); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); m = max(48, int((t[-1] - t[0]) * SR)); i0 = int(round(t[0] * SR))
                if i0 >= n - 480 or i0 < 0: continue
                orta = P.mean(0); X = np.array([(orta[0]), orta[1]]) if tur in ('tahta',) and y['yer'] == 'tahta' else np.array([q.uniform(-1.6, 1.6), q.uniform(1.0, 2.1)]); k = int(np.argmin(((C - X) ** 2).sum(1))); 
                if k not in F: F[k] = [np.zeros(n + 4800), np.zeros(n + 4800), orta, 0]
                tt = np.linspace(t[0], t[-1], m); dd = np.interp(tt, t, d); w = min(m // 2 * 2 - 1, int(0.007 * SR) | 1); ver = np.gradient(dd) * SR
                if w > 5: ver = np.convolve(np.pad(ver, w // 2, 'edge'), np.hanning(w) / np.hanning(w).sum(), 'valid')[:m]
                pp = np.interp(tt, t, b); f = T.surtme(ver, pp, 'tahta' if tur in ('tahta', 'gok') else tur, bas=q.uniform(0, 20)); a1 = min(m // 3, 140); a2 = min(m // 3, 260); f[:a1] *= np.linspace(0, 1, a1); f[m - a2:] *= np.linspace(1, 0, a2); 
                bosluk = 9 if onc is None else t[0] - onc; nokta = d[-1] < olc * 0.16; gt = q.lognormal(0, 0.22) * (1.25 if bosluk > 0.3 else 1.0) * (1.15 if nokta else 1.0) * (0.72 + 0.28 * min(1, bosluk / 0.12)); onc = t[-1]
                F[k][1][i0:i0 + m] += f * surt * (0.55 if nokta else 1); T_ = T.darbe(q.uniform(0.00024, 0.00044)) * gt * taklar; F[k][0][i0:i0 + T_.size] += T_
                if q.random() < 0.4 and m > 900: j = i0 + int(q.uniform(0.0025, 0.007) * SR); T2 = T.darbe(0.0003) * gt * taklar * q.uniform(0.12, 0.32); F[k][0][j:j + T2.size] += T2            # küçük ikinci sekme
                j = i0 + m; T3 = T.darbe(0.00022) * gt * taklar * q.uniform(0.04, 0.10); F[k][0][j:j + T3.size] += T3; vno += 1; F[k][3] += 1; toplam.append((t[0], t[-1], gt, orta, d[-1]))
                # vuruş içinde hızın dibe vurduğu dönüşler: tebeşir takılır, küçük bir tık verir (bitişik el yazısının tıkırtısı)
                if m > 2400:
                    st_ = 96; vy = ver[::st_]; ko = vy.mean(); don_ = np.where((vy[1:-1] < vy[:-2]) & (vy[1:-1] <= vy[2:]) & (vy[1:-1] < 0.62 * ko))[0] + 1; son_ = -99
                    for z in don_:
                        if (z - son_) * st_ < 0.045 * SR or z * st_ > m - 900 or z * st_ < 900: continue
                        son_ = z; j = i0 + int(z * st_ + q.uniform(0, 120)); T4 = T.darbe(q.uniform(0.00022, 0.00040)) * gt * taklar * (0.05 + 0.24 * (1 - vy[z] / ko)) * q.lognormal(0, 0.45); F[k][0][j:j + T4.size] += T4
                yuk_ = P[-1][1] - P[0][1]
                if giy > 0 and d[-1] > olc * 0.7 and q.random() < giy * (2.2 if yuk_ > 0 else 1.0): su = min(0.20, max(0.05, (t[-1] - t[0]) * q.uniform(0.4, 0.8))); G = T.gicirti(perdeler[q.integers(0, len(perdeler))] * q.uniform(0.985, 1.015), su, int(q.integers(1, 1e6)), kay=q.uniform(-1.2, 0.8)); G = G / np.abs(G).max(); s_ = int(i0 + (m - su * SR) * q.uniform(0.2, 0.7)); s_ = max(s_, i0); F[k][1][s_:s_ + G.size] += G * 3.2 * q.uniform(0.5, 1)
        cb = T.cubuk_ir(L, 3, 0.0045); h1, h2 = T.suz(tur, L); tt = s.T0 + np.arange(0, s.boy, 0.01)
        for k, (ft, fs, orta, _) in F.items():
            # dokunuş: panel + çubuk (tepe ~1); sürtme: hedef tayflı gürültü (rms ~0.09) + panelin küçük payı
            ir = iz[k][2]; w = np.any(np.abs(fs) > 0); a = evris(evris(ft, ir)[:n] + 0.5 * evris(ft, cb)[:n], h1)[:n]; a = 0.42 * np.tanh(a / 0.42) * 1.25; c = 0.24 * np.tanh(evris(yuksek(fs, 220, 2), h2)[:n] * 0.085 / 0.24) if w else 0.0; a = a + (evris(c, ir)[:n] * 0.060 if w else 0.0)
            x = (a + c) * g; u, p = (np.full(tt.size, sabit[0]), np.full(tt.size, sabit[1])) if sabit else s.bakis(orta, np.minimum(tt, s.T0 + s.sure)); gd = (0.35 / np.maximum(u, 0.15)) ** us; go = (0.35 / np.maximum(u, 0.15)) ** 0.08; A = np.interp(s.t, tt - s.T0, gd); B = np.interp(s.t, tt - s.T0, go); l, r = panla(np.interp(s.t, tt - s.T0, p * 0.75)); s.kuru.a += np.stack([x * A * l, x * A * r])
            for ad, v in (gonder or {'oda': oda}).items(): l2, r2 = panla(p.mean() * 0.4); s.g[ad].a += np.stack([x * B * l2, x * B * r2]) * v
        if kir > 0:   # yakın planda dökülen kırıntılar: vuruştan sonra birkaç küçük çıt
            for t0, t1, gt, orta, uz in toplam:
                for _ in range(q.poisson(2.2 * gt)): j = t0 + q.exponential(0.10) + 0.02; f0 = q.uniform(4500, 11000); y_ = kipler_([f0, f0 * 1.7], 0.004); s.koy(y_, j, kir * q.lognormal(-0.6, 0.7), q.uniform(-0.5, 0.5), oda=0.2)
        return toplam
def kipler_(f, sn): return T.kipler(f, [1.0, 0.5][:len(f)], sn, 0.02)
