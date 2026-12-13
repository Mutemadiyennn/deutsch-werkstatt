import { describe, expect, it } from "vitest";
import { numaraliParagraflar } from "./kitapGorunum.ts";

/* K-97: özet kartı tek paragraf duvar olmasın (uydurma örnek metin) */
describe("numaraliParagraflar", () => {
  it("numaralı maddeler, giriş ve etiketli bölümler ayrı paragraf olur", () => {
    const m = "Kısa özet. 1) Düz cümle: fiil 2. yerde — Ich wohne hier. / Wir lernen viel. 2) Soru: soru kelimesi başta — Wo wohnst du? 3) Çekim: ich lerne / du lernst. Dikkat: du liest (e → ie). Konuşma: selam (Hallo!), veda (Tschüs).";
    expect(numaraliParagraflar(m)).toEqual([
      "Kısa özet.",
      "1) Düz cümle: fiil 2. yerde — Ich wohne hier. / Wir lernen viel.",
      "2) Soru: soru kelimesi başta — Wo wohnst du?",
      "3) Çekim: ich lerne / du lernst.",
      "Dikkat: du liest (e → ie).",
      "Konuşma: selam (Hallo!), veda (Tschüs).",
    ]);
  });
  it("numarasız metin ve sıra dışı numara bölünmez; satır sonu korunur", () => {
    expect(numaraliParagraflar("Dikkat: fiil sonda. Örnek: Ich weiß, dass er kommt.")).toEqual(["Dikkat: fiil sonda. Örnek: Ich weiß, dass er kommt."]);
    expect(numaraliParagraflar("Alıştırma 3) ve 5) birlikte çözülür.")).toEqual(["Alıştırma 3) ve 5) birlikte çözülür."]);
    expect(numaraliParagraflar("Birinci satır.\nİkinci satır.")).toEqual(["Birinci satır.", "İkinci satır."]);
    expect(numaraliParagraflar("1) a b. 2) c d (bkz. 7) alıştırma). 3) e.")).toEqual(["1) a b.", "2) c d (bkz. 7) alıştırma).", "3) e."]);
    expect(numaraliParagraflar(undefined)).toEqual([]);
  });
});
