import { describe, expect, it } from "vitest";
import { tabloHucre, tabloSatirlari } from "./kitapGorunum.ts";

/* K-106 md. 6: satırlar bu test için uyduruldu; hiçbir kitaptan alınmadı */
const tek = (t: string) => ({ bas: "", hucre: t });

describe("K-106 md. 6: ayraçsız tablo satırı yalnız çekim satırıysa ilk boşluktan bölünür", () => {
  it("şahıs zamiri + en çok iki sözcük + cümle sonu işareti yok: bölünür", () => {
    expect(tabloHucre("ich bin")).toEqual({ bas: "ich", hucre: "bin" });
    expect(tabloHucre("er/sie spielt")).toEqual({ bas: "er/sie", hucre: "spielt" });
    expect(tabloHucre("er/es/sie malt")).toEqual({ bas: "er/es/sie", hucre: "malt" });
    expect(tabloHucre("sie/Sie kommen")).toEqual({ bas: "sie/Sie", hucre: "kommen" });
    expect(tabloHucre("man spricht")).toEqual({ bas: "man", hucre: "spricht" });
    expect(tabloHucre("wir gehen gern")).toEqual({ bas: "wir", hucre: "gehen gern" });
    expect(tabloHucre("haben: ich habe")).toEqual({ bas: "haben:", hucre: "ich habe" });
  });
  it("var olan savlar değişmez", () => {
    expect(tabloHucre("du komm")).toEqual({ bas: "du", hucre: "komm" });
    expect(tabloHucre("du")).toEqual(tek("du"));
    expect(tabloHucre("Regal: ein /")).toEqual({ bas: "Regal:", hucre: "ein /" });
    expect(tabloHucre("06:00 – Guten")).toEqual({ bas: "06:00", hucre: "Guten" });
  });
  it("öteki ayraçsız satır tek hücredir (satır başında maddenin numarası görünür)", () => {
    expect(tabloHucre("Lesen Sie laut.")).toEqual(tek("Lesen Sie laut."));
    expect(tabloHucre("ein Stuhl")).toEqual(tek("ein Stuhl"));
    expect(tabloHucre("Ich kaufe heute ein Fahrrad")).toEqual(tek("Ich kaufe heute ein Fahrrad"));
    expect(tabloHucre("Sie heißen.")).toEqual(tek("Sie heißen."));
    expect(tabloHucre("Wohin fährt … morgen?")).toEqual(tek("Wohin fährt … morgen?"));
    expect(tabloHucre("Wie viel?")).toEqual(tek("Wie viel?"));
    expect(tabloHucre("Am Abend")).toEqual(tek("Am Abend"));
    expect(tabloHucre("nur Abendessen")).toEqual(tek("nur Abendessen"));
    expect(tabloHucre("Preis (pro Person/Nacht)")).toEqual(tek("Preis (pro Person/Nacht)"));
    expect(tabloHucre("10–20 Euro:")).toEqual(tek("10–20 Euro:"));
  });
  it("birden çok ayraçlı satır (sayı dizisi) bölünmez; tek ayraçlı satır bölünür", () => {
    expect(tabloHucre("zehn – zwanzig – dreißig – vierzig")).toEqual(tek("zehn – zwanzig – dreißig – vierzig"));
    expect(tabloHucre("elf – zwölf")).toEqual({ bas: "elf", hucre: "zwölf" });
  });
  it("seçim gövdesinin satır başı: soru cümlesi baş olmaz (soru metni yinelenmez)", () => {
    expect(tabloHucre("Wann beginnt … der Kurs?").bas).toBe("");
    expect(tabloSatirlari(["ich lerne", "Lesen Sie laut."]).map((s) => s.bas)).toEqual(["ich", ""]);
  });
});
