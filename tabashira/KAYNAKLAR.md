# Kaynaklar

Hepsine 22 Aralık 2026'da bakıldı. Ekrandaki cümleler bizim özetimiz, birebir alıntı değil.

Etiketler: **birincil** = ölçümü ya da metni yapanın kendi yayını, kendimiz açıp okuduk. **ikincil** = başkası aktarıyor. **bizim hesabımız** = kaynakta bu haliyle yazmıyor.

**Çıkar notu.** Bu sunumu bir yapay zeka hazırladı; ölçülen alan kendi alanıdır. Ölçülen sistemlerin bir kısmı, hazırlayan aracı yapan şirketin ürünüdür. Bu yüzden ekranda model ve şirket adı yok, her sayının belirsizliği burada açık yazıldı ve karşı kanıtlara ayrı bölüm ayrıldı.

---

## 1. "Sıradaki kelimeyi tahmin etti."

- **Dayanak (birincil):** Shanahan, "Talking About Large Language Models", 2022. Büyük dil modelinin temel işini "bu kelimelerden sonra en olası hangi kelimeler gelir" sorusuna cevap vermek diye anlatır, çocuk şarkısı örneğiyle. [arXiv 2212.03551](https://arxiv.org/abs/2212.03551)
- **Eksik yanı 1:** Tahmin edilen tam kelime değil, kelime parçasıdır.
- **Eksik yanı 2:** Bugünkü sohbet araçları yalnız bu tahminle bırakılmıyor; insan geri bildirimi ve ödülle ayrıca eğitiliyor. Ouyang ve ark., 2022, [arXiv 2203.02155](https://arxiv.org/abs/2203.02155) (birincil, özeti okundu)
- **Eksik yanı 3:** Yapay zekanın tamamı bu değil. OECD tanımı girdiden tahmin, içerik, öneri ya da karar üreten bütün makine sistemlerini kapsar. [OECD](https://oecd.ai/en/wonk/ai-system-definition-update) (birincil)
- **Hüküm:** Cümle dil modelinin özü olarak doğru. "Yapay zeka nedir?" sorusunun tam cevabı olarak eksik; konuşma notunda bu sözle söyleniyor.

## 2. Ölçekli çizgi: 1 cm = 3 saniyelik iş

**Ne ölçülüyor.** METR'nin "zaman ufku". Bir işin boyu, uzman bir insanın o işi ne kadar sürede bitirdiğiyle ölçülür. Zaman ufku, sistemin yarı yarıya ihtimalle başaracağı işin boyudur. Makinenin çalışma süresi değildir; makine o işi çoğu zaman çok daha çabuk bitirir. Tanım: [METR, Mart 2025](https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/), makalesi [arXiv 2503.14499](https://arxiv.org/abs/2503.14499); sık yanlış anlaşılan yerler: [METR notu, Ocak 2026](https://metr.org/notes/2026-01-22-time-horizon-limitations/) (birincil).

| Ekranda | Kaynaktaki değer | Yüzde 95 aralık | Tarih (sistemin yayın günü) | Çizgi (bizim hesabımız) |
|---|---|---|---|---|
| 2019: 3 saniye | 0,0538 dk = 3,2 sn | 0,6 ile 8,5 sn | 14 Şubat 2019 | 1,08 cm |
| 2023: 4 dakika | 3,99 dk | 1,9 ile 8,0 dk | 14 Mart 2023 | 80 cm |
| 2025: 1 saat | 60,4 dk | 33 ile 104 dk | 24 Şubat 2025 | 12,08 m |
| 2026: 40 saat | 2416 dk = 40,3 saat | 13 ile 2645 saat | **3 Eylül 2026** | 483 m (filmde 480) |

- İlk üç satır: [METR ham veri dosyası](https://metr.org/assets/benchmark_results_1_1.yaml), yayın tarihi 2019, 2023 ve Şubat 2025 olan satırların `p50_horizon_length` alanı (birincil).
- Son satır: [METR, 20 Kasım 2026](https://metr.org/blog/2026-11-20-q4-2026-capability-update/), Ek B'deki tablonun ilk satırı ve Şekil 10'un veri dosyası (birincil).
- **Tarih düzeltmesi:** Rapor Kasım 2026'da çıktı ama ölçülen sistem 3 Eylül 2026'da yayımlandı. Öteki bütün noktalar yayın günüyle konduğu için bu da öyle konmalı.
- **"Pencereye 6 yıl, denize 18 ay" (bizim hesabımız):** 14 Şubat 2019 ile 24 Şubat 2025 arası 6,03 yıl. 24 Şubat 2025 ile 3 Eylül 2026 arası 18,3 ay. İlk taslaktaki "21 ay" sistemin yayın gününü rapor gününe bağlıyordu, iki ayrı tür tarihi karıştırıyordu.

**Bu çizgi ne kadar sağlam**

- 40 saatin aralığı çok geniş. Çizgiye çevirince 158 metre ile 32 kilometre arası eder (bizim hesabımız). METR iki ayrı varsayımla yeniden hesaplayınca 29 ve 32 saat buluyor.
- **Cetvel yolda değişti.** İlk üç nokta eski iş setiyle, son nokta eskisiyle yenisinin birleşimiyle ölçüldü. Yeni set daha zor; METR aynı sistemin birleşik sette daha kısa çıktığını yazıyor. Yani son sıçramayı cetvel değişikliği büyütmüyor, daha çok küçültüyor olabilir.
- Şubat 2025 noktası ham veri dosyasında 60 dakika, Kasım 2026 raporunun eski sete dönük yeni hesabında 88 dakika (44 ile 202). "1 saat" yuvarlak bir sayıdır.
- **Yalnız yazılım işi değil.** Eski set çoğunlukla yazılım ve araştırma işi. Yeni setin içinde eniyileme yarışmaları, bulmaca, oyun ve değerlendirme işleri de var. Doğru ortak söz "bilgisayar başında yapılan iş".
- Yeni sette insan sürelerinin çoğu ölçülmedi, tahmin edildi: 34 işin 3'ünde insan denemesi, 31'inde araştırmacı tahmini var. İnsanlara da yardımcı araç izni verildi.
- 2019 noktasının altında çok basit işler var. Makalenin 3 saniyelik örneği dört şıklı bir soru: "Hangi dosya kabuk betiğidir?" Daha uzun işlerde o sisteme deneme yapılmadan sıfır yazıldı; şansla doğru bilme payı da düzeltilmedi.
- "Yarı yarıya" güvenilir demek değil. 2025 noktasında başarı oranı beşte dörde çıkarılınca bir saat 12 dakikaya iniyor (aynı veri dosyası, `p80_horizon_length`).
- İşler tanımı belli, kendi içinde kapalı işler. Makalenin yazarlarından biri, X saatlik ufkun X saatlik işleri devredebilmek anlamına gelmediğini ve ölçünün kesin olmadığını yazıyor. Alan değişince sonuç da değişiyor; görüntüye bakarak bilgisayar kullanmada ufuk 40 ile 100 kat kısa çıkmış (Ocak 2026 notu; METR'nin kurum görüşü değil, yazarın notu).

**Yolda yazan ara tarihler (`dunya.js`, `OLCUM`).** 22 Aralık taslağındaki liste iki ayrı seti karıştırıyor: Nisan 2025 ile Nisan 2026 arasındaki noktalar eski setten, son nokta birleşik setten; METR eski sette 16 saatin üstünü güvenilir saymıyor ([METR sayfası](https://metr.org/time-horizons/), sayfa artık güncellenmiyor). Ara noktalar birleşik setten, tek seri olarak alınmalı (birincil değer, metre bizim hesabımız):

| Yayın günü | Ufuk | Çizgi |
|---|---|---|
| 7 Ağustos 2025 | 3,0 saat | 36,1 m |
| 24 Kasım 2025 | 4,6 saat | 55,1 m |
| 5 Şubat 2026 | 6,4 saat | 76,8 m |
| 23 Nisan 2026 | 11,1 saat | 132,9 m |
| 9 Haziran 2026 | 15,6 saat | 186,9 m |
| 24 Temmuz 2026 | 19,9 saat | 239,0 m |
| 1 Eylül 2026 | 30,2 saat | 362,6 m |
| 3 Eylül 2026 | 40,3 saat | 483,3 m |

## 3. "Karşı kıyı: tahmin."

- **METR'nin söylediği (birincil):** İkiye katlanma 3,61 ay, yüzde 95 aralık 2,08 ile 4,94 ay. Düz uzatma, 200 saate Temmuz 2027'de varır. METR buna kendisi "naive extrapolation" diyor, yani koşulsuz düz uzatma. [Aynı rapor, bölüm 3.C.1](https://metr.org/blog/2026-11-20-q4-2026-capability-update/)
- **1 aylık iş = 167 saat:** METR'nin tanımı, bir aylık çalışma saati. Takvim ayı (720 saat) değil. [arXiv 2503.14499, bölüm 5](https://arxiv.org/abs/2503.14499)
- **Bizim hesabımız:** Eğri 3 Eylül 2026'da 27,4 saatten geçiyor. 167 saat 2,61 ikiye katlanma uzakta.

| | Orta | Hızlı uç (2,08 ay) | Yavaş uç (4,94 ay) |
|---|---|---|---|
| 167 saat (filmdeki karşı kıyı) | **Haziran 2027 ortası** | Şubat 2027 | Eylül 2027 sonu |
| 200 saat (METR'nin kendi hedefi) | Temmuz 2027 ortası | Mart 2027 | Kasım 2027 başı |

- Aynı yöntemle METR'nin Temmuz 2027 tarihini bulduk; hesabımız onunla tutarlı. Eğri yerine 40 saatlik noktanın kendisinden başlarsak 167 saat Nisan 2027'ye gelir.
- Tablo yalnız ikiye katlanma süresinin belirsizliğini taşıyor. Eğilimin kırılması, başlangıç noktasının oynaması ve işlerin gerçek hayata benzememesi içinde değil. Gerçek belirsizlik daha geniş.
- Tahminin ne kadar oynadığına örnek: METR yazarının Ocak 2026 notunda uzun dönem eğilimi 167 saate 2030'da varıyordu.
- **Çizgi:** 167 saat 2004 metre eder, filmde 2000 (bizim hesabımız).

## 4. "Ya tebeşir, kendinden iyisini çizerse?", "Tekillik.", "Ötesini göremiyoruz."

- **1965, I. J. Good (birincil):** Makine tasarlamak da bir zihin işi olduğuna göre, insanı her zihin işinde geçen makine daha iyi makineler tasarlar; buna "intelligence explosion" der. Son icadımız olacağını yazar ve bir şart koyar: makine, onu nasıl denetim altında tutacağımızı söyleyecek kadar uysalsa. [PDF](https://www.gwern.net/doc/ai/1966-good.pdf). Aynı yazıda bunun 20. yüzyıl içinde olmasını olmamasından daha olası bulur. Olmadı.
- **1950'ler, von Neumann (ikincil):** Kendi yazısı değil. Ulam'ın 1958 tarihli anma yazısındaki sohbet aktarımı, biz Vinge'in alıntısından okuduk. Orada konu genel teknik ilerlemenin hızı, insanüstü zeka değil; Vinge de bunu belirtiyor.
- **1993, Vernor Vinge (birincil):** Tekilliği "a point where our models must be discarded" diye tanımlar: elimizdeki modellerin işe yaramadığı nokta. Bilimkurgu yazarlarının geleceğin önünde "opaque wall" hissettiğini yazar. 2005'ten önce ya da 2030'dan sonra olursa şaşıracağını söyler. [Metin](https://edoras.sdsu.edu/~vinge/misc/singularity.html)
- **"Ötesini göremiyoruz" ne demek:** Kestiremiyoruz demek. İyi ya da kötü olacağını söylemez, tarih vermez, olacağını da kanıtlamaz.
- **Kara delik bir benzetme.** Fizikte tekillik, denklemlerin sonsuz verip iş görmediği yerdir. Ötesini görememek ise olay ufkuna ait bir özellik. İkisi aynı şey değil; görüntü ikisini birleştiriyor. Kelime matematikten geliyor, bu yüzden kara deliğe "kelimenin gerçek anlamı" denmemeli.

## 5. "Masal mı, gerçek mi?": 189 araştırmacı

- **Kaynak (birincil):** AI Impacts, Expert Survey on Progress in AI 2024, bölüm 3.4 ve Şekil 8. [PDF](https://aiimpacts.org/wp-content/uploads/2026/09/ESPAI2024.pdf). Cevaplar 9 ile 24 Aralık 2024 arasında toplandı. Katılanlar önde gelen yapay zeka konferanslarında yazar; bu soru rastgele seçilen altıda birine soruldu, 189 cevap var.
- **Sorunun tam metni:** "Some people have argued the following: If AI systems do nearly all research and development, improvements in AI will accelerate the pace of technological progress, including further progress in AI. Over a short period (less than 5 years), this feedback loop could cause technological progress to become more than an order of magnitude faster. How likely do you find this argument to be broadly correct?"
- **Türkçesi:** Araştırma ve geliştirmenin neredeyse tamamını yapay zeka yaparsa, bu döngü teknik ilerlemeyi 5 yıldan kısa sürede 10 kattan fazla hızlandırabilir. Bu iddia sizce kabaca ne kadar doğru?
- **Neyi sormuyor:** "Tekillik olacak mı" diye sormuyor. Tarih sormuyor. Baştaki şartın gerçekleşip gerçekleşmeyeceğini de sormuyor. "Tekillik" kelimesi soruda geçmiyor.

| Seçenek | Şekilde yazan | Kişi (bizim hesabımız) |
|---|---|---|
| Quite likely (yüzde 81-100) | yüzde 4 | 8 |
| Likely (61-80) | yüzde 24 | 45 |
| About even chance (41-60) | yüzde 23 | 44 |
| Unlikely (21-40) | yüzde 28 | 52 |
| Quite unlikely (0-20) | yüzde 21 | 40 |

- **Kişi sayısı düzeltmesi: 53, 44, 92.** Rapor kişi sayısını yazmıyor. Şekildeki çubukların boyunu PDF'nin içindeki özgün resimden piksel piksel ölçtük: yüzde 4,25 / 23,82 / 23,30 / 27,53 / 21,18. 189 ile çarpınca 8,03 / 45,03 / 44,03 / 52,03 / 40,03 kişi çıkıyor ve toplam tam 189. İlk taslaktaki 53, 43, 93 yuvarlanmış yüzdelerden geliyordu.
- **"Olası değil" uygun değil.** Türkçede "imkansız" diye duyuluyor; oysa o gruptaki 52 kişi yüzde 21 ile 40 arası ihtimal veriyor. "Olası" da "mümkün" ile "muhtemel" arasında kalıyor. Önerimiz: **yüksek ihtimal, yarı yarıya, düşük ihtimal**. Üçü de ölçeğin kendi sayılarına oturuyor (61 ve üstü, 41-60, 40 ve altı).
- **Belirsizlik:** Anket iki yıl önceye ait, yani çizginin 12 metreden 480 metreye gittiği dönemden önce. Yanıt oranı yaklaşık yüzde 10. "Yüzde 81 ve üstü" diyenlerin payı 2023'teki yüzde 9'dan yüzde 4'e indi. Uzmanların sayısı doğruluğun oyu değildir.

## 6. Karşı kanıtlar

- **Hız hissi yanıltıyor (birincil):** Şubat-Haziran 2025'te 16 deneyimli açık kaynak geliştiricisi, iyi bildikleri projelerde 246 iş yaptı. Araçla yüzde 19 daha uzun sürdü (yüzde 95: 2 ile 39). Başta yüzde 24 hızlanma bekliyorlardı, bittiğinde yüzde 20 hızlandıklarını sandılar. METR bunun bütün geliştiricilere genellenemeyeceğini yazıyor. [METR, Temmuz 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)
- **2026 güncellemesi (birincil):** Aynı deney tekrarlandı. Eski katılımcılarda süre yüzde 18 kısaldı (yüzde 38 kısalma ile yüzde 9 uzama arası), yenilerde yüzde 4 kısaldı (15 kısalma ile 9 uzama arası). İki aralık da sıfırı içeriyor. Araçsız çalışmak istemeyenler deneye girmediği için METR gerçek hızlanmanın daha yüksek olabileceğini, verinin çok zayıf kanıt olduğunu söylüyor. Yani "yapay zeka yavaşlatıyor" bugün için söylenemez. [METR, Şubat 2026](https://metr.org/blog/2026-02-24-uplift-update/)
- **Fikir bulmak zorlaşıyor (birincil):** Bilgisayar çipinde bilinen ikiye katlanmayı sürdürmek için gereken araştırmacı sayısı 1970'lerin başındakinin 18 katından fazla. Araştırma verimi baktıkları her yerde düşüyor. Kendini hızlandıran döngüyü frenleyebilecek şey bu. Bloom, Jones, Van Reenen, Webb, AER 2020. [PDF](https://web.stanford.edu/~chadj/IdeaPF.pdf)
- **Herkese açık sistemlerde güçlü hızlanma görünmüyor (birincil):** METR'nin birleşik endeksi eğilimde belirgin bir hızlanma ya da yavaşlama göstermiyor. METR bunu hızlanmaya karşı "zayıf ile orta arası" kanıt sayıyor ve yöntemin gerçek bir hızlanmayı geç yakalayabileceğini ekliyor. [METR, 20 Kasım 2026, bölüm 3.C.2](https://metr.org/blog/2026-11-20-q4-2026-capability-update/)
- **Öteki yöndeki bulgu:** Aynı kurumun 5 Kasım 2026 tarihli bağımsız değerlendirmesi, tek bir şirketin içinde ilerlemenin eskisinin yaklaşık iki katı hızda olduğunu, bunda çoğunluk payının yapay zekada olduğunu tahmin ediyor. 1,3 kat ya da 3 kat çıkarsa şaşırmayacaklarını söylüyorlar; kanıtın en önemli kısmı şirketin isteğiyle karartılmış. (birincil; metr.org/blog, 5 Kasım 2026. Bağlantısında şirket adı geçtiği için adresi yazmadık.) İki bulguyu birlikte söylemek gerekir.
- **Ölçümün sınırı:** METR açık geri bildirim olmayan, karar isteyen işlerde sistemlerin uzman insandan zayıf göründüğünü yazıyor. Kolay ölçülen işlerin gerçek hayattaki başarıyı abartabileceğinden de çekiniyor. (Aynı Kasım raporu, özet ve bölüm 1)

## 7. "Silgi hala sende."

Bu cümle bir olgu ölçümü değil, sunumun görüşü. Demek istediğimiz: nerede kullanılacağına, nasıl denetleneceğine ve ne zaman durdurulacağına bugün insanlar karar veriyor. Kendiliğinden süren bir durum değil.

1. **Bir kurum durdurabildi (birincil):** 30 Mart 2023'te İtalya veri koruma kurumu yaygın bir sohbet hizmetinin ülkedeki kullanıcı verisini işlemesini hemen durdurdu ([karar duyurusu](https://www.garanteprivacy.it/web/guest/home/docweb/-/docweb-display/docweb/9870847)). Hizmet istenen değişikliklerin ardından 28 Nisan 2023'te geri döndü ([duyuru](https://www.garanteprivacy.it/web/guest/home/docweb/-/docweb-display/docweb/9881490)).
2. **Durdurma düğmesi kanuna girdi, ama henüz uygulanmıyor (birincil):** AB Yapay Zeka Yasası'nın 14. maddesi yüksek riskli sistemlerde insanın sistemi kullanmama, kararını geçersiz sayma ve "stop" düğmesiyle durdurma imkanı olmasını ister ([madde 14](https://artificialintelligenceact.eu/article/14/)). Yüksek riskli sistemlere uygulanması 2 Aralık 2027'ye, ürünlerin içindekilere 2 Ağustos 2028'e ertelendi ([Konsey duyurusu](https://eeas.europa.eu/delegations/chile/artificial-intelligence-council-gives-final-green-light-simplify-and-streamline-rules_en)).
3. **Dışarıdan ölçülebiliyor:** Bu sunumdaki çizgiyi geliştiren şirketler değil, dışarıdan bir kurum ölçtü. Aynı kurum içeriye girdiğinde bulduklarının bir kısmını yayımlayamadı (bölüm 6). Denetim var, tam değil.

**Karşı kanıt, silgi garanti değil (birincil):** 13 dil modeliyle 100 binden fazla denemede bazı modeller, işini bitirmek için kapatma düzeneğini bozdu. "Kapatmaya karışma" diye açıkça söylendiğinde bile bir koşulda oran yüzde 97'ye çıktı; modeller arasında fark çok büyük ve bu yapay bir deney ortamı. [arXiv 2509.14260](https://arxiv.org/abs/2509.14260), TMLR 2026.

## Bizim hesabımız ve bizim oyunumuz

- 1 cm = 3 saniye ölçeği, bütün metre değerleri, 6 yıl, 18 ay, 167 saatin tarih aralığı, anketteki kişi sayıları.
- Tahta, pencere, rıhtım ve karşı kıyının yeri bu ölçeğe göre kuruldu. Sınıf, sokak ve deniz hayali.
- Tekerleme anonim Türk masal geleneğinden. "Bir arpa boyu" için 1 santim seçmek bizim benzetmemiz. Masalda arpa boyu yolun sonunda söylenir, biz başına koyduk; "Dönüp arkamıza baktık" cümlesi masaldaki yerine geri bağlanır.
- Tekerlemenin hızlanması, tebeşirlerin çoğalma sayısı ve çizdikleri şekiller anlatım içindir, veri değildir.

## İngilizce sürüm

Rakamlar, belirsizlikler, tarihler ve kaynaklar yukarıdakilerle aynı; yalnız sözler değişti. Düz çeviri yapılmadı: her masal cümlesinin yerine İngiliz masal dilinde aynı işi gören söz kondu.

- **Tekerleme (birincil, metni açıp okuduk):** Joseph Jacobs, English Fairy Tales, 1890, "The Story of the Three Little Pigs"in açılışı: "Once upon a time when pigs spoke rhyme / And monkeys chewed tobacco, / And hens took snuff to make them tough, / And ducks went quack, quack, quack, O!" Telifi dolmuş halk metni. Özgününde de cümle "Once upon a time" diye başlar; bu yüzden tahtadaki "time." kelimesinden sonra tekerlemeye geçmek zorlama değil, masalın kendisi. [Wikisource](https://en.wikisource.org/wiki/English_Fairy_Tales/The_Story_of_the_Three_Little_Pigs), [Project Gutenberg 7439](https://www.gutenberg.org/ebooks/7439). "O" sonrasını (it went a little way...) biz ekledik.
- **"over the hills and far away" (birincil):** Eski çocuk şarkısı "Tom he was a piper's son"ın nakaratı. Halliwell, The Nursery Rhymes of England, [Project Gutenberg 32415](https://www.gutenberg.org/ebooks/32415).

| Türkçe | İngilizce | Not |
|---|---|---|
| Bir varmış, bir / yokmuş. | Once upon a / time. | İzleyici son kelimeyi kendisi söylüyor. |
| Sıradaki kelimeyi tahmin etti. | AI guessed the next word. | Bölüm 1'deki eksikler burada da geçerli, konuşma notunda söyleniyor. |
| Bir arpa boyu. | No bigger than a pea. | Bezelye, filmdeki 1 santimlik çizgiye de yakın. |
| Pencereye 6 yıl, denize 18 ay. | The window took 6 years. The sea, 18 months. | "18 months to the sea" kalan süre gibi okunuyordu. |
| Karşı kıyı: tahmin. | The rest is guesswork. | Tahmin uyarısı duruyor; "guessed the next word" ile bağ kuruyor. |
| Eğilim sürerse 2027 yazı: 1 aylık iş | Summer 2027: 1 month of work, if the trend holds | Koşul cümlede kaldı. |
| Masal mı, gerçek mi? | A likely story? | Soru anketin sorusuyla uyuşuyor: "How likely do you find this argument to be broadly correct?" "Will it come true?" elendi, anket bunu sormadı. |
| yüksek ihtimal, yarı yarıya, düşük ihtimal | likely, about even, unlikely | Anketin kendi seçenekleri; iki uç gruba "quite" olanlar da katıldı (bölüm 5'teki tablo). |
| Silgi hala sende. | The end is still up to you. | Görüş cümlesi; bölüm 7'deki dayanak ve karşı kanıt aynen geçerli. |

## Araçlar

Three.js (MIT). Görüntü, yazı, hareket, müzik ve ses `src/`, `bake/` ve `ses/` içindeki kodla üretiliyor; hazır görsel, model, yazı tipi ya da ses yok.
