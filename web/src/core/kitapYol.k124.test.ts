import { describe, expect, it } from "vitest";
import { DINLE_KONUM, dinleBaslangic, dinleKonumOku, dinleKonumYaz, dinleSonraki, dinleSure } from "./kitapYol.ts";

/** bellekte duran sahte depo (localStorage yerine) */
const depo = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m }; };

describe("K-124: Yolda dinle kaldığı yerden sürer", () => {
  it("konum saklanır ve okunur; liste değişse de kayıt adıyla bulunur", () => {
    const d = depo();
    expect(dinleKonumOku(d)).toEqual({ sn: 0, dinlenen: [], sure: {} });
    dinleKonumYaz({ src: "a1/ses/c.mp3", sn: 42.5, dinlenen: ["a1/ses/a.mp3"], sure: { "a1/ses/a.mp3": 75 } }, d);
    expect(d.m.has(DINLE_KONUM)).toBe(true);
    const k = dinleKonumOku(d);
    expect(k).toEqual({ src: "a1/ses/c.mp3", sn: 42.5, dinlenen: ["a1/ses/a.mp3"], sure: { "a1/ses/a.mp3": 75 } });
    expect(dinleBaslangic(["a1/ses/a.mp3", "a1/ses/b.mp3", "a1/ses/c.mp3"], k)).toEqual({ i: 2, sn: 42.5 });
    expect(dinleBaslangic(["a1/ses/x.mp3", "a1/ses/a.mp3", "a1/ses/b.mp3", "a1/ses/c.mp3"], k)).toEqual({ i: 3, sn: 42.5 });
    expect(dinleBaslangic(["a1/ses/a.mp3"], k)).toEqual({ i: 0, sn: 0 });
  });
  it("bozuk ya da kapalı depo boş konum verir, yazma sessizce geçer", () => {
    const d = depo(); d.setItem(DINLE_KONUM, "{bozuk");
    expect(dinleKonumOku(d)).toEqual({ sn: 0, dinlenen: [], sure: {} });
    expect(dinleKonumOku(null)).toEqual({ sn: 0, dinlenen: [], sure: {} });
    expect(() => dinleKonumYaz({ sn: 1, dinlenen: [], sure: {} }, { getItem: () => null, setItem: () => { throw new Error("dolu"); } })).not.toThrow();
  });
  it("liste sonunda başa döner; süre dakika:saniye yazılır", () => {
    expect(dinleSonraki(0, 3)).toBe(1);
    expect(dinleSonraki(1, 3)).toBe(2);
    expect(dinleSonraki(2, 3)).toBe(0);
    expect(dinleSonraki(0, 1)).toBe(0);
    expect(dinleSure(75)).toBe("1:15");
    expect(dinleSure(9)).toBe("0:09");
  });
});
