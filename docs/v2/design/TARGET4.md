TARGET3 = Halka planlayıcısı hedefi (PM-078); TARGET4 = Aşama A tasarım sistemi hedefi (PM-198)

# TARGET4 — Aşama A hedef tasarımı (PM-198, D-131)

> PM-198: Aşama A taslakları PM'in gözüyle **hedef tasarım olarak onaylandı**. Tabakalar `TARGET4/<aile>-<acik|koyu>.png`
> (430×932 çerçeve = iPhone 15 Pro Max; güvenli alanlar pembe kesik çizgi, üst 59, alt 34; ölçek 2). PM açık temanın sekiz
> tabakasına baktı; koyu tema uygulama sırasında aile aile bakılır. Bunlar HEDEF ekranlardır; uygulamadaki ekranlar hâlâ eski
> (ekran sicilinde FİNAL = 0). Aynı klasördeki eski `TARGET3.png`, `TARGET3b.png`, `TARGET3c.png` (PM-078 E, Halka planlayıcısı)
> ayrı ve daha eski hedeflerdir; Aşama A'nın tabakaları yalnız `TARGET4/` altındadır. (PM-198 metnindeki "TARGET3" adı
> depoda ad çakışması yüzünden TARGET4 oldu.)
>
> Ortak parçalar A0'da kodda: `web/src/ui/tasarim/` (belirteçler `web/src/styles.css` sonunda "Aşama A tasarım temeli").
> Canlı katalog: e2e/geliştirme derlemesinde `#/tasarim`; tabakası `docs/v2/qa/tasarim-a0/`.

## Aileler

| Tabaka | Aile ve içerik | Uygulamadaki karşılığı | Sıra |
|---|---|---|---|
| `G1-sistem` | Tasarım sistemi: renk (marka, durum, 8 hafta tonu, AA değerleri), 5 kademeli yazı ölçeği (`--y-*`), 4–32 aralık, köşe ve gölge, düğmeler (4 tür × boş/basılı/devre dışı/yükleniyor), mikrofon (boş/dinliyor/işliyor), dinle + Yavaş, seçenek karosu, kelime taşı, kart, ipucu, satır içi sonuç, bildirim, üst çubuk, liste ve ayar satırı, iskelet, alt eylem çubuğu, sekme çubuğu, boş durum kartı, simge seti | `styles.css` belirteçleri (eski adlar korunur; yeniler: `--y-*`, `--r-*`, `--golge-*`, `--dugme`, `--hafta-5…8`, `--hafta-N-ink`, `--altin*`, `--kehribar*`, `--ton*`); `ui/tasarim/` | A0 |
| `G2-karakterler` | Brezi ("gözlüklü simit"): bekleyen, işaret eden (aynalanır), sevinen, cesaret veren, düşünen/dinleyen; 150/64/32/24 px, ≤ 32 px sade. 12 kalıcı karakterin yüzü: normal, konuşuyor, gülümsüyor; koyu zeminde | `ui/tasarim/brezi.tsx` (`Brezi`, `BreziSoz`), `ui/tasarim/karakter.tsx` (`KarakterYuzu`; kimlik `ch:<ad>`, WORLD.md) | A0 |
| `G3-konus` | Cevap ver: boş yer tutucu balon, dinliyor, göndermeden önce (Gönder / Baştan söyle / Yazarak düzelt), doğru (karşılık sesli çalar), yanlış-yakın, yazma açık (ä ö ü ß); dinle ve tekrar et (yalnız mikrofon); senaryolu prova (hedef listesi) | `ui/soru/Soru.tsx`, `ui/soru/AkisAdim.tsx`, `screens/Prova.tsx`; parçalar `SahneBandi`, `KonusmaBalonu`, `MikrofonDugmesi`, `GeriBildirimPaneli` | A2 |
| `G4-kur-sec` | Sıraya koy: "Buraya dizilecek", kullanılan taşın yerinde gri kutu, yanlış sonrası dizilen yerinde + doğru sıra; dinle: ne demek?; çoktan seçmeli (numarasız) | `ui/drill.tsx`, `ui/soru/Soru.tsx` | A4 |
| `G5-harita` | Bugün: tek satır üst şerit, hafta renginde gün kartı, yol çizgisi, parça düğümleri ("Kelimeler 1/3"), sandık, karakter sahnesi, etkin düğümün yanında Brezi; kaydırılmış hâl; Yol: hafta kartları (7 gün hapı, altın çerçeve, sınavla geçildi taraması, kilitli hafta); Köy A ve B | `screens/Today.tsx`, `ui/gunIzi.tsx`, `ui/solen.tsx`, `screens/Yol.tsx`, `screens/Koy.tsx` | A1 (Köy A6) |
| `G6-sonuc` | Konu bitti (tam ekran), durak sonu (haritada alt çekmece), sandık açılışı (puan + karakterden sesli mesaj), gün tamam (3 rozet, haftanın 7 günü, dokununca çalan 3 cümle), altın seviye çekmecesi | `AltCekmece`, `KutlamaKatmani`; `ui/gunsonu.tsx`, `screens/Today.tsx` | A3 |
| `G7-canli` | Canlı konuşma: görev kartı (kimsin, kiminle, 3 hedef), konuşma (hedef hapları; ortada mikrofon, solda "Anlamadım", sağda "Ne diyebilirim?", altta "Yazarak cevapla"; süre sayacı yok), X ile bitirme onayı, rapor | `screens/Call.tsx`, `ui/soru/SerbestKonus.tsx` (D-RP1) | A7 (PM-189) |
| `G8-ayar` | Ben kökü, 5 satırlık Ayarlar + Kutlamalar grubu, Ses ve mikrofon (üç kart), boş durum (Hatalarım), çevrimdışı/hata | `screens/Ben.tsx`, `screens/Profile.tsx`, `screens/SesDeneme.tsx`; `BosDurumKarti`, `DurumSatiri` | A5 |

## PM kararları (PM-198; açık soruların yanıtı)
1. **Köy** = A (çizimin kendisi harita: her mekân bir bina, dokununca girilir; altında erişilebilir liste) + B'den günün saatine göre gökyüzü. Bina çizimleri uygulamada bir tur daha inceltilir. (A6)
2. **Sahne bandı** ilk soruda büyük; **ilk sorudan sonra** küçük hâl (`SahneBandi kucuk`).
3. **Kutlama anahtarları** (Brezi görünsün; ses ve titreşim) Ayarlar kök listesinin altında ayrı **"Kutlamalar"** grubu; 5 satırlık kök sayımına girmez. (A5)
4. Canlı konuşma raporunda **"yeni ifade hediyesi"** raporun sonunda küçük ayrı kart. (A7)
5. **Brezi ayardan kapatılınca** yeri boş kalmaz: alan kapanır, sözü (balon metni) sade satır olarak kalır (`BreziSoz acik={false}`).

Diğer seçimler: durak sonu = haritada alt çekmece; tam ekran kutlama yalnız bölünmüş konunun son parçasında ve sandıkta. Kur/Seç: dizilen taşlar yerinde kalır + doğru sıra, numarasız karolar. Canlı konuşmada Bitir yalnız üstteki X'te, onaylı.

## Genel kurallar (taslaklarda uygulandı, uygulamada da geçerli)
- Öğrenciye görünen metinde `=`, `+`, `→`, dilbilgisi terimi ve "XP" yok.
- Ekranda tek birincil düğme; dokunma hedefi ≥ 44 pt (görsel 32 olabilir, dokunma alanı 44); açık = koyu.
- Hareket ≤ 600 ms (PM-188 ilke 10), yalnız eyleme cevap; "hareketi azalt"ta yok.
- **İstisna: durum göstergeleri.** Bir işin sürdüğünü gösteren üç sürekli hareket bu sınırın dışındadır, çünkü bir eyleme değil
  süren bir duruma cevaptır: mikrofonun nabız halkası (1,2 sn, yalnız dinlerken), yazılıyor imleci (1 sn, yalnız yazılırken) ve
  dönen gösterge (0,9 sn, yalnız işlenirken). Durum bitince durur; "hareketi azalt"ta hiç yoktur (durağan hâl, `v2_tasarim.py` denetler).
  Başka sürekli hareket (süs, dikkat çekme) yoktur.
- Kipli katman (alt çekmece, tam ekran kutlama): açılınca odak içeride, Tab içeride döner, Esc ve geri kapatır, kapanınca odak
  açan öğeye döner (`ui/tasarim/katman.ts`). Kutlamanın süsüne dokunmak geçer; eylem düğmeleri tıklanır.

## Kontrast (AA)
- Açık: bütün hafta tonlarında beyaz yazı ≥ 4,9; ton yazısı açık zeminde ≥ 5,9; uyarı rengi #9A5B00 (beyaz 5,3).
- Koyu: birincil düğme `--dugme` #2B6CD0 beyaz 5,0 (`--himmel` koyuda yazı/vurgu için açık kalır); hafta tonları 1, 5, 6, 8 koyuda koyulaştırıldı (beyaz/ton 5,0–5,6).
- Kehribar (sandık) üstünde beyaz yetmez: rozet, "Aç" ve sandık simgesi koyu kahve `--kehribar-yazi` #2A1400.
- Gri (gelmemiş) simge/zemin 4,3; devre dışı öğe, AA dışı ama ≥ 3. Yer tutucu ve ikincil **metin** bu istisnaya girmez (öğrenciye
  bilgi verir): `--gri-ink` açıkta #5C6B80, koyuda #8D9BB1 (zemin, kart, yumuşak ve gri zeminde ≥ 4,6); bütün metin belirteçleri ≥ 4,5 (yalnız ≥ 18,66 px kalın yazıda ≥ 3).
  `v2_tasarim.py` katalogdaki her görünür metnin hesaplanmış rengini zeminine karşı ölçer; eşik altı kırmızı.

## Uygulama sırası (her biri ayrı PR dizisi; her ailede öncesi/sonrası tabaka PM'e, ekran sicili güncellenir)
A0 temel (bu belge, yalnız yeni dosyalar) → A1 Harita → A2 Konuş → A3 Sonuç → A4 Kur + Seç → A5 Ayar + boş/hata → A6 Köy → A7 Canlı konuşma. A1 ve sonrası bekleyen düzeltme yığını main'e girdikten sonra.

## Taslakta çizilmeyenler
- Hareketler (dolan düğüm, puan sayacı, tik, nabız halkası) yalnız durağan karede; büyük yazı (%135) ve diğer iki iPhone genişliği (Aşama H); kısa sesler.
