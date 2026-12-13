/**
 * K-101: oynatıcı kusurları 2. Md. 2: "Etiket:" yalnız sohbette konuşandır (form alanı, kısaltma, nesne adı boşluğun önünde
 * kalır) · md. 6: alfabe satırı harf harf karşılaştırılır (tanıma „ABCDEFG“ yazar).
 */
import { describe, expect, it } from "vitest";
import type { Adim } from "./kitapTur.ts";
import { diyalogMu, konusanAyir } from "./kitapOyna.ts";
import { tabloHucre, tabloSatirlari } from "./kitapGorunum.ts";

type Bosluk = Extract<Adim["govde"], { tur: "bosluk" }>;

describe("K-101 md. 2: sohbet dışında etiket konuşan değil", () => {
  it("tek sözcüklü etiket, kısaltma ve yemek adı metinde kalır", () => {
    for (const t of ["Regal: ein /", "MM:", "Einfamilienhaus:", "Jiăozi:"]) {
      expect(konusanAyir(t, false)).toEqual({ kim: null, metin: t });
    }
  });
  it("sohbet adımı değişmez: diyalog doğru, konuşan ayrılır", () => {
    const g: Bosluk = { tur: "bosluk", ogeler: [
      { no: "1", once: "Tarvo: Ich komme aus", kabul: ["Riga"] },
      { no: "2", once: "Wendelin: Und ich wohne in", kabul: ["Graz"] }
    ] };
    expect(diyalogMu(g)).toBe(true);
    expect(konusanAyir("Tarvo: Ich komme aus")).toEqual({ kim: "Tarvo", metin: "Ich komme aus" });
    expect(konusanAyir("Tarvo: Ich komme aus", true).kim).toBe("Tarvo");
  });
  it("tabloda iki sözcüklü etiket hücrede kalır, satır başı olur", () => {
    const satir = tabloSatirlari(["Grafik A: > 50 km:", "25–50 km:"], (t) => tabloHucre(konusanAyir(t, false).metin));
    expect(satir[0]).toEqual({ bas: "Grafik A:", hucre: "> 50 km:" });
    expect(tabloHucre("Regal: ein /")).toEqual({ bas: "Regal:", hucre: "ein /" });
    expect(tabloHucre("Nachname:")).toEqual({ bas: "", hucre: "Nachname:" });
  });
});
