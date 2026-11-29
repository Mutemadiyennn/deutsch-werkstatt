# Dilbilimci incelemesi: İ-3b · 4. hafta (#320)
Tarih: 2026-11-29 · inceleyen: dilbilimci-ajan · taban main `6c51283` · incelenen baş `31b8f06`

**İncelenen:** 34 yeni okuma `guided_response` (22:o4/o6–o10, 23:o5/o7/o9/o10, 24:o5/o6/o8/o9, 25:o4–o8/o10, 26:o5–o7/o9, 27:o3/o5–o8, 28:o5–o9) ve 14 yeni prova sırası (22 n5a, 23 n5a, 24 n1a/n3a/n4a, 25 n1a/n4a/n4b, 26 n1a/n4a, 27 n3a/n4a, 28 n2a/n5a). Toplam 48 madde.
**Denetim:** `content:validate` 0 hata (343 uyarı). `hafta-kapisi-kos --hafta 4`: öğretilmeden istenen 0. Karşılaştırma (25. gün), en üstünlük (26), neben/hinter + Dativ (27) o günün dersinde. Her soru ve düğüm 4–7 doğal cevapla `drillVerdict(typed=false)` ve `eslestir` üzerinden sınandı.

## Üretim sayımı
| gün | gerçek | okunarak | belirsiz (yankı) |
|---|---|---|---|
| 22 | o10 (kendi ceketin), n5a | o4, o6, o7, o8, o9 (hepsi "in der Küche" / "im Schrank") | – |
| 23 | o10 (kendi evin) | o5, o7, o9 | n5a ("Ist sie groß?" → "Ja, sie ist groß.") |
| 24 | o5 (ich → er findet), o6, o8, o9, n1a, n3a (öğrenci soruyor), n4a | – | – |
| 25 | o7, n4b | o4, o5, o6, o8, o10 | n1a ("Groß oder klein?" cevap soruda), n4a ("Ja, sie ist schöner als die neue.") |
| 26 | o6 (kısaltma → cümle), o7 | o5, o9, n1a, n4a (ilanlar `durum_tr`'de ekranda) | – |
| 27 | o5, o6, o7, o8, n3a, n4a | o3 | – |
| 28 | o8 (kendi bisikletin), n5a | o5, o6, o7, o9 | n2a ("Ja, sie ist ziemlich groß.") |

**Toplam: gerçek 22 · okunarak 22 · belirsiz 4.** Okuma: 14 / 20 / 0. Sıra: 8 / 2 / 4. Dört haftanın en iyisi; 24. gün (dört gerçek okuma sorusu, üç gerçek sıra, öğrenci soruyor) örnek alınacak gün.

## PM kuralı
- Günde en çok 3 yeni sıra: tuttu (24 ve 25'te 3).
- Öğrencinin sorduğu sıra: yalnız 24:n3a ("Ist sie zu alt?"). 26'nın iki sırası ilandan okuma, kendi bilgisi de değil.
- **Aynı tuzak (P1, yapısal):** 24. günün provasında **zu / sehr** tuzağı eski 3 düğümde vardı (n2 "zu billig", n3 "zu hell", n4 "zu gut"). Yeni n3a ("zu neu") ve n4a ("zu billig", n2'nin aynısı) ile 5 oldu.
- **Akış (P1, yapısal):**
  - 25: n4 "Wie finden Sie Wendlfing?" fincan alışverişinin ortasına giriyor; n4a fincana dönüyor ("Schöner als die neue!"). Öğrenci n3'te "ich nehme lieber diese hier" (yeni fincan) dediyse bu cümle yanlış. n4b (domates) sonrası n5 "Das ist lieb!" eski n4 iltifatına cevaptı, artık anlamsız.
  - 28: n2'de öğrenci "Und Sie?" diye soruyor. n2a ("Ist sie groß?") araya giriyor, Brandl'ın cevabı ("Ich wohne im ersten Stock …") bir düğüm sonra n3'te geliyor. n3 de yine "Groß?" diye soruyor (art arda iki "groß mü").
  - 27: n4'ün ikinci uygun cevabı "Der Balkon ist neben der Küche." Hemen ardından n4a "Und der Balkon? Wo ist er?" aynı şeyi soruyor. n1'den n4a'ya kadar Brandl'ın altı sorusu art arda; öğrenci hiç sormuyor.
- **Tekrar (döngüsüzlük, P2):** "Eviniz büyük mü?" haftada üç kez (23:o10, 23:n5a, 28:n2a), "fincan/reçete nerede" 22'de beş okuma sorusu.

## Düzeltilen hatalar
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 27:o7 | "In der Brunnengasse sieben." ve "Mein Haus ist in der Brunnengasse sieben." **yanlış** | eklendi, ayrıca "Es ist nicht weit vom Bahnhof." (Derya'nın sorusu) ve "Es ist hinter dem Bahnhof." | "Wo ist dein Haus?" sorusunun en doğal cevabı adres; öğrencinin adresi 1. haftadan beri Brunnengasse 7 |
| P1 | 26:o7 | "Ich finde Nummer drei am besten. Sie ist am billigsten." ve "Nummer drei. …" **yanlış** | "Nummer drei/eins" biçimleri eklendi | Aynı günün provası ilanları "Nummer eins/zwei/drei" diye adlandırıyor |
| P1 | 26:o5 | "Nummer zwei ist am größten." **yanlış** | + "Nummer zwei ist am größten.", "Nummer zwei.", "Am Bahnhof." | aynı |
| P1 | 27:o5 | "Im vierten Stock.", "Zweiter Stock.", "Im Erdgeschoss." **yanlış** | eklendi | "Kendi katını söyle" görevinde birinci ve üçüncü kabul edilip dördüncünün reddedilmesi tutarsız |
| P2 | 24:o6, o9 durum | "Tobi'nin istasyondaki evi" | "İstasyonun yanındaki ev" | Ev Tobi'nin değil, baktığı ilan; "istasyondaki ev" de yanlış anlam veriyor |
| P2 | 23:o9 durum | "Ucuz olanları ve fiyatın nasıl olduğunu tek cümlede söyle." | "… neyin ucuz olduğunu tek cümlede söyle." | anlamsız ikinci parça |
| P2 | 25:o7 durum | "nedenini aynı anda söyle" | "nedenini söyle" | doğal Türkçe |
| P2 | kabul | 23:o9, o10, 24:o6, 25:o6, n4a, 26:o6, n1a ("Nummer eins kostet 650 Euro." yanlıştı), n4a ("Im Brunnenviertel." yanlıştı), 27:o3, 28:o7, o8, o9, n2a ("Sie ist klein, aber hell." yanlıştı) | ör. "Sie ist klein.", "Das ist mir zu teuer.", "Die für 45 Euro.", "Ja, das stimmt!" (stimmen 25. gün kartı), "Hinter dem Haus.", "Sie wohnt im ersten Stock." | doğal cevaplar reddediliyor ya da "kontrol edemedim" çıkıyordu |

## Kontrol edilenler (bulgu yok)
- Almanca doğru ve A1: "Ist sie zu alt für dich?", "Die hier sind billiger.", "Bei Nummer drei sind sie am billigsten.", "Er ist neben der Küche." Yanlış seçenekler yerinde ve Türkçe konuşana özgü: "Er ist im Schrank" (Tabletten), "Kleiner, bitte" (karşılaştırma yokken), "schöner wie", "neben die Küche".
- Bilgiler tutarlı: ilanlar okumada ve provada aynı; Brandl ve Hausmeister birinci katta (28 okuma = 28:n3); süpermarket eczanenin yanında (27:o6 = 27:n3a).
- Türkçe sade, terim ve sembol yok. Sabit ad ya da kurs adı yok.

## Kalan şüpheler (P2)
- 22: altı sorunun beşi aynı iki cümleden okunuyor ("in der Küche", "im Schrank").
- 25: o5 ve o10 birbirinin aynası (45'lik daha mı küçük, 30'luk daha mı büyük).
- 26:n4a "Nebenkosten am billigsten": doğalı "am niedrigsten"; A1 için kabul edilebilir.
- 22:o10, 22:n5a, 27:n4a, 28:o8 kendi bilgisini soruyor ama kabul listesi birkaç yerle sınırlı. Başka yer "kontrol edemedim" çıkar (öğrenci beyanla geçer).
- **ANA:** okuma sorularında zamir tuzağı ("Er ist in der Küche.", "Er ist klein.") ve Dativ hatası ("neben dem Apotheke") "kontrol edemedim" çıkıyor; tek seçenekli prova düğümlerinde (27:n3a "neben der Supermarkt", 28:n2a "er ist klein") de öyle.

**Sonuç: AÇIK.** Kabul ve Türkçe hataları kapandı. 25, 27 ve 28'deki akış kopuklukları ile 24'teki tuzak yığılması yapısal P1, yazara döner. Hata oranı 25/48 madde (P0 0, P1 4 düzeltildi + 4 yapısal, P2 16 düzeltildi + 1 yapısal).
