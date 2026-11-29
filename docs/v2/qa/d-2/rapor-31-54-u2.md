# D-2b — "Kullanılır mı" yürüyüşü: A1 31.–54. gün, kurs kipiyle Ünite 2 (64.–70. gün), seviye tespiti

Bu iş [NÖBET] kolu tarafından, PM oturumunun içinden yapıldı (29.11.2026, 11:08–12:10 UTC). Yalnız ölçüldü; içerik ve uygulama koduna dokunulmadı.
Kayıtlar: #12 yorumları
- 7254926765: alındı
- 7255091996: ara sonuç 1, Ü2
- 7255382214: seviye tespiti
- 7255394385: P0
- 7255444565: ara sonuç 2, A1

## Ölçüm koşulları
- **Sürüm:** main `9c61f72` (#319 birleşmesi; yayında v2-20261129-2 ya da sonrası).
- **Derleme:** CI'daki gibi `npm ci` → `DW_E2E_FIXTURES=1 npm run content:build` → `vite build --mode e2e --outDir dist-e2e`.
  - Fikstürler yalnız 1, 8, 9, 55, 56. günlerin yerine geçiyor. 31–54 ve 64–70 **gerçek içerik**.
  - Seviye tespiti ve A1 sonu için iki ek paket derlendi:
    - `DW_E2E_TESPIT=gercek` (gerçek havuz) → `dist-e2e-gercek`;
    - fikstürsüz (yalnız gerçek içerik, günler 1–56 + 64–70) → `dist-e2e-uretim`.
- **Tarayıcı:** Chromium, iPhone 15 ölçüsü (393×659). WebKit yok. **Ses duyulmadı, mikrofon sınanmadı.** Dinleme soruları yalnız metinle değerlendirildi.
- **Üretim düzeni:**
  - `sessionStorage["e2e-akis-gunler"]="hepsi"` (yayındaki policy).
  - `e2e-gun-kilidi="acik"`: üretimdeki gün kilidi; e2e tabanı `kapali` yazıyor.
  - Hızlı şerit kapalı.
- **Yöntem (D-1'in yöntemi):**
  - `tests/e2e/ogrenci_akis.py`, sarmalayıcı `docs/v2/qa/d-2/yuru2.py` ile koşuldu.
  - A1 kipinde önceki günler `ogrenci_devam.tohumla` ile bitmiş sayıldı. Bilinen sözcük = o günlerin içeriğindeki bütün Almanca (D-1 yaklaşımı; cömert bir varsayım).
  - Kurs kipinde öğrenci A1'de 0 gün bitirmiş taze öğrenci. Yalnız 64..N-1 bitmiş sayıldı; bilinen sözcük yalnız o günlerden.
  - Profil boş: adsız. Profil dolu: kurulumda ad + "Frau".
- **Süre:** "ekran" sütunu = yürünen ekran × ekran türü başına makul saniye (`EKRAN_SN`). "plan" sütunu = planın `tahmini_dk` toplamı.
- **Paralellik:** günler en çok 4 paralel koşuldu (seviye tespiti koşusunda kısa süre 7). Bu yüzden "≥ 1 sn yükleme" ölçüsü gerçek telefondan kötü olabilir.

## Betik düzeltmeleri (`tests/e2e/ogrenci_akis.py`; uygulama kodu değişmedi)
1. **Dikte basamağı ekrandan okunuyor** (D-1 araç notu). Uygulama basamağı uyarlayınca (zor→usta, orta→zor, usta→gercek) beklenen cevap ekrandaki `data-cevap`'tan alınıyor. "zor"da hiç taş eşleşmezse bütün taşlar seçilip "Doğrusu" görülüyor.
2. **Prova düğümü eşleşmesi:** karşıdaki baloncuğun ilk satırı konuşmacının adı ("Derya Aksoy"). Betik düğümü bu satırla eşleştirip hep aynı cevabı yazıyordu; D-1'in "reddedilen doğru cevap" satırları bundandı. Artık baloncuğun bütün satırları kullanılıyor, adlar atılıyor.
3. **Okuma-yazma:** zorunlu kelime eksikse öğrencinin çıkışı olan "Yine de örnek cevabı gör" (`yine-de`) tanınıyor.
4. **Tanınmayan gövde** (dil noktası tablosu): ekrandaki Almanca "öğretildi" sayılıyor.

Düzeltmeden önce takılan 31, 32, 36. günler ve 66. gün yeniden koşuldu; tablo yeniden koşuları gösteriyor.

## Gün tablosu

Sütunların anlamı:
- **iskelet:** boş "Sıradaki adım / Devam et" kartı. Bütün günlerde gerçekte 0. 39 ve 52'de sayaçtaki 1, ekran geçişindeki "Yükleniyor…" anı (betik).
- **ret:** reddedilen doğru cevap. Yalnız 64'ün ilk koşusundaki 4 ret betik kusuru 2'den.
- **ısınma:** ısınmadaki adım sayısı; parantezde planın bütün `tekrar` adımları.
- **≥1 sn:** bir saniyeyi geçen yükleme sayısı. Hepsi akışın ilk açılışında, 1,1–3,7 sn.
- Sayfa hatası ve 4xx bütün günlerde 0. Ayrı sütun olarak yazılmadı.
- **Kişisel %:** kişisel bilgiye dayanan üretim adımlarının günün üretim adımlarına oranı. Ayrıntı aşağıdaki kişisel bilgi bölümünde.

| gün | kip/profil | bitti | ekran | süre ekran/plan dk | iskelet | ≥1 sn | öğretilmeden kesin/sınırda (anlama) | ret | ısınma (tekrar) | kişisel % |
|---|---|---|---|---|---|---|---|---|---|---|
| 31 | a1/boş | evet | 166 | 57.8 / 71.5 | 0 | 1 | 1/0 (5) | 0 | 10 (14) | 4 |
| 32 | a1/boş | evet | 162 | 57.8 / 69.3 | 0 | 1 | 1/0 (2) | 0 | 13 (16) | 2 |
| 33 | a1/boş | evet | 156 | 56.2 / 68.9 | 0 | 0 | 0/1 (0) | 0 | 10 (13) | 2 |
| 34 | a1/boş | evet | 137 | 47.4 / 62.5 | 0 | 2 | 0/0 (0) | 0 | 10 (12) | 0 |
| 35 | a1/boş | evet | 101 | 36.2 / 43.2 | 0 | 3 | 0/0 (1) | 0 | 9 (10) | 0 |
| 36 | a1/boş | evet | 134 | 45.4 / 56.8 | 0 | 0 | 0/1 (1) | 0 | 2 (4) | 0 |
| 37 | a1/boş | evet | 138 | 49.4 / 61.3 | 0 | 1 | 0/1 (0) | 0 | 10 (12) | 0 |
| 38 | a1/boş | evet | 137 | 47.9 / 62.8 | 0 | 2 | 0/1 (0) | 0 | 8 (10) | 0 |
| 39 | a1/boş | evet | 124 | 42.8 / 54.9 | 0* | 1 | 1/0 (0) | 0 | 9 (11) | 6 |
| 40 | a1/boş | evet | 126 | 44.6 / 56.6 | 0 | 1 | 0/0 (1) | 0 | 7 (9) | 3 |
| 41 | a1/boş | evet | 122 | 43.7 / 55.6 | 0 | 2 | 0/0 (0) | 0 | 6 (8) | 0 |
| 42 | a1/boş | evet | 95 | 33.9 / 42.1 | 0 | 1 | 0/0 (0) | 0 | 7 (8) | 0 |
| 43 | a1/boş | evet | 168 | 59.4 / 72.5 | 0 | 0 | 0/0 (2) | 0 | 0 (4) | 2 |
| 44 | a1/boş | evet | 151 | 52.2 / 65.1 | 0 | 1 | 0/1 (0) | 0 | 13 (16) | 0 |
| 45 | a1/boş | evet | 148 | 54.1 / 67.3 | 0 | 1 | 1/1 (4) | 0 | 11 (13) | 4 |
| 46 | a1/boş | evet | 159 | 57.4 / 69.3 | 0 | 1 | 2/2 (3) | 0 | 8 (11) | 12 |
| 47 | a1/boş | evet | 145 | 51.0 / 64.8 | 0 | 0 | 0/0 (0) | 0 | 10 (12) | 2 |
| 48 | a1/boş | evet | 150 | 53.8 / 67.0 | 0 | 0 | 1/2 (0) | 0 | 9 (11) | 7 |
| 49 | a1/boş | evet | 131 | 46.7 / 56.9 | 0 | 1 | 1/0 (2) | 0 | 9 (11) | 3 |
| 50 | a1/boş | evet | 86 | 29.8 / 39.4 | 0 | 1 | 0/1 (2) | 0 | 6 (7) | 14 |
| 51 | a1/boş | evet | 96 | 32.4 / 36.6 | 0 | 0 | 0/0 (2) | 0 | 2 (3) | 0 |
| 52 | a1/boş | evet | 79 | 26.4 / 37.9 | 0* | 0 | 0/1 (2) | 0 | 2 (3) | 0 |
| 53 | a1/boş | evet | 85 | 30.2 / 39.3 | 0 | 1 | 0/0 (2) | 0 | 2 (3) | **28** |
| 54 | a1/boş | evet | 81 | 26.7 / 37.5 | 0 | 0 | 0/0 (2) | 0 | 2 (3) | 5 |
| 35 | a1/dolu | evet | 101 | 36.2 / 43.2 | 0 | 0 | 0/0 (1) | 0 | 9 (10) | — |
| 45 | a1/dolu | evet | 149 | 54.4 / 67.3 | 0 | 1 | 0/1 (4) | 0 | 11 (13) | — |
| 52 | a1/dolu | evet | 78 | 26.2 / 37.9 | 0* | 1 | 0/1 (2) | 0 | 2 (3) | — |
| 64 | kurs/boş | evet | 124 | 42.2 / 56.4 | 0 | 1 | 4/0 (9) | 4† | 0 (0) | 3 |
| 64 | kurs/boş/tespit bekliyor | evet | 124 | 42.2 / 56.4 | 0 | 0 | 4/0 (9) | 0 | 0 (0) | — |
| 64 | kurs/dolu | evet | 124 | 42.2 / 56.4 | 0 | 1 | 4/0 (9) | 0 | 0 (0) | — |
| 65 | kurs/boş | evet | 126 | 43.1 / 56.1 | 0 | 1 | 1/0 (8) | 0 | 7 (10) | 8 |
| 66 | kurs/boş | evet | 133 | 45.5 / 55.6 | 0 | 1 | 3/1 (8) | 0 | 8 (11) | 4 |
| 67 | kurs/boş | evet | 127 | 43.5 / 54.4 | 0 | 0 | 3/2 (8) | 0 | 8 (11) | 13 |
| 68 | kurs/boş | evet | 128 | 41.0 / 50.8 | 0 | 0 | 2/1 (3) | 0 | 7 (9) | 5 |
| 69 | kurs/boş | evet | 88 | 28.8 / 37.6 | 0 | 1 | 1/0 (4) | 0 | 5 (6) | 15 |
| 70 | kurs/boş | evet | 74 | 25.3 / 36.7 | 0 | 1 | 0/0 (2) | 0 | 1 (2) | 7 |

\* Sayaçta 1 görünen iskelet, ekran geçişindeki "Yükleniyor…" anı (görüntüyle doğrulandı; betik).
† 64'ün ilk koşusundaki 4 ret, betik kusuru 2'den. 64'ün tespit ve dolu koşularında ret 0.

**Sonuç:**
- **31 günün 31'i sonuna kadar yüründü.** A1 günlerinin 24'ü profil boş; 35, 45, 52 ayrıca profil dolu. Ü2'nin 7 günü kurs kipinde; 64 üç durumda koşuldu (boş, dolu, seviye tespiti beklerken).
- Takılan gün yok. Sayfa hatası 0, 4xx 0, iskelet kart 0.
- **Aynı gün içinde tekrar eden soru:** her biri bir hatanın ardından gelen `geri` adımı (betiğin "Bilmiyorum" dediği boşluktan sonra aynı kartın dinle-anla sorusu). Tasarım gereği; bulgu değil.
- **Provada döngü ya da çıkışsız düğüm:** yok. D-1 P1-1'deki "Benimki de doğru" döngüsü bu günlerde görülmedi. Bütün provalarda "Doğrusunu söyleyip geç" var.
- **Süre:** plan günde 37–73 dk; 31–34 ve 43–48 arası 62–73 dk. Ekran tahmini 26–59 dk.

## P0

### P0-1 — `gap` boşluğuna öğretilmemiş, türetilemeyen biçim giriyor (öğretilmeden üretim)
- **Yer:** akışın halka adımı, `tur: gap`, `kaynak: halka`. Planın gerekçesi "<kart>: cümlede boşluk". Boşluk kartın örnek cümlesinden açılıyor; boşluğa giren biçim kartın öğretilen biçimi değil.

| gün | madde | istem | beklenen | o ana kadar gösterilen |
|---|---|---|---|---|
| 33 | `m1:33:h2:a54` (`lx:sitzen`) | "Gestern habe ich drei Stunden beim Arzt ____." | **gesessen** | yalnız `sitzen`; "gesessen" hiçbir gün ya da ders dosyasında yok, yalnız kartın `perfekt` alanında. Günün konusu davet/tebrik. |
| 46 | `m1:46:h1:a15` (`lx:aufwachsen`) | "Der Junge ____ auf dem Land ____." | **wächst … auf** | yalnız "aufwachsen", "aufgewachsen" |
| 49 | `m1:49:h1:a16` (`lx:Zug`) | "Heute fahren keine ____." | **Züge** | yalnız "der Zug" (tekil); çoğul hiç gösterilmemiş |

- **Aynı yolun hafif biçimi ("sınırda"):** düzenli çekim, türetilebilir. Örnekler: 36 besuche, 37 probiere…an, 38 biegst…ab, 44 bestellst, 45 empfiehlst (e→ie, düzensiz), 46 eröffne, 48 leihe / sieze, 52 wanderst.
- **Öğrenci ilerleyebiliyor:** "Bilmiyorum" ile geçip doğrusunu görüyor. Ancak PM-142 md. 1'e göre "öğretilmeden üretim isteniyor" P0.
- **Yeniden üretme:** `python3 docs/v2/qa/d-2/yuru2.py --gun 46 --kip a1 --port 4600 --out /tmp/x`, n36 (49 için n39).
- **Görüntüler:** `img/p0-46-waechst.jpg`, `img/p0-49-zuege.jpg`.
- **Betik kusuru olmadığının kanıtı:** cümleler planın kendi `cumle` alanında. Ekrandaki geri bildirim "Şöyle denir: Der Junge wächst auf dem Land auf." / "Heute fahren keine Züge." Önceki ekranların metni (`ekranlar.txt`) tarandı: biçim geçmiyor.
- **Öneri (karar PM'nin):** `gap`'te boşluğa giren sözcük kartın öğretilen biçimi olsun (ya da kartın `forms` listesinde daha önce gösterilmiş olsun). Değilse adım `tr_de` ya da `order`'a düşsün.

Var olmayan güne ya da kırık ekrana düşen öğrenci (seviye tespiti) **P0 değil**; aşağıdaki seviye tespiti bölümüne bakın.

## P1

1. **Provada "Doğrusunu söyleyip geç" sohbete çıplak profil yuvası yazıyor.**
   - Yer ve görülen:
     - 31. gün `prova:31` (Kursta meslek oyunu): "Sen: Ich bin **{meslek}** von Beruf."
     - 39. gün `prova:39` (Frau Brandl hafta sonunu soruyor): "Sen: Ja, **{hobi}**. Das ist mein Hobby."; önceki satırda Almanca baloncukta "Ich bin (medeni durumun)."
     - 46. gün `prova:46` (Brandl Hanım'ın formu): "Sen: Ich spreche **{diller}**. Ich spreche schon ein bisschen Deutsch."
   - Neden: `Prova.tsx` "Doğrusunu söyleyip geç"te `dogrusu: dugum.secenekler[i].de`'yi doldurmadan sohbete koyuyor. Hazırlık ekranında ve rapor ekranında yuva "(hobin)", "(medeni durumun)" diye doluyor.
   - Yeniden üretme: 39. günün provasında hobi sorusuna "Bilmiyorum" yaz → "Doğrusunu söyleyip geç".
   - Görüntüler: `img/p1-39-hobi-yuva.jpg`, `img/p1-46-diller-yuva.jpg`.
   - Betik kusuru değil: sohbete cümleyi uygulama yazıyor; betik yalnız "Bilmiyorum" gönderdi.
2. **64. gün yapboz taşının Türkçesi yanlış anlam veriyor.**
   - Madde: `m1:64:h1`, "Bir firmada şoför olarak çalıştım" → "Ich habe als Fahrer bei einer Firma gearbeitet."
   - Görülen: `als` taşının altında "-dığında" yazıyor (zaman bağlacı anlamı); cümlede anlam "olarak". `bei` için yazan "yanında" da "bir firmada" anlamına uymuyor.
   - Profil boşta da dolu da aynı.
   - Görüntüler: `img/p1-64-als-diginda-profil-bos.jpg`, `img/p1-64-als-diginda-profil-dolu.jpg`.
3. **Seviye tespiti: A1'i bilen öğrenci sessizce A1'in 1. gününe iniyor.** Ayrıntı seviye tespiti bölümünde.
4. **Seviye tespiti: A1 ortası öğrenci çok aşağı yerleşiyor; tamamlama planı çıkmıyor.** Ayrıntı seviye tespiti bölümünde.
5. **Seviye tespiti: hiç bilmeyen öğrenci 287 madde çözmek zorunda; erken bitiş yok.** Ayrıntı seviye tespiti bölümünde.
6. **53. gün: üretim adımlarının %28'i kişisel bilgiye dayanıyor** (PM eşiği %25).
   - "Yeni iş arkadaşıyla ilk sohbet" provasının beş düğümünün hepsi kendini tanıtma: ad, ülke + şehir, meslek + diller, hobi.
   - Buna yazma ve sesli mesaj cevabındaki "hier ist {name}" imzası ekleniyor.
   - Aynı bilgi kümesi (ülke, meslek, diller, yaş, aile) 7 gün önce 46. günün form provasında da var.

## P2

1. **Profil boşken kırık yuva ya da Türkçe–Almanca uyuşmazlığı.**
   - 67. gün provada Almanca satır adsız ("Guten Tag. Danke für Ihre Nachricht."), Türkçesi "İyi günler, ben (adın)." (`de_adsiz` var, Türkçe karşılığı yok).
   - 64. gün yapboz taşı tek parça "Fahrer/Fahrerin"; tanıtma cümlesi "Ich suche eine Stelle als Koch/Köchin."
   - Profil doluyken doğru: "Fahrerin". Ancak dişil biçim önce hiç gösterilmemiş.
   - D-1'in O-1 sınıfı.
2. **Okumanın "stimmt / stimmt nicht" şıklarında Türkçe yok.** Kurs öğrencisi 64–67'de bunu hiç görmemiş; her günün okumasında 1–3 soru. Görüntü: `img/p2-67-stimmt-seans-1-4.jpg`.
3. **"Kellner" tanıtılmadan dinle-anla sorusu geliyor** (64. gün `m1:64:h2:a18`). Tanıtım ancak halka sonunda görünüyor.
4. **Seans etiketi:** okuma (durak 9/10, 4. seans) ve prova başlığı hep "Seans 1/4" diyor. D-1 P2-1 teyidi; aynı görüntü.
5. **Kursum ekranı.** Görüntüler: `img/p2-kursum-ilk-ekran.jpg`, `img/p2-kursum-simdi-ac-toast.jpg`.
   - "Üniteyi şimdi aç" ilk ekranda sekme çubuğunun arkasında kalıyor (düğmenin altı 629 px, çubuğun üstü 592 px); kaydırınca görünüyor.
   - Kurulumdan kalan "1. günden başlıyorsun" bildirimi düğmenin üstünü kapatıyor.
6. **"Kurs · Ünite 2 bitti — Ben → Kursum'dan yeni üniteyi seç"** diyor; pakette seçilecek başka ünite yok.
7. **Bugün'de çözülmemiş hafta testleri gün kartının üstünde yığılıyor.**
   - 54. günden sonra 7 kart üst üste.
   - Tohumlanmış öğrenci testleri hiç çözmemişti. Testleri atlayan gerçek öğrencide de aynı görünür; gün kartı ilk ekranın altına iniyor.
   - Görüntü: `img/p2-bugun-hafta-testleri-yigilir.jpg`.
8. **Hafta testi, "denetleyemedi" denen cevabı yanlış sayıyor.** 7. hafta kişisel bilgi maddesi: yuvası doldurulmamış cevap 11/12 verdi. Gerçek değerlerle 12/12.
9. **Akışın ilk açılışı 1,1–3,7 sn sürüyor** (her gün bir kez). 4 paralel Chromium altında ölçüldü; telefonda ayrıca bakılmalı.
10. **Süre:** 31–34 ve 43–48. günlerde plan 62–73 dk (D-1'de 76–106).

## Kurs kipi (K-02), Ünite 2 — ilk yürüyüş
- Öğrenci: A1'in 1. haftasında, 0 gün bitirmiş, taze. Ben → Kursum → Ünite 2.
- Kurs gününü iki yoldan açtık:
  - kurs günü olmayan bir günde "Üniteyi şimdi aç";
  - Kursum'da bugünün hafta günü kurs günü seçili.
- **Kurs dışı günde Bugün:** temel hat (A1, 1. gün), altında "Kurs · Ünite 2 · 64. gün · Eskiden ve bugün: eski işini anlatmak ›" satırı. Görüntü: `img/kurs-bugun-kurs-disi.jpg`.
- **"Üniteyi şimdi aç":** Bugün kurs hattına geçiyor, BAŞLA `#/akis/64`; kilit ekranı yok.
- **Kurs gününde:** Bugün kendiliğinden kurs hattında, BAŞLA sıradaki ünite günü (65…70).
- **Seviye tespiti beklerken** (kurulumda tespit başlatılıp bırakıldı): 64. gün yine açılıyor ve sonuna kadar yürünüyor.
- **64.–70. günler sırayla sonuna kadar yürüdü.** Gün bitince Bugün aynı gün sıradakini öneriyor.
- **Ünite bitince:** Bugün A1'e dönüyor (BAŞLA `#/akis/1`) ve "Kurs · Ünite 2 bitti" satırı çıkıyor. Görüntü: `img/kusur-yok-kurs-unite-bitti.jpg`.
- **"Kurs yok"a dönüş:** hat satırı kalkıyor, 65. gün yeniden kilitli, Yol'da 10. hafta "tamam".
- **A2 günü A1 bilgisi olmadan ne kadar "öğretilmeden" istiyor?**

  | gün | ilk dinlemede bilinmeyen sözcük | anlama sorularında farklı bilinmeyen sözcük | soru / "Bilmiyorum" | üretimde gerçek eksik |
  |---|---|---|---|---|
  | 64 | **46 / 47** | **73** | 64 / 11 | 2 (Kellner, stimmt) |
  | 65 | 6 / 29 | 10 | 73 / 7 | 1 (stimmt) |
  | 66 | 7 / 39 | 14 | 78 / 13 | 3 (Heimat, will, gesehen) |
  | 67 | 10 / 39 | 13 | 75 / 11 | 1 (stimmt) + sınırda 2 |
  | 68 | 2 / 30 | 5 | 81 / 4 | 1 sınırda (durftet) |
  | 69 | 1 / 32 | 2 | 50 / 3 | 1 (dürfen) |
  | 70 | 0 / 28 | 3 | 35 / 1 | 0 |

  - 65–70 için bilinen sözcük önceki Ü2 günlerinin bütün içeriği sayıldı; gerçek öğrenci için bu sayılar alt sınır.
  - **64. gün asıl ölçü:** A1'siz öğrenci ilk sesli mesajın neredeyse hiçbir sözcüğünü (ich, du, habe, heute, Uhr…) bilmiyor.
  - Üretim maddeleri ise o günün içinde tanıtılıp kalıplanıyor ve "Bilmiyorum" ile her madde geçilebiliyor. **Öğrenci takılmıyor**; ama ilk ses durağı ve okuma soruları onun için tahmin.

## Seviye tespiti (PM ek işi; #12 7255382214)

| profil | madde | süre (25 sn/madde) | karar | sonra |
|---|---|---|---|---|
| hiç bilmeyen (hepsi "Bilmiyorum") | **287** (8 haftanın hepsinde derin bakış) | ≈ 120 dk | A1'i baştan | 1. gün ✓ |
| A1 ortası (1.–4. hafta doğru, 5.–8. "Bilmiyorum") | 174 | ≈ 73 dk | "A1'i baştan, hızlı geçişle" (genel %22) | 1. gün |
| A1'i bilen (hepsi doğru) | 78 | ≈ 33 dk | "A2'ye hazırsın" | düğme kapalı, Bugün **1. gün** |

**Var olmayan güne düşen yok (P0 yok):**
- Üretim paketinde "A2'ye başla" devre dışı: "A2'nin günleri hazırlanıyor; hazır olunca buradan başlarsın." (`img/seviye-bilen-rapor.jpg`).
- Fikstürlü e2e paketinde aynı düğme 57. güne gidiyor, ama orada açılan "57. gün (e2e fikstürü)". `v2_seviye.py`'nin A yolu yalnız bu fikstür sayesinde yeşil.

**P1:**
- **P1-3 — A1'i bilen öğrenci sessizce 1. güne iniyor.**
  - Rapordan X ile Bugün'e dönünce BAŞLA `#/akis/1`; `seviye:baslangic` kaydı yok.
  - Bugün'de tespit sonucu, "A2 hazırlanıyor" ya da pakette olan Ü2 (64–70) önerisi yok (`img/seviye-bilen-bugun-gun1.jpg`).
  - Tespitin girişteki sözü "Bildiğini tekrar ettirmeyelim" ve döngüsüzlük kuralı ile çelişiyor.
- **P1-4 — A1 ortası öğrenci çok aşağı yerleşiyor.**
  - 1.–4. haftada %100 almasına rağmen, derin bakış yalnız zayıf haftalara madde eklediği için genel oran %22'ye düşüyor ve karar "baştan" çıkıyor (`img/seviye-orta-rapor.jpg`).
  - "Tamamlama planı" çıkmıyor (D-1'in B yolu notunu teyit ediyor). Öğrenci bildiği 28 günü yeniden yapacak.
  - "Hızlı geçiş" Bugün'de görünmüyor.
- **P1-5 — Hiç bilmeyen öğrenci 287 maddeyi tek tek "Bilmiyorum"la geçiyor.**
  - İlk iki hafta %0 olsa da tespit erken bitmiyor.
  - "Şimdilik bırak" var ama tespiti bitirmiyor. Girişteki "Baştan başla" çıkışı yalnız ilk ekranda.

**Kusur yok:**
- Yarıda bırakma: yeniden yüklemede "x/y bölüm bitti · ≈ N dk kaldı" ve Sürdür görünüyor; Sürdür aynı maddeye dönüyor.
- Bölüm aralarındaki "oturmuş ✓ / biraz daha bakalım" ifadeleri doğru.
- "A1'i baştan" kararı 1. günü açıyor.
- Sayfa hatası 0.

## Öğrencinin kendi bilgisini isteyen adımlar (PM ek ölçümü; sahibinin "kısır döngü" kaygısı)

**Yöntem** (`docs/v2/qa/d-2/kisisel.py`; tam tablo: `kisisel-a1.md`, `kisisel-u2.md`):
- Sayılan adımlar: yürünen planın üretim adımları (order, gap, tr_de, dikte, soyle, gün sınavı maddesi) + prova düğümleri + okuma-yazma görevi + sesli mesaj "cevapla".
- "Kişisel" sayılan: beklenen cevapta profil yuvası (`{ulke} {sehir} {yas} {diller} {meslek} {hobi} {aile} {name}`) ya da birinci tekil kendini tanıtma kalıbı ("Ich heiße / komme aus / wohne in / Mein Hobby…").

**Sonuçlar:**
- **A1 31–54:**
  - 889 üretim adımının **32'si (%3,6)** kişisel. 24 günün 17'sinde 0 ya da 1 adım.
  - En yüksekleri: 53. gün 7/25 (%28, P1-6), 50. gün 3/22 (%14; üçü de telefon açılışındaki "hier ist {name}"), 46. gün 6/48 (%12; form provası).
- **Ü2 64–70:** 162 adımın 12'si (%7,4). Hemen hepsi mesaj ya da telefondaki "hier ist {name}" imzası.
- **Birikimli sayaç (31–54), aynı bilgi kaçıncı kez soruluyor:**

  | bilgi | kaç kez | nerede |
  |---|---|---|
  | meslek | 4 | 31 kurs oyunu ×2, 46 form, 53 yeni iş arkadaşı |
  | ülke | 4 | 33 davet, 46 form ×2, 53 |
  | hobi | 3 | 32 Tobi / kantin, 39 Frau Brandl, 53 yeni iş arkadaşı |
  | diller | 2 | 46, 53 |
  | aile | 2 | 39, 46 |
  | yaş | 1 | 46 |
  | şehir | 1 | 53 |
  | ad | 19 | çoğu telefon ya da mesaj açılışı; her seferinde başka kişi: muayenehane, Tobi, eczane, Derya, Pichler, tren… |

  - Her tekrar başka karakterle ve başka biçimde geliyor. **Aynı bilgi aynı biçimde 3. kez sorulmuyor** (H4 §4 ihlali yok).
- **Kendi hayatı dışındaki konuşma durumu:** günde 4–8 farklı durum (halkalar, prova, ses cevabı, yazma; iş, doktor, eczane, tren, alışveriş, hikâyedeki kişiler, geçmiş).
- **Not:** policy'de kapalı olan serbest konuşma (`serbest_konus.acik=false`, yürüyüşte yok) açılırsa kişisel pay artar. 46/k1 ve 53/k1 tek görevde 7 bilgi istiyor; 31, 32, 39, 52'de de kişisel görev var.

## Isınma ve vadesi gelen kartlar
- Isınmadaki `tekrar` adımları **gerçek soru**: gq-gap, gq-tr_de, dinle-anla. **D-1 P0-1 (boş kart, sahte "doğru") düzelmiş.** İskelet 0.
- Isınma 31–50 arası günde 6–13 adım (≤ 4,3 dk, günün ≤ %7'si); 36 ve 43'te 2 ve 0; 51–54 arası 2 adım. Birikip günü uzatmıyor.
- Uyarı: tohumlanan öğrenci her tekrarı doğru yapmış "kusursuz öğrenci". Yanlış yapan öğrencide vadeli kart daha çok olur; bu ölçülmedi.

## Profil boş / dolu karşılaştırması (35, 45, 52, 64)
- 35 ve 52: ekran sayısı, sorular ve sonuç aynı.
- 45: okuma-yazmanın örnek cevabında boş profilde "(adın)", dolu profilde ad.
- 64: boşta "Fahrer/Fahrerin" tek taş, doluda "Fahrerin". Bugün selamı doluda "Servus. Merhaba, Ayşe." (ad yalnız bu koşuda; depoya girmedi).
- Ayrım yalnız yuvalarda; akış ve süre aynı.

## Hafta sonu testleri ve A1 sonu
- 5., 6., 7. hafta testleri (35, 42, 49. gün): Yol'da "Çöz" düğmesi var, `#/hafta/<H>` açılıyor, 12 madde doğru cevapla **12/12** bitiyor. Doğru cevap reddi yok. 7. haftadaki ret betikten (yuvaları ham yazmıştı); gerçek değerle 12/12.
- 54. gün bitince BAŞLA `#/sinav/55`: "A1 deneme sınavı · Dinleme ve okuma" girişi açılıyor (Dinleme 15 madde ≈ 20 dk, Okuma 15 madde ≈ 25 dk). Görüntü: `img/kusur-yok-55-deneme-acilir.jpg`; üretim içerikli paketle.
- Pekiştirme günleri (50–54) sonuna kadar yürüdü.

## Kusur bulunmayanlar
- 31 yürüyüşün hepsinde sayfa hatası 0, 4xx 0, iskelet kart 0, takılma 0.
- Bütün A1 ve Ü2 günlerinde reddedilen doğru cevap 0.
- Provada çıkışsız düğüm ya da döngü yok.
- Okuma-yazmada zorunlu kelime eksikse "Yine de örnek cevabı gör" çıkışı var (`img/kusur-yok-66-yazma-yine-de.jpg`).
- Kurs kipi: seçme, kurs günü / kurs dışı gün, "Üniteyi şimdi aç", tespit beklerken açılma, ünite sonu, "Kurs yok"a dönüş.
- Hafta testleri ve 55. gün deneme sınavına geçiş.
- Isınmanın `tekrar` adımları.

## Araç notları
- 47. günün ilk koşusunda Bugün'ün BAŞLA'sı `#/akis/1` gösterdi; aynı tohumlamayla iki kez yeniden üretilemedi (`#/akis/47`). Tek seferlik yarış sayıldı; uygulama bulgusu yazılmadı.
- Medya başlığından akışa dönüşte betik bir `get_attribute`'ta 30 sn bekliyor; ekran ilerliyor. Yalnız betik süresini uzatıyor.
- "Sınırda" sayılan çekimler cömert bir varsayıma dayanıyor (önceki günlerin bütün Almancası bilinir sayıldı). Gerçek öğrenci için öğretilmeden istenenler bu raporun gösterdiğinden fazla olabilir, az değil.

## Dosyalar
- `docs/v2/qa/d-2/yuru2.py` — gün yürüyüşü (A1 ve kurs kipi, profil boş/dolu).
- `ozetle.py` — gün tablosu.
- `kisisel.py` — kişisel bilgi ölçümü.
- `hafta.py` — hafta testi.
- `kurs_son.py` — ünite sonu ve "Kurs yok".
- `seviye3.py` — seviye tespiti, üç profil.
- `tablo.md`, `kisisel-a1.md`, `kisisel-u2.md` — çıktılar.
- `img/` — görüntüler.
- `tests/e2e/ogrenci_akis.py` — yukarıdaki dört betik düzeltmesi.
