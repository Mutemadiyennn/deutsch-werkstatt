# İ-2 · 4. hafta `serbest_konus` (gün 22–28): dilbilimci incelemesi

- PR #302 · dal `ic-a1/paket-3-serbest-konus-h4` · incelenen baş commit `ae59783f` · taban main `1fad54f`
- İnceleyen: dilbilimci-ajan · tarih: 2026-11-28
- Yalnız fark incelendi (gün 22–28, her güne 2 madde).
- Ölçüt: Almanca doğruluk ve doğallık (A1), Türkçe görev metni (OD-9, ipucusuz), öğretilmeden isteme (K(t)), kalıp listeleri, profil yuvaları, WORLD. Ek olarak cihazdaki değerlendirici (`web/src/core/serbestKonus.ts`, `degerlendir`) ile sınama yapıldı. Her `ornek_de` örnek profil değerleriyle çözüldü ve tek parça olarak verildi, iki biçimde: noktalamalı ve ses tanıma gibi noktalamasız küçük harf.

## İncelenen madde: 14
m1:22:k1–k2 … m1:28:k1–k2 (36 hedef)

## Öğretilmeden isteme
- `content:validate`: serbest_konus için uyarı yok. Hafta kapısı (`--hafta 4`): öğretilmeden istenen 0, düzeltmeden sonra da 0.
- Görev ve durum metinlerinde Almanca yok. **P0 yok.**

## Bulgular ve düzeltmeler

| no | düzey | madde | sorun | düzeltme |
|---|---|---|---|---|
| 1 | **P1** | m1:23:k2/h1 | Örnek cevap tek nefeste söylendiğinde kendi değerlendiricisinden geçmiyordu ("Freut mich! Ich heiße Ali. Ich bin Koch. Und was arbeiten Sie?" → ad hedefi h2 eksik). Sebep "Freut mich, ___!" kalıbı: yuvası 1–4 sözcük olduğu için "Ich heiße Ali" kısmını yutuyor. Sabit sözcük sayısı "Ich heiße ___" ile aynı, yayılımı daha uzun olduğu için o kazanıyor. | "Freut mich, ___!" → "Freut mich sehr!" (sınandı: örnek artık noktalamalı da noktalamasız da 4/4) |
| 2 | P2 | m1:23:k2/h3 | "Meine Arbeit ist ___." ("Meine Arbeit ist Koch.") yanlış Almanca, ama kabul kalıbı olarak duruyordu. | → "Ich bin ___ von Beruf." |
| 3 | P2 | m1:23:k1/h1 | Hobi için en doğal cevap "Ich lese gern." / "Ich spiele gern Fußball." reddediliyordu. | + "Ich ___ gern." |
| 4 | P2 | m1:25:k1 gorev_tr, h2.tr | "hangisini aldığını söyle" yanlış zaman; burada seçim yapılıyor. | → "hangisini alacağını söyle" |
| 5 | P2 | m1:27:k1/h1 | Yalnız "neben dem ___" vardı. "neben der Post / der Bank" gibi dişil yerler reddediliyordu. | + "Die Apotheke ist neben der ___." |
| 6 | P2 | m1:28:k1/h1 | Yalnız "erste" ve "zweite" kat vardı. "Im dritten Stock." reddediliyordu. | + "Im ___ Stock." |

Düzeltmelerden sonra `npm run content:validate` 0 hata, uyarılar değişmedi. Değerlendirici sınamasında 14 örneğin 14'ü iki biçimde de bütün hedefleri karşılıyor.

## Açık (P1, yazarın kararı gerekiyor)
- **P1 · m1:23:k2, ad ve meslek çakışması:** Planlayıcı yüzünden meslek hedefi "Ich bin ___." ile kuruldu. Bu yüzden kendini tanıtırken çok doğal olan "Ich bin Ali. Ich bin Koch." cevabında iki "Ich bin" de meslek hedefine gidiyor ve ad hedefi eksik kalıyor. Değerlendiricide sınandı: `h2:false`. "Ich heiße …" ya da "Mein Name ist …" diyen öğrenci geçiyor. Ad hedefine "Ich bin ___." eklemek çözüm değil, çünkü iki hedef aynı yeri eşit ağırlıkla tutar. Önerilerim:
  - (a) Planlayıcı "arbeite als" biçimini bilince meslek hedefini "Ich arbeite als ___." ve "Ich bin ___ von Beruf." ile kurmak, "Ich bin ___."ı çıkarmak.
  - (b) Görevde adı "adını söyle" yerine ayrı bir cümle olarak istemek değil de, ad hedefini görevden çıkarmak (komşu zaten adını sormadı).

  Bu karar yapısal olduğu için düzeltmedim.

## 23. gün: planlayıcı yüzünden değişen kalıplar
- Meslek için "Ich bin {meslek}." Almancada doğal ve FORMAT'taki değer biçimine uyuyor. Sorun dilde değil, ad hedefiyle çakışmasında (yukarıda).
- Hobi tarafında "Mein Hobby ist {hobi}." doğal. "Am Wochenende habe ich Freizeit." doğru, biraz kitabi. Gündelik konuşmada "Am Wochenende habe ich Zeit." denir.

## Kalan şüpheler (engel değil)
- **P2 · m1:26:k1/h1 "Hier sind die Nebenkosten am billigsten.":** Kurallı biçim "am niedrigsten" (Kosten "billig" olmaz). 26. günün kendi içeriği de "Nebenkosten … billiger / am billigsten" kullanıyor. Konuşmada yaygın olduğu için bırakıldı. Günün içeriğiyle birlikte ayrıca bakılmalı.
- **P2 · m1:24:k1/h1 "Wir haben eine Störung.":** Günde Hausmeister ağzından öğretiliyor ("Wir haben eine Störung im Haus"). Mutfakta bozuk bir şey için kiracının ağzında biraz resmî duruyor, ama yanlış değil. "Der Vermieter ist sehr langsam." da "vakti yok" hedefini zayıf karşılıyor.
- **P2 · m1:28:k1 gerçeklik:** Frau Brandl aynı binada alt katta oturuyor. "Wo wohnen Sie jetzt genau?" diye sorması ve öğrencinin ona "Wo wohnen Sie?" diye karşılık vermesi biraz yapay. Kat sorusu olarak bakılırsa kabul edilebilir.
- **P2 · m1:25:k1, WORLD:** Frau Stadler fırıncı. Burada pazarda elma satıyor. 25. günün kendi içeriği de onu pazarda (pl:marktplatz) gösterdiği için tutarlı.
- **Araç notu (P1, baş geliştiriciye):** Değerlendiricide yuvalı kalıplar ("X, ___!") 1–4 sözcüklük yuvayla sonraki cümleyi yutabiliyor. Noktalama da sınır sayılmıyor. Bu farkta iki örnekte gerçekten oldu (23. gün k2, 11. gün k2) ve ikisi de içerikte giderildi. Kalıcı çözüm araçta: yuva cümle sınırını ya da başka bir hedefin sabit başlangıcını geçmemeli.

## Doğru bulunanlar
- Hitap: Ioana, Tobi ve Derya ile "du"; Pichler, Stadler, yeni komşu ve market çalışanı ile "Sie". Tutarlı.
- Profil yuvaları (`{hobi}`, `{name}`, `{meslek}`) yalnız `ornek_de`'de. Sabit ad yok, kurs ya da kitap adı yok.
- Almanca doğru: "Danke für die Einladung!", "Ich muss leider absagen.", "Vergiss den Ausweis nicht!", "Die Apotheke ist neben dem Supermarkt.", "Welche sind billiger?", "Wann machen Sie zu?"

## Sonuç: AÇIK
7 hata / 14 madde (P0 0, P1 2, P2 5). 6'sı düzeltildi. 1 P1 (23. gün ad ve meslek çakışması) yazarın kararını bekliyor.
