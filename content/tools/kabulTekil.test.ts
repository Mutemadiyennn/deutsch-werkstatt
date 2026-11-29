import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { kabulTekilDenetle, sisenKabuller, tekilSay } from "./kabulTekil.ts";

describe("kabul tekilliği (PM: normalize edilince aynı kabuller tek sayılır; D-064 kapsamı)", () => {
  it("değerlendiricinin norm()'u: noktalama, harf, ümlaut, ß/ss, kesme işareti, rakam/sözcük tek sayılır; sözcük sırası ayrı", () => {
    expect(tekilSay(["Ist Ihr Vater auch krank?", "ist Ihr Vater auch krank?", "Ist Ihr Vater auch krank!"])).toBe(1);
    expect(tekilSay(["Ich heiße Ana.", "Ich heisse Ana.", "ich heiße ana"])).toBe(1);
    expect(tekilSay(["Übermorgen.", "Uebermorgen.", "übermorgen"])).toBe(1);
    expect(tekilSay(["Um 6 Uhr.", "Um sechs Uhr.", "um sechs uhr"])).toBe(1);
    expect(tekilSay(["Wie geht's?", "Wie gehts?", "wie geht's"])).toBe(1);
    expect(tekilSay(["Wir hätten gern die Rechnung.", "Die Rechnung hätten wir gern.", "Wir hätten gern die Rechnung!"])).toBe(2);
  });
  it("yalnız D-064 üretim maddeleri: tr_de, transform, cevap ver, görev cümlesi, build; seçenek, form alanı, sıraya koy, dikte, boşluk sayılmaz", () => {
    const v = {
      maddeler: [
        { id: "t", k: "tr_de", accepted: ["X y.", "x y", "X Y!"] },
        { id: "o", k: "order", accepted: ["A b c.", "a b c", "A b c!"] },
        { id: "d", k: "listen_and_respond", audio_de: "Um 6 Uhr.", accepted: ["Um 6 Uhr.", "um sechs Uhr", "Um sechs Uhr."] },
        { id: "g", k: "gap", de: "Ich ___.", accepted: ["bin", "Bin", "bin."] }
      ],
      halkalar: [{ gorev_cumleleri: [{ de: "Q.", accepted: ["Q.", "q", "Q?"] }] }],
      prova: { dugumler: [{ secenekler: [{ accepted: ["Termin!", "Termin.", "termin"] }] }] },
      kisimlar: [{ maddeler: [{ alanlar: [{ id: "familienname", accepted: ["Kowalski", "kowalski", "KOWALSKI"] }] }] }]
    };
    expect(sisenKabuller(v, "f.json").map((x) => [x.id, x.tekil, x.ham])).toEqual([["t", 1, 3], [".halkalar[0].gorev_cumleleri[0]", 1, 3]]);
  });
  it("gerçek içerikte çalışır: en çok bir özet uyarı; --strict'te madde başına satır", () => {
    const kok = join(import.meta.dirname, "../v2");
    const r = kabulTekilDenetle(kok);
    expect(r.uyarilar.length).toBeLessThanOrEqual(1);
    expect(kabulTekilDenetle(kok, true).uyarilar.length).toBe(r.sisen.length ? r.sisen.length + 1 : 0);
  });
});
