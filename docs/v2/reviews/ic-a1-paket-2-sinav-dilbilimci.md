# A1 onarımı 2. paket (P1-4: sınav konu sözcükleri): dilbilimci incelemesi

- Dal: `ic-a1/paket-2-sinav-sozcukleri` (çalışma ağacı `wt/p3`), fark `bd72809e..3569c713 -- content`
- İnceleyen: dilbilimci-ajan · tarih: 2026-11-28
- Kapsam: yalnız farktaki maddeler. Günlerin geri kalanına bakılmadı. Bu yüzden `review.status` değiştirilmedi, üç gün de `draft` olarak kalıyor.

## İncelenen maddeler: 19 (+ a1-kesin, yalnız okundu)

| Gün | Madde | Adet |
|---|---|---|
| 11 | `m1:11:h1` (1 kalıp, Frühstück ×2, Tee ×2), `m1:11:s12` | 6 |
| 16 | `m1:16:h1` (1 kalıp, Familienname ×2), `m1:16:h3` (1 kalıp, Postleitzahl ×2), `m1:16:s12` | 7 |
| 18 | `m1:18:h2` (1 kalıp, Brief ×2, Post ×2), `m1:18:s12` | 6 |
| a1-kesin | sayaçlar, 6 `duzeltmeler` kaydı (yalnız okundu, sorun yok) | — |

## Bulgular: 8 (2 P1, 6 P2, P0 yok). Hepsi düzeltildi.

| # | Öncelik | Dosya | Kimlik | Önce → Sonra | Gerekçe |
|---|---|---|---|---|---|
| 1 | P1 | gun-16 | `m1:16:h3` Postleitzahl 2 accepted | yalnız rakam rakam okuyuşlar → eklendi: **Die Postleitzahl ist fünfundachtzig, null, neunundvierzig.** ve **Meine Postleitzahl ist acht, fünf, null, vier, neun.** | Yazarın kuşkusu. Almanya'da posta kodu çoğu zaman rakam rakam söylenir ("acht fünf null vier neun"), ama ikili gruplarla söylemek de yaygındır ("fünfundachtzig – null – neunundvierzig"). İkinci söyleyiş listede yoktu, haksız ret riski vardı. **Meine** ile söylemek de doğru. |
| 2 | P1 | gun-18 | `m1:18:s12` accepted | **Nein. Ich glaube, die Post kommt heute nicht.** → **Nein, ich finde den Brief nicht. Die Post kommt heute nicht, glaube ich.** | Görev iki şey istiyor: mektubu bulamadığını söylemek ve posta hakkındaki tahminini söylemek. Bu cevap birinci kısmı atlıyordu, eksik cevabı doğru sayıyordu. |
| 3 | P2 | gun-11 | `m1:11:h1` Tee 2 accepted | **Tee, bitte. Ich möchte Tee.** → **Ich möchte Tee.** | Aynı isteği iki kez söylemek doğal değil. En yalın doğru biçim de listede yoktu. |
| 4 | P2 | gun-11 | `m1:11:s12` accepted | eklendi: **Ich möchte Tee.**, **Ich möchte einen Tee.** | **bitte** olmadan da doğru ve doğal cevaplar. Haksız ret riski. |
| 5 | P2 | gun-16 | `m1:16:h1` Familienname 2 tr | "Soyadını harf harf söyleyebilir misiniz?" → "Soyadınızı harf harf söyleyebilir misiniz?" | Cümle **Sie** ile kurulmuş. Türkçede de "-sınız" hitabıyla "soyadınızı" demek doğal. |
| 6 | P2 | gun-16 | `m1:16:s12` situation_tr | "kayıt kâğıdını" → "kayıt formunu" | Türkçede doğal olan "kayıt formu". |
| 7 | P2 | gun-18 | `m1:18:s12` situation_tr | "Mektubu bulamadığını ve postanın bugün gelmediğini sandığını söyle." → "Mektubu bulamadığını söyle. Sonra postanın bugün gelmediğini sandığını ekle." | Eski cümlede "sandığını" iki kısma birden bağlanabiliyordu ("mektubu bulamadığını sandığını"). İki ayrı cümle görevi açık hale getiriyor. |
| 8 | P2 | gun-18 | `m1:18:s12` why_tr | "**Ich glaube,** sonrasında fiil ikinci sırada kalır" → "**Ich glaube,** dedikten sonra cümle aynı kalır" | OD-9: terim kullanılmaz. Öğrenci için kısa ve yeterli kural: cümle değişmiyor. |

## Yazarın kuşkularına yanıt

- **"Ich glaube, der Brief ist da." → "Sanırım mektup geldi."** Doğal. **ist da** posta için "geldi, burada" anlamına gelir. Türkçede "geldi" en doğal karşılık. Değiştirilmedi.
- **Posta kodu:** bkz. bulgu 1. Kalıbın kendisi ("acht, fünf, null, vier, neun") doğru ve A1 için en kolay söyleyiş, o yüzden kalıp olarak duruyor. Listede şimdi iki söyleyiş de var.

## Denetlenen, sorun yok

- Almanca: **den Familiennamen** (n-çekimi) doğru. Artikeller doğru: das Frühstück, der Tee, der Familienname, die Postleitzahl, der Brief, die Post. **Ihr/Ihre**, **dein/deine** uyumu doğru (dein 13. günde öğretiliyor).
- Hitap: Tobi (iş arkadaşı) ve Ioana (kurstan arkadaş) **du** ile konuşuyor, WORLD ile uyumlu.
- Öğretilmemiş sözcük yok. lx:Kaffee kullanılmamış. Büro 3. günde öğretiliyor. **Ich hätte gern** 1. haftada öğretiliyor ve yalnız accepted'da geçiyor.
- D-061: öğrencinin söylediği satırlarda sabit ad ya da cinsiyet yok. Her üretim maddesinde accepted ≥3. İngilizce köprü yok. Çevirilerde `=` ve ayraç içinde Almanca yok.

## Kalan şüpheler (engel değil)

- 85049 gerçek bir posta kodu (Ingolstadt). Kurgusal Wendlfing an der Vils ile çelişmiyor, ama Vils bölgesine 84xxx/94xxx aralığı daha iyi uyar. Baş geliştiricinin kararına bırakıldı.

## Komutlar

- `npm run content:validate` → 0 hata
- `node --experimental-strip-types content/tools/dikis-kos.ts` → İhlal: 0
- `npx tsx content/tools/hafta-kapisi-kos.ts --hepsi` → öğretilmeden istenen 0, hafta sonu testi %100

## Sonuç: KAPANDI (farktaki maddeler için)

Hata oranı: 8/19 ≈ 0,42 (P1: 2/19).
