# Dilbilimci incelemesi: İ-2b · P1-4 kartları (#306)
Tarih: 2026-11-28 · inceleyen: dilbilimci-ajan · taban main `1fad54f` · incelenen baş `2fc411d` · düzeltme `f987d00`

**İncelenen:** 5 kart (Kino 32, Bank 34, Reise 36, Flughafen 38, Licht 48), 10 görev cümlesi ve 5 halka kalıbı = 15 madde. `a1-kesin`/`a2-kesin`/`omurga` sayı değişiklikleri dil içeriği değil; tutarlılık denetimi inceleme ajanının işi.
**Denetim:** `content:validate` 0 hata (337 uyarı). Beş dal birlikte `git merge-tree` ile çakışmasız birleşiyor (5–8. hafta düzeltmeleri dahil).

## Düzeltilen hata
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P2 | 38 h1 Flughafen görev cümlesi | kabul: "Ich bin zum Flughafen gefahren." | "Zum Flughafen bin ich mit dem Bus gefahren." | Türkçe istem "otobüsle" diyor; bilgi düşüren biçim doğru sayılmamalı |

## Bağlam (madde 7)
- **Kino** 32 h2 "Molada sohbet": doğal. "ins Kino gehen – im Kino" kalıbı yön/yer ayrımını doğru veriyor.
- **Bank** 34 h1 yol tarifi (Kreuzung, Ampel, nah): çok doğal. "zur Bank – bei der Bank" doğru.
- **Reise** 36 parti/ziyaret halkası: "Wie war die Reise? – Gute Reise!" gündelik ve doğru.
- **Flughafen** 38 h1 "Hafta sonu aile yanında": aileyi havaalanından almak doğal; Perfekt "bin … gefahren" günün dersine uyuyor.
- **Licht** 48 h1 "Tobi hasta: öğüt ve yardım": cümleler doğru ("Hier ist kein Licht.", "Das Licht ist kaputt.") ama halkanın konusuna bağlanmıyor. Kalıp satırı öğüt ve *ohne* kalıplarının arasında yalnız kalıyor. **P2 öneri:** halkadaki *ohne* kalıbına bağlanırsa daha iyi oturur: "Ohne Licht kann ich nicht lesen." ("Ohne Messer kann ich nicht kochen." ile aynı yapı). Emir halkasıyla bağlantı isteniyorsa "Mach das Licht aus und schlaf!" (ausmachen öğretilmediyse olmaz). Düzeltilmedi: kart yerleşimi yazarın kararı.

## Kontrol edilenler (bulgu yok)
- Artikel ve hâl: ins Kino / im Kino, zur Bank, zum Flughafen / am Flughafen, die Reise, das Licht doğru. Türkçe karşılıklar doğru ve sade.
- Kimlik: sabit ad ya da kurs/kitap adı yok.

**Sonuç: KAPANDI** (Licht bağlamı öneri, engel değil) · hata oranı 1/15 madde (P0 0, P1 0, P2 1).
