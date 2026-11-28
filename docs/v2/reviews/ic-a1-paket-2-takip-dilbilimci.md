# İÇ-A1 2. paket takipleri: dilbilimci incelemesi

- İncelenen fark: `git diff 7facf834 fb2b0d4a` (gun-10, 12, 13, 15, 16, 18, 19, 31, 51)
- İnceleyen: dilbilimci-ajan · tarih: 2026-11-28
- Ölçüt: Almanca doğruluk/doğallık (gerçek market ve DB anonsu, A1 konuşması), Türkçe ve OD-9, accepted[] (`ruleVerdict` ile sınandı), `{name}`, sahne-başlık-soru tutarlılığı, WORLD, öğretilmemiş sözcüğün üretimde istenmemesi.

## İncelenen madde: 15
10 h3 sahne · 10 s12 · 12 h1 sahne · 12 s12 · 13 h1 sahne · 13 s12 · 15 h2 sahne · 15 h5 sahne · 15 s8 · 16 h2 sahne · 18 s7 · 19 h1 sahne · 19 s12 · 31 a2 (anons: c2, c5, d3, gölge, cevapla) · 51 a3 (yeni anons: 6 cümle, 3 soru, 5 dikte, gölge, cevapla, eylem)

## Bulgular ve düzeltmeler

| no | düzey | madde | sorun | düzeltme |
|---|---|---|---|---|
| 1 | P1 | m1:51:a3 (ana_fikir, 2 ayrıntı, eylem) | Medya ekranı (`Medya.tsx`) seçenekleri karıştırmıyor. Dört sorunun dördünde de doğru cevap ilk seçenek; öğrenci "ilki doğru" diye öğrenir. | gist `["Market yarın kapalı","Market yakında kapanıyor",…]` ans 1 · kilo `["6,19 avro","9,96 avro","6,99 avro"]` ans 2 · dakika `["5","50","15"]` ans 2 · eylem `["Yarım saat daha…","Hemen kasaya git ve öde.",…]` ans 1 |
| 2 | P1 | m1:51:a3:c1 accepted | Kabul edilen biçimin devrik hâli ve bilinen eş anlamlılar reddediliyordu (`ask_ai`), yani haksız ret riski vardı: "Nein, in fünfzehn Minuten macht der Supermarkt zu.", "Laden" (37. gün), "bald" (33. gün), "sie machen gleich zu", "schließt". | eklendi: "Nein, in fünfzehn Minuten macht der Supermarkt zu." · "Ja, aber nur noch fünfzehn Minuten. Dann macht der Supermarkt zu." · "Nein, der Laden macht in fünfzehn Minuten zu." · "Nein, der Supermarkt macht bald zu." · "Nein, sie machen gleich zu." · "Nein, der Supermarkt schließt in fünfzehn Minuten." |
| 3 | P1 | m1:19:h1 son satır tr | Almancadaki eksiltili yapının öznesi Derya (mit mir spricht sie… / mit uns auch / und mit Tobi?). Türkçedeki "konuşuruz" özneyi "biz" yapıyor ve metinde olmayan bir iddia ekliyor. | "Ya Tobi'yle? Onunla sadece futbol konuşuruz!" → "Ya Tobi'yle? Onunla sadece futbol!" |
| 4 | P2 | m1:51:a3 c1 tr | Türk marketlerinde anons kalıbı "Değerli müşterilerimiz"dir. | "Sevgili müşterilerimiz!" → "Değerli müşterilerimiz!" |
| 5 | P2 | m1:51:a3 c2 | Gerçek et reyonu anonsunda "im Angebot" olur. Angebot 25. günde öğretildi, bu yüzden bilinmeyen sözcük oranı da düşer. | "Heute an unserer Fleischtheke: Hähnchen aus der Region." → "Heute im Angebot an unserer Fleischtheke: Hähnchen aus der Region." · tr "Bugün et reyonumuzda indirim: bölgemizden tavuk." |
| 6 | P2 | m1:51:a3 ayrıntı 1 | "Bir kilo" belirsiz kalıyordu: neyin kilosu? | "Bir kilo kaç avro?" → "Tavuğun kilosu kaç avro?" |
| 7 | P2 | m1:51:a3:c1 situation_tr | "kapandığını" kapanmış diye de okunabilir. Görev, kapanacağını söylemek. | "Marketin yakında kapandığını söyle." → "Marketin yakında kapanacağını söyle." |
| 8 | P2 | m1:51:a3:e1 kanit | Doğru cevap olan "Hemen kasaya git" c5'e dayanıyor. | `["c4"]` → `["c4","c5"]` |
| 9 | P2 | m1:13:h1 ortam_tr | "Kurs bitti" ile adamın "Ich bin zum ersten Mal im Kurs" demesi çelişiyordu. | "Akşam kursu bitti. Masada bir bavul ve bir kalem kalmış. …" → "Akşam kursunda ara. Masada bir bavul ve bir kalem var. Kursa yeni gelen bir adam soruyor." |
| 10 | P2 | m1:10:s12 accepted | Doğal ret ve özür biçimleri reddediliyordu. | eklendi: "Leider nicht. Ich habe kein Papier." · "Nein, tut mir leid. Ich habe kein Papier." · "Nein, ich habe leider auch kein Papier." · "Nein, ich habe keins." |
| 11 | P2 | m1:12:s12 accepted | Kafede en sık kullanılan biçimlerden ikisi eksikti. | eklendi: "Ich möchte bitte ein Glas Wasser." · "Für mich ein Glas Wasser, bitte." |
| 12 | P2 | m1:13:s12 accepted | Listede "meiner" vardı ama karışık biçimleri yoktu. | eklendi: "Nein, das ist nicht mein Koffer. Aber der Kuli ist meiner." · "Nein, der Koffer ist nicht meiner. Aber der Kuli ist meiner." |
| 13 | P2 | m1:18:s7 accepted / accepted_adsiz | Öğrenci 18. günde Luka'ya "du" diyor ("Luka, kannst du bitte aufmachen?"). Buna rağmen adlı "du/ihr" biçimleri ve "habt ihr offen" reddediliyordu. | accepted: + "Hallo Luka, hier ist {name}. Wann macht ihr am Samstag auf? Und wann macht ihr zu?" · + "Hallo Luka, hier ist {name}. Wann machst du am Samstag auf? Und wann machst du zu?" · iki listeye de: + "Hallo Luka! Wann macht ihr am Samstag auf und wann zu?" · + "Hallo Luka! Wann machst du am Samstag auf? Wann machst du zu?" · + "Hallo Luka! Wann habt ihr am Samstag offen?" · + "Wann habt ihr am Samstag offen?" (adsız listede `{name}` yok) |
| 14 | P2 | m1:19:s12 accepted | İki ayrı cümleyle verilen cevaplar reddediliyordu. | eklendi: "Ja, er macht Sport. Er sieht gern Fußball." · "Ja, er macht Sport. Und er sieht gern Fußball." · "Ja, Tobi macht Sport. Er sieht auch gern Fußball." · "Ja, er macht Sport. Er schaut gern Fußball." |
| 15 | P2 | 31. gün Gleis/Bahnsteig görev cümleleri | İkisi de "peron" diye çevriliyor. Türkçeden Almancaya kurarken öbür sözcüğü seçen öğrenci haksız yere reddediliyordu. | "Wo ist Bahnsteig zwei?" kabulüne + "Wo ist Gleis zwei?" · "Wo ist Gleis vier, bitte?" kabulüne + "Wo ist Bahnsteig vier, bitte?" |
| 16 | P2 | m1:31:a2 d5 (gercek), okur gözlemi | Duyuruda artık "Zugausfall" geçmiyor, ama `zorunlu` hâlâ onu istiyordu. Duyduğunu yazan öğrenciye yanlış ipucu çıkıyordu. Değerlendirme `eksikZorunlu` (tam sözcük, harf duyarsız) ile yapılıyor. Zug 49. günde öğretildiği için `zorunlu`ya konamadı; dikiş, "Zug" ile 3 ihlal verdi. | ornek_de "Schon wieder Zugausfall! Ich nehme den Bus vor dem Bahnhof." → "Zugausfall um acht! Ich nehme den Bus vor dem Bahnhof." · zorunlu `["Zugausfall","Bus"]` → `["Bus","Bahnhof"]` (ikisi de c3'te geçiyor ve öğretildi) |
| 17 | P2 | m1:13:s12, okur gözlemi | Sınav maddesi yeni mini sahneyle aynı durumdaydı: kurs, masada bavul ve kalem (H4 §4). | situation_tr "Kurstan sonra sınıfta bir bavul ve bir kalem kalmış. Ioana bavulu soruyor. …" → "Ioana'yla Stadtplatz'taki kafedesiniz. Yanınızda bir bavul, masada bir kalem var. Ioana bavulu soruyor. …" Mekân günün yeri (pl:marktplatz), karakter günün karakteri; accepted aynen kaldı. |

Yeni eklenen bütün biçimler `ruleVerdict` ile sınandı: hepsi `correct`.

## Gerekçeyle bırakılanlar
- **51 c4 "Wir machen in fünfzehn Minuten zu."**: Market hoparlöründe en sık duyulan biçim "Unser Markt schließt in …". Ama `schließen` ve `Kasse` 51. günde öğretilmedi, dikte ve gölge de c4'e bağlı. "Wir machen … zu" gündelik dilde gerçekten kullanılıyor. Öğrenci "schließt" derse artık kabul ediliyor (no 2).
- **51 c2, c5, c6**: c2 artık "im Angebot" ile doğal. c5 "Wir bitten Sie, jetzt zur Kasse zu kommen." ve c6 "Vielen Dank und einen schönen Abend!" gerçek anonsa yakın, dilbilgisi doğru. Bilinmeyen sözcükler (Hähnchen, Region, Fleischtheke, Kasse, bitten) hiçbir sorunun cevabı değil.
- **31 c2 "Der Zug fällt heute leider aus."**: DB'nin gerçek kalıbı. Zug 49. günde, ausfallen 53. günde öğretiliyor; cümle yalnız dinlemede. Ana fikir c4 (dokuzdaki kalkış) ve c3 (otobüs) üzerinden çıkarılabiliyor; ana_fikir kanıtı `["c1","c2","c4"]` oldu. Dikte ve gölge bilinen c1, c3, c4 cümlelerinde. "Wir bitten um Entschuldigung." da gerçek DB kalıbı.
- **Gleis = "peron"**: Sözlükle tutarlı (lx:Gleis "peron, tren hattı"). "Hat" sözcüğü aynı günde Linie için kullanılıyor; Gleis'ı "hat" diye çevirmek çakışma yaratır. Pratikte Almanya'da Türkçe konuşanlar da "2. peron" der. Türkçe değiştirilmedi, yerine çapraz kabul eklendi (no 15).
- **15 h5 "Die Information ist auch im Internet."**: Dilbilgisi doğru, biraz kitap gibi. Doğal biçim "steht auch im Internet" ya da "finden Sie auch im Internet" olurdu, ama stehen 20. günde, finden 18. günde öğretiliyor. Muayenehane randevusunun internette görünmesi gerçekçi.
- **10 h3, 12 h1, 15 h2, 16 h2**: eklenen kart satırları doğru ve doğal. `{name}` kuralı 16 h2'de doğru. WORLD ile çelişki yok: Tobi'nin futbolu, Huber'in muayenehane selamı, Brandl'a "Sie".

## Kalan şüpheler (engel değil)
- 31. gün "Wo ist Bahnsteig zwei?": Almanya'da yolcu peron numarasını Gleis ile sorar; numaralı Bahnsteig az duyulur. Bu madde farkın dışında kaldığı için değiştirilmedi. Sonraki devirde kart cümlesi "Ich warte auf dem Bahnsteig." türüne çevrilebilir.
- 51 a3 dosyada Pazar günkü a1 ve a2'den sonra duruyor, oysa hikâyede Cumartesi akşamı, yani önce geliyor. Sıra yalnız hikâye açısından tuhaf.
- Medya ekranı seçenekleri karıştırmıyor; bu bütün anonslar için geçerli. 51 a3 düzeltildi. Diğer günlerde doğru cevabın yeri ayrı bir taramayla denetlenmeli (baş geliştiriciye not).
- 12 h1'de Tobi'nin "Was hättest du gern?" sorusu garson ağzı gibi duruyor. Fark öncesinden kalma.

## Araç çıktıları (son düzeltmeden sonra)
- `npm run content:validate`: 0 hata, 338 uyarı (başlangıçla aynı)
- `dikis-kos.ts`: İhlal 0
- `hafta-kapisi-kos.ts --hepsi`: 8 haftanın hepsinde öğretilmeden istenen 0 (kesin 0, sınırda 0)
- `vitest run content`: 243/243 · `vitest run web/src/core`: 496/496

## İnceleme #296 1. tur, uygulananlar
- P1-1 m1:13:s12 situation_tr → "Ioana'yla Stadtplatz'taki kafedesiniz. Yan sandalyede sahibi belli olmayan bir bavul duruyor, masada da bir kalem var. Ioana bavulu soruyor. Bavulun senin olmadığını söyle. Kalemin senin olduğunu da söyle." (en uzun cümle 13 kelime, OD-9 içinde)
- P2-1 m1:31:a2 ana_fikir kanit `["c1","c2"]` → `["c1","c2","c4"]`; yukarıdaki gerekçe cümlesi düzeltildi.
- P2-2 m1:51:a3 ortam_tr → "Geziden sonraki pazartesi akşamı, iş çıkışı Tobi ve Ioana ile süpermarkettesin. Hafta için alışveriş yapıyorsunuz. Hoparlörden bir anons geliyor." Önerilen metne "pazartesi" eklendi: gezi pazar günü, "geziden sonraki akşam" pazar akşamı diye okunabilir, Bavyera'da marketler pazar kapalı. Eylem q_tr ("Alışverişin daha bitmedi.") yeni metinle tutarlı.
- P2-3 m1:12:h1 1. satır: konuşan `ch:lechner` → `die Kellnerin`, "Was hätten Sie gern? Noch ein Glas Wasser?" / "Başka ne istersiniz? Bir bardak su daha mı?". Öğrencinin "Wir hätten gern die Rechnung." cevabı artık garsona; Tobi 3. satırda "Gut. Und morgen?" ile devam ediyor.

## Sonuç: KAPANDI
Hata oranı: 17 bulgu / 15 madde (3 P1, 14 P2; 16 ve 17 okur gözlemleri); 17'si de düzeltildi. Okurdan sonra araçlar yeniden koşuldu: validate 0 hata / 338 uyarı · dikiş İhlal 0 · hafta kapısı 8 haftada öğretilmeden istenen 0.
