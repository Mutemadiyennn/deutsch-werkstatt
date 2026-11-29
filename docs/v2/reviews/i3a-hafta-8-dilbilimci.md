# Dilbilimci incelemesi: İ-3a · 8. hafta (#318)
Tarih: 2026-11-29 · inceleyen: dilbilimci-ajan · taban main `6c51283` · incelenen baş `daa2a49`
Yalnız eklenen/değişen içerik incelendi: 1 okuma sesli sorusu (54:o5), 6 yeni prova sırası (50 n4c, 51 n4a–n4b, 52 n3a, 53 n4a, 54 n5a), 1 serbest konuşma (53:k2 yeni bağlam), 2 `ornek_tr` sözlü notu.

## Gerçek üretim mi? (madde madde)
Prova ekranında karşı tarafın sözü balonda yazılı görünür; uygun seçeneklerin Almancası hazırlıkta dinletilir (konuşmada görünmez, "Ne diyeyim?" yalnız Türkçesini gösterir).

| madde | karar | neden |
|---|---|---|
| 54:o5 | gerçek üretim | notta "drei Tage zu Hause bleiben" yazıyor; öğrenci kişiyi değiştirip "Sie sollen …" kuruyor (görev başlangıcı veriyor; zayıf ama dönüşüm) |
| 50 n4c | gerçek üretim | dört buçuktan on dakika çıkarıp saati kendisi söylüyor |
| 51 n4a | gerçek üretim | bilgi yalnız Türkçe durumda; saati Almanca kuruyor |
| 51 n4b | gerçek üretim | aynı: kiminle gittiğini Almanca söylüyor |
| 52 n3a | **okunarak geçilen** | soru "Mit dem Bus?" diye bitiyor; "Ja, mit dem Bus." balondan okunur. "Nein, ich gehe zu Fuß." seçeneği var ama en kısa yol okumak |
| 53 n4a | gerçek üretim | kendi tercihini söylüyor (sütlü/sütsüz), olumsuzluk |
| 54 n5a | gerçek üretim | "mein" → "ihr" dönüşümü, başkası hakkında konuşma |

**Sayım:** gerçek üretim 6 · okunarak geçilen 1 · belirsiz 0 (7 madde).
Yapay tekrar yok: altı sıra altı farklı sahnede, konuşmanın doğal devamı.

## Düzeltilen hatalar (önce → sonra, gerekçe)
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 51 n4a | "Um zehn." / "Um zehn Uhr." tanınmıyordu | kabul listesine eklendi | en doğal kısa cevap haksız reddediliyordu (`eslestir` → unchecked) |
| P1 | 53 n4a | "Ich trinke keine Milch." **yanlış** sayılıyordu; "Ohne Milch.", "Schwarz, bitte." tanınmıyordu | uygun seçeneğe eklendi | yanlış seçeneğin geri bildirimi tam da "Ich trinke keine Milch." öneriyor; önerilen cümle reddediliyordu |
| P1 | 54 n5a | "Nicht so gut." / "Es geht ihr nicht gut." tanınmıyordu | eklendi | anlamı doğru, doğal cevap |
| P2 | 50 n4c | Huber: "… Um wie viel Uhr sind Sie dann da?" | "Und bitte kommen Sie zehn Minuten früher." → öğrenci: "Also um zwanzig nach vier. Gut." (+13 kabul) | sekreter hastaya hesap sorusu sormaz (gerçeklik testi); öğrencinin saati tekrar ederek onaylaması hem doğal hem aynı hesabı istiyor |
| P2 | 50 n4c | "Zwanzig nach vier." tanınmıyordu | eklendi | kısa onay |
| P2 | 54 n5a/n9 | "Gern. Und wie geht es …?" (öğrenci "Nein, danke" deyince de) · son: "Bitte. Und gute Besserung …" (öğrenci "Bacağı ağrıyor" deyince) | "Gut. Und wie geht es …?" · "Oh. Gute Besserung für Frau Brandl!" (tr "Ah. Brandl Hanım'a geçmiş olsun!") | yeni sıra eklenince eski "Bitte" boşa düştü; Türkçe çeviride Almanca hitap da kaldırıldı |
| P2 | 54:o5 | "zuhause" yazımı tanınmıyordu | "Sie sollen drei Tage zuhause bleiben." (+ "Ja, …") eklendi | iki yazım da doğru |

## Kontrol edilenler (bulgu yok)
- Almanca: "mit wem fahren Sie", "Ihr Bein tut weh", "Sie sollen drei Tage zu Hause bleiben" doğru ve A1; söz dizimi geri bildirimleri (Um zehn Uhr **fährt** …) doğru.
- Yanlış seçenekler yanlış kalıyor: "Mit Tobi ich fahre.", "mit der Bus", "Mein Bein tut weh", "Sie sollen zehn Tage …" (`degerlendir`/`eslestir`/`drillVerdict` ile sınandı).
- Karakter: Huber sekreter, Stadler fırıncı, Basti (kraus) spor salonu, Ioana (popescu) kurstan arkadaş, du hitabı; Tobi iş arkadaşı ("meinem Kollegen Tobi" tutarlı).
- 53:k2 yeni bağlam (Ioana'yı geri arama) "hafta sonun nasıldı" tekrarını kırıyor; örnek cevap üç hedefi karşılıyor.
- `ornek_tr` "…" + "(Kendi bilgilerini söyle.)" FORMAT'a uygun. Sabit ad, kurs/kitap adı yok.
- Hafta kapısı: öğretilmeden istenen 0; pay (main ölçüsüyle) %32,6 → %34,1.
- Gün süresi: planlayıcı süresi değişmedi (prova/okuma sabit 7 dk); gerçek ek süre ≈ 6 sıra × 25 sn ≈ 2,5 dk/hafta.

## Kalan şüpheler (engel değil)
- 52 n3a okunarak geçiliyor (yukarıda). Öneri: soruyu "Und wie kommst du?" yap, "Mit dem Bus?" kısmını at.
- 53:k2 "Ich habe einen Film gesehen." h2'yi karşılamıyor (kalıplarda yalnız gemacht/gekocht/gefahren/gegangen); bu bir sınav değil, öğrenciye "bunu da söyleyebilirsin" çıkar.
- 54:o5 "Ich soll drei Tage …" (kişi dönüşümü yapılmamış) yanlış değil "denetlenemedi" çıkıyor; öğrenci beyanla geçebilir.
- 51 n4a–n4b cevapları hazırlıkta birebir dinletiliyor; üretim "dinleyip hatırla" düzeyinde.

**Sonuç: KAPANDI** · hata oranı 7/8 madde (P0 0, P1 3, P2 4).
