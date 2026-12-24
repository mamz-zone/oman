# Tebeşir

Yapay zeka tekilliğini bir masal gibi anlatan, tarayıcıda çalışan 3D sunum ve 3 dakikalık film. Bir sınıfta tebeşir kendi kendine yazmaya başlar; çizgisi pencereden denize, tozu galaksiye varır. Sonunda silgi yine sende.

Görüntü, doku, model, müzik ve ses kodla üretildi. Hazır ya da üretilmiş görsel, model ve ses dosyası yok. Kodu Opus 5.6 yazdı.

![Tebeşir](gorsel/kapak.jpg)

*English: a code-only 3D presentation about the AI singularity. Download `index-en.html` and open it in Chrome.*

## Hemen aç

[index.html](index.html) (Türkçe) ya da [index-en.html](index-en.html) (İngilizce) dosyasını indir, Chrome'da aç. Her biri yaklaşık 27 MB, internet gerekmez.

| Tuş | Ne yapar |
|---|---|
| Sağ ok | İlerler |
| Sol ok | Geri sarar |
| F | Tam ekran |
| A | Kendi kendine oynar |
| M | Sesi kapatır |
| Fare | Başta tahtaya yazar, sonda siler |

## Kaynaktan derle

```bash
npm ci
node yap.mjs            # index.html
node yap.mjs --dil en   # index-en.html
```

## Klasörler

| Klasör | İçinde ne var |
|---|---|
| `src/` | Sahneler, tebeşir, tahta, kamera, ışık, el yazısı (three.js ve GLSL) |
| `ses/` | Müzik ve efektleri üreten Python kodu |
| `bake/` | Sınıfın modeli ve ışık haritası (Blender, Python) |
| `varlik/` | Bu kodların ürettiği hazır veri: ışık haritaları ve sesler |
| `kontrol/` | Önizleme, sınama ve film kaydı |

Zaman çizelgesi `src/cekirdek/plan.js`, ekrandaki sözler `src/cekirdek/yazilar.js`, İngilizceleri `src/cekirdek/ingilizce.js` içinde.

## Film ve ses

Araçlar macOS'ta kurulu Google Chrome'u kullanır. Başka sistemde `kontrol/tarayici.mjs` ve `kontrol/canli.mjs` içindeki Chrome yolunu ve `--use-angle=metal` seçeneğini değiştir.

```bash
node kontrol/canli.mjs                                      # sunumu baştan sona sınar
node kontrol/cek.mjs --sahne hepsi --T 9 --cikti _on/kare   # tek kare
python3 ses/uret.py                                         # sesi yeniden üretir: numpy, scipy, numba, ffmpeg
node kontrol/film.mjs                                       # filmi parça parça çeker
node kontrol/film.mjs --birlestir                           # final/film.mp4
```

## Bilgi kaynakları

Ekrandaki her sayının kaynağı, belirsizliği ve karşı kanıtı [KAYNAKLAR.md](KAYNAKLAR.md) içinde.

## Lisans

[MIT](LICENSE). Gömülü three.js'in lisansı [UCUNCU-TARAF.md](UCUNCU-TARAF.md) içinde.
