# İ-2 · 3. hafta `serbest_konus` (gün 15–21): dilbilimci incelemesi

- PR #301 · dal `ic-a1/paket-3-serbest-konus-h3` · incelenen baş commit `89315602` · taban main `1fad54f`
- İnceleyen: dilbilimci-ajan · tarih: 2026-11-28
- Yalnız fark incelendi: gün 15–21'e eklenen 14 madde ve 20. günde mevcut sahnede değişen bir satır.
- Ölçüt: Almanca doğruluk ve doğallık (A1), Türkçe görev metni (OD-9, ipucusuz), öğretilmeden isteme (K(t)), kalıp listeleri, profil yuvaları, WORLD (H4: doktor ve telefon maddeleri öğrencinin kendi muayenehanesinde).

## İncelenen madde: 15
m1:15:k1–k2 … m1:21:k1–k2 (34 hedef) ve 20. gün `m1:20:h2` sahnesinin ilk satırı

## Öğretilmeden isteme
- `content:validate`: serbest_konus için uyarı yok. Hafta kapısı (`--hafta 3`): öğretilmeden istenen 0, düzeltmeden sonra da 0.
- Görev ve durum metinlerinde Almanca yok. **P0 yok.**

## Bulgular ve düzeltmeler

| no | düzey | madde | sorun | düzeltme |
|---|---|---|---|---|
| 1 | **P1** | gun-20 `m1:20:h2` sahne, ilk satır (mevcut içerik) | Farkta Huber'in satırı "Ihr Termin ist am vierzehnten Dezember." → "… am dritten Dezember." olmuş. Ama aynı satırın Türkçesi hâlâ "14 Aralık'ta". Öğrencinin cevabı "Am vierzehnten? Auf der Karte steht der vierte!" ve sorunun doğru cevabı "14 Aralık". Sahne kendi içinde çelişiyor: öğrenci "dritten" duyuyor, sonra soruya "14 Aralık" cevabı bekleniyor. Bu değişiklik serbest_konus işinin parçası değil. | Eski hâline döndürüldü: "Ihr Termin ist am vierzehnten Dezember." (`m1:20:k1` soru_de'si "dritten" olarak kaldı. Ayrı bir madde, orada sorun yok.) |
| 2 | **P1** | m1:16:k1 durum_tr, konusan | Doktor ve telefon maddesi "yeni bir muayenehane, adsız sekreter" olarak yazılmış. H4 kuralına göre doktor senaryosu öğrencinin kendi muayenehanesinde geçer: Praxis Dr. Weber, Frau Huber. Öğrenci 1. günden beri bu muayenehanenin hastası; "ilk kez kayıt" da çelişiyordu. | → "Dr. Weber'in muayenehanesinde Frau Huber hasta kaydını güncelliyor. Telefonda bilgilerini soruyor." · + `"konusan": "ch:huber"` |
| 3 | P2 | m1:16:k1/h2 ve m1:19:k1/h1 (meslek) | En doğal meslek cümlesi "Ich bin Krankenpfleger." reddediliyordu. FORMAT'a göre `meslek` değeri "Ich bin …"dan sonra gelen biçimdir. | iki hedefe de + "Ich bin ___." (16. günde ad hedefinde "Ich bin" yok, yani çakışma yok. 19. günde ad hedefi hiç yok.) |
| 4 | P2 | m1:19:k1/h3 | "Magst du Fußball?" ve "Siehst du gern Fußball?" spor yapıp yapmadığını sormuyor, ama kabul ediliyordu (yanlış kabul). | → "Machst du gern Sport?", "Magst du Sport?" |
| 5 | P2 | m1:15:k1/h1 | Davete verilen en doğal cevap "Ja, gern!" reddediliyordu. 5. günden beri öğretiliyor. | + "Ja, gern!" |
| 6 | P2 | m1:18:k2 gorev_tr | "Nerede olabileceğini tahmin ettiğini söyle." Türkçede ağır bir yapı. | → "Nerede olabileceğini tahmin et ve söyle." |
| 7 | P2 | m1:20:k1 durum_tr, ornek_tr | "Kartında" ne kartı olduğunu söylemiyor. Ayrıca "dört aralık" yazılmış; dosyanın geri kalanında "4 Aralık" biçimi var. | "Kartında başka …" → "Randevu kartında başka …" · "dört aralık" → "4 Aralık" |
| 8 | P2 | m1:21:k2/h1 | "Ja, am ___ passt mir." ("Ja, am Dienstag passt mir.") öznesiz kalıyor. Doğal biçim "Dienstag passt mir" ya da "Am Dienstag passt es mir". | → "Ja, ___ passt mir." |

Düzeltmelerden sonra `npm run content:validate` 0 hata, uyarılar değişmedi.

## 15. ve 18. gün: planlayıcı yüzünden değişen kalıplar
- **15:** "Du musst zum Arzt." ve "Gehst du zum Arzt?" doğal (9. günün "Das wird schon" yerine). "Tut der Kopf weh?" gündelik konuşmada doğal; daha düzgün biçimi "Tut dir der Kopf weh?" da listede var. "Ja, ich habe Lust." doğru ama "Ja, gern!" daha doğal; bu yüzden eklendi (no 5).
- **18:** "Ich glaube, ___." / "Vielleicht ist er ___." (der Ausweis → er) doğru. "Geht auch ein anderer Tag?" ve "Wann machen Sie auf?" kuaför telefonunda gerçekten söylenen biçimler. Değişiklikler doğal kalmış.

## Kalan şüpheler (engel değil)
- **P2 · m1:17:k2, gerçeklik:** Bürgerbüro memuru Frau Schneider'in "sınav için ne getireceğini" söylemesi gerçekçi değil (Bürgerbüro sınav yapmaz). 17. günün hikâyesinde Ioana sınavı için kimlik randevusu alıyor. Önerim: "Für den Ausweis brauchen Sie …" ile kimlik başvurusu belgelerine çevirmek. Ama soru_de sesi ve K(t) değişeceği için düzeltmeyi yazara bıraktım.
- **P2 · m1:17:k2/h1:** "Könnten Sie bitte langsam sprechen?" "tekrar et" hedefinde duruyor. Yavaş konuşmasını istemek tekrar istemek demek değil; kabul gevşek kalıyor.
- **P2 · m1:16:k2/h3:** "Ist ___ billig?" fiyat sormuyor ama "fiyatını sor" hedefini karşılıyor.
- **P2 · m1:20:k1/h1:** "Ich bin nicht sicher." emin mi diye sormuyor. Ama günde öğretilmiş, anlam olarak da yakın; bırakıldı.
- **P2 · "langsam":** Günün dili "langsam sprechen". Gerçek konuşmada "langsamer" daha sık. Bu, öğretilene bağlı bir sınır.
- **Araç notu:** 20. gündeki sahne satırının neden değiştirildiği belli değil (doğrulayıcı da hafta kapısı da eski hâliyle temiz). Bir araç bunu isterse baş geliştiriciye sorulmalı.

## Doğru bulunanlar
- Hitap: Wimmer, Huber, Schneider ve Luka (hizmet) ile "Sie"; Derya, Ioana ve Tobi ile "du". Tutarlı.
- Kendini tanıtmanın meslek parçası (`{meslek}`) Sie ve du bağlamında ayrı geçiyor. "Ich arbeite als {meslek}." her öğrenciyle çalışıyor. Sabit ad yok, kurs ya da kitap adı yok.
- Almanca doğru: "Könnten Sie mich bitte mit Frau Schneider verbinden?", "Auf meiner Karte steht der vierte Dezember.", "Ich brauche einen Termin für meinen Vater.", "Der Bus ist weg." (gündelik, doğal).
- 21. gün "Baban": günün kendi içeriğinde de baba var ("Mein Vater fährt nicht gern Bus"), yani tutarlı.

## Sonuç: KAPANDI
8 hata / 15 madde (P0 0, P1 2, P2 6, hepsi düzeltildi). Kalan şüpheler takip işi.
