# Dilbilimci incelemesi: İ-2b · 5. hafta (#305)
Tarih: 2026-11-28 · inceleyen: dilbilimci-ajan · taban main `1fad54f` · incelenen baş `5f997ee` · düzeltme `d679298`

**İncelenen:** 14 `serbest_konus` (29–35) + 26 okuma `guided_response` (29:o6–o9, 30:o8–o11, 31:o6–o10, 32:o6–o8, 33:o5–o8, 34:o5–o7, 35:o5–o7) + 12 yeni prova düğümü (29 n3a/n3b, 30 n4a–n4c, 31 n4a–n4c, 32 n2a/n2b, 33 n2a/n2b) = 52 madde.
**Denetim:** `content:validate` 0 hata (337 uyarı, değişmedi) · `hafta-kapisi-kos --hafta 5 --konusma-zorunlu` GEÇTİ, öğretilmeden istenen 0, pay %30,2. Prova dalları: yeni düğümler eski akışa doğru bağlanıyor (n3a→n3b→n4 vb.); eski düğümlerin içeriği değişmemiş, yalnız `sonraki` yönlendirilmiş.

## Düzeltilen hatalar
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 32:k2 h1 (yuva hobi) | "Ich ___ gern." yok | + "Ich ___ gern.", "In der Freizeit ___ ich gern." | "Was machst du gern in der Freizeit?" sorusuna en doğal cevap reddediliyordu |
| P2 | 30:k2, 35:k2 görev ve hedefler | "ne yaptığını söyle" | "ne yapacağını söyle" | plan soruluyor ("Was machen Sie am Wochenende?", "Was machst du am Sonntag?"). Türkçe görev Perfekt'e yönlendiriyordu |
| P2 | 30:k1 görev | "Hangi gün çalıştığını, hangi gün işin ya da randevun olduğunu söyle. Bir gün daha söyle." | "Hangi günler çalışabileceğini ve hangi gün randevun olduğunu ya da vaktin olmadığını söyle. En az üç gün söyle." | "çalıştığını / işin olduğunu" çelişkili ve belirsizdi |
| P2 | 29:k1 h2 | "Die Arbeit ist um ___." | "Die Arbeit fängt um ___ an.", "Ich fange um ___ an.", "Ich arbeite ab ___." | "Die Arbeit ist um sechs" doğal Almanca değil (bitiş de sanılır) |
| P2 | 29:k1 durum | "İlk iş gününde …" | "Molada yeni bir iş arkadaşın …" | 5. haftada ilk iş günü hikâyeyle çelişiyor (WORLD 1. hafta) |
| P2 | kabul | 29:o6–o9, 30:o8, 31 prova n4c, 34:o5, 35:o5 | ör. "Er ist beim Arzt.", "Ja, vielleicht.", "Zum Arzt.", "Sie hat am Dienstag einen Termin.", "Um sechs.", "Nein, das ist nicht weit." | tam eşleşme puanlaması; en doğal cevaplar eksikti |

## Kontrol edilenler (bulgu yok)
- Prova yanlış seçenekleri Türkçe konuşana özgü ve doğru açıklanmış: "Am Freitag ich arbeite" (V2), "Ich gern esse Kuchen", "Am sechs Uhr" (um/am), "Ich bin in einer Firma von Beruf". Geri bildirim Türkçesi sade.
- Almanca: ayrılabilen fiiller (stehe … auf, fängt … an, kaufe … ein), "mit dem Bus/Fahrrad", "Ab Montag arbeitet eine Technikerin bei uns" doğru.
- Kimlik: `{meslek}`, `{hobi}`, `{name}` yalnız örnekte ve prova kabul biçimlerinde; kurs/kitap adı yok.

## Kalan şüpheler (P2)
- 31:o9 ve 31:o10 "Am Mittwoch." / "Am Montag." biçimini de kabul ediyor; metinde *ab* var ve günün `why_tr`'si *ab*'ı öğretiyor. Konuşmada kabul edilebilir, ama "ab" dersinin pekişmesi için ayrılabilir.
- 30:k2 örneği "Am Samstag arbeite ich bis zwölf Uhr", aynı günün provasındaki "Am Samstag habe ich frei" ile çelişiyor (iki ayrı sahne; küçük).

## Ortak bulgu: okuma durağındaki metne bağlı sesli sorular (madde 5; #303, #304, #305)
**P1 (yapısal, düzeltilmedi; şema/ölçü kararı baş geliştiricide).**
- 29.–49. günlerde 60 yeni okuma `guided_response` sorusu var (devirde 58 deniyordu). Bunların **36'sı (%60)** için kabul listesinde, ekranda açık duran metinden **olduğu gibi okunabilecek** bir parça bulunuyor (`Okuma.tsx`: sorular sırasında metin `kisa` olarak görünür; `prompt_de` de ekrana yazılır). Örnekler: 31:o6–o10 (beşi de), 32:o6–o7, 33:o5/o6/o8, 34:o6–o7, 35:o5–o7, 36:o5–o7, 37:o6–o7, 41:o5–o6, 46:o3–o4, 47:o6–o8. En kısa kabul biçimi çoğunda 1–3 sözcük: "Am Rathaus.", "Im Büro.", "Hausmeister.", "Draußen."
- Bu sorular anlama sorusunun sesli hâlidir, kendi cümlesini kurma değildir. Gerçek üretim isteyenler azınlıkta: kişi değiştirme (43:o7 "Er hat seit gestern Fieber", 45:o3 "Sie sollen …"), emir (48:o2), kişisel cevap (32:o8, 33:o7, 47:o6, 49:o6), kural aktarma (44:o6–o8, 45:o4, 38:o5–o6).
- Ölçüyü şişiriyorlar: `konusmaPayi.ts` okuma durağının sabit 7 dakikasını adım sayısına böler. Böylece her yeni soru **35–105 sn** "konuşma" sayılıyor (48. günde 2 soru × 105 sn), oysa 2–3 sözcüklük bir cevap 10–15 sn sürer. Durağın süresi değişmiyor; yazma görevinin payı küçülüyor. Yazarın kendi notu da bunu söylüyor: "süreyi uzatmadan payı yükseltiyor".
- Öneri (karar baş geliştiricinin): (a) okuma `guided_response`ı `adim_sn.soyle` (25 sn) ile sayılsın, durağın kalanı okuma/yazma olsun; ya da (b) sesli soru sırasında metin gizlensin ve kabul listesinde en az bir kişi/biçim dönüşümü istensin (ör. "Wo ist der Schichtplan?" → "Der ist im Büro" değil, "Er hängt im Büro"). Bu iki öneriden biri olmadan haftaların %30 eşiğini geçmesi gerçek konuşma süresini göstermiyor. Haftalar kapının yalnızca çok az üstünde (5: %30,2, 6: %30,4, 7: %30,2), bu yüzden okuma kalemi doğru sayılınca eşiğin altına düşeceklerdir.
- Provalara eklenen 12 öğrenci sırası (29–33) **gerçek üretimdir**: seçenekler ekranda görünmüyor, "Ne diyeyim?" yalnız Türkçe ipucu veriyor, cevap dinlenen hazırlık cümlelerinden hatırlanıyor; yanlış seçenekler tipik Türk hatalarını (V2: "Am Freitag ich arbeite", "Ich gern esse", "am sechs Uhr") yakalıyor. Bunlar sayımda adil (sıra başına 25 sn).

**Sonuç: AÇIK.** Dil hataları kapandı. Ortak P1 (okuma sorularının konuşma sayımı) baş geliştiricinin kararını bekliyor. Hata oranı 13/52 madde (P0 0, P1 1, P2 12).
