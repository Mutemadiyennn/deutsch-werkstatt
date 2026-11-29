# Dilbilimci incelemesi: İ-3b · 3. hafta (#323)
Tarih: 2026-11-29 · inceleyen: dilbilimci-ajan · taban main `6c51283` · incelenen baş `b11c863`

**İncelenen:** 32 yeni okuma `guided_response` (15:o6/o8/o10/o11, 16:o7–o11, 17:o7–o10, 18:o4–o9, 19:o5–o9, 20:o5–o8, 21:o5–o8), 12 yeni prova sırası (15 n3a/n5a, 16 n5a/n8a, 17 n1a/n5a, 18 n5a, 19 n1a/n3a, 20 n4a, 21 n2a/n3a), kabulü değişen 5 eski düğüm ve 17:k2. Toplam 50 madde.
**Denetim:** `content:validate` 0 hata (343 uyarı). `hafta-kapisi-kos --hafta 3`: öğretilmeden istenen 0. Ayrılan fiil (ich rufe … an) 10. günde, Akkusativ (den) 12. günde, tarih 20. günde öğretiliyor. Her soru ve düğüm 4–7 doğal cevapla `drillVerdict(typed=false)` ve `eslestir` üzerinden sınandı. Profil yuvalı düğümlerde (16:n8, 19:n7) yanlış seçenek doğru dala karışmıyor ("Ich bin ein Lehrer." yanlış dala gidiyor).

## Üretim sayımı
| gün | gerçek | okunarak | belirsiz (yankı) |
|---|---|---|---|
| 15 | o6, o8 | o10 (metin cümlesi), o11 | n3a ("Geht das?" → "Ja, das geht."), n5a ("Sind Sie …?" → "Ja, … bin ich …") |
| 16 | o7 (hesap), o8, o9, o10 | o11 | n5a ("Sieben oder siebzehn?" cevap soruda), n8a (E-Mail var mı) |
| 17 | o7, o10, n5a | o8 (metin cümlesi + oder), o9 ("Heute Nachmittag.") | n1a ("Haben Sie den Ausweis noch?" → "Ja, ich habe den Ausweis.") |
| 18 | o5, o7 | o4, o6, o8, o9 | n5a (meine → Ihre Nummer) |
| 19 | o7 (kendi bilgin) | o5, o8, o9 ("sie essen" metindeki "wir essen" ile aynı biçim) | o6 (soru + Basti), n1a, n3a |
| 20 | o7 | o5, o6, o8 | n4a |
| 21 | o7, o8 | o5, o6 | n2a ("Ja, er hat Schmerzen."), n3a ("Nein, er hat keine Karte.") |

**Toplam: gerçek 15 · okunarak 17 · belirsiz 12.** Okuma: 14 / 17 / 1. Sıra: 1 / 0 / 11. 12 yeni sıranın yalnız biri (17:n5a) gerçek üretim.

## PM kuralı
- Günde en çok 3 yeni sıra: tuttu (gün başına 1–2).
- Öğrencinin sorduğu sıra **yok**. Kendi bilgisini verdiği sıralar yalnız evet/hayır (Montag im Büro, E-Mail, Ausweis, Karte).
- **Zincir kapalı soru (P1, yapısal):** yeni sıralar eski kapalı soruların arasına giriyor ve konuşmayı sorgu listesine çeviriyor.
  - 15: n1 "Haben Sie kurz Zeit?" → n2 "Kommen Sie auch?" → n3 "Haben Sie schon ein Geschenk?" → n3a "Geht das?" (dört evet/hayır art arda). n5 "Derya und Tobi kommen auch." → n5a "Sind Sie am Montag im Büro?" konudan kopuk.
  - 16: n3 "Brunnengasse sieben?" → n4 "mit B oder P?" → n5 "Doppel-N?" → n5a "Sieben oder siebzehn?" (n3'te zaten onaylanmıştı; 3. günün tuzağı aynen) → n8 → n8a "E-Mail?" (adres sorulmadan kapanıyor).
  - 19: n1 → n1a → n2 → n3 → n3a → n4: altı düğümün altısı da evet/hayır.
  - 21: n2a "Hat er auch Schmerzen?" → n3 "Ist Ihr Vater schon Patient?" → n3a "Hat er schon eine Karte von uns?". n3a, n3'ün "neu hier" cevabından sonra gereksiz. n7 "bringen Sie bitte die Karte von Ihrem Vater mit" ile de çelişiyor: az önce "kartı yok" dedin.
- **Aynı tuzak (P1):** 19. günün provasında harfi değişen fiil tuzağı eski 4 düğümde zaten vardı (ich fährt, er sprichst, ich isst, ich siehst). Yeni n1a (fahrt) ve n3a (sprecht) ile tek provada 6 oldu. 21'de kişi tuzağı (ich → er) n2 (eski), n2a ve n3a'da üç kez.
- Öneri: her günün yeni sırası öğrencinin bir şey **sorduğu** ya da açık uçlu kendi bilgisini verdiği bir dönüş olsun (ör. 15: "Was kostet das Geschenk?", 19: "Und du? Wie fährst du nach Hause?", 21: "Wann kann mein Vater kommen?"). Kapalı sorulardan biri çıkarılsın.

## Düzeltilen hatalar
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 17:n5a | "Nein, danke, ich brauche nichts." ve "Nein, ich brauche nichts." **yanlış** | uygun dala eklendi; yanlış dalın geri bildirimi "İhtiyacın yoksa **nichts** dersin: **Nein, danke, ich brauche nichts.** Ya da kısaca **Nein, danke.**" | Doğru Almanca reddediliyordu. Yanlış seçenek "ich brauche nicht", doğrusunu (nichts) öğretmiyordu; nichts 13. günden beri biliniyor |
| P1 | 15:n5a | "Nein, am Montag bin ich nicht im Büro." **yanlış** | + "Nein, am Montag bin ich nicht im Büro.", "Nein, am Montag nicht." | Kendi bilgisini soran düğümde olumsuz cevap hiç yoktu |
| P1 | 18:o5 | "Ja, am Samstag." ve "Ja, ich habe am Samstag einen Termin." **yanlış** | eklendi, ayrıca "Ja, ich habe auch einen Termin. Am Samstag um zehn." | Saat söylenmeyince anahtar kümesi tutmuyordu |
| P1 | 20:o5 | durum "Hayır de", kabullerin hiçbiri **Nein** ile başlamıyordu: "Nein, geschlossen." "kontrol edemedim" | 4 "Nein, …" biçimi eklendi | Görevin söylettiği cevap tanınmıyordu |
| P1 | OD-9 terim | 10 açıklamada **fiil** (15:o6, o10, n3a, n5a; 16:o10; 17:o8; 18:o7, o8; 20:o5, o7) | somut sözcükle: "Evet ya da hayır sorusunda **kommt** başa gelir", "Gün başta olursa **ich bin** yer değiştirir" | Ders metinleri (gr:a1-02:t3, gr:a1-12:t3) terimsiz anlatıyor; main'deki gün dosyalarında hiç "fiil" yok |
| P2 | 17:o8 açıklama | "**Ist die Durchwahl?** diye sor" | "**Ist die Durchwahl drei, vier, null?**" | Örnek Almanca cümle eksikti |
| P2 | 16:o8 açıklama | "Fiyat için **Wie viel kostet?** ile sor" (nokta yok) | "Fiyatı **Wie viel kostet der Mantel?** diye sorarsın." | eksik cümle |
| P2 | 17:n2 | n1a "Für den Ausweis? …" ardından n2 yine "Für den Ausweis? Das geht …" | n2: "Gut. Das geht am Donnerstag …" | Yeni sıra yüzünden Schneider aynı soruyu iki kez soruyordu |
| P2 | 20:n4a / n5 | n4a "Haben Sie Ihre Karte?" → n5 "Ja, so ist es. Auf Wiederhören" | n4a "Ja, so ist es. Haben Sie Ihre Karte?", n5 "Gut. Auf Wiederhören, …" | "Ja, so ist es" n4'teki tekrara cevaptı; araya giren kart sorusundan sonra anlamsız kalıyordu |
| P2 | 19:o7 durum | "sen işe nasıl gidiyorsun?" | "sen cuma nasıl gidiyorsun?" | Almanca soru "Wie fährst du am Freitag?" (kursa gidiş) |
| P2 | 19:o9 | "Wir essen noch etwas." "kontrol edemedim"; açıklama "**wir essen** değil" | wir biçimleri eklendi; açıklama "Sen de gidiyorsan **wir essen**." | 19:o4'te öğrenci zaten "Ja, gern" dedi, onlarla yiyor |
| P2 | 18:n4 tr | "Cumartesi … evet" | "Cumartesi, evet" | profil yuvası dışında "…" |
| P2 | kabul | 15:o10, 16:o7, o9, o10, 17:o7, o10, 18:o4, 19:o7, 20:o7, 21:o5, o6, o7, o8, n2a | ör. "Am Freitag feiern wir im Büro, um vier Uhr." (metindeki sıra), "Hallo, Frau Brandl, hier ist {name}. Haben Sie die Stühle noch?", "Können Sie das bitte wiederholen?", "Könnten Sie bitte langsamer sprechen?", "Ich gehe zu Fuß.", "Nein, am Mittwoch, dem sechzehnten." (yanlış çıkıyordu), "Ja, Schlucken tut weh." (yanlış çıkıyordu), "Dann kann ich anrufen." | doğal cevaplar reddediliyor ya da "kontrol edemedim" çıkıyordu |

## Kontrol edilenler
- **17:k2:** "sınav" yerine kimlik randevusu tutarlı (okuma: "Es geht um deinen Ausweis", prova: yeni kimlik randevusu). Gerçekçilik P2: yeni Personalausweis için Bürgerbüro eski kimliği ve biyometrik fotoğrafı ister. "Ihre Adresse" getirilecek bir şey değil. Öneri: "den alten Ausweis und ein Foto" (Foto öğretildiyse).
- Almanca doğru ve A1. Yanlış seçenekler Türkçe konuşana özgü: "ich habe der Ausweis", "am Montag ich bin", "ich hat", "mein Karte".
- Türkçe sade. Sabit ad ya da kurs adı yok. `{name}` yalnız öğrenci satırlarında.

## Kalan şüpheler (P2)
- 15:o8: Derya'nın mesajında "Herr Wimmer kommt auch." yazıyor, durum ise "Wimmer Bey'i de davet ediyorsun" diyor. Provada da daveti Wimmer yapıyor.
- 16:o9: 16:o7'de Tobi dolabı ve iki sandalyeyi alıyor, o9 ise sana dolabı ya da sandalyeleri seçtiriyor. 16:o10 eski o5'in kopyası (aynı arama, başka eşya).
- 17:o7 ile o10 aynı kalıbı istiyor. 17:o9 "Und wann ist der Rückruf?" yapay; doğalı "Wann rufst du sie zurück?".
- 18: altı sorudan üçü aynı iki bilgiyi soruyor (o4/o9 Ioana'nın randevusu, o6/o8 Luka'nın izni). o7: öğrenci az önce Luka'dan cumartesiye randevu aldı, Ioana'ya Luka'nın cumartesi orada olup olmadığını soruyor. 18:n5a: salonu arayan müşteriye "Haben Sie meine Nummer?" mantıksız.
- 20:n4a ve 21:n3a: Karte sorusu 10, 20 ve 21. günde. Telefonda "Haben Sie Ihre Karte?" yerine doğal olan "Bringen Sie bitte Ihre Karte mit."
- **ANA:** okuma sorularında "Hayır de" maddesinde "Ja, …" cevabı (19:o8 "Ja, er fährt mit dem Bus.", 20:o6 "Ja, ich esse.") ve şefe **du** (15:o8 "Hast du am Freitag Zeit?") "kontrol edemedim" çıkıyor, öğrenci beyanla geçebilir.

**Sonuç: AÇIK.** Dil, kabul ve OD-9 hataları kapandı. Sıralarla ilgili P1'ler yapısal, yazara döner: 11/12 yankı, öğrencinin sorduğu sıra yok, kapalı soru zincirleri (15, 16, 19, 21), 19'da tuzak yığılması, 21:n3a çelişkisi. Hata oranı 33/50 madde (P0 0, P1 5 düzeltildi + 4 yapısal, P2 24 düzeltildi).

---

# 2. tur (dilbilimci-ajan, 2026-11-29) · incelenen baş `2625a14`
Yalnız 1. tur bulgularının kapanışı ve düzeltmenin getirdiği kusur (PM-079 md. 3).

**Üretim sayımı**
| adım | sınıf |
|---|---|
| 15:o6 | gerçek (duyduğu cümleden soru kurar, Wimmer → Tobi, **kommt** başa) |
| 15:o8 | gerçek (Türkçeden **Sie** ile soru) |
| 16:o7 | gerçek (hesap) |
| 16:o8 | gerçek (paltonun fiyatı metinde yok, soru kurulur) |
| 16:o9 | gerçek (kendi seçimi, **den**) |
| 17:o7 | gerçek (kibar rica, metinde yok) |
| 18:o5 | gerçek (kendi randevusu, provadan) |
| 19:o7 | gerçek (kendi durumu, **ich fahre**) |
| 20:o7 | gerçek (**Ihr Termin** → **Ist mein Termin …?**) |
| 21:o7 | gerçek (**Sie können anrufen** → **ich rufe an**) |
| 21:o8 | gerçek (Türkçeden soru) |
| 15:n3 yeni seçenek | gerçek (öğrenci fiyatı soruyor) |
| 15:n3q | belirsiz (tutarı tekrar + danke; ikinci dal "Das ist viel." küçük) |
| 21:n3 yeni seçenek | gerçek (öğrenci ne zaman gelebileceğini soruyor) |
| 21:n3q | gerçek (saati soran dal var) |
| 17:n5a | gerçek |

**Okuma 11/0/0 · prova 4/0/1 · toplam gerçek 15 · okunarak 0 · belirsiz 1.**

**1. tur bulguları**
- Öğrencinin sorduğu sıra: kapandı. 15'te öğrenci n3'te soruyor, Wimmer n3q'da cevap veriyor. 21'de öğrenci n3'te soruyor, Huber n3q'da cevap veriyor; tarih ve saat n5'te geliyor, n7 ile tutarlı.
- Kapalı soru zincirleri: 15, 16, 21 kapandı. 19 main'deki hâline döndü (dört evet/hayır, hepsi eski).
- 19'daki harfi değişen fiil tuzağı: 6 → 4. Dördü de main'de vardı; yeni tuzak yok.
- 21:n3a ↔ n7 çelişkisi: n3a çıktı. Babası yeni hasta, n7'de kartını getirmesi isteniyor; tutarlı.
- 17:k2: "Für den Termin brauchen Sie den Ausweis." tutarlı. Öğrenci tekrar istiyor, sonra **Brauche ich den Ausweis?** diye doğruluyor. Provadaki n4 ("Bringen Sie bitte den Ausweis mit.") ile uyumlu.
- PM kuralı: yeni sıra günde en çok 1 (15, 17, 21). İkisinde öğrenci soruyor.
- 1. tur kabulleri ve OD-9 düzeltmeleri: kalan maddelerde hiçbiri silinmemiş (madde madde karşılaştırıldı).

**Düzeltmenin getirdiği kusurlar (düzeltildi)**
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 15:o8 | "Kutlamada Wimmer Bey'le konuşuyorsun. Ona kibarca sor: cuma vakti var mı?" | "Wimmer Bey'le perşembe kısa bir şey konuşmak istiyorsun. Ona kibarca sor: perşembe vakti var mı?" Kabul: "Haben Sie am Donnerstag Zeit?" ve 4 biçim | Kutlama cuma günü. Kutlamada şefe "cuma vaktiniz var mı" diye sormak anlamsız. Wimmer zaten geliyor (Derya'nın mesajı) |
| P1 | 15:n3 | "Nein. Was kostet das Geschenk?" **yanlış** çıkıyordu. "Noch nicht. Wie viel kostet das Geschenk?" ise cevapsız dala (n4) gidiyordu | n3q seçeneğinin kabul listesine eklendi | haksız ret. Öğrencinin sorusu cevapsız kalıyordu |
| P1 | 21:n3 | "Nein. Wann kann er kommen?" ve "Nein, noch nicht. Wann kann mein Vater kommen?" n4'e gidiyordu (soru cevapsız) | n3q seçeneğine eklendi | yeni sıranın amacı öğrencinin sorusunun cevaplanması |
| P1 | 20:o7 | "Ist mein Termin am Dienstag, dem fünfzehnten Dezember?" **yanlış** | sona eklendi (2 biçim) | haksız ret. Tarih metinde aynen bu |
| P2 | 20:o7 durum | "Muayenehane açıyor." | "Muayenehaneyi arıyorsun, telefonu açıyorlar." | muayenehanenin açılması gibi okunuyordu |
| P2 | 16:o7, 16:o8, 16:o9, 17:o7, 17:n5a, 18:o5, 19:o7, 21:n3q, 21:o7 | doğal biçimler kontrol edemedim | kabul sonuna eklendi | ör. "Das sind dreißig Euro.", "Ich nehme einen Stuhl.", "Wie bitte? Könnten Sie das wiederholen?", "Nein, das ist alles.", "Mittwoch? Um wie viel Uhr?" |

**Sınama:** 16 adım, 100 cevap, `drillVerdict`/`eslestir` (typed=false). Yanlışlar yanlış çıkıyor ("Haben Sie am Freitag Zeit?", "Zwanzig Euro, gut.", "Fünfundzwanzig Euro.", "Ist mein Termin am Montag?", "Nein, ich brauche nicht." uygunsuz dala). validate 0 hata · dikiş 0 · `--hafta 3` öğretilmeden 0.

**Kalan şüpheler (P2, engel değil)**
- 15:n3q: öğrencinin cevabı çoğunlukla tutarın tekrarı + teşekkür (belirsiz). Kabuldeki "Okay, zehn Euro für Derya." para toplama gibi okunuyor, metin ise herkesin on avroluk hediye getirmesi.
- 21:n3q "Aber jetzt bitte den Namen." Öğrenci adı vermeden "Gut, danke" diyor, n4 yine adı soruyor. Akış kopmuyor ama "den Namen" iki kez isteniyor.
- Okumadaki yeni maddelerin dördü evet/hayır sorusu kurmayı istiyor (15:o6, 15:o8, 20:o7, 21:o8). Bunlar tuzak değil, ama aynı beceri.
- ANA: "Ich fährt mit dem Bus." (19:o7), "Ich anrufe." (21:o7), "Kann ich mit mein Vater kommen?" (21:o8), "Hast du am Donnerstag Zeit?" (15:o8, şefe du) kontrol edemedim çıkıyor.

**Sonuç: KAPANDI.** Hata oranı 5/16 (P0 0, P1 4 düzeltildi, P2 1 + kabul eklemeleri).
