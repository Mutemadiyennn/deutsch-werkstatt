# Dilbilimci incelemesi: İ-3a · 7. hafta (#319)
Tarih: 2026-11-29 · inceleyen: dilbilimci-ajan · taban main `6c51283` · incelenen baş `541124a`
Yalnız eklenen/değişen içerik incelendi: 9 okuma sesli sorusu (43:o7, 44:o8, 45:o3, 46:o3–o4, 47:o6–o8, 49:o5), 39 yeni prova sırası (43, 44, 45, 47, 48, 49'da altışar; 46'da üç), 46:k1–k2, 48 Licht kartı.
Değerlendirici ile sınama: her yeni sıra ve soru için 3–7 doğal öğrenci cevabı `eslestir` (prova) ve `drillVerdict` (okuma) ile, yazılı ve sesli kipte koşuldu.

## Gerçek üretim mi?
Ölçüt: **okunarak** = cevap balonda görünen seçeneklerden biri ya da 1–3 sözcük; **belirsiz (yankı)** = "Ja/Nein + sorunun sözcükleri", yalnız du/Sie → ich ve fiil çekimi değişiyor ("Haben Sie Durst?" → "Ja, ich habe Durst."); **gerçek** = yeni/kendi bilgisi, hesap, olumsuzluk, hâl ya da söz dizimi değişimi, iki bilginin birleşmesi. (Aynı ölçü 6. hafta raporunda.)

| grup | gerçek | okunarak | belirsiz |
|---|---|---|---|
| okuma soruları (9) | 9 (hepsi kişi dönüşümü; 43:o7, 44:o8, 47:o6, 49:o5 iki bilgiyi birleştiriyor) | 0 | 0 |
| 43 n4a–n4f | 4 | 0 | 2 (n4a "Ja, nur der Kopf.", n4c yankı) |
| 44 n1a–n1f | 3 | 1 (n1e: "am Morgen oder am Nachmittag?" seçenekler balonda) | 2 (n1b, n1f yankı) |
| 45 n5a–n5f | 4 | 1 (n5c: fiyat balonda yazılı; zwölf/zwanzig dinleme farkı görünen metinle boşa düşüyor) | 1 (n5d "Nein, danke.") |
| 46 n8c–n8e | 1 | 1 (n8d: "Um neun oder um elf?") | 1 (n8c yankı) |
| 47 n3a–n3f | 6 | 0 | 0 |
| 48 n3a–n3f | 4 | 0 | 2 (n3c, n3f yankı) |
| 49 n2c–n2h | 5 | 0 | 1 (n2e yankı) |
| **toplam (48)** | **36** | **3** | **9** |

Not: hazırlıkta uygun cevapların hepsi birebir dinletiliyor; konuşmadaki üretim çoğunlukla "iki dakika önce duyduğunu hatırla + soruya uydur" düzeyinde.

## Yapısal bulgu (düzeltilmedi; P1): sıralar konuşma değil, kılık değiştirmiş alıştırma
- Her güne **art arda altı kapalı soru** eklenmiş; her birinde tek bir dilbilgisi tuzağı (yanlış seçenek). Hafta boyunca aynı tuzak tekrar ediyor: isimle olumsuz **kein/nicht** 5 kez (43 n4e, 44 n1d, 45 n5a, 49 n2e, 49 n2g), zamanla başlayınca **fiil ikinci** 5 kez (43 n4f, 44 n1a, 45 n5e, 46 n8e, 49 n2f), **gefallen** tekil/çoğul 47'de 5 sıra üst üste. Gerçek konuşmada karşı taraf altı soru üst üste sormaz; öğrenci hiç soru sormuyor, konuşmayı yönlendirmiyor.
- **Yapay tekrar:** 47 n3c ("Die Wohnung ist klein. Gefällt sie dir?") n1–n2'de övülen daireyi yeniden soruyor; 48 n3d'nin cevabı ("Tee … bleib im Bett") n3a ve n3'ün tekrarı; 43 n3 ve 44 n1d aynı "Haben Sie auch Fieber?".
- **Tutarlılık:** 44 n1e (sabah mı öğleden sonra mı gelmek istersiniz?) hemen ardından n2 "Heute ist es voll. Sie müssen eine Stunde warten." ile çelişiyor; 44:o8 "şimdi senin ateşin var" aynı günün provasındaki "Nein, ich habe kein Fieber" ile çelişiyor, ayrıca tabela suyun serbest olduğunu zaten söylüyor (izin sormak gereksiz); 45 n5e "Dann sind die Tabletten auch da": reçetede yalnız damla var; 46 n5 "Ja, sie kommt morgen um zehn" yolundan gelen öğrenciye n8e "Wann sind Sie morgen mit dem Formular hier?" soruluyor; 48 n3b "Gehst du ohne mich ins Büro?" hasta birinin doğal sorusu değil.
- **Hazırlık yükü:** hazırlıkta dinlenip tekrarlanacak cümle 43'te 11 → 17, 49'da 14 → 20.
- **Pay ölçüsü:** `konusmaPayi.ts` provada cevaplı **bütün** düğümleri sayıyor (yan dallar dahil). Pay %30,2 → %35,2 ama bunun bir bölümü yalnız yanlış seçenekten sonra açılan düğümler.
- **Öneri:** gün başına en çok 2–3 sıra; en az birinde öğrenci soru sorsun ya da kendi bilgisini versin; aynı tuzak haftada en çok 2 kez; 47 n3a–n3f ve 48 n3a–n3f baştan yazılsın.

## Düzeltilen hatalar (önce → sonra, gerekçe)
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 43 n4a | yanlış seçenek "Ich habe auch Hals weh"; "Ich habe auch Halsweh/Halsschmerzen" yanlış seçeneğe yakın sayılıyordu | yanlış seçenek "Nein, ich tut auch der Hals weh." (ich → mir); uygun seçeneğe Halsweh, Halsschmerzen, "mein Hals tut auch weh", "auch der Hals" | "Ich habe Halsweh" doğru ve Bavyera'da en olağan biçim; ses tanıma "Hals weh" yazınca öğrenci "karşı taraf şaşırdı" görüyordu |
| P1 | 43 n4f | "Nein, ich kann nicht arbeiten." **yanlış** | eklendi (+ "Nein, heute nicht.", "Ja, ich kann arbeiten.") | kusursuz cümle reddediliyordu |
| P1 | 43 n4c | "Ja, ich bin durstig." tanınmıyor; yanlış seçenekte bozuk "Ja, ich bin durstig Durst." | durstig uygun seçeneğe; bozuk kayıt silindi; "ich trinke (nicht so) viel" eklendi | doğru cevap; soru "Trinken Sie viel?" diye de soruyor |
| P1 | 43 n4d, n4e | "Nicht viel.", "Nein, noch nicht." yanlış seçeneğe yakın sayılıyordu | uygun seçeneğe eklendi (+ "keinen Hunger", "ich nehme Tabletten") | haksız "şaşırdı" |
| P1 | 44 n1a | durumda tarih yok, yalnız "Seit Montag" kabul; n1'de "seit Montag" diyene yine "Seit wann?" soruluyordu | durum: "Pazartesiden beri sırtın ağrıyor…"; n1'in 2. seçeneği n1b'ye gidiyor | bilgi verilmeden tek cevap isteniyordu; zaten söyleneni yeniden sormak doğal değil |
| P1 | 44 n1f | "Ja, bitte." ve "Nein, danke." **yanlış** | eklendi | en doğal iki cevap |
| P1 | 44 n1c, n1d, n1e | "Ja, hier.", "Ja, ein bisschen." (yanlış), "Am Morgen.", "Lieber am Nachmittag." tanınmıyordu | eklendi | |
| P1 | 45 n5b | "Es geht ihr nicht gut." **yanlış**, "Nicht so gut." tanınmıyor | eklendi | |
| P1 | 45 n5e | "Morgen kann ich nicht. Ich komme am Freitag." (seçeneğin kendisi, "Nein"siz) **yanlış** | eklendi (+ "Ja, morgen komme ich (wieder)") | |
| P1 | 45 n5a, n5c | "Nein, danke." ve "Hier, bitte." **yanlış** | eklendi | |
| P1 | 46 n8e | saat durumda yok, yalnız "acht" kabul; "Um acht." bile yanlış | 8/9/10 ve kısa biçimler eklendi | açık soruya tek saat |
| P1 | 46 n8c, 48 n3c | "Ja, klar." **yanlış** | eklendi (+ "Ja, mache ich.") | |
| P1 | 49 n2h | "Mit dem Zug." yanlış seçeneğe ("mit der Zug") yakın sayılıyordu | eklendi | |
| P1 | 47 n3e | "Die Schuhe gefallen mir nicht." **yanlış** | eklendi | olumsuz görüş de doğru cevap |
| P1 | 43:o7 | "… und ihm tut der Hals weh" (Tobi'nin cümlesinin tam dönüşümü) tanınmıyordu | 5 biçim eklendi | maddenin hedeflediği dönüşüm reddediliyordu |
| P2 | 44:o8, 45:o3, 46:o3–o4, 47:o6, 47:o8, 49:o5 | "Kann ich hier Wasser trinken?", "Sie müssen dreimal …", "Er ist Hausmeister und er kommt …", "Er wohnt auch in der Brunnengasse sieben." (öğrenci de orada oturuyor), "Und wie gefällt dir die Küche?", "nicht so gut" tanınmıyordu | eklendi | doğal varyantlar |
| P2 | 43 n4b, 44 n1b, 45 n5f, 47 n3b/n3d/n3f, 48 n3a/n3d/n3e/n3f, 49 n2c/n2e/n2f | kısa ya da başka sözlü doğru cevaplar tanınmıyordu | eklendi | |
| P2 | 43 n4a/n4d/n4e/n4f, 44 n1b/n1d, 45 n5a/n5e geri bildirim | "Olumsuzu keine Tabletten ile kurdun", "Geçmişi ich war ile söyledin" gibi metinler, aynı seçenekteki karşıt cevaba ("Ja, ich nehme …", "Nein, ich bin neu hier") da gösteriliyordu | kurala dönüştürüldü ("İsimle olumsuz **keine** olur: **keine Tabletten**." vb.) | yanlış övgü |
| P2 | 48 n4 | n3f "Ja, ich kann gut kochen." → "Aber ich habe nichts zu essen." | "Ich habe nichts zu essen." / "Evde yiyecek hiçbir şeyim yok." | yeni sıra araya girince "Aber" anlamsızlaştı |

## Kontrol edilenler (bulgu yok)
- Almanca doğru ve A1: "mir ist schwindelig", "Ich habe Durst", "Ihre Augen tun weh", "Sie stehen dir gut", "ohne dich", "trink lieber Tee", "seine Adresse". Yanlış seçenekler gerçekten yanlış ve Türkçe konuşanın tipik hatası (ich bin Durst, nicht Tabletten, heute ich kann, gefällt mich).
- Öğretilmeden istenen 0 (hafta kapısı). Karakterler WORLD ile tutarlı (Weber hekim, Huber sekreter, Ioana du, Tobi iş arkadaşı, Derya ekip). Sabit ad, kurs/kitap adı yok; 46:k1 `ornek_tr` sözlü notlu; 46:k2'de öğretilmeyen "harf harf hecele" görevden çıkarılmış (doğru).
- Gün süresi: planlanan gün 61,7–78,9 dk (değişmedi; prova/okuma sabit 7 dk; `gun_dk` 85–105'in altında). Gerçek ek süre gün başına ≈ 6 sıra × ~30 sn + 6 hazırlık cümlesi × ~8 sn ≈ 4 dk; provanın gerçek süresi 8–9 dk'ya çıkıyor (planda 7).

## Kalan şüpheler
- Kişi dönüşümü yapılmamış kopya ("Ich habe seit gestern Fieber …", "Ich wohne jetzt beim Bahnhof", "Ich darf …", "Meine Adresse ist …") okuma sorularında **yanlış değil, denetlenemedi** çıkıyor; öğrenci "Benimki de doğru" ile geçebilir. Şemada reddedilen cevap listesi yok (baş geliştiriciye: `guided_response` için yanlış-biçim listesi ya da "verilen cümleyi tekrarladın" denetimi).
- Çıplak "Ja." / "Nein." yanlış sayılıyor (önceki içerikle aynı tutum); doğal ama üretim değil.
- 45 n5c "zwölf Euro": reçeteli ilaçta yasal katkı payı 5–10 €; damla reçetesiz (yeşil reçete) olabileceği için değiştirilmedi.

**Sonuç: AÇIK** (dil hataları kapandı; yapısal P1 — altılı soru zincirleri, yapay tekrar, tutarlılık — yazara/PM'e). Hata oranı: 48 maddenin 41'inde düzeltme (+ eski 48 n4); P0 0 · P1 22 madde · P2 19 madde.
