# Sıraya koy (yapboz) — accepted[] kelime sırası taraması

İnceleyen: dilbilimci-ajan · tarih: 2026-11-29 · içerik dosyaları DEĞİŞTİRİLMEDİ (ekleme baş geliştiricide; yeni kabuller listenin SONUNA, `accepted[0]` hedef cümle olarak kalır).

## Kapsam ve türün koddan doğrulanması
- Tür adı `"k": "order"` (`web/src/core/ders.ts` KURMA, `web/src/core/akis.ts` `tur: "order"`). Ders/temel ekranı: `web/src/ui/drill.tsx` `OrderChips` — taşlar `de` içindeki `" / "` parçalarıdır; cevap `drillVerdict` ile `accepted[]`e karşı `norm()`/`esEsit()` ile karşılaştırılır. **Sıra duyarlıdır**; büyük/küçük harf ve noktalama yok sayılır.
- Sonuç: `accepted[]`te olmayan doğru sıra = haksız ret.
- Taranan: içerikteki bütün sabit `order` maddeleri = **82** (`content/v2/temel/` 40, `content/v2/m1/hafta-sonu-testi*.json` 15, `content/v2/domains/*/scenarios/` 27). `m1/gun-*.json` dosyalarında `k:"order"` maddesi **yok** (orada yapboz, akışta dinamik kuruluyor; aşağıda "Kapsam dışı" bölümüne bakın).

## Özet sayılar
| | |
|---|---|
| Taranan madde | 82 |
| Ek kabul önerilen madde | **18** (eklenecek sıra sayısı 22) |
| Mevcut accepted'da şüpheli sıra | 3 madde (m1:14:t08, m1:07:t02, m1:49:t10) |
| `norm()` sonrası birbirinin aynısı olan kabul (yalnız "!" / "?" / küçük harf farkı) | 9 madde |
| Ek kabulü olmayan, tam madde | 64 |

## Uygulanan ölçüt (tutarlılık için)
1. **Kabul:** aynı anlamdaki Vorfeld değişimi (zaman ya da yer zarfı başta), konuşmada doğal olan nesne öne alma (ör. "Die Tasse möchte ich zurückgeben."), *bitte*nin içerikte zaten kabul edilen yerleri (başta "Bitte, …" ya da sonda "…, bitte?"; m1:70:t11 ve d12/d13 örnekleri), sağ parantezi olmayan cümlede orta alanda zaman öbeğinin sona kayması (içerikte zaten var: r0:02:d11 "Ich habe Urlaub im August.", r0:08:d14).
2. **Kabul edilmez:** soru → bildirme ya da emir → bildirme değişimi; zamir ya da yüklem öne alındığında karşıtlık vurgusu doğuran sıra; ortaç ya da ayrılan önek sağ parantezinin arkasına konan öbek (Ausklammerung: "Es hat angefangen am Montag").

## Tablo A — eklenecek sıralar
| # | Dosya | Madde | İstem | Mevcut accepted | Eklenecek sıra(lar) | Gerekçe |
|---|---|---|---|---|---|---|
| 1 | domains/arzt/scenarios/01-beschwerden.json | d09 | Dünden beri karnım ağrıyor. | Ich habe seit gestern Bauchschmerzen. · Seit gestern habe ich Bauchschmerzen. | **Ich habe Bauchschmerzen seit gestern.** · **Bauchschmerzen habe ich seit gestern.** | Muayenede ikisi de çok sık; sağ parantez yok (r0:02:d11 ile aynı tür). İkincisi şikâyeti öne alan doğal cevap. |
| 2 | domains/arzt/scenarios/01-beschwerden.json | d10 | Pazartesi başladı. | Es hat am Montag angefangen. · Am Montag hat es angefangen. | **Angefangen hat es am Montag.** | Anlatımda çok doğal ("Angefangen hat's am Montag"); "ne zaman başladı?" sorusunun cevabı, vurgu Montag'da kalıyor. |
| 3 | domains/essen/scenarios/m1-weihnachtsmarkt.json | d06 | Bardağı geri vermek istiyorum. | Ich möchte die Tasse zurückgeben. | **Die Tasse möchte ich zurückgeben.** | Depozitolu bardağı uzatırken çok doğal; nesne öne alınmış ama anlam aynı. |
| 4 | domains/strategie/scenarios/01-nicht-verstanden.json | d09 | Biraz daha yavaş konuşur musunuz? | Würden Sie bitte etwas langsamer sprechen? · Würden Sie etwas langsamer sprechen, bitte? | **Bitte, würden Sie etwas langsamer sprechen?** | *bitte* başta; m1:70:t11'de "Bitte, können Sie mir helfen?" kabul ediliyor, tutarlılık. |
| 5 | domains/strategie/scenarios/01-nicht-verstanden.json | d10 | Almancam henüz o kadar iyi değil. | Mein Deutsch ist noch nicht so gut. · So gut ist mein Deutsch noch nicht. | **Noch ist mein Deutsch nicht so gut.** | "henüz" öne alınmış, doğal ("…, aber ich lerne"); d12 "Noch habe ich nichts genommen." ile tutarlı. |
| 6 | domains/strategie/scenarios/01-nicht-verstanden.json | d11 | Sadece Montag'ı anladım. | Ich habe nur Montag verstanden. · Nur Montag habe ich verstanden. | **Verstanden habe ich nur Montag.** | Konuşmada sık; anlam "anladığım tek şey Montag", istemle aynı. |
| 7 | domains/strategie/scenarios/01-nicht-verstanden.json | d12 | Bunu daha basit söyleyebilir misiniz? | Können Sie das bitte einfacher sagen? · Können Sie das einfacher sagen, bitte? | **Können Sie bitte das einfacher sagen?** · **Bitte, können Sie das einfacher sagen?** | d13 ve r0:10:d13'te "bitte das" sırası kabul ediliyor; *bitte* başta m1:70:t11 ile tutarlı. |
| 8 | domains/strategie/scenarios/01-nicht-verstanden.json | d13 | Bunu bana yazabilir misiniz? | Können Sie mir das bitte aufschreiben? · Können Sie mir das aufschreiben, bitte? · Können Sie mir bitte das aufschreiben? | **Bitte, können Sie mir das aufschreiben?** | *bitte* başta (tutarlılık). |
| 9 | domains/telefon/scenarios/01-arzttermin.json | d08 | Randevu almak istiyorum. | Ich möchte gern einen Termin machen. | **Einen Termin möchte ich gern machen.** | r0:09:d14'te "Einen Termin möchte ich machen." kabul; telefonda doğal. |
| 10 | domains/telefon/scenarios/01-arzttermin.json | d09 | Daha erken olur mu? | Geht es auch früher? | **Geht es früher auch?** | freizeit d07'de "Geht's morgen auch?" kabul; aynı yapı, aynı anlam. |
| 11 | domains/telefon/scenarios/01-arzttermin.json | d10 | Bu bana maalesef uymuyor. | Das passt mir leider nicht. · Leider passt mir das nicht. | **Mir passt das leider nicht.** | Çok sık kullanılan sıra ("Mir passt das nicht so gut"); anlam aynı. |
| 12 | domains/telefon/scenarios/01-arzttermin.json | d11 | Bugün gelebilir miyim? | Kann ich heute noch kommen? | **Kann ich noch heute kommen?** | Doğal; "daha bugün" anlamı istemle örtüşüyor. |
| 13 | domains/telefon/scenarios/01-arzttermin.json | d12 | Biraz daha yavaş konuşabilir misiniz? | Könnten Sie bitte etwas langsamer sprechen? · Könnten Sie etwas langsamer sprechen, bitte? | **Bitte, könnten Sie etwas langsamer sprechen?** | 4. satırla aynı gerekçe. |
| 14 | m1/hafta-sonu-testi-02.json | m1:14:t02 | Hesabı rica ediyoruz. | Wir hätten gern die Rechnung. · Die Rechnung hätten wir gern. · Wir hätten gern die Rechnung! | **Wir hätten die Rechnung gern.** | Lokantada çok sık ("Wir hätten die Rechnung gern, bitte"); belirli nesne *gern*den önce doğal. |
| 15 | m1/hafta-sonu-testi-03.json | m1:21:t11 | Babanız da hasta mı? | Ist Ihr Vater auch krank? (+2 norm kopyası) | **Ist auch Ihr Vater krank?** | Türkçedeki "da" *Babanız*a bağlı; "auch Ihr Vater" tam bu odağı veriyor, doğal. |
| 16 | m1/hafta-sonu-testi-04.json | m1:28:t02 | Ev istasyona uzak değil. | Das Haus ist nicht weit vom Bahnhof. (+2 norm kopyası) | **Das Haus ist vom Bahnhof nicht weit.** · **Vom Bahnhof ist das Haus nicht weit.** | İkisi de günlük konuşmada doğal ve aynı anlamda; yer öbeği orta alanda ya da başta. |
| 17 | m1/hafta-sonu-testi-05.json | m1:35:t02 | Yarın saat altıda kalkıyorum. | Ich stehe morgen um sechs auf. · Morgen stehe ich um sechs auf. · Um sechs stehe ich morgen auf. | **Morgen um sechs stehe ich auf.** | "Morgen um sechs" tek zaman öbeği olarak başta, çok doğal. |
| 18 | temel/r0-10-buchstabieren.json | r0:10:d13 | Bunu harf harf söyleyebilir misiniz? | Können Sie das bitte buchstabieren? · Können Sie bitte das buchstabieren? | **Können Sie das buchstabieren, bitte?** · **Bitte, können Sie das buchstabieren?** | Diğer *bitte* maddelerinde iki sıra da kabul; burada yok, haksız ret riski. |

## Tablo B — mevcut accepted'da şüpheli sıra (öneri, karar baş geliştiricide)
| Dosya | Madde | Sıra | Sorun | Öneri |
|---|---|---|---|---|
| m1/hafta-sonu-testi-02.json | m1:14:t08 | Sie kann ich nicht hören. | Zamir öne alınınca karşıtlık vurgusu doğuyor ("başkasını duyuyorum, sizi duyamıyorum"); ayrıca *Sie* "onu/onları" diye de okunabiliyor. İstem nötr. | Çıkarılsın. |
| m1/hafta-sonu-testi.json | m1:07:t02 | Kommen kann ich morgen nicht. | Yüklem öne alınınca karşıtlık doğuyor ("gelemem ama başka bir şey olur"); istem nötr. | Çıkarılsın ya da kalsın; kalırsa aynı vurgudaki "Ich kann nicht morgen kommen." için de karar verilmeli (tutarlılık). |
| m1/hafta-sonu-testi-07.json | m1:49:t10 | Am Abend nehmen Sie zwei Tropfen. | İstem emir kipi ("alın"), bu sıra bildirme kipi. Doktor talimatında doğal olsa da görev kuralı "emir değişmeden". m1:35:t08'de "Sie biegen … ab" kabul edilmediği için tutarsız. | Kalsın ama not düşülsün; ya iki maddede de bildirme kipi kabul edilsin ya da ikisinde de edilmesin. |

## Tablo C — kabul EDİLMEYEN sıralar (gerekçeli) ve öğrencinin sık düşeceği yanlış sıralar
| Dosya | Madde | Kabul edilmez (gerekçe) | Sık yanlış (bir satır) |
|---|---|---|---|
| arbeit/m1-weihnachtsfeier.json | d06 | — | *Was Sie machen an Weihnachten?* (yüklem 2. yerde değil; Türkçe/yan cümle sırası) |
| arbeit/m1-weihnachtsfeier.json | d07 | *Ich gebe Ihnen Bescheid bis Mittwoch.* (Bescheid geben bütünü parantezin arkasına öbek; konuşmada duyulur ama ölçüt 2) · *Ihnen gebe ich …* (karşıtlık) | *Ich gebe bis Mittwoch Ihnen Bescheid.* (zamir zarftan sonra) |
| arbeit/m1-weihnachtsfeier.json | d08 | *Hast du einen Namen schon gezogen?* (belirsiz nesne *schon*dan önce doğal değil) | *Hast du schon gezogen einen Namen?* (ortaç sonda değil) |
| arzt/01-beschwerden.json | d10 | *Es hat angefangen am Montag.* (parantezin arkasına öbek) | aynı |
| arzt/01-beschwerden.json | d11 | — | *Wenn ich schlucke, es tut weh.* (yan cümleden sonra yüklem gelmeli) |
| arzt/01-beschwerden.json | d12 | *Nichts habe ich noch genommen.* (doğal değil) | *Ich habe nichts noch genommen.* |
| arzt/01-beschwerden.json | d13 | *Sehr stark sind die Schmerzen.* (yazı diline özgü vurgu; istem nötr) | — |
| essen/m1-weihnachtsmarkt.json | d06 | — | *Ich möchte zurückgeben die Tasse.* (mastar sonda olmalı) |
| freizeit/m1-gluehwein-einladung.json | d06 | — | *Wann wir treffen uns?* |
| strategie/01-nicht-verstanden.json | d08 | — | *Ich habe nicht das verstanden.* (*nicht* zamirden önce) |
| strategie/01-nicht-verstanden.json | d10 | — | *Mein Deutsch ist nicht noch so gut.* |
| strategie/01-nicht-verstanden.json | d13 | *Können Sie bitte mir das aufschreiben?* (vurgusuz *mir* *bitte*den önce gelir; doğal değil) | — |
| telefon/01-arzttermin.json | d08 | *Gern möchte ich einen Termin machen.* (yapmacık vurgu) · *Ich möchte einen Termin gern machen.* (anlam "seve seve yaparım"a kayıyor) | *Ich möchte gern machen einen Termin.* |
| telefon/01-arzttermin.json | d13 | *Passt Ihnen um halb zehn Donnerstag?* (gün saatten önce gelir) | aynı |
| m1/hafta-sonu-testi-02.json | m1:14:t02 | *Gern hätten wir die Rechnung.* (yapmacık vurgu) | — |
| m1/hafta-sonu-testi-02.json | m1:14:t08 | — | *Ich kann nicht Sie hören.* |
| m1/hafta-sonu-testi-04.json | m1:28:t02 | *Nicht weit vom Bahnhof ist das Haus.* (betimleme metni vurgusu) | *Das Haus ist weit nicht vom Bahnhof.* |
| m1/hafta-sonu-testi-05.json | m1:35:t02 | — | *Ich stehe auf morgen um sechs.* (ayrılan önek sonda olmalı) · *Ich stehe um sechs morgen auf.* (genel zaman özelden önce) |
| m1/hafta-sonu-testi-05.json | m1:35:t08 | *Sie biegen an der zweiten Ampel rechts ab.* (yol tarifinde doğal ama istem emir; kip değişiyor) · *Rechts biegen Sie …* (karşıtlık) | *Biegen Sie an der zweiten Ampel ab rechts.* |
| m1/hafta-sonu-testi-06.json | m1:42:t02 | *Ich habe einen Rock am Samstag gekauft.* (belirsiz nesne zarftan önce, doğal değil) | *Ich habe gekauft am Samstag einen Rock.* |
| m1/hafta-sonu-testi-10.json | m1:70:t05 | *Schwimmen konnte ich früher nicht.* (karşıtlık) | *Früher ich konnte nicht schwimmen.* (yüklem 2. yerde) |
| m1/hafta-sonu-testi-10.json | m1:70:t11 | *Können Sie bitte mir helfen?* (doğal değil) | — |
| m1/hafta-sonu-testi.json | m1:07:t02 | *Ich kann nicht morgen kommen.* (karşıtlık: "yarın değil, başka gün"); Tablo B'ye bakın | aynı; öğrencinin en sık kurduğu sıra |
| temel/r0-01-tage.json | r0:01:d11 | — | *Welcher Tag heute ist?* |
| temel/r0-08-sein-haben.json | r0:08:d13 | — | *Ich bin nicht morgen da.* |
| temel/r0-09-modalverben.json | r0:09:d13 | — | *Ich kann kommen morgen.* |
| temel/r0-10-buchstabieren.json | r0:10:d12 | — | *Wie man schreibt das?* |
| temel/r0-11-praesens.json | r0:11:d15 | *Du wohnst hier?* (tonlamayla soru; biçim bildirme, kural "soru değişmeden") | — |
| temel/r0-11-praesens.json | r0:11:d16 | *In die Praxis gehe ich morgen.* (yerde vurgu) | *Ich gehe in die Praxis morgen.* |

## Tablo D — `norm()` sonrası aynı olan kabuller (ek sıra değildir)
m1:14:t02, m1:14:t08, m1:21:t02, m1:21:t11, m1:28:t02, m1:42:t08, m1:49:t10, m1:54:t10, m1:70:t05 — "!" eklenmiş, "?" düşürülmüş ya da küçük harfle yazılmış kopyalar (`norm()` noktalamayı ve harf büyüklüğünü siler). Zarar vermez ama "accepted ≥3" sayımını şişirir. m1:21:t02, m1:54:t10 ve m1:21:t11'de gerçekte tek bir sıra kabul ediliyor (m1:21:t11'e Tablo A 15. satırdaki ekleme önerildi; diğer ikisinde ikinci doğru sıra yok).

## Kalan 64 madde — ek kabul yok
Geri kalan maddelerde verilen taşlarla kurulabilecek doğal ve doğru sıraların hepsi zaten `accepted[]`te var ya da taşlar tek sıraya izin veriyor (W-soruları, evet/hayır soruları, sayı/tarih öbekleri). Hepsi kontrol edildi: arbeit d06/d08, arzt d08/d11/d12/d13, essen d07/d08, freizeit d06–d08, strategie d08, telefon d13, m1:21:t02, m1:35:t08, m1:42:t02/t08, m1:49:t03/t10, m1:54:t10, m1:70:t05/t11, m1:07:t02 ve temel r0-01…r0-11'de r0:10:d13 dışındaki bütün `order` maddeleri.

## Kapsam dışı (baş geliştiriciye not; içerik değil, kod)
- Akıştaki dinamik yapboz (`web/src/ui/soru/AkisAdim.tsx` `YapbozAdimi`, `web/src/core/akis.ts` `tur:"order"`) sabit madde değil; cümleyi halka `gorev_cumleleri`nden ya da sözlük örneklerinden seçiyor. `web/src/screens/Akis.tsx:292`'de sözlük örnekleri `accepted: [e.de]` (TEK sıra) ile yükleniyor; böyle bir cümle yapboza düşerse her alternatif sıra reddedilir. `gun-*.json` içinde 1685 görev cümlesinin 1100'ünde zaten sıra varyantı var; geri kalan 585 ayrı bir taramada ele alınmalı.
- `YapbozAdimi` karşılaştırmayı `norm()` olmadan yapıyor (yalnız küçük harf); ümlaut/ß farkı yok çünkü taşlar sabit, sorun değil.

## Sonuç
KAPANDI (tarama). Hata oranı: 18 eksik kabulü olan madde + 3 şüpheli kabul / 82 madde ≈ 0,26.
