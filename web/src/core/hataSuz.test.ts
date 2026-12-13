import { describe, expect, it } from "vitest";
import { hataCumlesi, hatalariSuz, hataSorulurMu, type Hatalarim } from "./merdiven.ts";

describe("Isınmada sorulabilir hata: yalnız tek ve kısa bir cevap", () => {
  it("kelime listesi, cevap anahtarı, çok satırlı ve çok uzun metin soru olamaz", () => {
    expect(hataSorulurMu("ich – ben · heißen – adı … olmak · der Name, Namen – ad, isim")).toBe(false);
    expect(hataSorulurMu("Ich heiße Tilda Brandner. – B · Mein Name ist Ansgar Falkner. – C")).toBe(false);
    expect(hataSorulurMu("Guten Tag – iyi günler")).toBe(false);
    expect(hataSorulurMu("eins\nzwei")).toBe(false);
    expect(hataSorulurMu("Ich wohne schon seit vielen Jahren in einer kleinen Stadt und arbeite dort jeden Tag sehr gern.")).toBe(false);
    expect(hataSorulurMu("")).toBe(false);
    expect(hataSorulurMu(undefined)).toBe(false);
  });
  it("tek sözcük, kısa cümle ve tireli sözcük sorulur", () => {
    for (const c of ["Tschüs", "kommst", "Ich komme aus Wien.", "E-Mail", "Wie geht's?", "Guten Morgen, Frau Brandner!"]) expect(hataSorulurMu(c), c).toBe(true);
  });
  it("boşluk cümlesi: madde harfi atılır; etiket ya da liste satırıysa cümle düşer", () => {
    expect(hataCumlesi("b – Guten Morgen, Frau Brandner. Woher kommen Sie?", "kommen")).toBe("Guten Morgen, Frau Brandner. Woher kommen Sie?");
    expect(hataCumlesi("B – vedalaşma: Auf Wiedersehen, Tschüs", "Tschüs")).toBeUndefined();
    expect(hataCumlesi("selamlaşma: Hallo, Guten Tag", "Hallo")).toBeUndefined();
    expect(hataCumlesi("Hallo. – Guten Tag. – Tschüs.", "Tschüs")).toBeUndefined();
    expect(hataCumlesi("Tschüs", "Tschüs")).toBeUndefined();
    expect(hataCumlesi("Ich wohne in Wien.", "Graz")).toBeUndefined();
    expect(hataCumlesi(undefined, "Tschüs")).toBeUndefined();
    expect(hataCumlesi("Ich komme aus Wien.", "komme")).toBe("Ich komme aus Wien.");
    expect(hataCumlesi("Achtung: Der Zug kommt.", "kommt")).toBe("Achtung: Der Zug kommt.");
  });
  it("cihazda birikmiş kayıtlar: çöp ayıklanır, tahmin edilemeyen boşluk yalnız cevaba iner, sağlam kayıt değişmez", () => {
    const k = (cevap: string, cumle?: string) => ({ id: "x", adim: "ub-01-A-1", cevap, ...(cumle ? { cumle } : {}), seri: 0, vade: "2026-12-14T00:00:00.000Z", kez: 1 });
    const h: Hatalarim = {
      liste: k("ich – ben · heißen – adı … olmak"), anahtar: k("Ich bin Tilda. – A · Ich bin Ansgar. – B"),
      etiket: k("Tschüs", "B – vedalaşma: Auf Wiedersehen, Tschüs"), harf: k("kommen", "b – Woher kommen Sie?"), saglam: k("komme", "Ich komme aus Wien.")
    };
    const s = hatalariSuz(h);
    expect(Object.keys(s).sort()).toEqual(["etiket", "harf", "saglam"]);
    expect(s.etiket).not.toHaveProperty("cumle");
    expect(s.etiket!.cevap).toBe("Tschüs");
    expect(s.harf!.cumle).toBe("Woher kommen Sie?");
    expect(s.saglam).toEqual(h.saglam);
  });
});
