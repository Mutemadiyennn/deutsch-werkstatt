# Hafta kapısı · 1. hafta bulgularının sınıflandırması (O-1c, PM-166)

Ölçüm: main `6c51283`, `node --experimental-transform-types content/tools/hafta-kapisi-kos.ts --hafta 1`. Sonuç KALDI, 25 kesin, 0 sınırda.
`--hepsi` 1. haftayı denetlemiyor; artık çıktının sonunda "ATLANAN HAFTA" satırıyla bildiriyor.

## Sınıflar
- **gerçek:** öğrencinin kendi cevabında görmediği sözcüğü üretmesi gerekiyor.
- **soru:** öğrencinin cevabı bilinen sözcüklerle kurulabiliyor; eksik sözcük yalnız karşıdakinin sorusunda (`soru:`).
  - Kapı bu maddeleri de "kesin" sayıyor (`hafta-kapisi.ts` ~195: soru eksiği maddeyi "kesin"e yükseltiyor).
  - Ekranda durum metni Türkçe; cevabı engellemiyor.
- **alarm:** yanlış alarm. Sözcük uygulamada öğretiliyor, ama kapı onu öğretilmemiş sayıyor.
  - **sıra:** 1. haftanın eski biçimi. Gün 5 halkalı. Kapı provayı h4'ten sonraya, günün dersini (`r0`) bütün halkalardan sonraya koyuyor. Planlayıcı (`planGun`, 1.–7. gün) ise provayı h5, dil durağı ve ses 2. turundan sonra koyuyor.
  - **sayı:** birleşik sayı. Kural ve parçaları öğretilmiş, ama kapı sözcüğü kart aramasıyla buluyor.

| # | gün · yer | eksik (kapı) | cevap (en yakın kabul) | sınıf | not |
|---:|---|---|---|---|---|
| 1 | 1 · prova n1/0 | hier, soru:praxis | Guten Tag, hier ist {name}. | alarm (sıra) | "hier ist" `r0:01-tage` dersinde öğretiliyor; planlayıcıda ders provadan önce |
| 2 | 1 · prova n1/1 | hier, soru:praxis | Hallo, hier ist {name}. | alarm (sıra) | aynı |
| 3 | 1 · prova n1b/0 | hier, soru:hier, soru:praxis, soru:çerçeve:die | Guten Tag, hier ist {name}. | alarm (sıra) | aynı |
| 4 | 2 · sahne b1 cevapla | soru:wann, soru:haben, soru:urlaub | Im Juli. | soru | medya "Sen ne derdin?": süzülen madde, soru eksiği "kesin"e yükseltmiş |
| 5 | 2 · prova n2/0 | soru:wann | Mein Geburtstag ist im Mai. | soru | `wann` h5 kartı (sıra) |
| 6 | 2 · prova n2/1 | soru:wann | Ich habe im Oktober Geburtstag. | soru | aynı |
| 7 | 3 · prova n2/0 | neu | Meine Nummer ist neu. | alarm (sıra) | `lx:neu` h5 kartı; planlayıcıda prova h5'ten sonra |
| 8 | 3 · prova n3/0 | soru:neu | Meine Nummer ist null eins sieben … | soru | soru sözcüğü de sıra alarmı |
| 9 | 3 · prova n3/1 | soru:neu | Wie bitte? | soru | aynı |
| 10 | 3 · prova n5/0 | soru:zwo | Ich wohne in der Brunnengasse sieben. | soru | D-1: "zwo" soruda açıklanıyor (sınırda) |
| 11 | 3 · prova n7/0 | soru:termin | Danke, bis Montag! | soru | |
| 12 | 3 · prova n7/1 | soru:termin | Bis Montag, Frau Huber! | soru | |
| 13 | 4 · prova n3/0 | soru:gut | Ja, ich zahle bar. | soru | |
| 14 | 4 · prova n4/0 | alt, soru:alt, soru:bin | Wie alt? | alarm (sıra) | `lx:alt` h5 kartı |
| 15 | 4 · prova n5/0 | neunundsiebzig, soru:bin, soru:neunundsiebzig | Neunundsiebzig? Das ist schön! | alarm (sayı) | 4. gün `einundzwanzig`, `neun`, `siebzig` + 21–99 dil noktası; sözcük karşıdakinin bir önceki cümlesinde |
| 16 | 5 · sahne b1 cevapla | soru:termin | Also zehn Uhr dreißig? | soru | süzülen medya maddesi |
| 17 | 5 · prova n1/0 | soru:salon, soru:haarwerk | Guten Tag, hier ist {name}. Um wie viel Uhr ist mein Termin? | soru | özel ad (Salon Haarwerk) |
| 18 | 5 · prova n5/0 | soru:gut, soru:dann | Danke, bis Freitag! | soru | |
| 19 | 5 · prova n5/1 | soru:gut, soru:dann | Danke, Luka. Bis Freitag! | soru | |
| 20 | 6 · prova n1/0 | soru:fragen | Wie ist Ihr Vorname? | soru | |
| 21 | 6 · prova n3/0 | soru:vierundzwanzigste, soru:elfte, soru:neunzehnhundertsiebenundvierzig | Also der 24. November? | soru | sıra sayısı ve yıl yalnız soruda |
| 22 | 6 · prova n4/0 | soru:vierundzwanzigste | Wie ist Ihre Telefonnummer? | soru | |
| 23 | 7 · sahne b1 cevapla | soru:können | Wie bitte? | soru | süzülen medya maddesi |
| 24 | 7 · prova n3/0 | soru:çerçeve:denn | Ich habe Fieber. | soru | |
| 25 | 7 · gün sınavı m1:07:s11 | soru:salon, soru:haarwerk | Hallo Luka, hier ist {name}. Kann ich am Samstag kommen? | soru | özel ad |

**Toplam:** gerçek 0 · soru 19 · alarm 6 (sıra 5, sayı 1).

## D-1 yürüyüşüyle karşılaştırma
D-1 (`docs/v2/qa/d-1/rapor.md` P2-4, #307) gerçek olarak iki madde buldu. İkisi de kapının 25 maddesinde **yok**:

| D-1 | yer | neden kapıda yok |
|---|---|---|
| "Mai" | 2. gün h1, "Mayısta demek için hangisi doğru?" | `lx:Mai` h2 kartı. Soru gün dosyasında yok; planlayıcının h1'de kurduğu adım. Sözlükte `lx:Mai` eşdizimi `im Mai` = "mayısta"; üretici kesin izlenmedi. Kapı yalnız gün dosyasındaki maddeleri okuyor. |
| "älter" | 4. gün h5, boşluk | `lx:alt` kartının sözlük eşdizimi `älter als ich`. Gün dosyasında yok; planlayıcının ürettiği adım. |

Sonuç:
- Kapının 1. hafta bulguları gerçek sorunu göstermiyor. 25 maddenin hepsi ya karşı sorunun gürültüsü ya da eski biçimin sıra farkı.
- Gerçek sorunlar planlayıcının sözlükten kurduğu adımlarda. Onları yalnız yürüyüş (`ogrenci_akis.py`) görüyor.
- 1. haftayı `--hepsi`'ye sokmak KAPI'yı yalnız yanlış alarmla kırar. Bu yüzden 1. hafta ayrı koşuda kalıyor ve atlandığı çıktının sonunda yazıyor.

## Takip
- D-1'in iki gerçek maddesi için #12'de [İÇ] isteği açıldı. Çözüm yeri sözlük eşdizimi ya da planlayıcının eşdizim süzgeci olabilir.
- Kapı iyileştirmesi (öneri, bu PR'da yok):
  - 1. haftanın 5 halkalı günlerinde durak sırası planlayıcıdan alınsın.
  - Yalnız soru eksiği olan madde "kesin" yerine "anlaşılmayan karşı soru" sayılsın (`hafta-kapisi.ts` ~195).
