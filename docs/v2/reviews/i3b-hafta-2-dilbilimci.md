# Dilbilimci incelemesi: İ-3b · 2. hafta (#324)
Tarih: 2026-11-29 · inceleyen: dilbilimci-ajan · taban main `6c51283` · incelenen baş `6b793e9`

**İncelenen:** 12 yeni okuma `guided_response` (8:o6, 9:o4, 10:o6–o7, 11:o3–o4, 12:o6–o7, 13:o5–o6, 14:o5–o6), 3 yeni prova sırası (10:n3a, 11:n3x, 13:n2a), kabul eklenen 4 eski düğüm (8:n1, 9:n4, 10:n3, 12:n2) ve 14:n1 açılışı. Toplam 20 madde.
**Denetim:** `content:validate` 0 hata (343 uyarı). `hafta-kapisi-kos --hafta 2`: öğretilmeden istenen 0. Her soru ve düğüm 3–7 doğal cevapla `drillVerdict(typed=false)` ve `eslestir` üzerinden, noktalamalı ve noktalamasız sınandı.

## Üretim sayımı
| madde | sınıf | neden |
|---|---|---|
| 8:o6 | okunarak | "sechzig Cent, nicht mehr fünfzig" metinde |
| 9:o4 | gerçek | fiyat ekranda yok (düzeltmeden sonra Türkçe verilir, Almanca söylenir) |
| 10:o6 | okunarak | "er hat keine Zeit" metinde aynen |
| 10:o7 | gerçek | iki saat ve **keine Zeit** tek cümlede, söz dizimi kuruluyor |
| 11:o3, 11:o4 | gerçek | Türkçeden sipariş, çoğul **Semmeln** |
| 12:o6 | okunarak | "gehen … schwimmen" metinde; fiil biçimi wir ve sie için aynı, dönüşüm yok |
| 12:o7 | gerçek | **Wir hätten gern** metinde yok |
| 13:o5 | okunarak | "am Samstag um zehn" metinde |
| 13:o6 | belirsiz (yankı) | "Nein, das ist nicht mein Kuli." = soru + nein, dein → mein |
| 14:o5 | okunarak | "nur bis zehn Uhr" notta |
| 14:o6 | gerçek | hesap: 2 × 0,60 + 3,90 = 5,10 |
| 10:n3a (sıra) | belirsiz (yankı) | "Ja, ich habe eine Karte." kabulde (soru + Sie → ich) |
| 11:n3x (sıra) | gerçek (küçük) | çoğul **Tüten** ya da kendi seçimin |
| 13:n2a (sıra) | belirsiz (yankı) | "Ja, das ist mein Koffer." = soru + dein → mein |

**Toplam: gerçek 7 · okunarak 5 · belirsiz 3** (okuma 6/5/1, sıra 1/0/2).

## PM kuralı
- Günde en çok 3 yeni sıra: tuttu (her gün en çok 1).
- Öğrencinin sorduğu ya da kendi bilgisini verdiği sıra: üçünde de bilgi yalnız evet/hayır ("Karte var mı", "kaç poşet", "bavul senin mi"). Öğrencinin soru sorduğu sıra yok.
- Tuzak haftada en çok 2: yeni sıralarda kein, çoğul, mein/dein birer kez. Ancak 13:n2a'nın mein/dein tuzağı aynı provanın hemen sonraki düğümünde (n3 "Ja, das ist deine Nummer") bir daha geliyor.
- **13:n2a P1 (yapısal, düzeltilmedi):** (a) Akış kopuyor: n2'de öğrenci "Am Mittwoch um acht?" diye soruyor; araya n2a giriyor (bavul); n3 "Ja, um acht." diye başlıyor ve bavul sorusuna cevap gibi duyuluyor. (b) n2a ve n3 art arda iki kapalı sahiplik sorusu: konuşma kılığında alıştırma. (c) Cumartesi öğleden sonra Stadtplatz'ta bavul sahnesi gerekçesiz. Öneri: n2a çıkarılsın ya da öğrencinin soru sorduğu bir sırayla değiştirilsin ("Und du? Was machst du am Samstag?" ya da öğrencinin kursun yerini sorması).

## Düzeltilen hatalar
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 12:o6 kabul | "Sie gehen morgen schwimmen." ve "Morgen gehen sie schwimmen." **yanlış** çıkıyordu | eklendi, ayrıca "Schwimmen." ve "Sie gehen schwimmen und dann Kuchen essen." | anahtar sözcük kümesi (morgen) hiçbir kabulle eşleşmiyordu; en doğal cevap reddediliyordu |
| P1 | 13:o5 kabul | "Ioana hat am Samstag Kurs." **yanlış** | + "Sie hat am Samstag Kurs.", "Ioana hat am Samstag Kurs.", "Am Samstag." | aynı neden (saat söylenmeyince) |
| P1 | 14:n1 kabul | "Guten Morgen! Ich hätte gern …" **yanlış**, "Grüß Gott! Ich hätte gern …" "kontrol edemedim" | + Grüß Gott'lu üç biçim ve Guten Morgen'lı biçim | Frau Stadler artık **Grüß Gott** diyor; 12. günün hedefi selamı karşıdakine göre seçmek. Pazar sabahı **Guten Morgen** de doğal. (Not: "Guten Morgen" içindeki "Morgen" değerlendiricide "yarın" anahtarı sayılıyor, aşağıda ANA notu) |
| P2 | 9:o4 durum | "Fırında duyduğun fiyatı söyle." | "Fırında kek iki avro elliydi. Fiyatı söyle." | Fiyat yalnız provada, öğrenci "Was kostet der Kuchen?" dalını seçerse duyuluyor; "Nein, danke." dalını seçen hiç duymuyor |
| P2 | 12:o7 durum | "iki kek" | "iki pasta" | aynı gün provada ve okumada Kuchen "pasta" |
| P2 | kabul | 8:o6, 9:o4, 10:o6, 10:o7, 11:o3, 11:o4, 11:n3x, 12:o7, 14:o5, 14:o6 | ör. "Nein, jetzt sechzig.", "Zwei Semmeln und ein Brot, bitte.", "Eine Tüte, bitte.", "Wir hätten gerne zwei Kuchen.", "Wir hätten gern zwei Stück Kuchen.", "Nein, um halb elf gibt es keinen Kuchen." | doğal cevaplar "kontrol edemedim" çıkıyordu |

## Kontrol edilenler (bulgu yok)
- Almanca doğru ve A1. Fiyatlar tutarlı: Semmel 60 sent, Brot 3,90 (8. ve 14. gün), 14:o6 hesabı 5,10, provadaki 9,10 doğru.
- 14:n1 "Grüß Gott! Was möchten Sie?" yerinde. Uygun dallar doğru, yanlış dal ("Zwei Semmeln!") yanlış dala gidiyor.
- Yanlış seçenekler Türkçe konuşana özgü: "ich habe nicht Karte", "zwei Tüte", "dein Koffer" (kendi eşyası için).
- `{name}` ve profil yuvası içeren düğümlerde (13:n3c, n3d) yanlış seçenek doğru dala karışmıyor ("Ich spricht …" yanlış dala gidiyor).
- Türkçe metinler sade, terim ve sembol yok. Sabit ad ya da kurs adı yok.

## Kalan şüpheler (P2)
- 10:n3a "Haben Sie eine Karte?": telefonda, zaten randevusu olan hastaya "Kartınız var mı?" diye sormak gerçekçi değil (doğrusu "Bringen Sie bitte Ihre Karte mit."). Karte sorusu 20. ve 21. günde yine geliyor.
- 11:o3 ve 11:o4 aynı mesaja iki farklı sipariş istiyor (bir ekmek + iki küçük ekmek, sonra sekiz küçük ekmek). Çoğul **Semmeln** iki soruda üst üste, provada da **Tüten** var.
- 10:o7 (beşte vaktin yok, altıda var) aynı okumadaki eski 10:o5 ile ("bu akşam gelemiyorsun, vaktin yok") gerilimli.
- 12:o6'da fiil biçimi metindekiyle aynı (wir/sie gehen); "İkisi için **sie gehen**" açıklaması öğretmiyor.
- **ANA:** "Guten Morgen" değerlendiricide "morgen" anahtarına takılıyor. Kabulde Guten Morgen olmayan her maddede bu selamla başlayan cevap **yanlış** çıkıyor. Ayrıca okuma sorularında "Ja …" cevabı "Hayır de" maddesinde ve "Ein Brot und zwei Semmel." gibi tam tuzak cevap "kontrol edemedim" çıkıyor (öğrenci beyanla geçer).

**Sonuç: AÇIK.** Dil ve kabul hataları kapandı. 13:n2a (P1) yapısal, yazara döner. Hata oranı 14/20 madde (P0 0, P1 3 düzeltildi + 1 yapısal, P2 10 düzeltildi).

---

# 2. tur (dilbilimci-ajan, 2026-11-29) · incelenen baş `b35b638`
Yalnız 1. tur bulgularının kapanışı ve düzeltmenin getirdiği kusur (PM-079 md. 3).

**Üretim sayımı (kalan 6 adım):**
| madde | sınıf |
|---|---|
| 9:o4 | gerçek (fiyat Türkçe verilir, Almanca söylenir) |
| 10:o7 | gerçek (**keine Zeit** + iki saat) |
| 11:o3 | gerçek (Türkçeden sipariş, çoğul **Semmeln**) |
| 12:o7 | gerçek (**Wir hätten gern** metinde yok) |
| 14:o6 | gerçek (hesap) |
| 11:n3x (sıra) | gerçek (küçük: çoğul **Tüten** ya da kendi seçimi) |

**Gerçek 6 · okunarak 0 · belirsiz 0.**

**1. tur bulguları**
- P1 13:n2a: kapandı. gun-13 main ile aynı. n2'de öğrenci "Am Mittwoch um acht?" diye soruyor, n3 "Ja, um acht." diye cevap veriyor; akış düzgün.
- Okunarak geçilen 5 ve yankı 3: hepsi gitti (8:o6, 10:o6, 12:o6, 13:o5, 14:o5, 13:o6, 10:n3a, 13:n2a). 11:o4 tekrarı da gitti.
- PM kuralı: haftada 1 yeni sıra (11. gün). Öğrenci kendi seçimini veriyor. Tuzak (çoğul) 1 kez. n3x'ten sonra n4 "Danke schön! Schönen Abend!" tutarlı.
- 1. tur kabulleri: silinen yalnız silinen maddelere ait olanlar. Kalan maddelerde ve 8, 10, 12, 14. gün eklemelerinde kayıp yok.
- P2 değerlendirici (ANA): açık.

**Düzeltmenin getirdiği kusur:** yok. Kalan maddelerde 42 cevapla `drillVerdict`/`eslestir` sınaması yapıldı. Doğal biçimler kabulün sonuna eklendi (P2):
- 9:o4: "Er kostet zwei fünfzig.", "Der kostet zwei fünfzig."
- 10:o7: "Um fünf habe ich keine Zeit. Um sechs habe ich Zeit." ve 3 biçim daha. Önceden olumlu ve olumsuz bütün cevaplar kontrol edemedim çıkıyordu.
- 11:o3: "Zwei Semmeln und ein Brot.", "Ich hätte gern ein Brot und zwei Semmeln."
- 12:o7: "Wir möchten gern zwei Kuchen."
- 14:o6: "Das sind fünf Euro und zehn Cent.", "Fünf zehn."
Yanlışlar yanlış çıkıyor: "Drei Euro fünfzig.", "Ein Brot und drei Semmeln", "Vier Euro zehn.", "Zwei Tüte" (uygunsuz dal). "Ja, um fünf geht." ve "Wir hätten gern zwei Kaffee." kontrol edemedim çıkıyor; bu ANA'nın işi.

validate 0 hata · dikiş 0 · `--hafta 2` öğretilmeden 0.

**Sonuç: KAPANDI.** Hata oranı 0/6 (P2 kabul eklemeleri kusur sayılmadı).
