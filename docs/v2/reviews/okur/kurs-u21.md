# Okur kontrolü: kurs-u21 (PM-208 İçerik-1, OD-9.3)

Dosyalar: `content/v2/m1/gun-197.json`, `content/v2/registry/lexicon/batch-a2-k21.json`
Okuma: öğrencinin gözüyle, yalnız ekrandaki Türkçe metin. Bir satır = bir alan ya da aynı türden bir alan grubu (gruptaki her öğe tek tek okundu).
Çeviri alanlarında ölçüt: doğru ve tek okumada anlaşılır çeviri mi. **Kalın** Almanca ve "A – B" ayracı sembol sayılmadı.

## A. content/v2/m1/gun-197.json

| # | Öğe / yol | Alan | Açıklama (özet) | Kendi sözlerimle | Karar | Neden |
|---|---|---|---|---|---|---|
| 1 | m1:gun:197 | title_tr | Hastayken amirinle konuşmak | Hasta olunca patronla ne konuşulur | GEÇTİ | |
| 2 | m1:gun:197 | goal_tr | Amirinle hastalık, ilaç, doktor konuşursun. Ne yaptığını wenn ile, sırayı zuerst ve dann ile söylersin. | Bugün hastalığımı anlatacağım; "olunca" için wenn, "önce/sonra" için zuerst ve dann | GEÇTİ | cümleler ≤14, terim yok |
| 3 | cd:m1:197 | can_do.tr | Hasta olunca ne yaptığımı ve hangi sırayla yaptığımı amirime anlatırım. | Hastayken ne yapıp sırasını patrona anlatabileceğim | GEÇTİ | |
| 4 | m1:197:h1 | title_tr | Başım ağrıyor, grip oldum | Ağrı ve grip söyleme | GEÇTİ | |
| 5 | h1.kaliplar[0-3] | tr | Başım ağrıyor / Boğazım ağrıyor / Galiba grip oldum; baş ağrısı için hap; dünden beri; Dinleniyorum / Dinlenin / Dinlenmem lazım | Almanca kalıpların doğru Türkçesi | GEÇTİ | çeviriler doğru |
| 6 | h1.gorev_cumleleri (11 öğe, Grippe[0] hariç) | tr | Dünden beri başım ağrıyor; Wimmer Bey, bugün başım ağrıyor; Baş ağrısı için bir hapınız var mı?; Derya, senin de boğazın ağrıyor mu?; Galiba grip oldum; Grip olunca yatakta kalmam lazım; Bugün dinlenmem lazım; Hafta sonu dinlenmek istiyorum; İyice dinlenin, Wimmer Bey! vb. | Doğru, doğal çeviriler | GEÇTİ | |
| 7 | h1.gorev_cumleleri[Grippe 1] | tr | İş arkadaşım grip, evde. | İş arkadaşım gripmiş, evde. Anlıyorum | GEÇTİ | "grip oldu" demiyor, günlük dilde anlaşılır (not: "grip, evde" biraz kopuk) |
| 8 | h1.sahne | ortam_tr | Firmada sabah. Derya masana geliyor. | Sabah ofis, Derya yanıma geldi | GEÇTİ | |
| 9 | h1.sahne.satirlar | tr | İyi değil misin? / Hayır. Başım ve boğazım ağrıyor. / Belki bu bir griptir! | Doğru çeviri | GEÇTİ | |
| 10 | h1.sahne.soru | q_tr + opts | Derya ne düşünüyor? Grip olabilirsin / Çok yorgunsun / Acıktın | Derya beni grip sanıyor | GEÇTİ | |
| 11 | m1:197:h2 | title_tr | Önce doktor, sonra eczane | Sıra: doktor, eczane | GEÇTİ | |
| 12 | h2.kaliplar[0-3] | tr | Önce doktora gidiyorum, sonra eczaneye; Ondan sonra dinleniyorum; Hasta olunca önce doktora giderim; İlacı gidip alıyorum | Doğru çeviri | GEÇTİ | |
| 13 | h2.gorev_cumleleri (12) | tr | Önce doktora gidiyorum, sonra işe; Hasta olunca önce şefimi ararım; Önce ne yapayım, Wimmer Bey?; Doktora gidiyorum, ondan sonra eve; Vaktim olursa ondan sonra alışverişe giderim; Grip için bir ilaca ihtiyacım var; Bu ilaç baş ağrısı için mi?; İlacı eczaneden gidip alıyorum; Reçeteyi bugün alabilir miyim? vb. | Doğru çeviri | GEÇTİ | |
| 14 | h2.sahne | ortam_tr | Öğle arası, firmanın mutfağı. Wimmer Bey kahve alıyor. | Öğle arası mutfakta amir kahve alıyor | GEÇTİ | |
| 15 | h2.sahne.satirlar | tr | Hasta mısınız? Şimdi ne yapıyorsunuz? / Önce doktora… / Güzel. İlacı hemen gidip alın! | Doğru | GEÇTİ | |
| 16 | h2.sahne.soru | q_tr + opts | Wimmer Bey ne diyor? İlacı hemen gidip al / Önce işini bitir / Yarın doktora git | Amir ilacı hemen almamı söylüyor | GEÇTİ | |
| 17 | m1:197:h3 | title_tr | Doktor ilaç yazıyor | Reçete konusu | GEÇTİ | |
| 18 | h3.kaliplar[0-3] | tr | Doktor bana bir ilaç yazıyor / yazdı; Bu reçetesiz mi?; İlaç reçetesizse reçeteye gerek yok; Reçete alıyorum – reçete alınca – rapor alınca | Doğru | GEÇTİ | |
| 19 | h3.gorev_cumleleri (6) | tr | Doktor bana bir ilaç yazdı; Doktor bir şey yazarsa eczaneye giderim; Bana öksürük için bir şey yazabilir misiniz?; Baş ağrısı hapları reçetesiz; Bu ilaç reçetesiz mi, yoksa reçete mi lazım?; Reçetesizse reçeteye ihtiyacım yok | Doğru | GEÇTİ | |
| 20 | h3.sahne | ortam_tr | Birkaç gün sonra. Derya işe geri geldi. | Birkaç gün geçti, Derya döndü | GEÇTİ | |
| 21 | h3.sahne.satirlar | tr | Doktor bana bir ilaç yazdı. / Grip için mi? / Evet. Baş ağrısı için de hap alıyorum. Onlar reçetesiz. | Doğru | GEÇTİ | |
| 22 | h3.sahne.soru | q_tr + opts | Derya baş ağrısı için ne alıyor? Reçetesiz hap / Doktorun yazdığı ilacı / Hiçbir şey | Reçetesiz hap | GEÇTİ | |
| 23 | m1:197:h4 | title_tr | İlacı nasıl alıyorsun? | İlaç kullanımı | GEÇTİ | |
| 24 | h4.kaliplar[0-3] | tr | İlacı alıyorum / alın / Bunu nasıl almalıyım?; yemekten önce/sonra, her sabah; İlacın yan etkisi var mı?; Yan etki olursa lütfen arayın | Doğru | GEÇTİ | |
| 25 | h4.gorev_cumleleri (6) | tr | Hapları yemekten sonra almam gerekiyor; Bu ilacı nasıl almalıyım?; İlacı her sabah almam gerekiyor; Bu ilacın yan etkileri de var mı?; Yan etki olursa doktoru ararım; Şimdiye kadar hiç yan etkim yok | Doğru | GEÇTİ | |
| 26 | h4.sahne | ortam_tr | Öğle arası. Derya ilacını alıyor. | Derya ilaç içiyor | GEÇTİ | |
| 27 | h4.sahne.satirlar | tr | Bu ne? / İlacım. Her gün yemekten sonra alıyorum. / Yan etkisi var mı? / Evet, sık sık yorgun oluyorum. | Doğru | GEÇTİ | |
| 28 | h4.sahne.soru | q_tr + opts | Derya ilacı ne zaman alıyor? Yemekten sonra / önce / Akşam yatarken | Yemekten sonra | GEÇTİ | |
| 29 | m1:197:v1 | title_tr | Sabah büroda | | GEÇTİ | |
| 30 | v1.sahneler s1-s18 | sahne_tr | Büro, sabah. Wimmer Bey. / Büro. Derya. / Büro. Wimmer Bey ve sen. | Kim nerede konuşuyor | GEÇTİ | kısa, tek fikir |
| 31 | v1.sahneler s1-s6 | tr | Her şey yolunda mı? / Pek iyi değil. Dünden beri başım ağrıyor. / Şimdi de boğazım ağrıyor. / Ateşiniz var mı? / Galiba evet. Belki bu bir griptir. / Grip olduysanız evde kalın | Doğru | GEÇTİ | |
| 32 | v1.sahneler s7-s12 | tr | Bugün o kadar çok işim var ki! / İş bekleyebilir. / Grip olunca ne yaptığımı biliyor musunuz? / Önce doktora giderim. Ondan sonra ilacı eczaneden alırım. / Sonra da üç gün yatakta kalırım. Telefonsuz! / Üç gün mü? Bu çok uzun! | Doğru | GEÇTİ | |
| 33 | v1.sahneler s13-s18 | tr | Peki Derya Hanım, lütfen muayenehaneyi bugün içinde arayın / Rapor alırsanız bana bir haber verin / Tamam, yaparım / Ya siz? … işini yapabilir misiniz? / Önce posta, ondan sonra telefon / Bir sorun olursa doğrudan bana gelin. Olur mu? | Doğru | GEÇTİ | |
| 34 | v1.b1.ana_fikir | q_tr + opts | Derya'nın nesi var? Hasta, belki grip oldu / Çok yorgun… / Yeni bir iş arıyor | Hasta | GEÇTİ | |
| 35 | v1.b1.ayrinti (2) | q_tr + opts | Başı ne zamandan beri ağrıyor? Dünden beri…; Wimmer Bey ne diyor? Eve git, evde kal… | Anlaşılır | GEÇTİ | |
| 36 | v1.b1.dikte d1 | q_tr | Hangi kelimeyi duydun? | Duyduğum kelimeyi seç | GEÇTİ | |
| 37 | v1.b1.dikte d5 | gorev_tr | Derya'nın nesi var? Bir iki kısa Almanca cümleyle yaz. | Derya'yı Almanca anlat | GEÇTİ | |
| 38 | v1.b1.cevapla | situation_tr | Wimmer Bey sana dönüyor. Başın ağrıyınca ne yaptığını söyle. | Başım ağrıyınca ne yapıyorum, söyleyeceğim | GEÇTİ | |
| 39 | v1.b1.cevapla | why_tr | **Wenn** ile başlarsan virgülden sonra **nehme ich** gelir. | Wenn'li cümlede virgülden sonra fiil önce, ich sonra | GEÇTİ | not: kabul edilen cevaplar arasında "ruhe ich" da var, örnek yalnız nehme ich'i gösteriyor; tek okumada anlaşılır |
| 40 | v1.b2.ana_fikir | q_tr + opts | Wimmer Bey grip olunca ne yapıyor? Doktora, ilaç, sonra yatak / Hap alıp işe / Hiçbir şey | Sıra: doktor, ilaç, yatak | GEÇTİ | |
| 41 | v1.b2.ayrinti (3) | q_tr + opts | İlacı nereden? Eczaneden…; Kaç gün? Üç gün…; "Derya'nın bugün az işi var. Doğru mu?" seçenekler: stimmt / stimmt nicht | İlk ikisi net; üçüncüde seçenekler Almanca ama A2 için tanıdık | GEÇTİ | not: seçenekler Almanca (stimmt / stimmt nicht) |
| 42 | v1.b2.dikte d1 | q_tr | Hangi yeri duydun? | Duyduğum yer | GEÇTİ | |
| 43 | v1.b2.dikte d5 | gorev_tr | Wimmer Bey grip olunca ne yapıyor? Bir iki kısa Almanca cümleyle yaz. | Amirin yaptıklarını yaz | GEÇTİ | |
| 44 | v1.b2.cevapla | situation_tr | Derya sana soruyor. Hasta olunca önce ne yaptığını, sonra ne yaptığını söyle. | Önce ne, sonra ne söyleyeceğim | GEÇTİ | |
| 45 | v1.b2.cevapla | why_tr | **Zuerst** ile başlarsan hemen **gehe** gelir: **Zuerst gehe ich zum Arzt**. | Zuerst'ten hemen sonra gehe | GEÇTİ | |
| 46 | v1.b3.ana_fikir | q_tr + opts | Wimmer Bey sonunda senden ne istiyor? Derya'nın işini yapmanı / … | Derya'nın işini | GEÇTİ | |
| 47 | v1.b3.ayrinti (3) | q_tr + opts | Derya bugün nereyi aramalı? Muayenehaneyi…; Önce hangi iş? Postayı…; Sorun olursa? Wimmer Bey'e gitmelisin | Anlaşılır | GEÇTİ | |
| 48 | v1.b3.dikte d1 | q_tr | Hangi yeri duydun? | | GEÇTİ | |
| 49 | v1.b3.dikte d5 | gorev_tr | Wimmer Bey senden ne istiyor? Bir iki kısa Almanca cümleyle yaz. | | GEÇTİ | |
| 50 | v1.b3.cevapla | situation_tr | Wimmer Bey cevap bekliyor. Olur de ve iş sırasını tekrar et. | Evet de, sırayı tekrarla | GEÇTİ | |
| 51 | v1.b3.cevapla | why_tr | Sırayı kısaca tekrar etmek yeter: önce **Zuerst**, sonra **danach**. | Kısaca zuerst ve danach de | GEÇTİ | |
| 52 | m1:197:a1 | title_tr, ortam_tr | Wimmer Bey'den sesli mesaj. Akşam evdesin, hastasın. Amirin mesaj bırakmış. | Hastayım, amir mesaj bırakmış | GEÇTİ | |
| 53 | a1.script c1-c7 | tr | Merhaba, ben Stefan Wimmer / hasta olduğunuzu söylüyor. Çok üzüldüm / Yarın gelmeniz gerekmiyor / Yarın hâlâ ateşiniz varsa önce doktora gidin / mesaj gönderin / İyice dinlenin. Geçmiş olsun! / Pazartesi beni kısaca arayın | Doğru | GEÇTİ | |
| 54 | a1.b1.ana_fikir | q_tr + opts | Wimmer Bey neden arıyor? Hasta olduğunu duymuş, yarın gelmene gerek yok / … | Hastalığımı duymuş | GEÇTİ | |
| 55 | a1.b1.ayrinti (2) | q_tr + opts | Yarın işe gelmek zorunda mısın? Hayır…; Ne zaman telefon bekliyor? Pazartesi… | Anlaşılır | GEÇTİ | |
| 56 | a1.b1.dikte d1, d5 | q_tr, gorev_tr | Hangi günü duydun? / Wimmer Bey ne istiyor? Bir iki kısa Almanca cümleyle yaz. | | GEÇTİ | |
| 57 | a1.b1.cevapla | situation_tr | Pazartesi Wimmer Bey'i arıyorsun. Hâlâ hasta olduğunu söyle. Önce doktora gideceğini ekle. | Amiri arayıp hâlâ hasta olduğumu, önce doktora gideceğimi söyleyeceğim | GEÇTİ | |
| 58 | a1.b1.cevapla | why_tr | Önce selam ver ve adını söyle. Sonra **Ich bin noch krank** de. | Önce selam ve ad, sonra hasta olduğumu | GEÇTİ | |
| 59 | a1.eylem | q_tr + opts | Ne yapmalısın? Yarın evde dinlen, pazartesi Wimmer Bey'i ara. / … | Evde kalıp pazartesi aramak | GEÇTİ | |
| 60 | a1.eylem | why_tr | Wimmer Bey yarın gelmene gerek olmadığını söylüyor. Pazartesi aramanı istiyor. | Yarın gelme, pazartesi ara | GEÇTİ | |
| 61 | m1:197:a2 | title_tr, ortam_tr | Muayenehanenin telefon anonsu. Aile hekimini arıyorsun. Önce bir anons duyuyorsun. | Doktoru arıyorum, kayıt anons var | GEÇTİ | |
| 62 | a2.script c1-c6 | tr | Dr. Weber muayenehanesi, iyi günler / telefonda kalın / Muayene saatleri bugün sekizden on ikiye kadar / ateş ya da öksürük varsa randevusuz gelmeyin / Reçeteler saat ondan itibaren hazır / Birazdan sizinleyiz | Doğru | GEÇTİ | |
| 63 | a2.b1.ana_fikir | q_tr + opts | Bu ne? Doktorun muayenehanesinin telefon anonsu / … | Doktor anonsu | GEÇTİ | |
| 64 | a2.b1.ayrinti (3) | q_tr + opts | Muayene saatleri? Sekizden on ikiye…; Ateşin varsa? Randevusuz gitmemelisin…; Reçeteler kaçta? Onda… | Anlaşılır | GEÇTİ | |
| 65 | a2.b1.dikte d1, d5 | q_tr, gorev_tr | Hangi saati duydun? / Reçeteni ne zaman alabilirsin? Bir iki kısa Almanca cümleyle yaz. | | GEÇTİ | |
| 66 | a2.b1.cevapla | situation_tr | Sekreter telefonu açıyor. Adını söyle. Reçeteni almak istediğini söyle. | Adımı ve reçeteyi almak istediğimi söyleyeceğim | GEÇTİ | |
| 67 | a2.b1.cevapla | why_tr | Önce adını söyle, sonra isteğini: **Ich möchte mein Rezept abholen**. | Önce ad, sonra istek | GEÇTİ | |
| 68 | a2.eylem | q_tr + opts | Reçeteni almak istiyorsun. Ne yapmalısın? Saat ondan sonra muayenehaneye git. / … | Ondan sonra gitmek | GEÇTİ | |
| 69 | a2.eylem | why_tr | Anonsa göre reçeteler saat ondan itibaren hazır. | 10'dan sonra hazır | GEÇTİ | |
| 70 | m1:197:p1 | title_tr, durum_tr | Sabah amirine durumunu anlat. Sabah işe geldin ama hastasın. Wimmer Bey seni görüyor ve soruyor. Kendi durumuna en yakın cevabı seç. | Hastayım, amir soruyor, cevap seçeceğim | GEÇTİ | |
| 71 | prova n1-n4 | tr (düğüm ve seçenekler) | Günaydın! İyi değil misiniz? / Hayır, maalesef değilim… / Ben baş ağrısıyım. / Ateşiniz de var mı? / Peki hasta olunca ne yaparsınız? vb. | Doğru çeviriler | GEÇTİ | |
| 72 | prova n5-n8 | tr (düğüm ve seçenekler) | Peki doktor bir şey yazarsa? / Eczanede yan etkileri de sorun. / Dinlenin. Rapor alırsanız bana haber verin. / Geçmiş olsun! Görüşürüz. | Doğru | GEÇTİ | |
| 73 | prova n1 | geri_bildirim_tr (3) | Ağrıyı **Ich habe Kopfschmerzen** ile söyledin. / Grip için **Ich habe Grippe** dedin. / Ağrı ve grip için **habe** dersin: … | Doğru söylemişsin / habe kullan | GEÇTİ | |
| 74 | prova n2 | geri_bildirim_tr (2) | Ne zamandan beri olduğunu **seit gestern Abend** ile söyledin. / Kısa ve net: **kein Fieber**. | Ne söylediğini onaylıyor | GEÇTİ | |
| 75 | prova n3 | geri_bildirim_tr (4) | Virgülden sonra hemen **gehe ich** geldi. Doğru sıra. / **habe** sona gitti, virgülden sonra **nehme ich** geldi. / Virgülden sonra önce **gehe**, sonra **ich** gelir / **Wenn** ile başlayan parçada **habe** en sona gider | Wenn'den sonra fiil sonda, virgülden sonra fiil önce | GEÇTİ | |
| 76 | prova n4 | geri_bildirim_tr (3) | **Zuerst rufe ich** ve **dann gehe ich**: iki yerde de doğru sıra. / **danach** ile başlayınca hemen **ruhe** geldi. Çok iyi. / **Zuerst** başta ise hemen **gehe** gelir | Doğru sıra | GEÇTİ | |
| 77 | prova n5 | geri_bildirim_tr (3) | **verschreibt** sona gitti, sonra **hole ich** geldi. / **bekomme** sona gitti… / **Wenn** ile başlayan parçada **verschreibt** en sona gider. | Wenn'li parçada fiil sonda | GEÇTİ | |
| 78 | prova n6 | geri_bildirim_tr (2) | Yan etki olursa ne yapacağını **wenn** ile söyledin. / **Mache ich** kısa ve doğal bir evettir. | Doğru | GEÇTİ | |
| 79 | prova n7 | geri_bildirim_tr (2) | Kibarca teşekkür ettin. / **Morgen** başta, hemen ardından **rufe** geldi. | Doğru | GEÇTİ | |
| 80 | prova | kapanis_tr | Amirine durumunu anlattın. Ne yaptığını **wenn** ile, sırayı **zuerst** ve **dann** ile söyledin. | Hedefe ulaştım | GEÇTİ | |
| 81 | okuma_yazma | title_tr, gorev_tr | Wimmer Bey'e mesaj. Hastasın. Dört beş cümlelik bir mesaj yaz. Yarın önce doktora, sonra eczaneye gideceğini söyle. | Amire kısa mesaj yazacağım | GEÇTİ | |
| 82 | okuma_yazma | kontrol_tr (3) | Önce doktora gittiğini **zuerst** ile yazdın mı? / Sonra eczaneye gittiğini **dann** ya da **danach** ile yazdın mı? / **Wenn** cümlesinde virgülden sonra **sage ich** gibi yazdın mı? | Üç kontrol sorusu | GEÇTİ | |
| 83 | serbest k1 | durum_tr, gorev_tr | Molada Wimmer Bey seninle sohbet ediyor. Hasta olunca ne yaptığını anlat. Önce ne yaptığını, sonra ne yaptığını söyle. | Hastalıkta önce/sonra anlat | GEÇTİ | |
| 84 | serbest k1 | hedefler tr (3) | hasta olunca ne yaptığını söyle / önce ne yaptığını söyle / sonra ne yaptığını söyle | Üç hedef | GEÇTİ | |
| 85 | serbest k1 | ornek_tr | Hasta olunca evde kalırım. Önce doktoru ararım. Ondan sonra dinlenirim. | Örnek cevap | GEÇTİ | |
| 86 | serbest k2 | durum_tr | Derya molada ilaçlardan söz ediyor. Sana soruyor. | Derya soruyor | GEÇTİ | |
| 87 | serbest k2 | gorev_tr | Reçeteni alınca ne yaptığını anlat. İlacı nereden aldığını, ne zaman içtiğini ve yan etki olursa ne yaptığını söyle. | Üç şey anlatacağım: nereden, ne zaman, yan etki | GEÇTİ | not: üç parçalı liste ama hedefler ile birebir, okunaklı |
| 88 | serbest k2 | hedefler tr (3) | ilacı nereden aldığını söyle / ne zaman içtiğini söyle / yan etki olursa ne yaptığını söyle | Üç hedef | GEÇTİ | |
| 89 | serbest k2 | ornek_tr | İlacı eczaneden alırım. Yemekten sonra içerim. Yan etki olursa doktoru ararım. | Örnek cevap | GEÇTİ | |
| 90 | gun_sinavi s1 | tr, why_tr | Başım ağrıyınca bir hap alırım. / **Wenn** ile başlarsan **habe** sona gider, sonra **nehme ich** gelir. | Wenn'de fiil sonda, virgülden sonra fiil önce | GEÇTİ | |
| 91 | gun_sinavi s2 | tr, why_tr | Önce doktora gidiyorum, sonra eczaneye. / **Zuerst** başta ise hemen **gehe** gelir. | Zuerst'ten sonra hemen gehe | GEÇTİ | |
| 92 | gun_sinavi s3 | instr_tr, why_tr | Cümleyi **Wenn** ile başlat. / Virgülden sonra önce **bleibe**, sonra **ich** gelir. | Cümleyi çevir | GEÇTİ | |
| 93 | gun_sinavi s4 | instr_tr, why_tr | İki cümleyi birleştir. Önce **Zuerst**, sonra **dann** kullan. / **Zuerst rufe ich** ve **dann gehe ich**: ikisinde de **ich** arkada kalır. | İki cümleyi zuerst/dann ile bağla; ich fiilden sonra | GEÇTİ | |
| 94 | gun_sinavi s5 | tr, why_tr | Doktor bana bir ilaç yazdı. / Geçmişte **hat verschrieben** dersin. Başına **ge** gelmez. | Hat verschrieben, ge yok | GEÇTİ | |
| 95 | gun_sinavi s6 | tr, why_tr | Bu ilaç reçetesiz mi? / Soruda **Ist** başa gelir: **Ist das Medikament rezeptfrei?** | Soru Ist ile başlar | GEÇTİ | |
| 96 | gun_sinavi s7 | tr, why_tr | İlacı yemekten sonra alıyorum. / **einnehmen** ikiye ayrılır: **nehme** ve sonda **ein**. | nehme ... ein | GEÇTİ | |
| 97 | gun_sinavi s8 | situation_tr, why_tr | Doktor soruyor. Şimdiye kadar yan etki olmadığını söyle. / Hiç yoksa **keine Nebenwirkungen** dersin. | Yan etkim yok de | GEÇTİ | |
| 98 | gun_sinavi s9 | situation_tr, why_tr | Derya soruyor. İlacı işten sonra alacağını söyle. / **abholen** ikiye ayrılır: **hole** ve sonda **ab**. | hole ... ab | GEÇTİ | |
| 99 | gun_sinavi s10 | situation_tr, why_tr | Wimmer Bey soruyor. Ateşin olunca ne yaptığını söyle. / **Wenn ich Fieber habe** de, sonra virgülden sonra **gehe ich** gibi devam et. | "de, sonra virgülden sonra" arka arkaya iki "sonra": ilk okuyuşta hangi "sonra" neyin sonrası, karıştırdım. Ayrıca doğru cevaplar arasında "bleibe ich" de var, örnek yalnız "gehe ich" | GERİ | tek okumada anlaşılmıyor: "sonra ... virgülden sonra" yinelemesi iki ayrı sıra gibi okunuyor |
| 100 | gun_sinavi s11 | situation_tr, why_tr | Sabah Wimmer Bey'i arıyorsun. Hasta olduğunu söyle. Önce doktora, sonra eczaneye gideceğini anlat. / Önce durumunu söyle. Sonra sırayı **zuerst** ve **dann** ile anlat. | Önce hasta de, sonra sırayı söyle | GEÇTİ | |

## B. content/v2/registry/lexicon/batch-a2-k21.json

| # | Öğe / yol | Alan | Açıklama (özet) | Kendi sözlerimle | Karar | Neden |
|---|---|---|---|---|---|---|
| 101 | lx:verschreiben | tr | (ilaç) yazmak, reçete etmek | Doktor ilaç yazmak | GEÇTİ | |
| 102 | lx:verschreiben | collocations tr (4) | ilaç yazmak; birine hap yazmak; öksürük için bir şey yazmak; doktorun yazdığı | Doğru | GEÇTİ | |
| 103 | lx:verschreiben | mistakes_tr[0] | İlaç yazmak derken **ein Medikament schreiben** yanlış. Doğrusu **ein Medikament verschreiben**. Reçete için ise **ein Rezept schreiben** doğrudur. | İlaç için verschreiben, reçete için schreiben | GEÇTİ | |
| 104 | lx:verschreiben | mistakes_tr[1] | Geçmişte **ge-** eklenmez: **hat verschrieben**, **hat geverschrieben** değil. | Başına ge koyma | GEÇTİ | |
| 105 | lx:verschreiben | mistakes_tr[2] | Bana yazdı derken **mir** gelir: **Er hat mir Tabletten verschrieben**, **mich** değil. | "Bana" için mir | GEÇTİ | |
| 106 | lx:verschreiben | mistakes_tr[3] | **sich verschreiben** başka anlamdır: yazarken yanlış yazmak. | sich ile başka anlam, yanlış yazmak | GEÇTİ | |
| 107 | lx:verschreiben | examples tr (5) | Doktor bana grip için bir ilaç yazdı; …size bir şey yazarsa onu eczaneden alın; aile hekimim yazdı; boğaz ağrısı için reçete diyaloğu; "Bana bir şey yazdı, bir de dinlenmem gerekiyor" | Doğru, doğal çeviriler | GEÇTİ | |
| 108 | lx:verschreiben | exp.anlam_tr | **verschreiben** doktorun sana ilaç yazmasıdır. | Doktor ilaç yazar | GEÇTİ | |
| 109 | lx:verschreiben | exp.ne_zaman_tr | Doktorda, eczanede ya da ilacını anlatırken. | Doktorda, eczanede, ilaç anlatırken | GEÇTİ | |
| 110 | lx:verschreiben | exp.parcalar | boş | (gösterilecek bir şey yok) | GEÇTİ | boş alan, sorun yok |
| 111 | lx:verschreiben | exp.ipucu_tr | Geçmişte **ge-** yok: **Der Arzt hat mir das verschrieben**. | Geçmişte ge yok | GEÇTİ | |
| 112 | lx:verschreiben | forms[0] tr, hint_tr | Doktor bana bir ilaç yazdı. / Geçmişte **hat verschrieben** olur, **ge-** yok. | Doğru | GEÇTİ | |
| 113 | lx:verschreiben | forms[1] tr, hint_tr | Doktor bana öksürük için hap yazıyor. / O yazıyor derken **sie verschreibt** denir. | sie verschreibt | GEÇTİ | |
| 114 | lx:verschreiben | forms[2] hint_tr | Bana derken **mir** dersin: **Er hat mir … verschrieben**. | Bana için mir; "…" yerine ne gelecek bilmiyorum | GERİ | "…" sembolü var (OD-9.2) |
| 115 | lx:rezeptfrei | tr | reçetesiz (alınabilen) | Reçetesiz | GEÇTİ | |
| 116 | lx:rezeptfrei | collocations tr (4) | reçetesiz ilaçlar; eczanede reçetesiz; Bu reçetesiz alınabiliyor.; Bu reçetesiz mi? | Doğru | GEÇTİ | |
| 117 | lx:rezeptfrei | mistakes_tr[0] | **rezeptfrei** bedava demek değil. Reçete olmadan alınabilen demek. | Bedava değil, reçetesiz | GEÇTİ | |
| 118 | lx:rezeptfrei | mistakes_tr[1] | İsmin önünde sonu değişir: **ein rezeptfreies Medikament**, **ein rezeptfrei Medikament** değil. | "İsmin önünde" ne demek anlamadım; "ad" mı, kelime mi? Sonu değişir: -es ekleniyor galiba | GERİ | dilbilgisi terimi var ("isim"), öğretilmemiş |
| 119 | lx:rezeptfrei | examples tr (5) | Bu baş ağrısı hapları reçetesiz; Sadece boğaz ağrınız varsa… reçetesiz ilaçlar da var; o zaten reçetesiz satılıyor; Bu ilaç reçetesiz mi? – Hayır…; Bunlar reçetesiz, ben de hep bunları alıyorum | Doğru, doğal | GEÇTİ | |
| 120 | lx:rezeptfrei | exp.anlam_tr | İlaç **rezeptfrei** ise onu reçete olmadan alabilirsin. | Reçetesiz demek | GEÇTİ | |
| 121 | lx:rezeptfrei | exp.ne_zaman_tr | Eczanede ilaç sorarken ya da almadan önce. | Eczanede | GEÇTİ | |
| 122 | lx:rezeptfrei | exp.parcalar (2) | das Rezept – reçete; frei – serbest, burada -siz | reçete tamam. "serbest, burada -siz": iki anlam, "-siz" tire ile ek gibi, tam anlayamadım | GERİ | iki fikir (serbest / -siz), "-siz" ek sembolü/dilbilgisi |
| 123 | lx:rezeptfrei | exp.ipucu_tr | Aynı anlamda **ohne Rezept** de diyebilirsin. | ohne Rezept de aynı | GEÇTİ | |
| 124 | lx:rezeptfrei | forms[0] tr, hint_tr | Bu baş ağrısı hapları reçetesiz. / Reçetesiz **rezeptfrei** olur. | Doğru | GEÇTİ | |
| 125 | lx:rezeptfrei | forms[1] tr, hint_tr | Bu ilaç reçetesiz mi? – Hayır, bunun için reçete gerekiyor. / Reçetesiz **rezeptfrei** olur. | Doğru | GEÇTİ | |
| 126 | lx:rezeptfrei | forms[2] hint_tr | İsmin önünde **ein rezeptfreies Medikament** dersin. | "İsmin" yine anlamadım | GERİ | dilbilgisi terimi ("isim") |
| 127 | lx:Grippe | tr | grip | Grip | GEÇTİ | |
| 128 | lx:Grippe | collocations tr (4) | grip olmak; gripten yatmak; gribe yakalanmak; grip ilacı | Doğru | GEÇTİ | |
| 129 | lx:Grippe | mistakes_tr[0] | Grip oldum derken **Ich bin Grippe** yanlış. Doğrusu **Ich habe Grippe**. | habe kullan | GEÇTİ | |
| 130 | lx:Grippe | mistakes_tr[1] | Türkçede hafif soğuk algınlığına da grip denir. Almancada bu **die Erkältung** olur. **Grippe** ani başlar, yüksek ateş yapar. | Hafifine Erkältung, Grippe ağır | GEÇTİ | |
| 131 | lx:Grippe | examples tr (5) | Grip olduysanız lütfen evde kalın; İş arkadaşım grip, pazartesiden beri yatıyor; Galiba grip oldum, her yerim ağrıyor; diyaloglar | Doğru, anlaşılır | GEÇTİ | not: "İş arkadaşım grip" biraz kopuk |
| 132 | lx:Grippe | exp.anlam_tr | **die Grippe** ani başlayan, yüksek ateşli ve ağır bir hastalıktır. | Ağır, ateşli hastalık | GEÇTİ | |
| 133 | lx:Grippe | exp.ne_zaman_tr | Hastalığını işte, doktorda ya da eczanede anlatırken. | Hastalığımı anlatırken | GEÇTİ | |
| 134 | lx:Grippe | exp.ipucu_tr | Hafif soğuk algınlığı için **die Erkältung** dersin. | Hafifi için Erkältung | GEÇTİ | |
| 135 | lx:Grippe | forms[0] tr, hint_tr | İş arkadaşım grip, pazartesiden beri yatıyor. / Grip **die Grippe** olur. | Doğru | GEÇTİ | |
| 136 | lx:Grippe | forms[1] tr, hint_tr | Grip oldum, bugün gelemiyorum. / Grip olmak **Grippe haben** olur, **sein** değil. | haben kullan | GEÇTİ | |
| 137 | lx:Grippe | forms[2] tr, hint_tr | Grip olduysanız lütfen evde kalın. / Grip **die Grippe** olur. | Doğru | GEÇTİ | |

## Özet

- Toplam: 137 satır (gun-197: 100, batch-a2-k21: 37)
- GEÇTİ: 132 (gun-197: 99, batch-a2-k21: 33)
- GERİ: 5 (gun-197: 1, batch-a2-k21: 4)

GERİ olanlar:

1. `m1:197:s10` (gun_sinavi, guided_response) · why_tr · "de, sonra virgülden sonra" yinelemesi tek okumada anlaşılmıyor.
2. `lx:verschreiben` · forms[2].hint_tr · "…" sembolü var.
3. `lx:rezeptfrei` · mistakes_tr[1] · "İsmin önünde" dilbilgisi terimi.
4. `lx:rezeptfrei` · exp.parcalar[1] ("frei") · iki fikir ("serbest, burada -siz") ve "-siz" ek sembolü.
5. `lx:rezeptfrei` · forms[2].hint_tr · "İsmin önünde" dilbilgisi terimi.

Bu iki dosya "reviewed" sayılamaz (OD-9.4).

Notlar (karar değil, geçen ama dikkat çeken yerler):
- "İş arkadaşım grip, ..." çevirileri (gun-197 h1 gorev_cumleleri, lx:Grippe örnek 2 ve forms[0]) kopuk ama anlaşılır.
- gun-197 b2 üçüncü ayrıntı sorusunun seçenekleri Almanca ("stimmt" / "stimmt nicht"), A2 için tanıdık kabul edildi.
- Hata ayıklama: `=`, `;`, tırnak içinde Almanca iki dosyada bulunmadı; "…" yalnız lx:verschreiben forms[2].hint_tr içinde.

## Fark turu (düzeltilen 5 satırın yeniden okunması)

| # | Öğe / yol | Alan | Açıklama (yeni metin) | Kendi sözlerimle | Karar | Neden |
|---|---|---|---|---|---|---|
| F1 | m1:197:s10 | why_tr | **Wenn ich Fieber habe** dedikten hemen sonra **bleibe ich** ya da **gehe ich** gelir. | Wenn'li kısmı söyledikten sonra hemen bleibe ich ya da gehe ich diyorum | GEÇTİ | 14 sözcük, tek fikir, karışık "sonra" yok |
| F2 | lx:verschreiben | forms[2].hint_tr | Bana derken **mir** dersin: **Er hat mir das verschrieben**. | Bana için mir; örnek tam cümle | GEÇTİ | "…" kalmadı |
| F3 | lx:rezeptfrei | mistakes_tr[1] | İlacın önüne gelince sonu değişir: **ein rezeptfreies Medikament**, **ein rezeptfrei Medikament** değil. | İlacın önüne koyunca rezeptfreies olur, rezeptfrei kalmaz | GEÇTİ | terim yok, 13 sözcük, örnekle net |
| F4 | lx:rezeptfrei | exp.parcalar[1] (frei) | olmadan | frei = olmadan | GEÇTİ | tek fikir, sembol yok |
| F5 | lx:rezeptfrei | forms[2].hint_tr | İlacın önüne gelince **ein rezeptfreies Medikament** dersin. | İlacın önüne koyunca rezeptfreies denir | GEÇTİ | terim yok, tek fikir |

## Güncel son toplam

- Toplam: 137
- GEÇTİ: 137 (ilk tur 132 + fark turu 5)
- GERİ: 0

Bu iki dosyada açık GERİ kalmadı.
