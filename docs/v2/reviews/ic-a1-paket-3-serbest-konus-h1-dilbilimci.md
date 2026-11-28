# İ-2 · 1. hafta `serbest_konus` (gün 1–7): dilbilimci incelemesi

- PR #297 · dal `ic-a1/paket-3-serbest-konus-h1` · incelenen baş commit `6c33b27e` · taban main `1fad54f`
- İnceleyen: dilbilimci-ajan · tarih: 2026-11-28
- Yalnız fark incelendi: `git diff 1fad54f...ic-a1/paket-3-serbest-konus-h1` (gün 1–7, her güne 2 madde)
- Ölçüt: Almanca doğruluk ve doğallık (A1), Türkçe görev metni (OD-9, ipucusuz), öğretilmeden isteme (K(t)), kalıp listeleri (haksız ret / yanlış kabul), profil yuvaları, WORLD.

## İncelenen madde: 14
m1:01:k1, k2 · m1:02:k1, k2 · m1:03:k1, k2 · m1:04:k1, k2 · m1:05:k1, k2 · m1:06:k1, k2 · m1:07:k1, k2 (31 hedef, 103 kalıp)

## Öğretilmeden isteme
- `content:validate`: serbest_konus için uyarı yok. Hafta kapısı (`--hafta 1`): 35 serbest_konus adımının 35'i "tamam". Kapının 25 "kesin" bulgusu main'de de aynı (prova, sahne, sınav), bu farka ait değil.
- Ayrıca kalıpların sabit parçaları (`___` dışı) ifade düzeyinde o güne kadarki gün dosyaları ve temel derslerde arandı. Her hedefin en az bir kalıbı bütün ifade olarak öğretilmiş: 1. gün "___ geht nicht / Aber ___ geht / Danke und bis ___!", 7. gün "Können Sie das wiederholen? / Sprechen Sie bitte langsam!" gibi.
- Görev ve durum metinlerinde Almanca sözcük, tırnak ya da yer tutucu yok (yalnız kişi adları).
- **P0 yok.**

## Bulgular ve düzeltmeler

| no | düzey | madde | sorun | düzeltme |
|---|---|---|---|---|
| 1 | P2 | m1:01:k2 durum_tr | "Muayenehane arıyor." cümlesinde nesne yok, kimi aradığı belirsiz. | "Muayenehane arıyor." → "Muayenehane seni arıyor." |
| 2 | P2 | m1:03:k2/h2 | "Bitte, danke!" teşekkür kalıbı olarak doğal değil. | "Bitte, danke!" → "Vielen Dank!" |
| 3 | P2 | m1:04:k2 durum_tr | "tezgâhında kasadasın": pazar tezgâhında kasa olmaz. | "Frau Brandl'ın tezgâhında kasadasın." → "Frau Brandl'ın tezgâhındasın." |

Düzeltmelerden sonra `npm run content:validate` 0 hata, uyarılar değişmedi.

## Kalan şüpheler (engel değil)
- **P2 · m1:04:k2, WORLD:** WORLD'de Frau Brandl 79 yaşında, alt kattaki komşu; pazarda tezgâh sahibi değil. Ama 4. günün kendi içeriği de onu satıcı gibi kullanıyor ("Zehn Euro? Das ist zu teuer, Frau Brandl."). Bu sorun bu farktan önce de vardı. Bunu baş geliştirici ya da WORLD karar versin: Brandl tezgâhta mı yardım ediyor, yoksa satıcı başka biri mi?
- **P2 · m1:07:k2/h3, m1:03:k1:** "Sprechen Sie bitte langsam!" doğru, ama gerçek konuşmada daha çok "langsamer" denir (WORLD'deki Huber satırı da "Etwas langsamer, bitte"). "langsamer" öğretildiğinde bunu da kalıp olarak eklemek gerekir.
- **P2 · m1:05:k2/h2:** "Das passt mir." kalıbı "erken mi geç mi" görevini karşılamıyor ama kabul ediliyor. Bu doğal bir cevap ve öğrenciyi yanlışa götürmüyor, o yüzden bırakıldı.
- **P2 · m1:01:k1/h2:** "Nein, ___." çok geniş: "Nein, danke." de gün söylemiş sayılır. Bunun zararı küçük.

## Doğru bulunanlar
- Hitap tutarlı: Tobi ile "du", Huber, Brandl, Wimmer, Pichler ve Schneider ile "Sie", Ioana ile "du". 5. gündeki hitap düzeltmesi doğru.
- Profil yuvaları yalnız `ornek_de`'de (`{name}`, `{ulke}`, `{sehir}`). Bunlar her öğrenciyle çalışıyor: `aus` + ülke biçimi, `in` + şehir. `ornek_tr` içinde "…" var. Öğrenci adı sabit yazılmamış, kurs ya da kitap adı yok.
- Doktor ve telefon maddeleri öğrencinin kendi muayenehanesinde geçiyor: Praxis Dr. Weber ve Frau Huber (H4).
- Almanca çekim, artikel ve söz dizimi doğru ("Ich habe im ___ Urlaub", "Mein Termin ist morgen um Viertel nach acht", "Ich brauche einen Termin").

## Sonuç: KAPANDI
3 hata / 14 madde (P0 0, P1 0, P2 3, üçü de düzeltildi). Kalan şüpheler takip işi.
