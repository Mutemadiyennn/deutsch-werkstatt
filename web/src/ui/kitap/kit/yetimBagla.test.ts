import { describe, expect, it } from "vitest";
import { almancaBoyut, BAG, dengeliKir, metinGenisligi, yetimBagla, yetimVar } from "./almancaBoyut.ts";

describe("yetim: son iki kelime bağlanır (K-13 md. 2, yarım 10'un kalan yetimleri)", () => {
  it("yetimBagla son boşluğu bölünmez boşluk yapar; üç kelimeden azında bağlamaz", () => {
    expect(yetimBagla("Herzlich willkommen, Annalena.")).toBe(`Herzlich willkommen,${BAG}Annalena.`);
    expect(yetimBagla("Guten Tag!")).toBeNull();
    expect(yetimBagla("Hallo")).toBeNull();
  });
  it("bağlı kelimeler dengeli kırılımda ayrılmaz; yetim sayımı bağı boşluk sayar", () => {
    const s = dengeliKir(`Herzlich willkommen,${BAG}Annalena.`, 22, 260);
    expect(s.some((x) => x.endsWith(`willkommen,${BAG}Annalena.`))).toBe(true);
    expect(yetimVar(["Herzlich", `willkommen,${BAG}Annalena.`])).toBe(false);
    expect(yetimVar(["Herzlich willkommen,", "Annalena."])).toBe(true);
  });
  it("tek kelimelik son satır çıkacaksa aynı basamakta bağlanır, punto küçülmez", () => {
    const m = "Herzlich willkommen, Annalena.";
    const g = 260;
    expect(yetimVar(dengeliKir(m, 22, g))).toBe(true);
    const s = almancaBoyut(m, g, "liste");
    expect(s.uyari).toBeNull();
    expect(s.px).toBe(22);
    expect(s.metin).toBe(`Herzlich willkommen,${BAG}Annalena.`);
    expect(yetimVar(s.satirlar)).toBe(false);
  });
  it("bağlı çift kaba sığmıyorsa bağlanmaz (taşma yok); yetimsiz metinde `metin` alanı yok", () => {
    const m = "Was ist ein Nachbarschaftshaus?";
    for (const g of [200, 230]) {
      const s = almancaBoyut(m, g, "balon");
      if (s.metin) expect(metinGenisligi(`ein${BAG}Nachbarschaftshaus?`, s.px)).toBeLessThanOrEqual(g);
    }
    expect(almancaBoyut("Guten Tag!", 300, "kahraman").metin).toBeUndefined();
  });
});
