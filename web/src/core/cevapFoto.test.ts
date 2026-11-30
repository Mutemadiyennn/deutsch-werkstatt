import { describe, expect, it } from "vitest";
import { cevapKartiFoto } from "./cevapFoto.ts";

describe("PM-200 md. 4 eki: cevap kartında yalnız kartın kendi fotoğrafı", () => {
  it("yer yalnız #kart; örnek cümle fotoğrafı (#ornekN) ve örneğin görsel sorgusu kullanılmaz", () => {
    const l = { id: "lx:Januar", tr: "ocak", img: undefined, examples: [{ de: "Im Januar beginnt der Kurs.", tr: "Kurs ocakta başlıyor.", img: "adult language class classroom" }] };
    const f = cevapKartiFoto(l);
    expect(f.yer).toEqual(["lx:Januar#kart"]);
    expect(f.yer.some((y) => y.includes("#ornek"))).toBe(false);
    expect(f.q).toBeUndefined();            // kartın kendi görseli yok → fotoğraf yok (örneğin "classroom" sorgusu değil)
    expect(f.alt).toBe("ocak");
  });
  it("kartın kendi görsel sorgusu varsa o", () => {
    expect(cevapKartiFoto({ id: "lx:Brot", tr: "ekmek", img: "bread loaf" })).toEqual({ q: "bread loaf", yer: ["lx:Brot#kart"], alt: "ekmek" });
  });
});
