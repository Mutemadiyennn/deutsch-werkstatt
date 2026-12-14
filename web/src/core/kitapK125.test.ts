import { describe, expect, it } from "vitest";
import { ucAdayMi, ucAdaylari, UC_EN_ADAY } from "./kitapYonerge.ts";
import { boslukHukumCumlesi, degerlendir, ekranlar, ilerle, konumGecerli, yeniKonum } from "./kitapOyna.ts";
import type { Adim } from "./kitapTur.ts";

/* K-125: bugünün üç cümlesi: tam konuşma ve tablo satırı aday olmasın, en çok altı aday */
describe("K-125: üç cümle adayı", () => {
  it("üç cümlelik metin aday değildir; iki cümle kalır", () => {
    expect(ucAdayMi("Hallo! Wie geht's? Mir geht es gut.")).toBe(false);
    expect(ucAdayMi("Guten Tag, Frau Wendlinger. Wie geht es Ihnen? Danke, gut. Und Ihnen?")).toBe(false);
    expect(ucAdayMi("Hallo! Wie geht's?")).toBe(true);
  });
  it("on üç sözcüklü cümle aday değildir; on iki sözcük kalır", () => {
    expect(ucAdayMi("Am Montag fahre ich mit meiner Schwester und dem Hund zum großen See.")).toBe(false);
    expect(ucAdayMi("Am Montag fahre ich mit meiner Schwester und dem Hund zum See.")).toBe(true);
  });
  it("zamir + fiil tablo satırı („Sie sind“, „du bist“) aday değildir", () => {
    for (const s of ["Sie sind", "du bist", "Wir haben", "Er kommt"]) expect(ucAdayMi(s), s).toBe(false);
  });
  it("işaretsiz selamlama ve hitap aday kalır", () => {
    for (const s of ["Guten Morgen", "Frau Wendlinger", "Herr Ostrowski", "Bis bald", "Danke schön"]) expect(ucAdayMi(s), s).toBe(true);
  });
  it("yedi adaydan altısı döner, ilk denemede yanlış yapılanlar önde", () => {
    const yedi = ["Ich heiße Jorinde.", "Ich komme aus Polen.", "Ich wohne in Ulm.", "Wie heißt du?", "Woher kommst du?", "Guten Morgen", "Ich trinke Tee."];
    const u = ucAdaylari(yedi, ["Woher kommst du?", "Ich trinke Tee."]);
    expect(u).toHaveLength(UC_EN_ADAY);
    expect(u.slice(0, 2)).toEqual(["Woher kommst du?", "Ich trinke Tee."]);
    expect(u).not.toContain("Guten Morgen");
  });
  it("sıra korunur; aday olmayan ve yinelenen düşer", () => {
    const u = ucAdaylari(["Sie sind", "Ich heiße Jorinde.", "Hallo! Wie geht's? Mir geht es gut.", "Ich wohne in Ulm.", "Ich heiße Jorinde.", "Wie heißt du?"], ["Wie heißt du?"]);
    expect(u).toEqual(["Wie heißt du?", "Ich heiße Jorinde.", "Ich wohne in Ulm."]);
    expect(ucAdaylari(["Ich wohne in Ulm.", "Ich heiße Jorinde."])).toEqual(["Ich wohne in Ulm.", "Ich heiße Jorinde."]);
  });
});

describe("K-125: ilerle adayları yazar", () => {
  const adim = (id: string, govde: Adim["govde"]): Adim => ({ id, kaynak: "kb", sayfa: 1, evre: "alistir", kulvar: "dil", sure_sn: 30, yonerge_tr: "Yap.", govde } as Adim);
  it("sıralama adımının birleşik cevabı aday olmaz", () => {
    const b = { adimlar: [adim("kb-01-A-1", { tur: "sirala", parcalar: ["Ich", "wohne", "in", "Ulm."], dogru: [0, 1, 2, 3] })] };
    const k = ilerle(yeniKonum(), ekranlar(b), b.adimlar, { dogru: true, dogrusu: "Ich wohne in Ulm.", cumle: "Ich wohne in Ulm." });
    expect(k.cumleler).toEqual([]);
  });
  it("ilk denemesi yanlış olup düzeltilen cümle yanlışlar listesine girer; eski kayıt geçerli kalır", () => {
    const b = { adimlar: [adim("kb-01-A-2", { tur: "dikte", cumleler: ["Ich trinke Tee.", "Wie heißt du?"] } as Adim["govde"])] };
    const d = ekranlar(b);
    let k = ilerle(yeniKonum(), d, b.adimlar, { dogru: true, cumle: "Ich trinke Tee." });
    k = ilerle(k, d, b.adimlar, { dogru: true, cumle: "Wie heißt du?", ilkYanlis: true, duzeltildi: true });
    expect(k.cumleler).toEqual(["Ich trinke Tee.", "Wie heißt du?"]);
    expect(k.yanlis).toEqual(["Wie heißt du?"]);
    expect(ucAdaylari(k.cumleler, k.yanlis)).toEqual(["Wie heißt du?", "Ich trinke Tee."]);
    const eski = { ...yeniKonum() } as Record<string, unknown>; delete eski.yanlis;
    expect(konumGecerli(eski)).toBe(true);
  });
});

describe("K-125 ek: boşluk cümlesi okunur süzgecinden geçer", () => {
  it("„ipucu → cevap“ maddesinde yalnız cevap cümlesi kalır", () => {
    expect(boslukHukumCumlesi({ once: "c – Kaffee – das – ist →" }, "Ist das Kaffee?")).toBe("Ist das Kaffee?");
    const g = { tur: "bosluk", ogeler: [{ no: 1, once: "c – Kaffee – das – ist →", sonra: "", kabul: ["Ist das Kaffee?"] }] } as unknown as Adim["govde"];
    expect(degerlendir(adim1(g), 0, { tur: "bosluk", metin: "Ist das Kaffee?" } as never).cumle).toBe("Ist das Kaffee?");
  });
  it("oksuz cümle değişmez", () => {
    expect(boslukHukumCumlesi({ once: "Ich trinke", sonra: "gern." }, "Tee")).toBe("Ich trinke Tee gern.");
  });
});
function adim1(govde: Adim["govde"]): Adim {
  return { id: "kb-01-B-1", kaynak: "kb", sayfa: 1, evre: "alistir", kulvar: "dil", sure_sn: 30, yonerge_tr: "Yaz.", govde } as Adim;
}
