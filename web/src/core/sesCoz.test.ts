import { describe, expect, it } from "vitest";
import { kesitBul, kesitCumleleri, kesitDizisi, kesitSade, type KesitDosyasi } from "./sesCoz.ts";

describe("K-27c: sadeleştirme rafın kesit dizinindeki kuralla aynı", () => {
  it("on biçim (rafın örnekleriyle aynı biçimde, uydurma metin)", () => {
    const ornek: [string, string][] = [
      ["Guten Morgen, Tilda! Was machst du da?", "guten morgen tilda was machst du da"],
      ["Wibke: Guten Morgen, Tilda!", "guten morgen tilda"],
      ["Frau Falkner: Es ist 06:30.", "es ist 06 30"],
      ["„Gibt's hier noch E-Mails?“", "gibts hier noch emails"],
      ["Das sind meine Aufgaben: Ich plane und organisiere das Fest.", "das sind meine aufgaben ich plane und organisiere das fest"],
      ["Größe, Straße – ÄRGER!", "größe straße ärger"],
      ["Musstest du …?", "musstest du"],
      ["Ich habe 25 Jahre in einer Firma gearbeitet.", "ich habe 25 jahre in einer firma gearbeitet"],
      ["Hallo,   wie  geht’s?", "hallo wie gehts"],
      ["Herr Brandner: Ja, natürlich – kein Problem!", "ja natürlich kein problem"]
    ];
    for (const [ham, sade] of ornek) expect(kesitSade(ham), ham).toBe(sade);
  });
  it("yalnız baştaki tek konuşmacı etiketi atılır; cümle içindeki iki nokta kalır", () => {
    expect(kesitSade("Ansgar: Ich sage: Nein!")).toBe("ich sage nein");
    expect(kesitSade("")).toBe("");
  });
  it("cümlelere bölme: nokta, ünlem, soru, satır sonu; rakamlı nokta sınır değil", () => {
    expect(kesitCumleleri("Hallo! Wie geht's? Gut.")).toEqual(["Hallo!", "Wie geht's?", "Gut."]);
    expect(kesitCumleleri("Am 3. Mai komme ich.\nBis dann!")).toEqual(["Am 3. Mai komme ich.", "Bis dann!"]);
    expect(kesitCumleleri(" … ")).toEqual([]);
  });
});

describe("K-27c: kesit arama", () => {
  const d: KesitDosyasi = { kesitler: {
    "guten morgen": [{ dosya: "x/a.mp3", bas: 1, bit: 2.5, adim: "kb-01-A-1", kim: "Wibke" }, { dosya: "x/b.mp3", bas: 10, bit: 11.4, adim: "ub-01-A-2", kim: "Ansgar" }],
    "wie gehts": [{ dosya: "x/a.mp3", bas: 3, bit: 4.2 }],
    "bozuk": [{ dosya: "x/a.mp3", bas: 5, bit: 5.1 }, { dosya: "x/a.mp3", bas: 9, bit: 8 }, { dosya: "", bas: 1, bit: 3 }]
  } };
  it("sıra: aynı konuşan, sonra aynı adım, sonra ilk kayıt", () => {
    expect(kesitBul(d, "Guten Morgen!")?.dosya).toBe("x/a.mp3");
    expect(kesitBul(d, "Guten Morgen!", { kim: "Ansgar" })?.dosya).toBe("x/b.mp3");
    expect(kesitBul(d, "Guten Morgen!", { adim: "ub-01-A-2" })?.dosya).toBe("x/b.mp3");
    expect(kesitBul(d, "Guten Morgen!", { kim: "Tilda", adim: "ub-01-A-2" })?.dosya).toBe("x/b.mp3");
    expect(kesitBul(d, "Ansgar: Guten Morgen!", { kim: "Tilda" })?.dosya).toBe("x/a.mp3");
  });
  it("kayıtta olmayan cümle, bozuk aralık ve dosyasız kayıt: yok", () => {
    expect(kesitBul(d, "Gute Nacht!")).toBeNull();
    expect(kesitBul(d, "Bozuk")).toBeNull();
    expect(kesitBul(null, "Guten Morgen!")).toBeNull();
  });
  it("çok cümleli metin: hepsi kayıttaysa sırayla, biri eksikse hiç (yarı insan yarı cihaz sesi olmaz)", () => {
    expect(kesitDizisi(d, "Guten Morgen! Wie geht's?")?.map((k) => k.bas)).toEqual([1, 3]);
    expect(kesitDizisi(d, "Guten Morgen! Gute Nacht!")).toBeNull();
    expect(kesitDizisi(d, "…")).toBeNull();
  });
});
