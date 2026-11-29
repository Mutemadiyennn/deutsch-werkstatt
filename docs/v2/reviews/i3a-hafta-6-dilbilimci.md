# Dilbilimci incelemesi: İ-3a · 6. hafta (#321)
Tarih: 2026-11-29 · inceleyen: dilbilimci-ajan · taban main `6c51283` · incelenen baş `62e878f`
Yalnız eklenen/değişen içerik incelendi: 10 okuma sesli sorusu (36:o5–o7, 37:o6–o7, 38:o7, 39:o6, 40:o4, 41:o5–o6), 34 yeni prova sırası (36, 37, 38'de altışar; 39'da beş; 40, 41'de dörder; 42'de üç), 5 serbest konuşma (36:k1, 38:k1, 39:k1, 41:k2, 42:k1).
Sınama: her yeni sıra ve soru için 3–5 doğal cevap `eslestir` / `drillVerdict` / `degerlendir` ile.

## Gerçek üretim mi?
Ölçüt: **okunarak** = cevap balonda görünen seçeneklerden biri ya da 1–3 sözcük. **Belirsiz (yankı)** = "Ja/Nein + sorunun sözcükleri"; yalnız du/Sie → ich ve fiil çekimi değişiyor ("Hast du ihn anprobiert?" → "Ja, ich habe ihn anprobiert."). **Gerçek** = yeni ya da kendi bilgisi, hesap, olumsuzluk, hâl değişimi, iki bilginin birleşmesi.

| grup | gerçek | okunarak | belirsiz (yankı) |
|---|---|---|---|
| okuma soruları (10) | 10 (hepsi iki bilgiyi birleştiriyor ya da kendi cümlesini kuruyor; en güçlü madde grubu) | 0 | 0 |
| 36 n2a–n2f | 4 | 0 | 2 (n2d, n2f) |
| 37 n2a–n2f | 3 | 0 | 3 (n2b, n2c, n2f) |
| 38 n2a–n2f | 3 | 0 | 3 (n2c, n2e, n2f) |
| 39 n2a–n2e | 2 | 0 | 3 (n2a, n2c, n2d) |
| 40 n3a–n3d | 3 | 1 (n3c: "mit dem Bus oder zu Fuß?") | 0 |
| 41 n3a–n3d | 3 | 0 | 1 (n3a) |
| 42 n4a–n4c | 2 | 0 | 1 (n4a) |
| **toplam (44)** | **30** | **1** | **13** |

## Yapısal bulgu (düzeltilmedi; P1)
- **Aynı kalıp, aynı tuzak:** 36, 37, 38'deki 18 sıranın 18'i Perfekt sorusu, yanlış seçenekleri de aynı (haben/sein, ge-). 37 n2c–n2f ve 38 n2c–n2f "Hast/Bist du …?" → "Ja, ich habe/bin …" yankısı. Bu konuşma değil, soru-cevap alıştırması.
- **Döngüsüzlük:** "hafta sonun nasıldı" konusu haftada beş kez açılıyor (36 Tobi, 37 Ioana, 38 Tobi, 39 Brandl, 42 Tobi). Tobi aynı soruyu üç kez soruyor. Yeni sıralar bu tekrarı uzatıyor; PM-165 md. 5'teki P2 kapanmadı.
- **Tutarlılık:**
  - 36'da Tobi partideydi (n2 "Ja, das hat echt Spaß gemacht!", 36:o7 "Derya ve Tobi on ikiye kadar kaldı"). Yine de n2a "Was habt ihr dann gemacht?" ve n2b "Wer hat den Kuchen gemacht?" diye bildiği şeyleri soruyor.
  - 37'de öğrenci n2'de "Ich habe bar bezahlt." diyor; n2d yine de "Wie hast du bezahlt?" diye soruyor.
  - 38'de öğrenci n2f'de "mit dem Bus nach Hause gefahren" diyor; ardından n4 "Bist du gut nach Hause gekommen?" geliyor.
  - 39'da n2'nin 2. seçeneği ("Ja" = suyum vardı) n2d'deki "Hatten die Nachbarn **auch kein** Wasser?" ile çelişiyor.
  - 40'ta öğrenci otobüsün gelmediğini söylemiş; n3c yine de "Kommen Sie mit dem Bus oder zu Fuß?" diye soruyor.
  - 41'de n3d "Kaufen wir etwas für Tobi?": aynı gün Derya'nın kendi mesajı "Wir kaufen ihm einen Kuchen!" diyor.
  - 42'de n4c havayı soruyor; öğrenci 2. seçenekte havayı zaten söylemişti.
- **Açık soruya kapalı kabul:** 36 n2a, n2e, 37 n2e, 42 n4b öğrencinin kendi hafta sonunu soruyor ama kabul listesi birkaç hazır cevapla sınırlı. Doğal varyantlar eklendi, yine de her kişisel cevap tanınamaz. Bu tür soru provada değil, `serbest_konus`ta olmalı.
- **Hazırlık yükü:** dinlenecek cümle sayısı 36–38'de 8 → 14, 39'da 11 → 16.
- **Öneri:** gün başına en çok 2–3 sıra; her biri yeni bilgi ya da öğrencinin sorusu olsun. 37 ve 38 zincirleri kısaltılsın. Bir haftada en çok iki "hafta sonu" sahnesi olsun.

## Düzeltilen hatalar (önce → sonra, gerekçe)
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| **P1** | 36 n2d | Tobi (konuşan `ch:lechner`): "Und Tobi? Hat er auch Kuchen gegessen?" | "Und Derya? Hat sie auch Kuchen gegessen?" (+ cevaplar ve yanlış seçenek "sie" ile; "Nein, sie hat keinen Kuchen gegessen." eklendi) | karakter kendi hakkında üçüncü kişiyle soruyordu |
| P1 | 36 n2c | durumda saat yok; "Bis elf." tanınmıyor | durum: "…saat on bire kadar kaldın."; "Bis elf." eklendi | bilgi verilmeden tek cevap isteniyordu (36:o7 da on biri söylüyor) |
| P1 | 36 n2b, n2e, 37 n2a, n2c, n2e, n2f, 38 n2b, n2e, 39 n2a, 42 n4a, n4b, 40 n3a, 41 n3d | **yanlış** sayılan doğru cevaplar: "Derya.", "Ich habe geschlafen.", "Am Sonntag war ich zu Hause.", "Im Laden in der Stadt.", "Ja, natürlich.", "Nein, ich habe ihn nicht anprobiert.", "Nein, nichts.", "Ich habe eingekauft.", "Ja, eine Bratwurst.", "Nein, es war ruhig.", "Nein, ich war bei Ioana.", "Ich habe ein Buch gelesen.", "Ich habe Rückenschmerzen" (yanlış seçeneğe yakın), "Ja, gern." | eklendi | haksız ret |
| P2 | 36 n2a, n2f, 37 n2d, 38 n2c/n2f, 39 n2b/n2c/n2e, 40 n3b–n3d, 41 n3a/n3c, 42 n4c ve okuma soruları 36:o5–o7, 37:o6–o7, 40:o4, 41:o5–o6 | tanınmayan doğal varyantlar ("Wir haben getanzt.", "mit der Karte", "Sprachnachricht", "Zu Fuß.", "Es hat geregnet.", "Kommst du morgen?", "… offen", "Ich möchte auch einen." …) | eklendi | |
| P2 | 42 n4 | 2. seçenek ("Am Sonntag war ich zu Hause …") → n4a "Und am Sonntag? Bist du zu Hause geblieben?" | → n4b | az önce söyleneni yeniden soruyordu |
| P2 | 40:o4 | "Randevun yüzünden olmadığını söyle: neden?" | "O saatte randevun var. Olmayacağını ve nedenini söyle." | bozuk Türkçe |
| P2 | 38:k1 | "Basti seni cumartesi aramış ama sen evde değilmişsin." | "Basti cumartesi sana uğramış ama evde değilmişsin." | telefonla aranınca "evde değil" anlamsız |

## Kontrol edilenler (bulgu yok)
- Almanca doğru ve A1: "Ich habe ihn anprobiert" (‑ieren'de ge yok), "bezahlt", "Es hat zwei Tage gedauert", "Er ist erkältet", "eine Krankschreibung", "Um zehn nach drei". Yanlış seçenekler Türkçe konuşanın gerçek hataları (ich bin gefeiert, gesieht, angeprobiert, gebezahlt).
- Okuma soruları iyi: hepsi metinden okunup geçilemiyor; bilgiyi kişiye uydurup ikinci bir bilgi ya da soru ekletiyor.
- Serbest konuşmalar yeni bağlamda: Stadler (Sie), Basti ve Pichler, WORLD ile tutarlı; `gorev_tr` ve `durum_tr`'de Almanca ya da işaret yok.
- Öğretilmeden istenen 0. Sabit ad, kurs ya da kitap adı yok.
- Gün süresi: planlanan 42,8–63,1 dk, değişmedi; `gun_dk` alt sınırı 85'in altında, bu eski durum. Gerçek ek süre gün başına 3–6 sıra × ~30 sn + hazırlık ≈ 2–4 dk.

## Kalan şüpheler
- Serbest konuşma 36:k1 ve 42:k1'de "Wir haben … gesehen/gekocht" (biz) hedefi karşılamıyor; kalıplar yalnız "ich".
- 39:o6 "Am Montag. Ist Ihre Waschmaschine auch kaputt?" (saat eksik) yanlış çıkıyor. Doğru karar, ama sert.
- Çıplak "Ja." / "Nein." her yerde yanlış.

**Sonuç: AÇIK** (dil hataları kapandı; yapısal P1'ler yazara ve PM'e: Perfekt yankı zincirleri, hafta sonu tekrarı, yedi tutarlılık kusuru). Hata oranı: 44 maddenin 33'ünde düzeltme (+ 38:k1, 42 n4); P0 0 · P1 15 madde · P2 20 madde.
