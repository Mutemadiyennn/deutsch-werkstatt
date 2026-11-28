# Dilbilimci incelemesi: İ-2b · 7. hafta (#303)
Tarih: 2026-11-28 · inceleyen: dilbilimci-ajan · taban main `1fad54f` · incelenen baş `01a774a` · düzeltme `890a43e`

**İncelenen:** 13 `serbest_konus` (43–49) + 17 okuma `guided_response` (43:o6–o8, 44:o6–o8, 45:o3–o4, 46:o3–o4, 47:o6–o8, 48:o2–o3, 49:o5–o6) = 30 madde.
**Denetim:** `content:validate` 0 hata (uyarı 337 → 338; ek uyarı aşağıda) · `hafta-kapisi-kos --hafta 7 --konusma-zorunlu` GEÇTİ, öğretilmeden istenen 0, pay %30,2.

## Düzeltilen hatalar
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 43:k1 | "telefonu Herr Lechner açıyor", `ch:lechner`, "Lechner, guten Morgen!" | "telefonu şefin Wimmer Bey açıyor", `ch:wimmer`, "Wimmer, guten Morgen!" | 43. günün metninde Tobi (Lechner) hasta ve evde. Hastalık bildirimi şefe yapılır |
| P1 | 49:k1 | "Şefin Herr Lechner'i arıyorsun", `ch:lechner` | "Şefin Wimmer Bey'i", `ch:wimmer`, "Wimmer, hallo?" | WORLD: şef Stefan Wimmer, Lechner iş arkadaşı |
| P1 | 44:k1 | "Yeni iş yerinde ilk günün. Şefin … 'Bir sorun var mı?'" + `ch:lechner` | "İş yerinde Tobi sana yeni mutfağı gösteriyor ve her şeyin tamam olup olmadığını soruyor." | rol ve konuşan çelişiyordu; 7. haftada "ilk gün" hikâyeyle çelişiyor; "Alles klar?" ≠ "Bir sorun var mı?" |
| P1 | 45:k1 ornek | "zweimal am Tag zwei Tropfen … am Montag kommen" | "dreimal am Tag zwei Tropfen … am Montag zum Arzt gehen" | günün etiketi "dreimal"; örnek cevap öğrenciye yanlış bilgiyi doğru diye gösteriyordu. "kommen" nereye belli değildi |
| P2 | 43:o6 | "Akşam … şefe haber verdiğini söyle", istem "Hallo? Hier ist Tobi." | "… şefe haber vereceğini söyle", istem "Ja, hallo?" | kabul listesi şimdiki/gelecek zaman ("Ich sage … Bescheid"); arayan sensin, "Hier ist Tobi" arayanın sözüdür. Kabule ters sıra ve Perfekt biçimi eklendi |
| P2 | 46:k2 | spor kulübü formu evli olup olmadığını soruyor | belediyede form, `ch:schneider` | medeni hâl resmî formda sorulur |
| P2 | 45:k1 | "Frau Brandl'ı" | "Brandl Hanım'ı" | durum_tr'de Almanca sözcük yok |
| P2 | kabul | 43:o7, 43:o8, 44:o7, 44:o8, 45:o3, 45:o4, 47:o6, 47:o7, 47:o8, 48:o2, 48:o3, 49:o5, 49:o6 | doğal kısa cevaplar eklendi (ör. "Seit gestern Fieber.", "Dreimal am Tag.", "Nein, eine Stunde nicht.", "Am Bahnhof.", "Kein Bier.", "Gut.") | puanlama tam eşleşme (`norm`); 5 biçimlik listeler en olası cevabı dışarıda bırakıyordu |

Ek uyarı: `m1:45:k1/ornek_de: öğretilmemiş kelime: dreimal`. Bilerek bırakıldı: sözcük günün metninde ve 45:o3'ün kabul listesinde zaten var. Örnek cevaptan sonra gösterilir; doğru bilgiyi göstermesi bir uyarıdan daha önemli.

## Kontrol edilenler (bulgu yok)
- Almanca: "Ich sage dem Chef Bescheid", "Was fehlt Ihnen?", "Mir tut der Rücken weh", "Sie passt mir nicht" doğal ve doğru. Emir biçimleri (48) doğru.
- Hazırlıksız/ipucusuz: görevlerde Almanca sözcük, tırnak ya da yer tutucu yok (düzeltmelerden sonra). Öğretilmeden istenen 0.
- Kimlik: `{name}` yalnız `ornek_de`de; kurs/kitap adı yok.

## Kalan şüpheler (P2)
- 46:k2: görevde "harf harf hecele" var ama bunu ölçen bir hedef yok. Heceleme cümle sayılmaz, değerlendirilmeden geçer.
- 44:k1 örneği "Muss ich hier warten?" mutfakta pek anlamlı değil. Hedef yine de kurulabilir; içerik yazarına öneri.

PR'lar arası ortak P1 (okuma sesli soruları) için aşağıya bakın.

## Ortak bulgu: okuma durağındaki metne bağlı sesli sorular (madde 5; #303, #304, #305)
**P1 (yapısal, düzeltilmedi; şema/ölçü kararı baş geliştiricide).**
- 29.–49. günlerde 60 yeni okuma `guided_response` sorusu var (devirde 58 deniyordu). Bunların **36'sı (%60)** için kabul listesinde, ekranda açık duran metinden **olduğu gibi okunabilecek** bir parça bulunuyor (`Okuma.tsx`: sorular sırasında metin `kisa` olarak görünür; `prompt_de` de ekrana yazılır). Örnekler: 31:o6–o10 (beşi de), 32:o6–o7, 33:o5/o6/o8, 34:o6–o7, 35:o5–o7, 36:o5–o7, 37:o6–o7, 41:o5–o6, 46:o3–o4, 47:o6–o8. En kısa kabul biçimi çoğunda 1–3 sözcük: "Am Rathaus.", "Im Büro.", "Hausmeister.", "Draußen."
- Bu sorular anlama sorusunun sesli hâlidir, kendi cümlesini kurma değildir. Gerçek üretim isteyenler azınlıkta: kişi değiştirme (43:o7 "Er hat seit gestern Fieber", 45:o3 "Sie sollen …"), emir (48:o2), kişisel cevap (32:o8, 33:o7, 47:o6, 49:o6), kural aktarma (44:o6–o8, 45:o4, 38:o5–o6).
- Ölçüyü şişiriyorlar: `konusmaPayi.ts` okuma durağının sabit 7 dakikasını adım sayısına böler. Böylece her yeni soru **35–105 sn** "konuşma" sayılıyor (48. günde 2 soru × 105 sn), oysa 2–3 sözcüklük bir cevap 10–15 sn sürer. Durağın süresi değişmiyor; yazma görevinin payı küçülüyor. Yazarın kendi notu da bunu söylüyor: "süreyi uzatmadan payı yükseltiyor".
- Öneri (karar baş geliştiricinin): (a) okuma `guided_response`ı `adim_sn.soyle` (25 sn) ile sayılsın, durağın kalanı okuma/yazma olsun; ya da (b) sesli soru sırasında metin gizlensin ve kabul listesinde en az bir kişi/biçim dönüşümü istensin (ör. "Wo ist der Schichtplan?" → "Der ist im Büro" değil, "Er hängt im Büro"). Bu iki öneriden biri olmadan haftaların %30 eşiğini geçmesi gerçek konuşma süresini göstermiyor. Haftalar kapının yalnızca çok az üstünde (5: %30,2, 6: %30,4, 7: %30,2), bu yüzden okuma kalemi doğru sayılınca eşiğin altına düşeceklerdir.
- Provalara eklenen 12 öğrenci sırası (29–33) **gerçek üretimdir**: seçenekler ekranda görünmüyor, "Ne diyeyim?" yalnız Türkçe ipucu veriyor, cevap dinlenen hazırlık cümlelerinden hatırlanıyor; yanlış seçenekler tipik Türk hatalarını (V2: "Am Freitag ich arbeite", "Ich gern esse", "am sechs Uhr") yakalıyor. Bunlar sayımda adil (sıra başına 25 sn).

**Sonuç: AÇIK.** Dil hataları kapandı. Ortak P1 (okuma sorularının konuşma sayımı) baş geliştiricinin kararını bekliyor. Hata oranı 20/30 madde (P0 0, P1 4, P2 16).
