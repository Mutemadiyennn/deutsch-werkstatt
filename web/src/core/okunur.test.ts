/** K-126: cihaz sesi okunamayan diziyi okumaz (harf yılanı, "ipucu → cevap" maddesinin ipucu, madde numarası, boşluk izi) */
import { describe, expect, it } from "vitest";
import { okunurMetin, turkceMi, YILAN_EN_AZ } from "./okunur.ts";
import { sesMetni } from "../services/speech.ts";

describe("okunurMetin", () => {
  it("harf yılanı: numara, harf dizisi ve ok okunmaz; yalnız bulunan cümle kalır", () => {
    expect(okunurMetin("2 · XQWOHNSTDUINDERSTADTMITTEPLO → Wohnst du in der Stadtmitte?")).toBe("Wohnst du in der Stadtmitte?");
    expect(okunurMetin("XQWOHNSTDUINDERSTADTMITTEPLOZUWIRKAUFENHEUTE:BROTUNDMILCHAB")).toBe("");
  });
  it("ipucu → cevap: karışık kelimeler, kaynak cümle, harf boşlukları okunmaz", () => {
    expect(okunurMetin("c – kommen – heute – wir → Wir kommen heute.")).toBe("Wir kommen heute.");
    expect(okunurMetin("laufen → er ist gelaufen")).toBe("er ist gelaufen");
    expect(okunurMetin("H _ _ s → Haus")).toBe("Haus");
    expect(okunurMetin("Das Auto ist alt. → Es ist nicht alt, es ist neu.")).toBe("Es ist nicht alt, es ist neu.");
    expect(okunurMetin("→ Wie spät ist es? – Halb neun.")).toBe("Wie spät ist es? – Halb neun.");
  });
  it("birden çok ok ya da çok satırlı metin: ok duraklamadır, metin kesilmez", () => {
    expect(okunurMetin("Schule → Lehre → Beruf")).toBe("Schule, Lehre, Beruf");
    expect(okunurMetin("Erst links.\nDann → rechts.")).toBe("Erst links.\nDann, rechts.");
  });
  it("oksuz cümle, büyük harfli gerçek sözcük ve yazıyla sayı değişmez", () => {
    for (const c of ["Ich komme heute nicht.", "KUNDENSERVICE", "Das NACHBARSCHAFTSHAUS ist neu.", "neunzehnhundertneunundachtzig", "4. Juni: Stadtfest", "07:30 Uhr, guten Morgen!"])
      expect(okunurMetin(c)).toBe(c);
    expect("NACHBARSCHAFTSHAUS".length).toBeLessThan(YILAN_EN_AZ);
  });
  it("boşluk izi ve baştaki madde numarası okunmaz", () => {
    expect(okunurMetin("Ich ___ aus Wien.")).toBe("Ich aus Wien.");
    expect(okunurMetin("3 · Guten Abend!")).toBe("Guten Abend!");
  });
  it("Türkçe parça Almanca sesle okunmaz", () => {
    expect(okunurMetin("Kapıyı kapatın!")).toBe("");
    expect(okunurMetin("değil")).toBe("");
    expect(okunurMetin("Foto B (çanta)")).toBe("Foto B");
    expect(okunurMetin("kochen – yemek yapmak")).toBe("kochen");
    expect(okunurMetin("der Tisch = masa gibi bir şey")).toBe("der Tisch");
  });
  it("Almanca cümle Türkçe sayılmaz: ad, tırnaklı Türkçe söz, Almanca ayraç içi", () => {
    for (const c of ["Ben kann gut schwimmen.", "Kim, brauchst du Brot?", "Kommt mal her!", "Auf Türkisch sagt man „Merhaba“ oder „İyi günler“.", "Kennst du Kim? – Nein, nur Ben.",
      "Ich gehe (heute) ins Kino.", "Wie geht's? – Danke, gut.", "Schmeckt gut!", "Tschüs!", "Makler"]) {
      expect(turkceMi(c)).toBe(false); expect(okunurMetin(c)).toBe(c);
    }
  });
  it("sesMetni aynı süzgeçten geçer (her çalma yolu)", () => {
    expect(sesMetni("5 · ABDANKESCHÖNUNDAUFWIEDERSEHENXY → Danke schön und auf Wiedersehen.")).toBe("Danke schön und auf Wiedersehen.");
    expect(sesMetni("b – kaufst – du – Brot → Kaufst du Brot?")).toBe("Kaufst du Brot?");
    expect(sesMetni("a – Hallo!")).toBe("Hallo!");
    expect(sesMetni("Kapıyı kapatın!")).toBe("");
    expect(sesMetni("Kapıyı kapatın!", "tr")).toBe("Kapıyı kapatın!");
  });
});
