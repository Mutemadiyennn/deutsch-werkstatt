# D-2a · "Kullanılır mı" yürüyüşü: A1 8.–30. gün

Nöbet 29.11.2026, 11:07–12:10 UTC. Bağımsız denetim: yalnız ölçüm. İçerik ve uygulama kodu değişmedi. Kayıt biçimi PM-142 md. 1. Ek ölçü: kişisel bilgi isteyen adımlar (PM'nin oturum içi isteği).

## Ne ölçüldü, nasıl

- **Sürüm:** main `9c61f72` (#319 birleşmesi, 29.11 10:46 UTC). e2e derlemesi, **gerçek içerik (fikstürsüz)**: `npm run content:build` ve `vite build --mode e2e --outDir dist-e2e-gercek`.
  - CI'daki `DW_E2E_FIXTURES=1` derlemesi kullanılmadı. Orada 8. ve 9. gün fikstür günleriyle değişiyor (`content/tools/build.ts:33-40`).
- **Tarayıcı:** yalnız Chromium, iPhone 15 ölçüsü. WebKit yok. Ses duyulmadı, mikrofon sınanmadı. Konuşma adımları "Yazarak cevapla" ile yüründü.
- **Yöntem:** D-1'inki aynen (`docs/v2/qa/d-2/yuru.py`):
  1. Önceki günler `ogrenci_devam.tohumla` ile bitmiş sayıldı. Kartlar uygulamanın kendi tekrar işleviyle ve "kusursuz öğrenci" varsayımıyla tohumlandı.
  2. `e2e-akis-gunler = "hepsi"` verildi.
  3. Önceki günlerin içeriğindeki bütün Almanca bilinir sayıldı. Bu, "öğretilmeden istenen" sayısını küçültür.
  4. Profil BOŞ (adsız) ile 23 gün yüründü. Profil DOLU ("Frau", ad yalnız koşuda) ile 8, 14, 15, 18, 20, 22 ve 30. gün yüründü.
- **Hafta sonu testleri:** `docs/v2/qa/d-2/hafta.py` ile `#/hafta/2`, `#/hafta/3` ve `#/hafta/4`. Haftanın günleri tohumlu bitti; testin her maddesi çözüldü.
- **Betik düzeltmeleri** (yalnız `tests/e2e/ogrenci_akis.py`; uygulama koduna dokunulmadı):
  1. Dikte basamağı artık ekrandan (`data-test=dikte-<basamak>`, `data-cevap`) okunuyor. Uygulama basamağı uyarlayınca betik takılmıyor (D-1 araç notu).
  2. Akış sorusunda (`.akis-soru`) doğruluk yalnız olumlu banttan okunuyor. Eskiden "Doğrusu:" başlığı da "Doğru" sayılıyordu: ısınmadaki yanlışlar doğru yazılıyordu.
  3. Boşluklu tekrar sorusunda betik sözlük biçimini değil, örnek cümledeki çekimli biçimi yazıyor (en kısa eşleşme).
  4. Dikte "zor" (kelime bankası): noktalı taş ("Dr.") eşleşiyor, kalan taş varsa ekleniyor. "Kontrol et" ancak bütün taşlar seçilince açılıyor; 20. gün önce burada takılıyordu.
  5. Tanınmayan gövdede (`akis-dil-noktasi`) ekrandaki Almanca "öğretildi" sayılıyor.
- 23 günün hepsi düzeltilmiş betikle sonuna kadar yüründü. 8 ve 9. gün düzeltmeden sonra yeniden koşuldu.

## Gün tablosu (profil boş)

Sütunlar:
- **süre:** ekran tahmini / planın tahmini, dakika.
- **kesin / sınırda:** boşlukta ya da üretimde, bu ekrandan önce hiç gösterilmemiş sözcük. Her biri aşağıda içerikle doğrulandı.
- **kişisel:** kişisel bilgi isteyen üretim adımı / bütün üretim adımları.
- **dış durum:** öğrencinin kendi hayatı dışındaki bir konuda ürettiği ayrı durum sayısı (halka, ses kaydı, prova, okuma, gün sonu).

| gün | bitti | ekran | süre (ekran / plan) | en uzun seans | iskelet | sayfa hatası / 4xx | ≥ 1 sn yükleme | öğretilmeden: kesin / sınırda | ısınma (günün tekrarı) | kişisel | dış durum |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 8 | ✓ | 148 | 51 / 56 | s1 20 | 0 | 0 / 0 | — | — / — | 15 (18) | 1/56 (%1,8) | 6 |
| 9 | ✓ | 161 | 58 / 62 | s2 18 | 0 | 0 / 0 | — | — / lernst | 9 (13) | 1/62 (%1,6) | 8 |
| 10 | ✓ | 178 | 62 / 69 | s2 21 | 0 | 0 / 0 | — | **eingeladen** / **geschenkt** | 12 (16) | 1/68 (%1,5) | 8 |
| 11 | ✓ | 153 | 54 / 59 | s1 21 | 0 | 0 / 0 | 1,5 | — / frühstücke, **unterschrieben**, **fern** | 15 (19) | 0/59 (%0) | 7 |
| 12 | ✓ | 110 | 37 / 43 | s1 12 | 0 | 0 / 0 | — | — / schwimme | 13 (14) | 0/36 (%0) | 4 |
| 13 | ✓ | 103 | 35 / 37 | s2 15 | 0 | 0 / 0 | — | tue / — | 5 (6) | 2/33 (%6,1) | 6 |
| 14 | ✓ | 88 | 30 / 32 | s1 15 | 0 | 0 / 0 | — | **gehört** / — | 5 (6) | 1/27 (%3,7) | 5 |
| 15 | ✓ | 187 | 66 / 72 | s2 23 | 0 | 0 / 0 | — | — / feiert | 0 (4) | 1/65 (%1,5) | 7 |
| 16 | ✓ | 208 | 76 / 75 | **s1 32** | 0 | 0 / 0 | — | **V, J, Z harfinin okunuşu** / — | 15 (21) | 4/87 (%4,6) | 7 |
| 17 | ✓ | 158 | 55 / 60 | s1 21 | 0 | 0 / 0 | — | **steige … aus** / — | 15 (18) | 1/63 (%1,6) | 6 |
| 18 | ✓ | 159 | 59 / 64 | **s2 31** | 0 | 0 / 0 | — | — / lebe | 13 (15) | 1/62 (%1,6) | 6 |
| 19 | ✓ | 154 | 55 / 62 | s2 29 | 0 | 0 / 0 | 2,3 | — / — | 10 (12) | 1/58 (%1,7) | 6 |
| 20 | ✓ | 152 | 54 / 60 | s1 20 | 0 | 0 / 0 | 1,1 | — / liebst | 9 (12) | 1/56 (%1,8) | 7 |
| 21 | ✓ | 105 | 37 / 40 | s2 17 | 0 | 0 / 0 | — | — / — | 11 (12) | 3/40 (%7,5) | 4 |
| 22 | ✓ | 163 | 58 / 65 | s2 21 | 0 | 0 / 0 | 1,9; 2,0 | — / **räumst … auf** | 0 (4) | 1/57 (%1,8) | 6 |
| 23 | ✓ | 157 | 57 / 62 | s1 20 | 0 | 0 / 0 | 1,3; 1,1; 1,5 | — / — | 15 (19) | 0/59 (%0) | 7 |
| 24 | ✓ | 144 | 51 / 57 | s1 20 | 0 | 0 / 0 | — | — / — | 13 (16) | 0/55 (%0) | 6 |
| 25 | ✓ | 152 | 55 / 60 | s3 18 | 0 | 0 / 0 | 1,3 | — / läufst, **getroffen** | 12 (14) | 0/57 (%0) | 6 |
| 26 | ✓ | 133 | 47 / 55 | s2 24 | 0 | 0 / 0 | 1,0 | — / — | 9 (11) | 0/49 (%0) | 5 |
| 27 | ✓ | 164 | 59 / 67 | s1 22 | 0 | 0 / 0 | 1,8 | — / liegst, schläfst | 7 (10) | 1/60 (%1,7) | 7 |
| 28 | ✓ | 111 | 40 / 45 | s2 15 | 0 | 0 / 0 | — | — / — | 15 (16) | 2/43 (%4,7) | 4 |
| 29 | ✓ | 166 | 58 / 64 | s3 21 | 0 | 0 / 0 | — | — / — | 0 (4) | 0/56 (%0) | 7 |
| 30 | ✓ | 161 | 58 / 58 | s3 19 | 0 | 0 / 0 | — | — / — | 15 (18) | 0/62 (%0) | 8 |

- **Toplam:** 23/23 gün bitti, 3 415 ekran, boş/iskelet kart **0**, sayfa hatası 0, iptal ya da 4xx istek 0. Ortalama gün 53 dk (ekran tahmini); plan 58 dk.
- **≥ 1 sn yükleme:** yalnız akışın açılışında ve akışa dönüşte, 1,0–2,3 sn. Dolu profilli 15. günde bir kez 3,4 sn; makine aynı anda 7 tarayıcı koşuyordu, ölçü kaba.
- **Kalın** yazılanlar P0/P1 bulgusudur. Kalın olmayan "sınırda"lar bulgu değil: düzenli şimdiki zaman çekimi (lernst, schwimme, lebe) ya da 19. günde öğretilen ünlü değişimi (läufst, schläfst, liegst).
- 16. gündeki "v, j, z" betik satırında tek harf sözcük sayılıyor; bulgu ise gerçek (P1-2).

### Hafta sonu testleri (14, 21, 28. gün)

- **14, 21 ve 28. gün** (Haftanın sınavı: fırın, muayenehane, merdivende komşu) açılıyor ve bitiyor: 88, 105 ve 111 ekran; 30, 37 ve 40 dk.
- `#/hafta/H` testleri:

| test | Bugün'de kart | madde | sonuç | takılma | sayfa hatası | kişisel madde |
|---|---|---|---|---|---|---|
| 2. hafta | "2. hafta sonu testi hazır · Çöz" | 12 | 11/12, geçti | yok | 0 | 2 |
| 3. hafta | var | 12 | 11/12, geçti | yok | 0 | 2 |
| 4. hafta | var | 12 | 12/12, geçti | yok | 0 | 2 |

- 2. haftadaki tek yanlış betik kusuru: betik `{yas}` yuvasını harfi harfine yazdı; uygulama yaş yerine sayı bekler (`core/persona.ts` `profilDoldur`).
- 3. haftadaki tek yanlış: betik "zweiundzwanzigsten"i bilinmiyor saydı (sıra sayısı 20. günde öğretiliyor; sınırda). Uygulama bulgusu değil.
- Görüntü: [hafta2-bugun.jpg](hafta2-bugun.jpg). Bugün'de birden çok test kartı alt alta duruyor: "İlk Hafta sonu testi hazır", "2. hafta sonu testi hazır".

### Isınma ve tekrar birikimi

- D-1 P0-1 düzelmiş. Isınmadaki `tekrar` artık gerçek bir soru: Almancasını yaz (`gq-tr_de`) ya da örnek cümlede boşluk (`gq-gap`, `gq-sep_perfekt`). Boş kart yok.
  - Her soru vadesi gelen kartın yolundan geliyor; cevap tekrar takvimine yazılıyor. Betik düzeltmesinden sonra 8. günde bir yanlış da doğru biçimde "Doğrusu:" ile döndü.
- **Dağılım:** vadesi gelen kartların hepsi aynı gün soruluyor (her gün vadeli kart sayısı = `tekrar` adımı sayısı). Isınma en çok 15 soru alıyor, artanı halkalara dağılıyor. Haftanın ilk günü (15, 22, 29) ısınma yok; 4 tekrar halkaların içinde.
  - Günlük tekrar: 4–21. Kart havuzu 124'ten (8. gün) 404'e (30. gün) çıkıyor. Birikme yok.
  - Sınır: tohum "kusursuz öğrenci". Yanlış yapan öğrencide kuyruk büyür; o durum ölçülmedi.

### Profil BOŞ ve DOLU karşılaştırması (8, 14, 15, 18, 20, 22, 30. gün)

- Ekran sayısı, süre, sonuç ve öğretilmeden istenenler iki profilde aynı (±3 ekran).
- Tek fark yuvalarda. Boş profilde Almanca metinde "(adın)" ve "Herr/Frau (adın)" görünüyor (P2-1). Dolu profilde hiçbir günde görünmüyor; yuva ada dönüyor.

### Kişisel bilgi isteyen adımlar (PM ek ölçüsü)

**Tanım:** öğrencinin ürettiği adımın beklenen cevabında profil yuvası varsa (`{name}`, `{meslek}`, `{yas}`, `{diller}`, `{sehir}`, `{ulke}`, `{hobi}`, "(adın)" türü), adım kişisel sayılır.
- Senaryonun verdiği bilgi ("Mein Vater ist krank") istenen kişisel bilgi sayılmaz.
- Üretim adımları: akış üretimi, tekrar, prova turu, ses kaydında "cevapla", okuma-yazma, gün sonu maddesi.
- Betik: `kisisel.py`; veri: `veri/kisisel.json`.

- **Günlük oran %0–7,5** (en yüksek 21. gün, 3/40). Hiçbir günde %25 eşiği aşılmıyor. 8 günde (11, 12, 23, 24, 25, 26, 29, 30) kişisel adım hiç yok.
- **8.–30. gün birikimli:** ad 18, meslek 2, yaş 1, diller 1. Ülke, şehir, hobi ve aile günlük akışta hiç sorulmuyor.
- **Adın 18 kullanımının 14'ü "hier ist {name}"**, telefonda ya da mesajın başında. 2'si mesajın altına ad (22, 27), 2'si komşuyla tanışma (28. gün sınavı). "hier ist" kullanımlarında her seferinde başka kişi ve başka amaç:
  - Huber (randevu, tarih değişikliği, hasta baba),
  - Schneider (kimlik randevusu), Petrović (kuaför), Stadler (süt), Brandl (dolap), Wimmer,
  - ses kaydına geri dönüş.
- Aynı cümle çerçevesi aynı biçimde üç kez **günlük akışta** yok. Hafta testleriyle birlikte bir tane var: "Ich arbeite als {meslek}" (P1-3).
- **Kendi hayatı dışında konuşma:** her gün 4–8 ayrı durum. Sınav günlerinde 4–5, normal günde 6–8.
  - Konular: fırın ve fiyat, muayenehane ve randevu, telefon ve heceleme, kuaför, kimlik dairesi, ev eşyası ve ilan, komşu, yol ve durak, saat ve tarih, hasta arkadaş, iş yeri kutlaması, alışveriş karşılaştırma.
- **Hafta testleri:** her testte 12 maddenin 2'si kişisel (%17).
  - 2. hafta: "Ich heiße {name}. Ich bin {yas} Jahre alt. Ich wohne in {sehir}." (v1'deki klasik üçlü).
  - 3. hafta: "Ich arbeite als {meslek}. Ich spreche {diller}."
  - 4. hafta: "Ich komme aus {ulke}. Ich arbeite als {meslek}."
- **Sonuç:** günlük akış v1'deki "iki üç kişisel bilgi etrafında dönme"yi yaşatmıyor. Kişisel bilgi daha çok hafta testlerinde yoğunlaşıyor.

## P0

**P0-1 · Halkadaki "Boşluğu doldur" öğretilmemiş biçim yazdırıyor: Perfekt ortacı ve ayrılan fiilin bölünmüşü.**
- **Ne görülüyor** (madde kimliği, istem → beklenen):

| gün | adım | istem | beklenen | konunun öğretildiği gün |
|---|---|---|---|---|
| 10 | `m1:10:h4:a102` | "Frau Brandl hat uns ____." (Brandl Hanım bizi davet etti) | eingeladen | 36. gün |
| 10 | h3, ekran 80 | "Was hat dir Tobi ____?" | geschenkt | 36. gün |
| 11 | ekran 100 | "Ich habe schon ____." | unterschrieben | 36. gün |
| 14 | ekran 44 | "Hast du das ____?" | gehört | 36. gün |
| 25 | ekran 97 | "Ich habe gestern Anna ____." | getroffen | 36. gün |
| 11 | ekran 113 | "____ du gern ____?" | Siehst … fern | 29. gün |
| 17 | `m1:17:h2:a57` | "Ich ____ hier ____." | steige … aus | 29. gün |
| 22 | ekran 94 | "____ du heute die Küche ____?" | Räumst … auf | 29. gün |

  - Perfekt ("Was hast du gemacht?") ilk kez 36. günde, ayrılan fiiller ("Ich stehe um sieben auf") 29. günde öğretiliyor.
  - Kartın tanıtımında yalnız şimdiki zaman ya da mastar var. Örnek: 10. günde "Heute lade ich dich ein, Ioana!", 17. günde "Muss ich hier aussteigen?".
- **Neden:** `web/src/core/akis.ts:470` boşluk adımını kartın `forms[]` listesinden seçiyor. `gecerSim` yalnız bağlam sözcüklerinin bilinip bilinmediğine bakıyor; boşluğa gelen biçimin öğretilip öğretilmediğine bakmıyor.
  - Örnek kaynak: `content/v2/registry/lexicon/batch-010.json:9969` (`lx:einladen`, forms[3]).
  - Ayrılan fiil örneklerinin çoğunda ("Ich fange um acht an", "Ich sage den Termin ab") bölünmüş biçim tanıtım cümlesinde aynen gösteriliyor; onlar bulgu değil.
- **Yeniden üretme:** dal `denetim/d-2a`.
  ```sh
  npm run content:build && (cd web && npx vite build --mode e2e --outDir dist-e2e-gercek)
  E2E_DIST=web/dist-e2e-gercek python3 docs/v2/qa/d-2/yuru.py --gun 10 --browser chromium --device "iPhone 15"
  ```
  Ya da: `ogrenci_devam.tohumla(pg, 10)` → Bugün → BAŞLA → h4.
- **Görüntü:** [p0-ortac-10.jpg](p0-ortac-10.jpg). Ekranda "Frau Brandl hat uns ____." ve "Şöyle denir: Frau Brandl hat uns eingeladen."
- **Betik kusuru değil:**
  - Planın kaydında adım `tur: "gap"`, `cumle: "Frau Brandl hat uns eingeladen."` (IndexedDB `akis:10`).
  - "eingeladen" 1.–10. günlerin hiçbir gün dosyasında ve dersinde geçmiyor (`grep -lw`).
  - "Bilmiyorum" var, öğrenci takılmıyor. Ama tanım gereği öğretilmeden üretim isteniyor.
- #12'ye ayrı satırda yazıldı (7255116461).

## P1

**P1-1 · Gün sınavında "Dinle ve cevap ver" başlığı altında dikte: soru sesine cevap veren reddedilir.**
- **Ne görülüyor:** 8.–30. günlerin her gün sınavında 4 `listen_and_respond` maddesi var, toplam 92. Hepsinde `situation_tr: "Duyduğunu yaz."`; kabul edilen cevap sesin kendisi.
  - Ekranda başlık "Dinle ve cevap ver" (`ui/drill.tsx:68`, `screens/Player.tsx:312`).
  - 22 maddede ses bir soru. Örnekler: 21. gün "Haben Sie am Mittwoch um zehn Zeit?", 15. gün "Haben Sie am Montag Zeit?", 9. gün "Was kostet der Kuchen?".
  - Başlığa uyup cevap veren öğrenci ("Ja, am Mittwoch habe ich Zeit.") reddedilir.
- **Yeniden üretme:** herhangi bir günü (ör. 20 ya da 21) gün sonuna kadar yürü → "Kendini dene".
- **Görüntü:** [p1-dinle-cevap-ver-20.jpg](p1-dinle-cevap-ver-20.jpg). Kanıt cevaptan önce çekildi: başlık "Dinle ve cevap ver", yönerge "Duyduğunu yaz.", "Metin gösterilmiyor: yalnızca dinle."
- **Betik kusuru değil:** içerikte `m1:21:s1..s3` (`content/v2/m1/gun-21.json`), `accepted[0] == audio_de`. Sayım içerikten yapıldı.

**P1-2 · 16. gün: harflerin okunuşu tablo gösterilmeden soruluyor.**
- **Ne görülüyor:** h1'de "V harfi nasıl okunur? fau / ve / ef" (`r0:10:d08`, ekran 82) ve "J harfi" (`r0:10:d09`, ekran 84); h3'te "Z harfi" (`r0:10:d10`, ekran 145).
  - Dersin "Harf harf söyleme tablosu" (`r0-10-buchstabieren.json` `table`) o gün hiçbir ekranda gösterilmiyor.
  - Planın `dil:r0:10-buchstabieren` durağında yalnız sıralama ve çeviri maddeleri var (`d12`–`d18`), tablo adımı yok.
  - "fau", "yot", "tset" günün ekranlarında yalnız sorunun kendisinde ve cevabından sonra geçiyor (`ekranlar.txt`). Öğrenci tahmin ediyor.
- **Yeniden üretme:** `yuru.py --gun 16`, h1. adım `m1:16:h1:a62` ve `a64`.
- **Görüntü:** yok (pick ekranı geçişte çekildi). Kanıt ekran metni dökümü: koşunun `ekranlar.txt` [82] satırı "Seç / V harfi nasıl okunur? / fau / ve / ef"; plan kaydı `akis:16`.

**P1-3 · "Ich arbeite als {meslek}" üçüncü kez aynı çerçeveyle (PM döngüsüzlük ölçütü).**
- **Ne görülüyor:** 16. gün provası (Huber, düğüm n8), 3. hafta testi ve 4. hafta testi (guided_response). Arada 19. gün provasında "Ich bin {meslek}." var.
  - 13 günde meslek dört kez soruluyor. Üçünde cümle çerçevesi aynı; iki test maddesinde biçim de aynı.
  - Bağlam farklı (prova, iki test) ama yeni bir şey öğretmiyor (H4 §4).
- **Yeniden üretme:** `hafta.py --hafta 3` ve `--hafta 4`. Veri: `veri/hafta-03.json` ve `veri/hafta-04.json`, `geri` alanı.
- **Görüntü:** test maddesi metni `veri/hafta-0{3,4}.json`.

## P2

1. **Boş profilde Almanca metinde "(adın)" görünüyor** (B7: "ad yoksa yuva görünmez ve okunmaz").
   - Okuma metni "Hallo (adın)!" 10 günde: 15, 17, 18, 19, 22, 23, 24, 25, 27, 29. Bu günlerde `okuma_yazma.metin_de_adsiz` yok; 9. günde var ve orada sorun yok.
   - Karşı tarafın prova satırı "Herr/Frau (adın), es tut mir leid…": 20. gün n2, n6 ve 30. gün n9 (`{Herr|Frau} {name}`).
   - Dolu profilde görünmüyor.
   - Görüntüler: [p2-hallo-adin-15.jpg](p2-hallo-adin-15.jpg), [p2-herr-frau-adin-20.jpg](p2-herr-frau-adin-20.jpg). Ses okunuşu sınanmadı.
2. **Aynı yapboz aynı gün iki kez.**
   - 16. gün "Ich habe deine E-Mail nicht. Wie ist deine E-Mail-Adresse?" (`h2:a102`, `h3:a135`). İkincisi "sesli söyle (aralıklı hatırlama)" diye planlanıyor, "çerçeve sözcükleri az görüldü" gerekçesiyle yine yapboza düşüyor.
   - Aynısı 24. gün ("Den Vermieter? Ich finde ihn zu jung."), 25. gün ("Die zwei sind jetzt ein Paar, oder?") ve 26. gün ("Grüß Gott! Ist das Ihr Freund?").
3. **Taş ipucu bağlamla uyuşmuyor.** 16. gün yapbozu "Auf welchen Namen ist der Termin?" (Randevu kimin adına?): "Auf" taşının altında "üstünde" yazıyor.
4. **Uzun seans.** 16. gün s1 32 dk, 18. gün s2 31 dk, 19. gün s2 29 dk (ekran tahmini). 16. gün toplamı 76 dk, planın üstünde.
5. **(D-1 P2-2'nin devamı) Dikte basamağı uyarlanıyor:** zor → usta ve usta → gercek ("Kendi cümlelerinle"). 23 günün 20'sinde görülüyor. Takılma yok; içerikte yazılı basamakla ekran farklı.

## Kusur bulunmayanlar

- **Akış sürekliliği:** 23 gün baştan sona; boş/iskelet kart 0, sayfa hatası 0, 4xx 0, Bugün'e düşüp kalma yok. BAŞLA her gün doğru günün akışını açıyor (`#/akis/N`).
- **Tekrar (D-1 P0-1):** gerçek soru. Vadesi gelen bütün kartlar aynı gün soruluyor; ısınma ≤ 15.
- **Prova:** döngü yok (D-1 P1-1 düzelmiş). Her gün tur sayısı ≤ düğüm sayısı; her prova raporla bitiyor; "Doğrusuyla geç" çıkışı var.
- **Hafta sonu testleri** (2, 3, 4): açılıyor, bitiyor, sonuç kartı ve Bugün'deki "Çöz" kartı doğru.
- **Dolu profil:** yuvaların hepsi dolu, "(adın)" yok.
- **Yuva eşleştirmesi:** `{meslek}` gibi yuvalar öğrencinin cevabından doldurulup kabul ediliyor (`profilDoldur`); yaş yalnız sayıyla.
- **Kişisel bilgi döngüsü:** günlük akışta yok (en çok %7,5; aynı biçim üç kez yok).
- **Medya:** iki ses kaydı her gün iki turda (`/1`, `/2`) açılıyor ve bitiyor; günde 4 "bitti" ekranı. Doğru şık konumu bu turda ölçülmedi (#308 birleşti).
- **Dil noktası ekranları:** 23 günde 31 ekran. Ekrandaki Almanca öğe içinde "(…)" yalnız açıklama amaçlı ("die (birden çok)", "Äpfel (ein yok)") ya da prova hazırlığında kasıtlı doldurma yuvası ("Ich bin (yaşın).", Türkçesi "… yaşındayım").

## Araç notları (kusur betikte, uygulamada değil)

- **Provadaki bütün "reddedilen doğru cevap" satırları** (gün başına 1–6) betik kusuru. Betik yanlış düğüme cevap yazıyor, çoğu kez her tura aynı cümleyi. Görüntü: [arac-prova-dugum-10.jpg](arac-prova-dugum-10.jpg).
  - Aynı nedenle provadaki "bilmiyorum" oranı ve prova raporunun "X yerine şöyle diyebilirsin: Y" satırları ölçü olarak kullanılmadı.
- **Betik `{name}` dışındaki yuvaları doldurmuyor** (`{yas}`, `{meslek}`). 19. gün provasında görünen "Ich bin {meslek}." betiğin yazdığı metin.
- **Düzeltme öncesi 8. gün** boşluk sorusunda betik "Ich bin ___." için "heute sehr müde" yazdı. Uygulama haklı olarak reddetti ([arac-bosluk-desen-08.jpg](arac-bosluk-desen-08.jpg)); betik düzeltildi.
- **Tohum yarışı:** yük altında bir koşuda tohum tutmadı (Bugün "GÜN 1"). Sarmalayıcı artık Bugün'ü denetleyip yeniden tohumluyor.
- **Geçiş anında çekilen soluk ekranlar** ("Yükleniyor…", akışa dönüş) betiğin "boş ekran" ya da "okuma:?" satırlarıdır; bulgu değil.
- **Ölçü:** 23 gün × ≈ 4 dk koşu, aynı anda en çok 3 koşu. Aynı makinede D-2b de 4 koşu yürütüyordu, ≥ 1 sn yükleme süreleri kaba.

## Dosyalar

- `yuru.py`: gün yürüyüşü (D-1 sarmalayıcısı, profil seçeneği, yuva taraması, görüntü).
- `hafta.py`: hafta sonu testi.
- `ozetle.py`: gün tablosu.
- `kisisel.py`: kişisel bilgi ölçüsü.
- `veri/`: tablo.json, kisisel.json, hafta-0{2,3,4}.json, ozet-hepsi.txt.
- `tests/e2e/ogrenci_akis.py`: betik düzeltmeleri (yukarıdaki 5 madde).
