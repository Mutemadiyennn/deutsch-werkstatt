# İ-2 · 2. hafta `serbest_konus` (gün 8–14): dilbilimci incelemesi

- PR #300 · dal `ic-a1/paket-3-serbest-konus-h2` · incelenen baş commit `58c1a89a` · taban main `1fad54f`
- İnceleyen: dilbilimci-ajan · tarih: 2026-11-28
- Yalnız fark incelendi (gün 8–14, her güne 2 madde).
- Ölçüt: Almanca doğruluk ve doğallık (A1), Türkçe görev metni (OD-9, ipucusuz), öğretilmeden isteme (K(t)), kalıp listeleri, profil yuvaları, WORLD.

## İncelenen madde: 14
m1:08:k1–k2 … m1:14:k1–k2 (33 hedef)

## Öğretilmeden isteme
- `content:validate`: serbest_konus için uyarı yok. Hafta kapısı (`--hafta 2`): öğretilmeden istenen 0, düzeltmeden sonra da 0.
- Kalıpların sabit parçaları ifade düzeyinde 1–14. günlerin içeriğinde arandı. Her hedefin en az bir kalıbı bütün ifade olarak geçiyor.
- Görev ve durum metinlerinde Almanca yok. **P0 yok.**

## Bulgular ve düzeltmeler

| no | düzey | madde | sorun | düzeltme |
|---|---|---|---|---|
| 1 | P2 | m1:08:k2/h1 | Çok sık verilen "Danke, gut." cevabı reddediliyordu, çünkü kalıp yalnız "Gut, danke." sırasındaydı. | + "Danke, gut." |
| 2 | P2 | m1:09:k1 gorev_tr, h1.tr | "Ne aldığını söyle" geçmişi ya da alışkanlığı anlatıyor. Burada sipariş veriliyor. | "Ne aldığını söyle." → "Ne alacağını söyle." (hedef metni de aynı) |
| 3 | P2 | m1:12:k1/h1 | "Ich bin ___ Jahre." eksik bir biçim. Doğrusu "Ich bin 34 Jahre alt." ya da kısaca "Ich bin 34." | "Ich bin ___ Jahre." → "Ich bin ___." (hedefte köken için "Ich bin aus ___." de var. İkisi aynı yeri tutarsa sabit sözcüğü çok olan kazanır, o yüzden çakışma olmuyor.) |
| 4 | P2 | m1:12:k2 ornek_tr | "Hesabı da getirir misiniz lütfen!" soru, ama sonunda ünlem var. Almancadaki "Und die Rechnung, bitte!" da soru değil. | → "Hesabı da lütfen!" |
| 5 | P2 | m1:14:k1 durum_tr | "Bütün alışverişi sen yapıyorsun." belirsiz: kimin yerine? ne demek? | → "Sıra sana geldi." |
| 6 | P2 | m1:14:k1 ornek_tr | "Guten Tag" için "Merhaba" yazılmış; 4. gündeki eş maddede "İyi günler" var. "Geben Sie mir bitte …" istek kipi ama Türkçesi soru gibi yazılıp noktayla bitiyordu. | → "İyi günler Frau Stadler! Bana lütfen iki küçük ekmek verin. …" |
| 7 | P2 | m1:14:k2/h2 | Çok doğal "Heute leider nicht." cevabı reddediliyordu. | + "Heute leider nicht." |
| 8 | **P1** | m1:11:k2/h2 | Cihazdaki değerlendiriciyle (`degerlendir`) sınandı: örnek cevap tek parça söylenince kendi hedeflerini karşılamıyordu. "… Das ist für dich. Möchtest du Tee?" cümlesinde h3 eksik çıkıyordu. Sebep: "Das ist für dich, ___!" kalıbının 1–4 sözcüklük yuvası "Möchtest du Tee" kısmını yutuyor, çünkü sabit sözcüğü daha çok. | "Das ist für dich, ___!" → "Das ist für dich, Derya!" (sınandı: noktalamalı ve noktalamasız 3/3) |

Düzeltmelerden sonra `npm run content:validate` 0 hata, uyarılar değişmedi.

## 14. gün: "Grüß Gott" ve planlayıcı değişikliği
- "Grüß Gott!" ve "Grüß Gott, ___!" yalnız **kabul** kalıbı olarak duruyor. Bavyera'da bir fırında öğrencinin bunu söylemesi tam yerinde, hatta en doğal selam bu. Kalıp olarak kalması doğru.
- Açılışta Frau Stadler "Guten Tag! Was möchten Sie?" diyor. Doğru ve anlaşılır, ama WORLD'deki Stadler gerçekte "Grüß Gott" derdi. Planlayıcı 11. günün kalıbını 14. günde bilmediği için açılış böyle kaldı (PR notu). **P2 takip:** araç düzelince açılış "Grüß Gott! Was möchten Sie?" yapılmalı.
- 14. gündeki öteki kalıplar ("Geben Sie mir bitte ___.", "Gibt es heute ___?", "Ich zahle ___.") doğal.

## Kalan şüpheler (engel değil)
- **P2 · m1:09:k1 soru_de:** "Was nehmen Sie?" doğru, ama fırında asıl duyulan "Was darf's sein?" ya da "Was bekommen Sie?". Planlayıcının bildiği biçimle sınırlı kaldığı için bırakıldı.
- **P2 · m1:11:k1/h2:** "Mit der S-Bahn." gibi kısa cevap, "Ich fahre" denmezse yalnız "Mit dem Bus." biçimiyle eşleşiyor. Bunu kapatacak "Mit ___." kalıbı da çok geniş olur, o yüzden bırakıldı.
- **P2 · eşleştirici (araç):** Ses tanıma "geht's" yazarsa "Heute geht es leider nicht." kalıbıyla eşleşmeyebilir (8., 14. gün). Bu içerikle değil eşleştiriciyle ilgili; baş geliştiriciye not.
- **Araç notu (baş geliştiriciye):** Değerlendiricide yuvalı kalıpların yuvası cümle sınırını geçebiliyor (ayrıntı: 4. hafta raporu).
- **m1:13:k2:** Derya öğrencinin kursunu soruyor. Kurs genel kalmış, ad yok; bu kabul edilebilir.

## Doğru bulunanlar
- Hitap: Tobi, Ioana ve Derya ile "du"; Brandl, Stadler, Luka (kuaför, hizmet) ve garson ile "Sie". Tutarlı.
- 12. gündeki kendini tanıtma parçası (`{yas}`, `{diller}`, `{ulke}`) her öğrenciyle çalışıyor: "Ich bin {yas} Jahre alt. Ich spreche {diller}. Ich komme aus {ulke}." Sabit ad yok, kurs ya da kitap adı yok.
- Almanca doğru: "Bekomme ich eine Tüte?", "Haben Sie am Freitag einen Termin frei?", "Herzlichen Glückwunsch zum Geburtstag!", "Ich hätte gern einen Tee".

## Sonuç: KAPANDI
8 hata / 14 madde (P0 0, P1 1, P2 7, hepsi düzeltildi). Değerlendirici sınaması: 14 örneğin 14'ü noktalamalı ve noktalamasız biçimde bütün hedefleri karşılıyor. Kalan şüpheler takip işi.
