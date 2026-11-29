# D-1 · "Kullanılır mı" yürüyüşü (A1 1. hafta 2.–7. gün, Köy Sinema/Radyo, seviye tespiti, medya şık sırası)

Nöbet 29.11 01:01 UTC. Bağımsız denetim: yalnız ölçüm, içerik ve kod değişmedi. Kayıt biçimi PM-142 md. 1.

## Ne ölçüldü, nasıl

- **Sürüm:** main `6c51283` (= yayındaki v2-20261128-7, damga `mx102pw7`; KAPI 7246919183). e2e derlemesi, gerçek içerik (fikstürsüz).
- **Tarayıcı:** Chromium, iPhone 15 ölçüsü. WebKit bu kapta indirilemedi (vekil `cdn.playwright.dev`'i engelledi). Ses duyulmadı, mikrofon sınanmadı.
- **Günler:** `tests/e2e/ogrenci_akis.py`, `yuru.py` sarmalayıcısıyla koşuldu (bu klasörde). Sarmalayıcının yaptıkları:
  1. Önceki günler `ogrenci_devam.tohumla` ile bitmiş sayıldı. Kartlar uygulamanın kendi tekrar işleviyle tohumlandı.
  2. `e2e-akis-gunler = "hepsi"` verildi; yayındaki `policy.akis.gunler` da böyle. e2e tabanı yalnız `[1]` veriyor; o ayar olmasa 2. gün eski düzende açılır.
  3. Önceki günlerin içeriğindeki bütün Almanca bilinir sayıldı. Bu yaklaşık bir ölçü; "öğretilmeden istenen" sayısını küçültür.
- 1. gün yeniden yürünmedi (PM-159).
- **Kurs kipi, Ü2'nin 64.–65. günü:** yürünmedi. K-02 (#298) main'e inmedi: KAPI KIRMIZI, 7247936103.

## Özet tablo

| gün | bitti | ekran | boş "Sıradaki adım" ekranı | süre (ekran tahmini) | plan | en uzun seans |
|---|---|---|---|---|---|---|
| 2 | ✓ | 296 | **20** (ısınma 15) | 106 dk | 92 dk | s3 35 dk |
| 3 | ✓ | 248 | **26** (ısınma 20) | 83 dk | 79 dk | s1 26 dk |
| 4 | ✓ | 213 | **4** (ısınma yok) | 76 dk | 76 dk | s1 25 dk |
| 5 | ✗ provada döngü (P1-1) | 300+ | **11+** (ısınma 11) | prova öncesi ≈ 78 dk | — | s1 31 dk |
| 6 | ✓ | 280 | **24** (ısınma 19) | 100 dk | 89 dk | s2 32 dk |
| 7 | ✓ | 243 | **16** (ısınma 12) | 86 dk | 77 dk | s1 26 dk |

- Sayfa hatası 0. ≥ 1 sn yükleme yalnız akışın ilk açılışında (1,0–2,5 sn).
- Betiğin "reddedilen doğru cevap" satırları (gün başına 3–6) uygulamanın kusuru değil. Hepsi provada; betik yanlış düğüme cevap yazıyor (bkz. "Araç notları").

## P0

**P0-1 · Akışın `tekrar` adımı boş ekran ve sahte "doğru" kaydı (2. günden itibaren her gün).**
- **Ne görülüyor:** günün ilk durağı "ısınma" art arda 11–20 boş kart gösteriyor. Kartta yalnız "Sıradaki adım" ve "Devam et" var; kelime, soru ya da ses yok. Her halkada da bir tane daha çıkıyor.
- **Neden:** planlayıcı vadesi gelen kart için `tur: "tekrar"` üretiyor (`core/akis.ts:433`). `screens/Akis.tsx:221`'deki tür listesinde `tekrar` yok, adım iskelete düşüyor (`Akis.tsx:233`).
- **Ne kayboluyor:** "Devam et" o kartı `dogru: true` ile bitiriyor (`Akis.tsx:236`). Sonuç `review(... outcome: "correct")` ile tekrar takvimine yazılıyor (`Akis.tsx:458`). Öğrenci hiçbir tekrar yapmadığı hâlde kartların aralığı uzuyor: aralıklı tekrar 2. günden itibaren sessizce bozuluyor.
- **Yeniden üretme:** `yuru.py --gun 2` ya da `ogrenci_devam.tohumla(pg, 2)` → Bugün → BAŞLA.
- Görüntü: [p0-1-tekrar-bos.jpg](p0-1-tekrar-bos.jpg)

## P1

**P1-1 · Provada "Benimki de doğru" döngüsü (5. gün, kuaför provası; sonu yok).**
- **Ne oluyor:**
  1. Öğrencinin cevabı tanınmıyor. Uygulama "Şunu mu demek istedin: **Wie bitte?**" diye öneriyor.
  2. Öğrenci "Benimki de doğru"ya basıyor. Bu, "Wie bitte?" seçilmiş gibi işleniyor.
  3. Karşıdaki kişi aynı cümleyi ("Am Freitag um halb vier.") yeniden söylüyor.
- **Ölçüm:** 8 turda baloncuk 2'den 30'a çıktı, konuşma ilerlemedi. Bu durumda "Doğrusuyla geç" yok; yalnız "Tekrar yaz" ve "Benimki de doğru" var.
- **Etkisi:** cevabının doğru olduğuna inanan öğrenci X'e basmadan çıkamıyor. Ayrıca "Benimki de doğru" demek, "Anlamadım" anlamına gelen bir seçenek olarak işleniyor; düğme öğrenciyi yanıltıyor.
- Görüntü: [p1-1-prova-dongu.jpg](p1-1-prova-dongu.jpg)

**P1-2 · Medya soruları şıkları karıştırmıyor; doğru şık çoğunlukla ilk sırada (PM-158 md. 2).**
- `Medya.tsx:330` (soru) ve `:414` (kolay dikte) şıkları içerikteki sırayla diziyor.
- İçerikte (`m1/gun-*.json` → `video`, `sesler`, `sahne`) cevabı `ans` olan 946 sorunun **692'sinde (%73)** doğru şık ilk sırada.

| hafta | soru | ilk sırada |
|---|---|---|
| 1 | 101 | 27 (%27) |
| 2 | 105 | 35 (%33) |
| 3 | 98 | 82 (%84) |
| 4 | 99 | 67 (%68) |
| 5 | 102 | 69 (%68) |
| 6 | 98 | **98 (%100)** |
| 7 | 110 | 104 (%95) |
| 8 | 80 | 59 (%74) |
| 10 (Ü2) | 153 | **151 (%99)** |

- Türe göre: ana fikir 161/195, ayrıntı 333/433, dikte 105/195, eylem 93/123.
- 6. haftadan ve Ü2'den sonra "hep ilkine bas" stratejisi tutuyor; dinleme ölçülmüyor.

**P1-3 (bilinen, O-1 kapsamı; teyit) · Profil boşken yuva taşı ekranda.**
- 2. gün h3 yapbozunda bir taş "(ülken)". İstem "Memleketim …, ama Wendlfing'de oturuyorum." (`m1:02:h3:a131`).
- PM-158 md. 3'teki [ANA-V] P1'in aynısı.

## P2

- **P2-1 · Seans etiketi yanlış.** Medya ve Prova başlığı hep "Seans 1/4 · 2x dk" diyor. Örnekler: 2. gün ikinci ses durağı ve prova planda 4. seansta. Köy'den açılan kayıt da "Seans 1/4" gösteriyor; orada seansın anlamı yok.
- **P2-2 · Serbest yazımlı dikte basamağında atlama yok.**
  - İçerikte "zor" (sözcük bankası) olan dikte ekranda "usta" (serbest yazım) olarak geliyor. Uygulama basamağı uyarlıyor: 2. günde 4, 6. günde 4 kez.
  - Bu basamakta "Bilmiyorum" ya da "geç" yok. "Kontrol et" bir şey yazılana dek kapalı.
  - Görüntü: [p2-2-dikte-usta.jpg](p2-2-dikte-usta.jpg)
- **P2-3 · Gün süresi.** 2. gün 106 dk, 6. gün 100 dk; plan 92 ve 89 dk. Seans 3 (2. gün) 35 dk, seans 2 (6. gün) 32 dk. 3., 4. ve 7. gün 76–86 dk. Ölçüt ≈ 20–25 dk'lık seans.
- **P2-4 · Öğretilmeden istenen (kesin; yaklaşık bilgi durumuyla).**
  - 2. gün h1 "Mayısta demek için hangisi doğru?": "Mai", yürüyüşte o ana dek gösterilmemiş.
  - 4. gün h5 boşluk: "älter".
  - 3. gün "zwo" soruda açıklanıyor (sınırda).
  - Özel adlar sınırda: Brunnengasse, Rumänien.
- **P2-5 · Radyo'da bitmiş kayıt "Bitti" ekranıyla açılıyor.** Birincil düğme "Sıradaki adım"; yeniden dinlemek için "Baştan çalış" gerekiyor. Köy'den gelen öğrenci için birincil iş yeniden dinlemek olmalı. Görüntü: [koy-radyo-bitti.jpg](koy-radyo-bitti.jpg)

## Köy: Sinema ve Radyo (8. güne gelmiş öğrenci)

- **Sinema:** "İlk Hafta · 7 gün · 7 kayıt" (katlanır) + 2. hafta. 16 bağlantı, hepsi açılıyor, X → `#/koy/sinema`. 1. haftada gerçek video yok, yedisi de "Köy dizisi" (M-1 işi). Görüntü: [koy-sinema.jpg](koy-sinema.jpg)
- **Radyo:** "İlk Hafta · 7 gün · 14 kayıt" + 2. hafta. 24 bağlantı, hepsi açılıyor, X → `#/koy/radyo`.
- İkisinde de 4xx yanıt yok, sayfa hatası yok.

## Seviye tespiti (gerçek havuz, `DW_E2E_TESPIT=gercek`)

- **A yolu (hepsi doğru):** 36/36 sav ✓. Giriş, sürdür, bölüm arası, A2 kararı, askıda bayrağı ve 57. gün doğru.
- **B yolu (3. ve 5. haftanın taraması "Bilmiyorum", derin bakış doğru):**
  - Derin bakış yalnız o iki haftada ✓.
  - Karar **A2**; 3. hafta %84, 5. hafta %82.
  - Fikstür testinin beklediği "tamamlama planı" gerçek havuzda çıkmıyor. Bu, betiğin fikstüre bağlı olmasından; kusur sayılmadı.
- C/D yolları fikstüre bağlı; gerçek havuzda koşulmadı.
- P0/P1 yok.

## Araç notları (`ogrenci_akis.py`, qa için; kusur uygulamada değil)

1. **Prova:** betik karşıdaki cümleyle eşleşen düğümü yanlış seçiyor, aynı cevabı her tura yazıyor. Bütün "reddedilen" satırları bundan.
2. **Dikte:** basamak içerikten okunuyor; uygulama basamağı uyarladığında betik takılıyor (sarmalayıcıda yedek yol var).
3. **`tekrar` iskeleti:** art arda aynı görünüyor, betiğin "ekran değişmedi" sayacı 3'te duruyor. P0-1 düzelince kendiliğinden kalkar.
4. **e2e tabanı:** `AKIS_TABAN` `[1]` veriyor. 2.–7. günü yürüyen her betik `"hepsi"` vermeli.
