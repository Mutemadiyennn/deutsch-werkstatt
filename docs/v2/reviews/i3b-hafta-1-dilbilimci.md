# Dilbilimci incelemesi: İ-3b · 1. hafta (#325)
Tarih: 2026-11-29 · inceleyen: dilbilimci-ajan · taban main `6c51283` · incelenen baş `a2c3eae`

**İncelenen:** 5 dönüştürülmüş okuma `guided_response` sorusu (1:o3, 3:o3, 5:o4, 7:o1, 7:o5) ve 5. gün n3'e eklenen 4 kabul biçimi. Yeni prova sırası yok. Toplam 6 madde.
**Denetim:** `content:validate` 0 hata (343 uyarı, değişmedi). `hafta-kapisi-kos --hafta 1` bulgu listesi main ile satır satır aynı (25; 1. haftanın eski bulguları). Her soru 4–7 doğal cevapla `drillVerdict(typed=false)` üzerinden, noktalamalı ve noktalamasız sınandı.

## Üretim sayımı (5.–8. hafta incelemesiyle aynı kural)
| madde | sınıf | neden |
|---|---|---|
| 1:o3 | okunarak (düzeltmeden sonra: yankı) | "Geht Freitag?" metinde aynen geçiyor; "Nein. Geht Freitag?" kabul ediliyordu |
| 3:o3 | okunarak | "geschlossen" metinde: "Am Samstag ist das Büro geschlossen." |
| 5:o4 | okunarak | "nur bis zwölf Uhr" metinde aynen geçiyor |
| 7:o1 | okunarak | "Vierunddreißig." kabul ediliyor, metinde aynen var. Kişi dönüşümü (sie ist) istenmiyor |
| 7:o5 | gerçek (en küçük hâli) | "Ja, gern!" sorunun kendi sözcükleri değil |

**Toplam: gerçek 1 · okunarak 4 · belirsiz 0.**

## Düzeltilen hatalar
| öncelik | madde | önce | sonra | gerekçe |
|---|---|---|---|---|
| P1 | 1:o3 durum | "Ioana soruyor: çarşamba sana uyuyor mu? Hayır de, sonra cumayı sor." Kabul: "… Geht Freitag?" | "Tobi soruyor: çarşamba Ioana'ya uyuyor mu? Hayır de, sonra Ioana'nın önerdiği günü söyle." Kabul: "Nein, Mittwoch geht nicht. Freitag geht." ve 5 biçim | Mesajı yazan Ioana zaten "Morgen geht nicht" (bugün salı, yarın çarşamba) diyor. Aynı Ioana'nın sana çarşambayı sorması ve senin ona onun önerdiği cumayı geri sorman tutarsızdı |
| P2 | 3:o3 kabul | 4 biçim | + "Nein, das Büro ist geschlossen.", "Nein, es ist geschlossen.", "Nein, am Samstag ist es geschlossen." | doğal cevaplar "kontrol edemedim" çıkıyordu |
| P2 | 5:o4 kabul | 4 biçim | + "Nein, nur bis zwölf Uhr.", "Nein, sie ist nur bis zwölf offen.", "Nein, am Freitag ist die Praxis nur bis zwölf Uhr offen.", "Leider nein, nur bis zwölf." | aynı |
| P2 | 7:o1 kabul | – | + "Ioana ist vierunddreißig Jahre alt." | aynı |
| P2 | 7:o5 kabul | – | + "Ja, gerne!", "Gern!" | 12. gün dersi "gern = gerne" diyor; 5. günden beri bilinen kısa onay |

## Kontrol edilenler (bulgu yok)
- Almanca doğru ve A1. "Geht Mittwoch?", "Ist das Büro am Samstag offen?", "Wollen wir zusammen üben?" doğal.
- Öğretilmeden isteme yok: 1:o3 aynı günün provasındaki "Nein, Dienstag geht nicht." kalıbıyla, 7:o1 aynı günün `r0:08-sein-haben` dersiyle (sie ist) ve 4. günün sayılarıyla kuruluyor.
- **Soru 7 (1. hafta için zorluk):** beş soru da o günün provasında ya da dersinde söylenen kalıplarla cevaplanıyor; fazla zor değil. Asıl sorun zorluk değil, cevabın ekranda durması.
- 5. gün n3 kabul eklemeleri ("Ja, passt gut.", "Ja, gern." …) doğru ve uygun dala gidiyor.
- Türkçe metinler sade; terim ve sembol yok. Sabit ad ya da kurs adı yok.

## Açık bulgular (yapısal, düzeltilmedi)
- **P1 · amaç tutmuyor.** PR'ın amacı "tanıma sorusunu gerçek üretime çevirmek". 5 sorunun 4'ü ekrandaki metinden 1–3 sözcük okunarak geçiliyor. PM-165 md. 3 bu tür soruyu yeniden yazılacaklar arasında sayıyor. Öneri: kişi dönüşümü ya da kişisel cevap. Örnekler: 3:o3'te Brandl Hanım'a Pichler'in duyurusunu üçüncü kişiyle aktarmak ("Herr Pichler hat eine neue Nummer."); 5:o4'te kendi randevunu sormak ("Geht Freitag um drei?"); 7:o1'de "Vierunddreißig." yerine Ioana'yı tanıtmak ("Sie kommt aus Rumänien und wohnt in Wendlfing."). Kısa doğal cevap kabulde kalmalı; soru kısa cevabın yetmeyeceği biçimde kurulmalı.
- **P2 · değerlendirici (ANA).** `drillVerdict` olumsuzluğa ve kişiye bakmıyor. "Hayır de" diyen soruda "Ja, Mittwoch geht." ve tam o günün tuzağı olan "Ich bin vierunddreißig Jahre alt." (7:o1) "kontrol edemedim" çıkıyor, yani öğrenci "Doğru söyledim" diyebiliyor. Provadaki `ayniTutum` denetimine benzer bir denetim okuma sorularında da gerekir.

**Sonuç: AÇIK.** Dil hataları kapandı. Yapısal P1 (4/5 okunarak) yazara döner. Hata oranı 5/6 madde (P0 0, P1 1 düzeltildi + 1 yapısal, P2 4 düzeltildi + 1 yapısal).
