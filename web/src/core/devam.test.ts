import { describe, expect, it } from "vitest";
import { dogruIsle, okumaKonumGecerli } from "./devam.ts";

const ic = { soruIdleri: ["s0", "s1", "s2"], yazmaVar: true };
describe("kaldığı yerden devam kaydı (inceleme #341)", () => {
  it("geçerli kayıt aynen; içerikte olmayan soru kimliği sayımdan düşer", () => {
    expect(okumaKonumGecerli({ as: { a: "soru", i: 1 }, dogruIds: ["s0", "eski"], yazi: "" }, ic)).toEqual({ as: { a: "soru", i: 1 }, dogruIds: ["s0"], yazi: "" });
  });
  it("bozuk ya da içerikle uyuşmayan kayıt: null (silinir, baştan)", () => {
    for (const k of [null, 3, "x", {}, { as: null }, { as: { a: "soru", i: 3 }, dogruIds: [], yazi: "" }, { as: { a: "soru", i: -1 }, dogruIds: [], yazi: "" },
      { as: { a: "soru", i: 0 }, dogru: 2, yazi: "" }, { as: { a: "uydurma" }, dogruIds: [], yazi: "" }, { as: { a: "bitti" }, dogruIds: [], yazi: "" }])
      expect(okumaKonumGecerli(k, ic)).toBeNull();
    expect(okumaKonumGecerli({ as: { a: "yaz" }, dogruIds: [], yazi: "x" }, { ...ic, yazmaVar: false })).toBeNull();
  });
  it("aynı soru bir kez sayılır, son cevap geçerli", () => {
    let d: string[] = [];
    d = dogruIsle(d, "s0", true); d = dogruIsle(d, "s0", true);
    expect(d).toEqual(["s0"]);
    d = dogruIsle(d, "s0", false);
    expect(d).toEqual([]);
  });
});
