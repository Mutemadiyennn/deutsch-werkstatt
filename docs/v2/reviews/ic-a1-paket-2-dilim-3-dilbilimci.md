# A1 onarımı 2. paket, dilim 3 (DENETİM-A1 P1-4: sınav konu sözcükleri): dilbilimci incelemesi

- Konu: commit `5366da6c` (yazar). Fark yalnız `content/v2/registry/lexicon/batch-019.json`, `SOURCES.md` ve `content/v2/m1/gun-10, 12, 13, 15, 16, 18, 19.json` için okundu. `curriculum/*.json` okunmadı ve değiştirilmedi.
- İnceleyen: dilbilimci-ajan · tarih: 2026-11-28
- Gün dosyalarında yalnız farktaki maddelere bakıldı. Bu yüzden günlerin `review.status` alanı değişmedi, `draft` kaldı. batch-019 tam incelendi ve dil incelemesi kapandı. `okur` alanı yazılmadı, okur adımı sonra gelecek. Bu yüzden `status` şimdilik `draft` (bkz. Sonuç).

## İncelenen maddeler: 59

| Dosya | Madde | Adet |
|---|---|---|
| batch-019 | 9 kart: Glas, Papier, Kuli, Internet, E-Mail, Mittagessen, Abendessen, Sport, Fußball (her kartın collocations, mistakes_tr, examples, exp, forms alanları) | 9 |
| gun-10 | `m1:10:h3` (1 kalıp, Papier ×3), `m1:10:s12` | 5 |
| gun-12 | `m1:12:h1` (1 kalıp, Glas ×3), `m1:12:s12` | 5 |
| gun-13 | `m1:13:h1` (1 kalıp, Kuli ×3, Koffer ×2), `m1:13:s12` | 7 |
| gun-15 | `m1:15:h2` (1 kalıp, Mittagessen ×2, Abendessen ×2), `m1:15:h5` (1 kalıp, Internet ×3), `m1:15:s8`, `m1:15:s12` | 11 |
| gun-16 | `m1:16:h2` (1 kalıp, E-Mail ×3), `m1:16:s7` | 5 |
| gun-18 | `m1:18:h1` (2 kalıp, 7 görev cümlesi, 1 sahne satırı), `m1:18:s7` | 11 |
| gun-19 | `m1:19:h1` (1 kalıp, Sport ×2, Fußball ×2), `m1:19:s12` | 6 |
| SOURCES.md | @ satırı | (sayılmadı) |

## Bulgular: 26 (P0 yok, 8 P1, 18 P2). Hepsi düzeltildi.

### P1

| # | Dosya | Kimlik | Önce → Sonra | Gerekçe |
|---|---|---|---|---|
| 1 | gun-16 | `m1:16:s7` accepted_adsiz | 3 biçim → 8 biçim (accepted'ın adsız hâli, tamamı) | Ad girilmemiş profilde uygulama `accepted` yerine `accepted_adsiz` kullanır (`packages/shared/src/adsiz.ts`). Liste kısaydı. **Können Sie bitte buchstabieren?**, **Können Sie die Adresse buchstabieren?** gibi doğru cevaplar adsız profilde reddedilirdi. |
| 2 | gun-18 | `m1:18:s7` accepted_adsiz | 3 biçim → 10 biçim | Aynı sorun. |
| 3 | gun-18 | `m1:18:s7` accepted | eklendi: **Wann machen Sie am Samstag auf und wann zu?**, **Um wie viel Uhr machen Sie am Samstag auf? Und wann machen Sie zu?**, **Wann macht ihr am Samstag auf? Und wann macht ihr zu?**, **Wann machst du am Samstag auf? Und wann machst du zu?**, **Wann haben Sie am Samstag offen?** | Salona telefonda **ihr** ile sormak çok doğal. Luka sıcak biri ve telefonu kendisi açıyor, **du** da olur. **auf und wann zu** kısaltması konuşmada çok sık. Anlamı doğru her cevap kabul edilir (PEDAGOGY §1.9). |
| 4 | gun-12 | `m1:12:h1` "Wir hätten gern zwei Glas Wasser." | eklendi: **Wir hätten gern zwei Gläser Wasser.**, **Zwei Gläser Wasser, bitte.** | Siparişte **zwei Glas Wasser** de, **zwei Gläser Wasser** de doğru. Kartın kendisi çoğulu **Gläser** diye öğretiyor. Bu biçimi kuran öğrenci haksız yere reddedilirdi. |
| 5 | gun-15 | `m1:15:h5` "Haben Sie hier Internet?", `m1:15:s8` | eklendi: **Gibt es hier Internet?** (s8'de **Guten Tag!** ile de), **Haben Sie hier WLAN?**, **Gibt es hier WLAN?** | Kart **Gibt es hier Internet?** biçimini collocation ve boşluk olarak öğretiyor (**es gibt** 14. günde öğretildi). Kafede en sık duyulan söz de **WLAN**. Kartın mistakes_tr satırı bunu söylüyor. İkisi de listede yoktu. |
| 6 | gun-19 | `m1:19:h1` Fußball ×2, `m1:19:s12` | eklendi: **Tobi schaut gern Fußball.**, **Schaust du am Samstag Fußball?**, **Nein, aber er schaut gern Fußball.**, **Nein, er macht keinen Sport, aber er schaut gern Fußball.** | Bavyera'da futbol izlemek için en sık **schauen** denir. Kart **Fußball schauen** biçimini kendisi öğretiyor. Bu biçimle cevap veren öğrenci reddedilirdi. s12 why_tr'ye bir cümle eklendi: **Er schaut gern Fußball** da doğru. |
| 7 | batch-019 | lx:Sport collocation 4, örnek 6, boşluk 5, mistakes_tr 3 | **Sport im Fernsehen sehen**, **Am Abend sieht er Sport im Fernsehen.**, "O spor izliyor derken **er sieht Sport** denir" → **zum Sport gehen**, **Am Abend geht Basti zum Sport.**, **Am Abend geht Basti zum ___.**, "Spora gidiyorum derken **Ich gehe Sport** yanlış. Doğrusu **Ich gehe zum Sport**." | **Sport sehen** doğal bir bileşim değil. Konuşmada **Sport schauen** ya da **sich Sport anschauen** denir, ama **schauen** 19. günde öğretilmemiş. **zum Sport gehen** hem çok sık hem de öğretilmiş sözcüklerle kuruluyor. Basti'nin spor salonu müdavimi olması WORLD ile uyumlu. |
| 8 | SOURCES.md | @ satırı | kaynak "açılamadı, dilbilimci doğrulasın", adres `/at_Zeichen` → Duden At-Zeichen [ˈɛt…] (https://www.duden.de/rechtschreibung/At_Zeichen) ve Duden Sprachratgeber (söylerken açık **e**, & ile karışmasın: https://www.duden.de/sprachwissen/sprachratgeber/Das-Zeichen) | Olgusal iddia kaynaksızdı ve yazarın verdiği adres yanlıştı (küçük harf). İki sayfa okundu ve iddia doğrulandı. |

### P2

| # | Dosya | Kimlik | Önce → Sonra | Gerekçe |
|---|---|---|---|---|
| 9 | batch-019 | lx:Kuli register, mistakes_tr 2 | neutral → **informal**. "Konuşmada çoğu zaman Kuli denir." → "**Sie** derken bile çoğu zaman **Kuli** denir." | Duden: Kuli, Gebrauch umgangssprachlich (https://www.duden.de/rechtschreibung/Kuli_Stift). Mathe, Job gibi kısaltmalar da depoda informal. Ama kelime **Sie** ile resmî ortamda da rahatça kullanılır. Öğrenci bunu bilmeli, yoksa çekinir. |
| 10 | batch-019 | lx:E-Mail mistakes_tr 1 | eklendi: "Güneyde bazen **das E-Mail** de duyarsın." | Duden: "die E-Mail; auch das E-Mail", nötr biçim güney Almanca, Avusturya ve İsviçre kullanımı (https://www.duden.de/rechtschreibung/E_Mail). Yalnız anlamak için. Üretimde **die** öğretiliyor. SOURCES'a satır eklendi. |
| 11 | batch-019 | lx:Internet boşluk 1 hint_tr | "artikel gelmez" → "önüne **ein** gelmez" | OD-9.2 md. 3: terim kullanılmaz, örnekle gösterilir. |
| 12 | batch-019 | lx:Mittagessen, lx:Abendessen unit/can_do | `u:m1:18` / `cd:m1:18` → `u:m1:15` / `cd:m1:15` | İki kart 15. günde öğretiliyor (`m1:15:h2`), 18. günde değil. |
| 13 | batch-019 | lx:Glas mistakes_tr 4 | "Siparişte **zwei Glas Wasser** de denir." → "Siparişte **zwei Glas Wasser** de, **zwei Gläser Wasser** de denir." | Bulgu 4 ile uyum. İki biçim de doğru. |
| 14 | gun-10 | `m1:10:h3` Papier 2 tr | "Sende kâğıt var mı Ioana?" → "Sende kâğıt var mı, Ioana?" | Türkçede hitaptan önce virgül konur. |
| 15 | gun-10 | `m1:10:s12` accepted | eklendi: **Nein, leider nicht.**, **Nein, ich hab kein Papier.** | Anlamı doğru, kısa ve çok doğal cevaplar. |
| 16 | gun-12 | `m1:12:h1` Glas 1 tr | "Bir bardak su rica ediyorum, lütfen." → "Bir bardak su alabilir miyim, lütfen?" | "rica ediyorum" ile "lütfen" yan yana fazla. Kartın örnekleriyle aynı çeviri. |
| 17 | gun-12 | `m1:12:s12` accepted | eklendi: **Ich nehme ein Glas Wasser.** | Kafede sipariş için çok sık. |
| 18 | gun-13 | `m1:13:s12` situation_tr, accepted | "Havuzun girişinde bir bavul ve bir kalem var." → "Kurstan sonra sınıfta bir bavul ve bir kalem kalmış." · eklendi: **Nein, das ist nicht mein Koffer. Das ist mein Kuli.**, **Nein, das ist nicht meiner. Aber der Kuli ist meiner.** | Yüzme havuzunun girişinde bavul gerçekçi değil. Ioana kurstan arkadaş (WORLD), sınıf daha doğal. **aber** olmadan da cevap doğru. |
| 19 | gun-15 | `m1:15:s12` situation_tr, accepted | "Derya bugün ne zaman yemek yediğinizi soruyor." → "Bugün cuma, akşam kutlama var. Derya ne zaman yemek yiyeceğinizi soruyor." · eklendi: **Um zwölf gibt es Mittagessen und um sieben Abendessen.**, **Mittagessen gibt es um zwölf, Abendessen um sieben.** | İş arkadaşının akşam yemeğini de sorması bağlamsız kalıyordu. Aynı günün h2 halkasındaki cuma kutlamasına bağlandı. **es gibt** ile cevaplar doğru ve öğretilmiş. |
| 20 | gun-15 | `m1:15:h5` kalıp | **Haben Sie hier Internet? – im Internet** → **Haben Sie hier Internet? – Gibt es hier Internet? – im Internet** (tr buna göre) | Kart iki soruyu da öğretiyor. Kalıp kartla uyumlu. |
| 21 | gun-15 | `m1:15:h5` "Ist die Information im Internet?" | eklendi: **Steht die Information im Internet?**, **Gibt es die Information im Internet?** | Bu soru için en doğal biçim **steht**. |
| 22 | gun-15 | `m1:15:h2` "Mittagessen um zwölf! Kommst du mit?" | eklendi: **Um zwölf gibt es Mittagessen. Kommst du mit?** | Kartın ilk örneğiyle aynı, doğru biçim. |
| 23 | gun-16 | `m1:16:h2` E-Mail 1, 3 | eklendi: **Haben Sie meine E-Mail bekommen?** · **Die E-Mail ist für Frau Huber, bitte.** → **Das ist eine E-Mail für Frau Huber.** | **bekommen** ile soru en standart biçim. Sondaki **bitte** bu cümlede doğal değil. |
| 24 | gun-16 | `m1:16:s7` accepted | eklendi: **Können Sie mir Ihre E-Mail-Adresse buchstabieren?**, **Wie ist Ihre E-Mail-Adresse? Buchstabieren Sie bitte.** | Çok sık duyulan iki doğru biçim. |
| 25 | gun-18 | `m1:18:h1` aufmachen 1, aufmachen 2, zumachen 1, zumachen 2 | eklendi: **Machst du bitte auf?** · tr: "Cumartesi Luka saat sekizde açmak zorunda." → "Luka cumartesi salonu saat sekizde açmak zorunda." · "Luka saat on ikide kapatmak zorunda." → "Luka salonu saat on ikide kapatmak zorunda." · "Luka bugün saat altıda kapatmak zorunda." → "Luka bugün salonu erkenden, saat altıda kapatmak zorunda." | Türkçede "açmak / kapatmak" nesnesiz kalınca eksik duruyor. **schon um sechs** içindeki "erken" anlamı çeviride yoktu. **Machst du bitte auf?** kapı için en doğal rica. |
| 26 | gun-18 | `m1:18:s7` why_tr | "Soruda **machen** öne gelir" → "**Wann** sonrası **machen** gelir" | **machen** soruda en başta değil, **Wann**dan sonra geliyor. Eski cümle yanlış kural öğretebilirdi. |

## Lex'in açık soruları

1. **@ nasıl okunur?** Duden: At-Zeichen, söylenişi [ˈɛt…]. Sprachratgeber: & işaretiyle karışmasın diye açık **e** ile söylenir. "ät" doğru, kartta kaldı. Türkçede de @ için "et" denir, kartın benzetmesi yerinde.
2. **Güneyde das E-Mail?** Duden doğruluyor (bulgu 10). Kartta yalnız anlamak için tek cümle olarak var. Öğretilen biçim **die E-Mail**.
3. **Papiere = belgeler, kimlik?** Doğru. Duden, Papier: 2. Schriftstück, 3. Ausweis, Personaldokument, "meist im Plural" (https://www.duden.de/rechtschreibung/Papier). SOURCES'a satır eklendi.
4. **Kuli register?** Duden: umgangssprachlich. Register **informal** yapıldı, ama kart Sie ile de kullanılabildiğini söylüyor (bulgu 9).

## Denetlenen, sorun yok

- Artikel ve çoğullar Duden ile uyumlu: das Glas/Gläser, das Papier/Papiere, der Kuli/Kulis, das Internet (çoğulu yok), die E-Mail/E-Mails, das Mittagessen, das Abendessen (çoğul değişmez), der Sport, der Fußball/Fußbälle. **ein Glas Wasser** (araya von girmez), **kein Papier**, **keinen Kuli** (-i hâli) doğru.
- Ayrılan fiil: kalıplarda iki sıra da var (**Wir machen um … auf**, **Um … machen wir zu**), görev cümlelerinde **muss … aufmachen** (fiil sonda, bitişik) ile **macht … auf** (fiil ikinci, **auf** sonda) ikisi de doğru gösteriliyor. Boşlukların her birinde tek `___` ve tek cevap var.
- WORLD ile uyum: Ioana kurstan arkadaş ve öğrenciyle **du**, Tobi ve Derya iş arkadaşı, Luka Salon Haarwerk'te kuaför, Basti spor salonu müdavimi, Sabine Huber Dr. Weber'in muayenehane sekreteri. Telefon maddesi (`m1:16:s7`) öğrencinin kendi aile hekiminin muayenehanesinde geçiyor (H4).
- D-061: öğrencinin söylediği satırlarda sabit ad ya da cinsiyet yok. `{name}` geçen iki maddenin adsız biçimi artık tam (bulgu 1, 2).
- Her üretim maddesinde accepted ≥3. İngilizce köprü yok. Bairisch yok. Kişisel bilgi, kurs ya da kitap adı yok.

## Kalan şüpheler (engel değil)

- WORLD'de Tobi için "hafta sonu futbol ve dağ" yazıyor. `m1:19:s12` "Tobi spor yapmıyor" diyor. Dağ yürüyüşünü çoğu kişi spor saymaz, çelişki zayıf. Karar baş geliştiricinin.
- `m1:15:s8` eskiden **keine Lust** üretimini soruyordu, şimdi internet sorusu. Gün sınavında **Lust** üretimi azaldı. Bu bir dil hatası değil, kapsama kararı.
- `m1:16:s7` sorusu **Praxis Dr. Weber, Huber, guten Tag?** diyor, WORLD'deki sık ifade **grüß Gott?**. İkisi de doğru. Değiştirilmedi.
- İlk denenen Duden adresi (`https://www.duden.de/rechtschreibung/at_Zeichen`) izin beklerken zaman aşımına uğradı. Doğru adres (`/At_Zeichen`) açıldı ve okundu.

## Okur 1. tur düzeltmeleri

Okur 1. turda 7 metni geri gönderdi (`docs/v2/reviews/okur/ic-a1-paket-2-dilim-3.md`). Bir kapsam dışı not da vardı. Hepsi düzeltildi.

| # | Kimlik | Önce → Sonra |
|---|---|---|
| 1 | `m1:15:s8` why_tr | "Evet ya da hayır sorusunda fiil başa gelir: …" → "Evet ya da hayır diye sorarken **Haben Sie** başa gelir: **Haben Sie hier Internet?**" (terim yok) |
| 2 | lx:Papier mistakes_tr[2] | "Çoğul **Papiere** …" → "Birden çok **Papiere** çoğu zaman belgeler ya da kimlik demektir: …" |
| 3 | lx:Kuli mistakes_tr[3] | "… **kalemim** derken ek sona gelir. …" → "Türkçede **kalemim** dersin. Almancada **mein** kelimenin önüne gelir: **mein Kuli**, **dein Kuli**." |
| 4 | lx:Mittagessen mistakes_tr[1] | "İsim olarak … bitişik yazılır. Fiille … ayrı yazılır." → "**das Mittagessen** tek kelime yazılır. **Ich esse zu Mittag** derken ise **zu Mittag** ayrı yazılır." (örnekle) |
| 5 | lx:Mittagessen forms[1] / forms[4] hint_tr | ikisi de "Öğle yemeğinde derken …" → forms[1]: "Öğle yemeğinde ne var diye sorarken **zum Mittagessen** denir." · forms[4]: "Öğle yemeği yerken, sofrada derken **beim Mittagessen** denir." (aynı Türkçeye iki cevap verilmiyor) |
| 6 | lx:Abendessen mistakes_tr[2] | "… **zum Abendessen einladen** olur. **ein** cümlenin sonuna gider." → "Akşam yemeğine çağırırken **zum Abendessen** dersin: **Frau Brandl lädt mich zum Abendessen ein**." (tek fikir, örnek kartın kendi cümlesi) |
| 7 | lx:Fußball mistakes_tr[2] | "Çoğulu **Fußbälle** yalnız toplar için kullanılır." → "Birden çok top için **Fußbälle** denir." |
| 8 | `m1:18:h1` sahne soru q_tr (kapsam dışı not) | "Ioana, Luka'yı arayınca ne olduğunu söylüyor?" → "Ioana ne diyor: Luka'yı arayınca ne olur?" (virgül Ioana'ya hitap gibi okunuyordu) |

Bu turdan sonra komutlar yeniden koşuldu. Sonuçlar aşağıda, değişmedi.

## Komutlar

- `npm run content:validate` → 0 hata, 338 uyarı (incelemeden önceki sayı da 338; değişen maddeler için yeni uyarı yok)
- `node --experimental-transform-types content/tools/dikis-kos.ts` → İhlal: 0
- `node --experimental-transform-types content/tools/hafta-kapisi-kos.ts --hepsi` → öğretilmeden istenen 0 (kesin 0, sınırda 0), hafta sonu testi %100

## Sonuç: KAPANDI

Dil incelemesi kapandı. batch-019 `review` alanı: `status: "draft"`, `by: "dilbilimci-ajan"`, `at: "2026-11-28"`, notes bu rapor. Doğrulayıcı (`content/tools/load.ts`, OD-9.4) okur geçmeden `reviewed` kabul etmiyor. `reviewed` denenince 1 hata verdi. batch-017'de de aynı yol izlenmişti: okur `passed` yazınca `status` `reviewed` yapılır. Gün dosyalarındaki fark kapandı, günler `draft` kaldı (yalnız fark incelendi).

Hata oranı: 26/59 ≈ 0,44 (P1: 8/59 ≈ 0,14).

## Baş geliştirici notu (inceleme 1. turundan sonra, #294)

- **Tobi şüphesi kapandı:** `m1:19:s12` WORLD ile uyumlu yapıldı (Tobi spor yapıyor; cevaplar "Ja, …"). Yukarıdaki 6. satırdaki "Nein, …" biçimleri ve "Kalan şüpheler"deki Tobi maddesi artık geçerli değil.
- **İnceleme P1-1:** eksik doğru biçimler eklendi: `m1:16:s7` (accepted + accepted_adsiz) "Wie ist Ihre E-Mail-Adresse? Können Sie das (bitte) buchstabieren?"; `m1:15:s12` "Das Mittagessen ist um zwölf und das Abendessen ist um sieben.", "Das Mittagessen ist um zwölf, das Abendessen um sieben."; `m1:19:s12` "Ja, er/Tobi macht Sport und sieht gern Fußball."; `m1:18:s7` (iki liste) "Wann machen Sie am Samstag auf? Wann machen Sie zu?", "Wann macht ihr am Samstag auf und wann zu?".
- **İnceleme P2-5:** `m1:15:s12` situation_tr'deki "Bugün cuma" çıktı (aynı günün h2'si cuma kutlamasını ileriye koyuyordu): "Bugün ekipçe iki kez birlikte yemek yiyorsunuz. Derya saatleri soruyor. …"
