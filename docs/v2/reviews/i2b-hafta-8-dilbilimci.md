# Dilbilimci incelemesi: İ-2b · 8. hafta (#299)
Tarih: 2026-11-28 · inceleyen: dilbilimci-ajan · taban main `1fad54f` · incelenen baş `d20a902` · düzeltme `46cf748`

**İncelenen:** 8 `serbest_konus` maddesi (50:k1–k2, 51:k1–k2, 52:k2, 53:k2, 54:k1–k2). Yalnız eklenen içerik incelendi.
**Denetim:** `content:validate` 0 hata (337 uyarı, değişmedi) · `hafta-kapisi-kos --hafta 8 --konusma-zorunlu` GEÇTİ, öğretilmeden istenen 0, pay %32,6.

## Düzeltilen hatalar (önce → sonra, gerekçe)
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 51:k2 | `konusan: ch:wimmer` (pazarcı) | alan kaldırıldı | Wimmer öğrencinin şefi (WORLD); pazarda elma satmaz |
| P1 | 54:k1 | `konusan: ch:weber` (eczacı) | alan kaldırıldı | Dr. Weber aile hekimi; eczanede konuşan o olamaz |
| P2 | 54:k2 | konuşan yok; "Muayenehaneyi arıyorsun" | `ch:huber`; "Dr. Weber'in muayenehanesini arıyorsun" | H4: telefonu sekreter Sabine Huber açar |
| P2 | 52:k2 | "Spor salonunda bir arkadaşın" | "Spor salonunda Basti", `ch:kraus` | kalıcı karakter; du hitabı uyuyor |
| P2 | 50:k1 | "Komşun Frau Brandl'ı" | "Komşun Brandl Hanım'ı" | durum_tr'ye Almanca sözcük yazılmaz (FORMAT); hitap ipucu da olur |
| P2 | 54:k1 | "Kendin için eczanedesin. … iyi değilsin." | "Eczanedesin. … kendini iyi hissetmiyorsun." | doğal Türkçe |
| P2 | 50:k2 h2/h3 | yalnız "Noch einmal, bitte" / "Langsam, bitte" | + "Noch mal, bitte.", "Können Sie das noch einmal sagen?", "Langsamer, bitte.", "Bitte langsamer.", "Können Sie bitte langsamer sprechen?" | en doğal cevaplar (komparatif *langsamer*) reddediliyordu |

## Kontrol edilenler (bulgu yok)
- Almanca: çekim, artikel, söz dizimi doğru; "Was macht das?", "Geht Freitag um halb fünf?", "Mir geht es nicht gut" gündelik ve doğal.
- Hazırlıksız/ipucusuz: görev ve durum Türkçe, tırnak ya da yer tutucu yok; her hedefin en az bir kalıbı K(t) ile kurulabiliyor (kapı 0).
- Kimlik: ad yalnız `{name}` ile `ornek_de`de; kurs ya da kitap adı yok.

## Kalan şüpheler (P2, engel değil)
- 50:k1 "Brandl, hallo?": 79 yaşındaki Bavyeralı komşu için "Brandl?" ya da "Ja, Brandl?" daha olası. Yanlış değil.
- 52:k2 ve 40:k1 (6. hafta) aynı hedef setini kullanıyor ("Hast du ___ Zeit?"). Bağlam farklı olduğu için döngü sayılmaz.

**Sonuç: KAPANDI** · hata oranı 7/8 madde (P0 0, P1 2, P2 5).
