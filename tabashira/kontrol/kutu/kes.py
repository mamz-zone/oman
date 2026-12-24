"""Hazır H.264 akışından (120 karede bir anahtar kare) istenen parçaları yeniden sıkıştırmadan keser.
  python kontrol/kutu/kes.py AKIS ILK_KARE CIKTI_KLASORU kare,kare,...      (kare: filmdeki parça başı; 120'nin katı)"""
import re, sys, os
akis, ilk, cik, ist = sys.argv[1], int(sys.argv[2]), sys.argv[3], [int(x) for x in sys.argv[4].split(',')]; os.makedirs(cik, exist_ok=True)
v = open(akis, 'rb').read(); n = [(m.start(), v[m.end()] & 31, m.end()) for m in re.finditer(b'\x00\x00\x00?\x01', v)]
bas, grup, idr = [], None, False
for yer, t, son in n:
    if t in (6, 7, 8, 9):
        if grup is None or dilim: grup, dilim = yer, False
    elif t in (1, 5):
        if t == 5 and v[son + 1] & 0x80: bas.append(grup if grup is not None and not dilim else yer)      # first_mb_in_slice = 0
        dilim = True
bas.append(len(v))
for k in ist:
    i = (k - ilk) // 120; assert (k - ilk) % 120 == 0 and 0 <= i < len(bas) - 1, k
    open(f'{cik}/p{k:06d}.h264', 'wb').write(v[bas[i]:bas[i + 1]])
print(akis, len(bas) - 1, 'anahtar kare;', len(ist), 'parça')
