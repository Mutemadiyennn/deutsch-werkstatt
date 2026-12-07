import { describe, expect, it } from "vitest";
import { HATA_ONEK, hataAnahtari, hataKaydiKur, hataKaydiMi, hataSayisi, NOT_EN_COK } from "./kitapHata.ts";
import { yedekAnahtariMi, yedekKur } from "./kitapYol.ts";

describe("bu adımda hata var (K-13 md. 5)", () => {
  const simdi = new Date("2026-03-01T10:00:00Z");
  it("kayıt: adım, kırpılmış not, tarih", () => {
    const k = hataKaydiKur("kb-01-A-1", "  cevap   anahtarı \n yanlış ", simdi);
    expect(k).toEqual({ adim: "kb-01-A-1", not: "cevap anahtarı yanlış", tarih: "2026-03-01T10:00:00.000Z" });
    expect(hataKaydiKur("x", null, simdi).not).toBe("");
    expect([...hataKaydiKur("x", "ä".repeat(500), simdi).not]).toHaveLength(NOT_EN_COK);
    expect(hataKaydiMi(k)).toBe(true);
    expect(hataKaydiMi({ adim: "", not: "", tarih: "" })).toBe(false);
    expect(hataKaydiMi(null)).toBe(false);
  });
  it("ilerleme yedeğine girer", () => {
    expect(yedekAnahtariMi(hataAnahtari("kb-01-A-1"))).toBe(true);
    const y = yedekKur([{ key: hataAnahtari("kb-01-A-1"), value: hataKaydiKur("kb-01-A-1", "", simdi) }, { key: "raf:parola", value: "x" }], simdi.toISOString());
    expect(Object.keys(y.anahtarlar)).toEqual([`${HATA_ONEK}kb-01-A-1`]);
  });
  it("sayaç: yalnız hata anahtarları, aynı adım bir kez", () => {
    expect(hataSayisi([hataAnahtari("a"), hataAnahtari("b"), hataAnahtari("a"), "kitap:A2:1", HATA_ONEK])).toBe(2);
    expect(hataSayisi([])).toBe(0);
  });
});
