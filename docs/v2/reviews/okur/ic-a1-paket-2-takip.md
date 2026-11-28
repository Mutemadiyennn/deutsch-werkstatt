# Okur kontrolü (OD-9.3): İÇ-A1 paket 2 takip

Kapsam: `git diff 7facf834 af2e779f -- content/v2/m1/` içinde öğrenciye görünen, yeni ya da değişmiş her Türkçe metin. Günler: 10, 12, 13, 15, 16, 18, 19, 31, 51.
Okur: Türkçe anadil, Almanca A2, dilbilgisi terimi bilmiyor, telefondan ve yorgun okuyor.

Türkçe metni değişmeyen öğeler (yalnızca `accepted` listesi ya da Almanca değişti) sayıma girmedi:
`m1:12:s12`, `m1:18:s7` (`accepted`, `accepted_adsiz`), `m1:31` Bahnsteig ve Gleis kartlarının `accepted` listesi, `m1:31:a2` d3 (yalnız Almanca sözcük bankası).

## Tablo

| # | Öğe kimliği | Alan | Açıklama | Kendi sözlerimle | Karar | Neden |
|---|---|---|---|---|---|---|
| 1 | m1:10:h3 sahne, satır 4 | tr | Rica ederim! Kâğıdın var mı? Bende kâğıt yok. | Ioana'nın teşekkürüne karşılık veriyorum. Bende kâğıt olmadığı için ona kâğıdı var mı diye soruyorum. | GEÇTİ | |
| 2 | m1:10:s12 | situation_tr | Kursta Ioana senden kâğıt istiyor. Ona kâğıdın olmadığını söyle. | Ioana kâğıt istiyor. Ben de bende kâğıt yok diyeceğim. | GEÇTİ | |
| 3 | m1:12:h1 sahne, satır 1 | tr | Ne istersin? Bir bardak su daha mı? | Tobi bir şey daha isteyip istemediğimi soruyor, bir bardak su daha mesela. | GEÇTİ | |
| 4 | m1:13:h1 | title_tr | Kursta: benim kursum, senin kalemin | Bu bölüm kursta geçiyor. "Benim şeyim" ve "senin şeyin" demeyi öğreneceğim. | GEÇTİ | |
| 5 | m1:13:h1 sahne | ortam_tr | Akşam kursunda ara. Masada bir bavul ve bir kalem var. Kursa yeni gelen bir adam soruyor. | Akşam kursunda moladayız. Masada bavulla kalem duruyor. Kursa yeni gelen bir adam bana soru soruyor. | GEÇTİ | |
| 6 | m1:13:h1 sahne, satır 1 | tr | Merhaba! Kursa ilk kez geliyorum. Bu senin bavulun mu? | Adam kursa ilk kez geldiğini söylüyor, bavul benim mi diye soruyor. | GEÇTİ | |
| 7 | m1:13:h1 sahne, satır 2 | tr | Hayır, bu benim bavulum değil. | Bavulun benim olmadığını söylüyorum. | GEÇTİ | |
| 8 | m1:13:h1 sahne, satır 3 | tr | Ya kalem? Bu senin kalemin mi? | Adam bu sefer kalem benim mi diye soruyor. | GEÇTİ | |
| 9 | m1:13:h1 sahne, satır 4 | tr | Evet, bu benim kalemim. Teşekkürler! | Kalemin benim olduğunu söyleyip teşekkür ediyorum. | GEÇTİ | |
| 10 | m1:13:h1 sahne, soru | q_tr | Masadakilerden hangisi senin? | Masadaki şeylerden hangisi benim diye soruluyor. | GEÇTİ | |
| 11 | m1:13:h1 sahne, soru | opts | Kalem / Bavul / İkisi de (doğru: Kalem) | Cevap kalem. Konuşmada bavulun benim olmadığını duydum. | GEÇTİ | |
| 12 | m1:13:s12 | situation_tr | Kurstan sonra sınıfta bir bavul ve bir kalem kalmış. Ioana bavulu soruyor. Bavulun senin olmadığını söyle. Kalemin senin olduğunu da söyle. | Sınıfta bavul ve kalem kalmış. Bavulun benim olmadığını, kalemin benim olduğunu söyleyeceğim. | GEÇTİ | |
| 13 | m1:15:h2 sahne, satır 1 | tr | Cuma günü kutluyoruz! Akşam yemeği yedide. Sen de geliyor musun? | Tobi cuma günü kutlama yapacaklarını söylüyor. Yemek saat yedide, beni de çağırıyor. | GEÇTİ | |
| 14 | m1:15:h5 sahne, satır 3 | tr | Tabii. Cuma, saat dokuzda. Bu bilgi internette de var. | Huber Hanım saati tekrar ediyor: cuma, dokuz. Bu bilgiyi internette de bulabilirim. | GEÇTİ | |
| 15 | m1:15:s8 | situation_tr | Bir kafedesin. Garson ne istediğini soruyor. Ona burada internet var mı diye sor. | Kafedeyim, garson siparişimi soruyor. Ben ona burada internet var mı diye soracağım. | GEÇTİ | |
| 16 | m1:16:h2 sahne | ortam_tr | Telefon. Komşun Brandl Hanım eski giysilerini veriyor. Sana bir e-posta yazmış. | Telefonla konuşuyoruz. Komşum eski giysilerini veriyor, bana bunun için e-posta yazmış. | GEÇTİ | |
| 17 | m1:16:h2 sahne, satır 1 | tr | Merhaba Brandl Hanım, ben {name}. E-posta için teşekkürler! Palto hâlâ duruyor mu? | Komşuya kendimi tanıtıyorum, e-posta için teşekkür ediyorum, palto hâlâ var mı diye soruyorum. | GEÇTİ | |
| 18 | m1:19:h1 sahne, satır 4 | tr | Ya Tobi'yle? Onunla sadece futbol! | Şaka yapıyorum: Tobi'yle hep futbol konuşuluyor. | GEÇTİ | |
| 19 | m1:19:s12 | situation_tr | Ioana, Tobi spor yapıyor mu diye soruyor. Tobi'nin spor yaptığını söyle. Futbol izlemeyi de sevdiğini ekle. | Ioana Tobi'yi soruyor. Tobi spor yapıyor diyeceğim, futbol izlemeyi de sevdiğini söyleyeceğim. | GEÇTİ | |
| 20 | m1:31:a2, c2 | tr | Tren bugün maalesef iptal. | Bugün tren yok, iptal edilmiş. | GEÇTİ | |
| 21 | m1:31:a2, c5 | tr (Almancası değişti) | Özür dileriz. | Gar özür diliyor. Yeni Almanca cümleyle uyuşuyor. | GEÇTİ | |
| 22 | m1:51:a3 | title_tr | Süpermarket anonsu | Süpermarkette hoparlörden yapılan duyuru. | GEÇTİ | |
| 23 | m1:51:a3 | ortam_tr | Cumartesi akşamı, Tobi ve Ioana ile süpermarkettesin. Gezi için son eksikleri alıyorsunuz. Hoparlörden bir anons geliyor. | Cumartesi akşamı arkadaşlarla marketteyim. Gezi için eksikleri alıyoruz, hoparlörden bir duyuru geliyor. | GEÇTİ | |
| 24 | m1:51:a3, c1 | tr | Değerli müşterilerimiz! | Anons müşterilere sesleniyor. | GEÇTİ | |
| 25 | m1:51:a3, c2 | tr | Bugün et reyonumuzda indirim: bölgemizden tavuk. | Bugün et bölümünde bu yöreden gelen tavuk ucuz. | GEÇTİ | |
| 26 | m1:51:a3, c3 | tr | Kilosu sadece altı avro doksan dokuz. | Tavuğun kilosu 6,99 avro. | GEÇTİ | |
| 27 | m1:51:a3, c4 | tr | On beş dakika sonra kapatıyoruz. | Market 15 dakika sonra kapanacak. | GEÇTİ | |
| 28 | m1:51:a3, c5 | tr | Şimdi kasaya gelmenizi rica ediyoruz. | Şimdi kasaya gidip ödememizi istiyorlar. | GEÇTİ | |
| 29 | m1:51:a3, c6 | tr | Teşekkürler, iyi akşamlar! | Teşekkür edip iyi akşamlar diliyorlar. | GEÇTİ | |
| 30 | m1:51:a3 b1 ana_fikir | q_tr | Anons ne diyor? | Duyurunun ana konusu ne? | GEÇTİ | |
| 31 | m1:51:a3 b1 ana_fikir | opts | Market yarın kapalı / Market yakında kapanıyor / Market bugün geç kapanıyor (doğru: 2.) | Cevap: market birazdan kapanıyor. | GEÇTİ | |
| 32 | m1:51:a3 b1 ayrinti 1 | q_tr | Tavuğun kilosu kaç avro? | Bir kilo tavuk kaç para? | GEÇTİ | |
| 33 | m1:51:a3 b1 ayrinti 1 | opts | 6,19 avro / 9,96 avro / 6,99 avro (doğru: 6,99) | Cevap 6,99. | GEÇTİ | |
| 34 | m1:51:a3 b1 ayrinti 2 | q_tr | Market kaç dakika sonra kapanıyor? | Kaç dakika kaldı? | GEÇTİ | |
| 35 | m1:51:a3 b1 ayrinti 2 | opts | 5 / 50 / 15 (doğru: 15) | Cevap 15. | GEÇTİ | |
| 36 | m1:51:a3 b1 d1 | q_tr | Hangi sayıyı duydun? | Duyduğum sayıyı seçeceğim. | GEÇTİ | |
| 37 | m1:51:a3 b1 d5 | gorev_tr | Anonsta ne dendi? Almanca bir iki kısa cümleyle yaz. | Duyuruda söyleneni bir ya da iki kısa Almanca cümleyle yazacağım. | GEÇTİ | |
| 38 | m1:51:a3:c1 | situation_tr | Tobi anonsu duymadı. Vaktiniz var mı diye soruyor. Marketin yakında kapanacağını söyle. | Tobi duyuruyu kaçırdı, vaktimiz var mı diye soruyor. Ben ona market birazdan kapanıyor diyeceğim. | GEÇTİ | |
| 39 | m1:51:a3:c1 | why_tr | Kapanmayı **macht zu** ile söylersin: **Der Supermarkt macht in fünfzehn Minuten zu.** | "Kapanıyor" demek için macht zu kullanılıyor, örnek cümle de verilmiş. 12 sözcük, tırnak ve terim yok. | GEÇTİ | |
| 40 | m1:51:a3:e1 | q_tr | Alışverişin daha bitmedi. Ne yapmalısın? | Daha alacaklarım var. Şimdi ne yapmam gerek? | GEÇTİ | |
| 41 | m1:51:a3:e1 | opts | Yarım saat daha rahatça alışveriş yap. / Hemen kasaya git ve öde. / Yarın sabah gel, market bugün kapalı. (doğru: 2.) | Doğrusu hemen kasaya gidip ödemek. | GEÇTİ | |
| 42 | m1:51:a3:e1 | why_tr | Market on beş dakika sonra kapanıyor. Hemen ödemeye gitmelisin. | Az vakit kaldı, hemen ödemeliyim. | GEÇTİ | |

## Sonuç

- Toplam: 42
- GEÇTİ: 42
- GERİ: 0
- GERİ listesi: yok

OD-9.3 açısından 10, 13, 15, 16, 19, 31 ve 51. günlerin değişen Türkçe metinleri geçti. 12. günde değişen tek Türkçe metin (`m1:12:h1` satır 1) de geçti. 18. günde Türkçe değişiklik yok.

## Kapsam dışı gözlemler (OD-9 bulgusu değil, sayıma girmedi)

1. **m1:31:a2 d5 ve cevapla (değişmedi).** Duyuruda artık **Zugausfall** sözcüğü geçmiyor. c2 şimdi **Der Zug fällt heute leider aus.** diyor. Ama d5 `gorev_tr` "Duyuruda ne dendiğini … özetle" diyor ve `zorunlu` listesinde hâlâ **Zugausfall** var. Öğrenci duyduğunu yazarsa (**Der Zug fällt heute aus. Ich nehme den Bus.**) zorunlu sözcük yüzünden geri çevrilebilir. Sözcük aynı gün kartta öğretiliyor, yani anlaşılırlık sorunu yok. Sorun, duyulanla istenen arasındaki uyumsuzluk. Karar yazar/dilbilimcide.
2. **m1:13:h1 sahnesi ve m1:13:s12.** Yeni sahne, s12 göreviyle neredeyse aynı durum: kurs, masada bavul ve kalem, "Ist das dein Koffer?" sorusu. Önce öğret sonra iste açısından yararlı olabilir. Ama aynı gün aynı bağlam iki kez geliyor (H4 §4). Karar dilbilimcide.

## 2. tur

Kapsam: `git diff e83f21a6 e4ef3e89 -- content/v2/m1/`. Öğrenciye görünen, değişen Türkçe metinler. `m1:31:a2` ana_fikir yalnızca `kanit` listesinde değişti, Türkçe metni yok, sayıma girmedi.

| # | Öğe kimliği | Alan | Açıklama | Kendi sözlerimle | Karar | Neden |
|---|---|---|---|---|---|---|
| 2-1 | m1:13:s12 | situation_tr | Ioana'yla Stadtplatz'taki kafedesiniz. Yan sandalyede sahibi belli olmayan bir bavul duruyor, masada da bir kalem var. Ioana bavulu soruyor. Bavulun senin olmadığını söyle. Kalemin senin olduğunu da söyle. | Ioana'yla kafedeyiz. Yandaki sandalyede kimin olduğu bilinmeyen bir bavul, masada da bir kalem var. Ioana bavul benim mi diye soruyor. Bavulun benim olmadığını, kalemin benim olduğunu söyleyeceğim. | GEÇTİ | En uzun cümle 13 sözcük. Her cümle tek iş anlatıyor. |
| 2-2 | m1:51:a3 | ortam_tr | Geziden sonraki pazartesi akşamı, iş çıkışı Tobi ve Ioana ile süpermarkettesin. Hafta için alışveriş yapıyorsunuz. Hoparlörden bir anons geliyor. | Geziden sonraki pazartesi, işten çıkınca arkadaşlarla marketteyim. Haftalık alışveriş yapıyoruz, hoparlörden bir duyuru geliyor. | GEÇTİ | İlk cümle 11 sözcük. Eylem şıklarıyla da uyumlu. |
| 2-3 | m1:12:h1 sahne, satır 1 | tr | Başka ne istersiniz? Bir bardak su daha mı? | Garson kibarca başka bir şey isteyip istemediğimizi soruyor, mesela bir bardak su daha. | GEÇTİ | Sonraki satırla uyuşuyor: "Hesabı rica ediyoruz." |

2. tur sonucu: toplam 3, GEÇTİ 3, GERİ 0.

Kapsam dışı gözlem: konuşan etiketi `die Kellnerin` ekranda Almanca görünüyorsa, öğrenci bunu A2 düzeyinde "garson (kadın)" diye anlar. Önceden de `ein Mann` etiketi vardı. OD-9 bulgusu değil.

Birinci turdaki iki gözlem e83f21a6'da kapandı. 31. gün a2 d5'te `zorunlu` artık Bus ve Bahnhof. 13. günde s12 artık kafede, h1 sahnesi kursta geçiyor.
