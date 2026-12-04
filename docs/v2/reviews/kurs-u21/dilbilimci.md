# Dilbilimci incelemesi: deneme günü 197 + sözlük partisi a2-k21 (PM-208 İçerik-1)

Tarih: 2026-12-04 · İnceleyen: dilbilimci-ajan (yazardan bağımsız, temiz bağlam)
Dosyalar: `content/v2/m1/gun-197.json`, `content/v2/registry/lexicon/batch-a2-k21.json`

## Kapsam
İncelenen madde: **248** (gün 201 + sözlük 47 alt öğe).
- Gün 197: kalıp satırı 23, görev cümlesi 36, halka sahnesi 13 satır ve 4 soru, ana sahne 18 satır, 11 anlama sorusu, 15 dikte, 3 cevapla, iki ses (13 satır, 7 soru, 10 dikte, 2 cevapla, 2 eylem), 3 görsel, prova (8 düğüm, 19 seçenek), yazma 1, serbest konuşma 2, gün sınavı 11.
- Sözlük: lx:verschreiben 17, lx:rezeptfrei 15, lx:Grippe 15 (eşdizim, yanlış uyarısı, örnek, boşluk, açıklama).

Bütün wenn cümleleri tek tek denetlendi: yan cümlede fiil sonda, wenn başta ise virgülden sonra fiil ve özne, ayrılan fiil sonda birleşik (wenn ich das Rezept abhole, wenn ich mich ausruhe). zuerst, dann ve danach sonrası fiil ikinci sırada. **P0 yok.** Prova n3, n5 ve n6'daki doğru seçenekler doğru. Uygun olmayan seçenekler (Wenn ich Fieber habe, ich gehe… · Wenn ich habe Fieber… · Zuerst ich gehe… · Wenn der Arzt verschreibt etwas… · Ich bin Kopfschmerzen) gerçekten yanlış, geri bildirimleri de doğru.

## Bulgular

### P0: yok

### P1: eksik kabul ve haksız ret (5)
1. **Sınav s2** (Önce doktora gidiyorum, sonra eczaneye.): Türkçedeki "sonra" için hem dann hem danach doğru, ama kabul listesinde yalnız tek dizilişler vardı.
   Eklendi: `Zuerst gehe ich zum Arzt, danach in die Apotheke.` · `Zuerst gehe ich zum Arzt und dann in die Apotheke.` · `Zuerst gehe ich zum Arzt, dann zur Apotheke.`
2. **h3 görev cümlesi** `Wenn der Arzt etwas verschreibt, gehe ich zur Apotheke.`: h2 öğrenciye **in die Apotheke** biçimini öğretiyor, bu biçim ise reddediliyordu.
   Eklendi: `Wenn der Arzt etwas verschreibt, gehe ich in die Apotheke.` · `Wenn die Ärztin etwas verschreibt, gehe ich zur Apotheke.`
3. **Cinsiyetsiz "doktor"** (h3 görev cümlesi ve sınav s5, Doktor bana bir ilaç yazdı.): Türkçe kaynak cümlede cinsiyet yok, buna karşın Ärztin reddediliyordu.
   İki yere de eklendi: `Die Ärztin hat mir ein Medikament verschrieben.`
4. **h2 görev cümlesi** `Wenn ich krank bin, rufe ich zuerst den Chef an.`: Türkçesi "önce şefi ararım" idi. Doğal Türkçe "şefimi" der, öğrenci de büyük olasılıkla **meinen Chef** yazar.
   tr: "Hasta olunca önce şefi ararım." → "Hasta olunca önce şefimi ararım." · kabullere eklendi: `Wenn ich krank bin, rufe ich zuerst meinen Chef an.`
5. **Yazma `accepted_kaliplar`**: örnek metnin değişik dizilişleri ve mesajın sıradan cümleleri hiçbir kalıba uymuyordu, bu yüzden haksız ret riski vardı.
   Eklendi: `Ich bin krank.` · `Ich gehe zuerst ___, dann ___.` · `Morgen gehe ich zuerst ___, dann ___.` · `Morgen gehe ich zuerst ___, danach ___.` · `Dann gehe ich ___.` · `Ich sage Ihnen Bescheid.` · `Viele Grüße.` (Doğrulayıcıda uyarı çıkmadı.)

### P2: üslup, doğallık, tutarlılık (12)
6. **Sesli mesaj c2**: Wimmer Derya'ya her yerde Frau Aksoy ve Sie diyor, bu satırda ise ilk adını kullanıyordu.
   `Derya sagt, Sie sind krank.` → `Frau Aksoy sagt, Sie sind krank.` · tr "Derya Hanım hasta olduğunuzu söylüyor."
7. **Sahne s13 tr**: Almancadaki "heute noch" Türkçeye geçmemişti.
   "Evet Derya Hanım, lütfen bugün muayenehaneyi arayın." → "Peki Derya Hanım, lütfen muayenehaneyi bugün içinde arayın."
8. **Sahne s14 tr**: "kurz Bescheid sagen" kelimesi kelimesine çevrilmişti.
   "…bana kısaca haber verin." → "…bana bir haber verin."
9. **b3 ayrıntı sorusu**: muayenehane için "kimi" denmiyor.
   "Derya bugün kimi aramalı?" → "Derya bugün nereyi aramalı?" · seçenekler → Muayenehaneyi / Eczaneyi / Firmayı (kanıt s13 aynen).
10. **h3 sahne ortamı**: "Ertesi sabah. Derya işe geri geldi." ile Wimmer'in "grip olunca evde kal, üç gün yatakta kalırım" sözü çelişiyordu.
    → "Birkaç gün sonra. Derya işe geri geldi."
11. **Prova n5, uygun olmayan seçeneğin 3. kabulü**: `Wenn ich bekomme ein Rezept…` başka bir fiildi ve geri bildirim yalnız **verschreibt**'i anlatıyordu.
    → `Wenn der Arzt verschreibt mir etwas, hole ich es ab.`
12. **Yazma gorev_tr**: "Yarın önce doktora, sonra eczaneye gittiğini söyle." → "…gideceğini söyle." (gelecekteki bir plan).
13. **lx:verschreiben mistakes_tr[0]**: "ein Medikament schreiben yanlış" uyarısının hemen ardından örnek 4'te `ich schreibe Ihnen ein Rezept` geliyor. Öğrenci schreiben'i her yerde yanlış sanabilirdi.
    Eklendi: "Reçete için ise **ein Rezept schreiben** doğrudur."
14. **lx:rezeptfrei exp.anlam_tr**: Türkçesi bozuktu. "**rezeptfrei** bir ilacı reçete olmadan alabilirsin." → "İlaç **rezeptfrei** ise onu reçete olmadan alabilirsin."
15. **lx:rezeptfrei parcalar frei**: "serbest" → "serbest, burada -siz" (birleşik sözcükte frei "-siz" anlamı verir, örneğin zuckerfrei).
16. **lx:rezeptfrei ipucu_tr**: "Kısaca **ohne Rezept** de diyebilirsin." → "Aynı anlamda **ohne Rezept** de diyebilirsin." (ohne Rezept daha kısa değil).
17. **lx:Grippe mistakes_tr[1] ve exp.anlam_tr**: Türkçe konuşana özgü tuzak eksikti. Türkçede soğuk algınlığına da "grip" denir. Tanım da döngüseldi ("…yani grip").
    mistakes_tr → "Türkçede hafif soğuk algınlığına da grip denir. Almancada bu **die Erkältung** olur. **Grippe** ani başlar, yüksek ateş yapar."
    anlam_tr → "**die Grippe** ani başlayan, yüksek ateşli ve ağır bir hastalıktır." (Doğrulayıcı tek cümle istiyor.)

Hata oranı: **17 / 248 ≈ %6,9** (P0 0 · P1 5 · P2 12).

## Olgu doğrulaması (lex Duden'e erişemedi)
- **sich verschreiben** = yazarken hata yapmak. Duden eşanlamlılar sayfası iki ayrı anlamı birlikte veriyor: ärztlich verordnen / rezeptieren ve "einen [Schreib]fehler machen" (https://www.duden.de/synonyme/verschreiben). Kart doğru.
- **Grippe / Erkältung**: gerçek grip çoğunlukla aniden başlar, 38,5 °C üstü ateş yapabilir ve uzun sürer. Soğuk algınlığı yavaş başlar ve ateş seyrektir. Halk dilinde iki sözcük sık karıştırılır (Apotheken Umschau, https://www.apotheken-umschau.de/krankheiten-symptome/infektionskrankheiten/ist-es-eine-grippe-oder-erkaeltung-743413.html). Kart bu bilgiye göre düzeltildi.
- **rezeptfrei**: reçetesiz ilaçların çoğu yalnız eczanede satılır (apothekenpflichtig). Bir kısmı serbestçe satılabilir (freiverkäuflich) (gesund.bund.de, https://gesund.bund.de/arzneimittel-mit-und-ohne-rezept). Kart "eczanede reçetesiz" diyor, "bedava" tuzağını da uyarıyor. Hukuki bilgi verilmiyor. Doğru.
- Kişisel bilgi, kurs ya da kitap adı yok. Öğrencinin söylediği satırlarda ad yalnız `{name}` yer tutucusuyla geçiyor, sabit cinsiyet yok. Doktor senaryosu öğrencinin kendi hekiminin muayenehanesinde geçiyor (Praxis Dr. Weber).

## Süre kısaltması: çıkarılan kalıp satırları (23 → 16)
- **h1 (7 → 4)**:
  - `Haben Sie Kopfschmerzen? – Hast du Halsschmerzen? – Hat er Grippe?` çıkarıldı (çekim A1'den biliniyor).
  - `Ich glaube, ich habe Grippe. – Ich bleibe zu Hause. – Ich bleibe im Bett.` çıkarıldı. "Ich glaube, ich habe Grippe" 1. satıra taşındı: `Ich habe Kopfschmerzen. – Ich habe Halsschmerzen. – Ich glaube, ich habe Grippe.`
  - `zu Hause – nach Hause – im Bett` çıkarıldı (A1).
- **h2 (6 → 4)**:
  - `Wenn ich Grippe habe, bleibe ich zu Hause. – Wenn ich Fieber habe, bleibe ich im Bett.` çıkarıldı (3. satırdaki wenn kuruluşunun tekrarı).
  - `das Medikament – die Medikamente – ein Medikament gegen Grippe` çıkarıldı.
  - wenn (3. satır) ve zuerst … dann/danach (1. ve 2. satır) korundu.
  - Not: 2. satırdaki tekrar parçayı (`– Danach ruhe ich mich aus.`) da silmeyi denedim. Dikiş denetçisi prova n4'te "ruhe tanıtılmadan" ihlali verdi, parça geri kondu.
- **h3 (5 → 4)**: `Was hat Ihnen der Arzt verschrieben? – Der Arzt verschreibt Ihnen etwas.` çıkarıldı (2. parçası da yapay duruyordu).
- **h4 (5 → 4)**: `Ich frage in der Apotheke. – Fragen Sie in der Apotheke. – Mache ich.` çıkarıldı.

Süre: build.ts'teki planlayıcı ölçümü (planGun) depo dışında geçici bir betikle koşuldu. Sonuç **68,7 dk** (görevdeki ölçüm 74 dk). Halkaların payı: h1 10,3 · h2 10,2 · h3 7,7 · h4 6,8 dk. Kalıp satırlarını 4'e indirmek tek başına 45–60 dk hedefine yetmiyor. Kalan fark görev cümlelerinde (3/kart) ve sabit duraklarda. Görev bunlara dokunmamı istemediği için karar baş geliştiricinin.

## Denetimler (son durum)
- `npm run content:validate` → 0 hata.
- `dikis-kos.ts --gun 197` → ihlal 0.
- `hafta-kapisi-kos.ts --hafta 29` → öğretilmeden istenen 0 (kesin 0, sınırda 0). Kalma nedenleri yalnız beklenenler: gün dosyası yok (198–203), hafta sonu testi yok, görülmemiş durum dosyası yok.

## İnceleme durumu: neden "draft" kaldı
İki dosyada `review: reviewed` yazınca doğrulayıcı **13 hata** verdi, ben de "draft"a geri aldım:
- (a) Sözlük partisi: "reviewed ama okur kontrolü geçmemiş (OD-9.4)". Okur benden sonra geliyor.
- (b) Gün 197: yeni kalıbın bilinçli kararları doğrulayıcıda hata sayılıyor. Bunlar 12 kart (hedef 15–25), gerçek insan videosunun olmaması ve 10 diktede tek kabul (en az 3 yazım kuralı). Görev tek kabullü diktelere kopya eklememi yasakladığı için bunları ben düzeltemem.

Dil açısından açık hata kalmadı. Okur geçince ve doğrulayıcı yeni kalıbın kurallarına uyarlanınca (baş geliştiricinin işi; şema ve doğrulayıcı onda) durum `reviewed / dilbilimci-ajan / 2026-12-04` yapılabilir.

## Kalan şüpheler (engel değil)
- **e-Rezept gerçekliği**: 1 Ocak 2024'ten beri yasal sigortalılar reçeteli ilacı e-Rezept olarak alıyor. Takip reçetesi için muayenehaneye gitmek gerekmiyor, kâğıt çıktıyı isteyen yine alabiliyor (BMG SSS, https://www.bundesgesundheitsministerium.de/e-rezept/faq-e-rezept-egk). "Kann ich das Rezept heute abholen?" ve "Rezepte sind ab zehn Uhr fertig." yanlış değil (çıktı, özel reçete, sevk), ama bugün eskisi kadar tipik değil. Sonraki ünitelerde güncel kalıp önerisi: **Das Rezept ist auf Ihrer Karte.** / **Sie können mit der Karte in die Apotheke gehen.**
- `Wenn es rezeptfrei ist, brauche ich kein Rezept.` (h3 görev) ve kalıp satırı hemen hemen kendini tekrar eden bir cümle. Anlamı tanımlayan bir cümle olarak savunulabilir, değiştirmedim.
- h2 sahnesindeki `Gut. Holen Sie das Medikament gleich ab!` bir amirin ağzından biraz emir gibi duruyor. Wimmer'in aceleci karakterine uyduğu için bıraktım.
- Gün sınavında `dikte: []` var, FORMAT.md ise 4 dikte istiyor. Bu dil değil biçim kararı, baş geliştiricinin bilgisine.
- Konuşma payı %15,7 (eşik %30, bayrak kapalı, uyarı).

## Yazarın yeniden yazması gereken P0/P1
Yok. Bütün P1'ler yerinde düzeltildi.

## Okur fark turu (docs/v2/reviews/okur/kurs-u21.md, 5 satır, OD-9.2)
Yalnız okurun geri çevirdiği beş Türkçe alan değişti. Başka alana dokunulmadı.
1. `m1:197:s10` why_tr: "**Wenn ich Fieber habe** de, sonra virgülden sonra **gehe ich** gibi devam et." → "**Wenn ich Fieber habe** dedikten hemen sonra **bleibe ich** ya da **gehe ich** gelir." (iki "sonra" tek okumada karışıyordu; kabuldeki bleibe ich da gösteriliyor)
2. `lx:verschreiben` forms[2].hint_tr: "…**Er hat mir … verschrieben**." → "Bana derken **mir** dersin: **Er hat mir das verschrieben**." (… sembolü çıktı)
3. `lx:rezeptfrei` mistakes_tr[1]: "İsmin önünde sonu değişir: …" → "İlacın önüne gelince sonu değişir: **ein rezeptfreies Medikament**, **ein rezeptfrei Medikament** değil." ("isim" terimi çıktı)
4. `lx:rezeptfrei` exp.parcalar[1] (frei): "serbest, burada -siz" → "olmadan" (tek fikir; ek sembolü yok)
5. `lx:rezeptfrei` forms[2].hint_tr: "İsmin önünde **ein rezeptfreies Medikament** dersin." → "İlacın önüne gelince **ein rezeptfreies Medikament** dersin." ("isim" terimi çıktı)

Denetimler: validate 0 hata · dikiş --gun 197 ihlal 0 · hafta kapısı --hafta 29 öğretilmeden istenen 0 (kesin 0, sınırda 0). Durum: iki dosyada da "draft".

## Sonuç
**KAPANDI** (dil incelemesi). Durum alanı yukarıdaki iki nedenle "draft".
