#!/usr/bin/env python3
"""Bütün sesi üretir: döküm -> adımlar (çok çekirdek) -> varlik/ses/*.m4a + liste.js -> ses/film.wav.
  python3 ses/uret.py                 hepsi
  python3 ses/uret.py --adim dere,az  yalnız bunlar (ses/_ara/*.wav + spektrogram _on/ses_*.jpg), film ve m4a yok"""
import os, sys, time, json, subprocess, numpy as np
os.environ.setdefault('OPENBLAS_NUM_THREADS', '1'); os.environ.setdefault('VECLIB_MAXIMUM_THREADS', '1'); BU = os.path.dirname(os.path.abspath(__file__)); KOK = os.path.dirname(BU); sys.path.insert(0, BU)
def arg(a, v=None): return (sys.argv[sys.argv.index('--' + a) + 1] if sys.argv.index('--' + a) + 1 < len(sys.argv) and not sys.argv[sys.argv.index('--' + a) + 1].startswith('--') else True) if '--' + a in sys.argv else v
def is_(ad):
    import adimlar as A; from dsp import ARA; t0 = time.time(); g, y = A.ADIM[ad]()
    for k, x in (('gecis', g), ('yatak', y)):
        if x is not None: np.save(os.path.join(ARA, f'{k}_{ad}.npy'), np.asarray(x, np.float32))
    return ad, time.time() - t0
if __name__ == '__main__':
    try: os.nice(int(arg('nice', 8)))
    except OSError: pass
    t0 = time.time(); subprocess.run(['node', os.path.join(BU, 'dok.mjs')], check=True, stdout=subprocess.DEVNULL if arg('sessiz') else None); from sahne import dok; adlar = [a['ad'] for a in dok()['adimlar']]; sec = arg('adim'); liste = sec.split(',') if sec else adlar
    if len(liste) == 1: print(*is_(liste[0]))
    else:
        import multiprocessing as mp
        with mp.get_context('spawn').Pool(min(int(arg('is', 8)), len(liste))) as h:
            for ad, s in h.imap_unordered(is_, liste): print(f'{ad} {s:.1f} sn', flush=True)
    if sec:
        import olc; from dsp import *
        for ad in liste:
            a = next(q for q in dok()['adimlar'] if q['ad'] == ad)
            for k in ('gecis', 'yatak'):
                f = os.path.join(ARA, f'{k}_{ad}.npy')
                if not os.path.exists(f): continue
                x = np.load(f).astype(float); t, l = olc.lufs_egri(x); r = olc.r128(x); print(f'{k}_{ad}: {x.shape[1] / SR:.2f} sn  I {r["I"]} LUFS  TP {r["TP"]}  anlik tepe {l.max():.1f} (t={t[l.argmax()]:.2f})  tiklama {len(olc.tiklama(x))}')
                olc.spektro(x * db(min(24, -3 - float(desibel(np.abs(x).max())))), os.path.join(KOK, '_on', f'ses_{k}_{ad}.jpg'), f'{k}_{ad}  (I {r["I"]} LUFS, TP {r["TP"]})', isaret=[(a['sure'], 'durak')] if k == 'gecis' else [])
        print(f'toplam {time.time() - t0:.1f} sn'); sys.exit()
    from film import bitir; bitir(t0)
