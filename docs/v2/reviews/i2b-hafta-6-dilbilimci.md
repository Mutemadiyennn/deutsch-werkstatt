# Dilbilimci incelemesi: İ-2b · 6. hafta (#304)
Tarih: 2026-11-28 · inceleyen: dilbilimci-ajan · taban main `1fad54f` · incelenen baş `385931a` · düzeltme `9ad0807`

**İncelenen:** 14 `serbest_konus` (36–42) + 17 okuma `guided_response` (36:o5–o7, 37:o5–o7, 38:o5–o7, 39:o5–o6, 40:o6–o7, 41:o5–o6, 42:o5–o6) = 31 madde.
**Denetim:** `content:validate` 0 hata (337 uyarı, değişmedi) · `hafta-kapisi-kos --hafta 6 --konusma-zorunlu` GEÇTİ, öğretilmeden istenen 0, pay %30,4.

## Girinti farkı (madde 8)
Yalnız görünüm. Ayrıştırılmış JSON'da eski ile yeni karşılaştırıldı: yedi dosyada da hiçbir alan silinmemiş ya da değişmemiş, yalnız `sorular[]` sonuna ve `serbest_konus` eklenmiş. `git diff -w` ile düz fark arasındaki 7 satır, eski 1 boşluklu kapanış parantezleridir.

## Düzeltilen hatalar
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 39:k2 h1 (yuva hobi) | "Mein Hobby ist ___.", "Meine Hobbys sind ___.", "In der Freizeit mag ich ___." | + "Ich ___ gern.", "In der Freizeit ___ ich gern." | "Was machst du gern?" sorusuna en doğal cevap "Ich spiele gern Fußball." / "Ich lese gern." hiçbir kalıba uymuyordu (haksız ret). "mag ich lesen" de doğal değil |
| P2 | 40:k1 | "birlikte yürüyüşe çıkmak istiyor" | "birlikte şehre gitmek istiyor" | soru "Gehen wir heute in die Stadt?" |
| P2 | 42:k1 | "Herr Wimmer" | "şefin Wimmer Bey" | durum_tr'de Almanca sözcük yok |
| P2 | 42:k2 | "Kuaför …", konuşan yok | "Kuaförde Luka …", `ch:petrovic` | kalıcı karakter (H4) |
| P2 | kabul | 36:o5, 37:o5, 38:o5, 39:o5, 39:o6, 42:o5, 42:o6 | ör. "Die Party war super.", "Einen schwarzen Pullover.", "Nein, am Samstag nicht.", "Ja, jetzt wieder.", "Sie war beim Friseur." | tam eşleşme puanlaması; doğal cevaplar eksikti |

## Kontrol edilenler (bulgu yok)
- Almanca: Perfekt + yardımcı fiil seçimi (bin gefahren / gegangen / nach Hause gekommen; habe gekauft / ferngesehen / bezahlt) doğru. "Ich hatte kein Wasser", "Die Heizung war kaputt" doğru. "steigen Sie am Rathaus in den Bus um" doğru.
- Hazırlıksız/ipucusuz ve öğretilmeden isteme: kapı 0. Kimlik yuvaları doğru. Kurs/kitap adı yok ("kurs" genel bir yer olarak geçiyor, WORLD'de Ioana "kurstan arkadaşın").

## Kalan şüpheler (P2)
- 41:k1: Derya'nın uydurma bir sesli mesajı ("bugün doktorda") var. Oysa günün metni Derya'nın Tobi hakkındaki mesajı. Aynı gün iki "Derya mesajı" karışıklık yaratır; Derya'nın hastalığı hikâyede de yok. Öneri: durumu Tobi'ye bağlamak ya da başka bir iş arkadaşı.
- Döngüsüzlük: 5.–8. haftada "hafta sonun nasıldı" altı kez geliyor (36:k2, 39:k1, 41:k2, 42:k1, 53:k2, 38:k1/38:k2'ye yakın). "Kursta öğretmen soruyor" beş kez (30:k2, 35:k1, 36:k1, 38:k1, 41:k2). Karakterler değişiyor ama kalıplar aynı. Bir sonraki turda çeşitlendirilmesi önerilir.

## Ortak bulgu: okuma durağındaki metne bağlı sesli sorular (madde 5; #303, #304, #305)
**P1 (yapısal, düzeltilmedi; şema/ölçü kararı baş geliştiricide).**
- 29.–49. günlerde 60 yeni okuma `guided_response` sorusu var (devirde 58 deniyordu). Bunların **36'sı (%60)** için kabul listesinde, ekranda açık duran metinden **olduğu gibi okunabilecek** bir parça bulunuyor (`Okuma.tsx`: sorular sırasında metin `kisa` olarak görünür; `prompt_de` de ekrana yazılır). Örnekler: 31:o6–o10 (beşi de), 32:o6–o7, 33:o5/o6/o8, 34:o6–o7, 35:o5–o7, 36:o5–o7, 37:o6–o7, 41:o5–o6, 46:o3–o4, 47:o6–o8. En kısa kabul biçimi çoğunda 1–3 sözcük: "Am Rathaus.", "Im Büro.", "Hausmeister.", "Draußen."
- Bu sorular anlama sorusunun sesli hâlidir, kendi cümlesini kurma değildir. Gerçek üretim isteyenler azınlıkta: kişi değiştirme (43:o7 "Er hat seit gestern Fieber", 45:o3 "Sie sollen …"), emir (48:o2), kişisel cevap (32:o8, 33:o7, 47:o6, 49:o6), kural aktarma (44:o6–o8, 45:o4, 38:o5–o6).
- Ölçüyü şişiriyorlar: `konusmaPayi.ts` okuma durağının sabit 7 dakikasını adım sayısına böler. Böylece her yeni soru **35–105 sn** "konuşma" sayılıyor (48. günde 2 soru × 105 sn), oysa 2–3 sözcüklük bir cevap 10–15 sn sürer. Durağın süresi değişmiyor; yazma görevinin payı küçülüyor. Yazarın kendi notu da bunu söylüyor: "süreyi uzatmadan payı yükseltiyor".
- Öneri (karar baş geliştiricinin): (a) okuma `guided_response`ı `adim_sn.soyle` (25 sn) ile sayılsın, durağın kalanı okuma/yazma olsun; ya da (b) sesli soru sırasında metin gizlensin ve kabul listesinde en az bir kişi/biçim dönüşümü istensin (ör. "Wo ist der Schichtplan?" → "Der ist im Büro" değil, "Er hängt im Büro"). Bu iki öneriden biri olmadan haftaların %30 eşiğini geçmesi gerçek konuşma süresini göstermiyor. Haftalar kapının yalnızca çok az üstünde (5: %30,2, 6: %30,4, 7: %30,2), bu yüzden okuma kalemi doğru sayılınca eşiğin altına düşeceklerdir.
- Provalara eklenen 12 öğrenci sırası (29–33) **gerçek üretimdir**: seçenekler ekranda görünmüyor, "Ne diyeyim?" yalnız Türkçe ipucu veriyor, cevap dinlenen hazırlık cümlelerinden hatırlanıyor; yanlış seçenekler tipik Türk hatalarını (V2: "Am Freitag ich arbeite", "Ich gern esse", "am sechs Uhr") yakalıyor. Bunlar sayımda adil (sıra başına 25 sn).

**Sonuç: AÇIK.** Dil hataları kapandı. Ortak P1 (okuma sorularının konuşma sayımı) baş geliştiricinin kararını bekliyor. Hata oranı 11/31 madde (P0 0, P1 1, P2 10).
