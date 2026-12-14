import { describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { enUzunSozcuk, Secenek } from "./parcalar.tsx";

type V = VNode<Record<string, unknown>>;
const sinif = (v: V) => String(v.props.class ?? "");

describe("K-106 md. 1: uzun Almanca sözcük taşta harf ortasından bölünmez", () => {
  it("en uzun sözcüğün harf sayısı (ümlaut tek harf; noktalama sayılmaz, tire bölünme yeri)", () => {
    expect(enUzunSozcuk("Entschuldigung")).toBe(14);
    expect(enUzunSozcuk("Auf Wiederhören!")).toBe(11);
    expect(enUzunSozcuk("E-Mail-Adresse")).toBe(7); // tire bölünme yeridir
    expect(enUzunSozcuk("„Danke.“")).toBe(5); // noktalama sayılmaz
    expect(enUzunSozcuk("  ")).toBe(0);
    expect(enUzunSozcuk("")).toBe(0);
  });
  it("10 harf ve üstü sözcüklü taş küçülme sınıfını ve uzunluğu taşır; kısa taş değişmez", () => {
    const u = Secenek({ metin: "Entschuldigung" }) as V;
    expect(sinif(u)).toContain("kit-uzun-sozcuk");
    expect((u.props.style as Record<string, string>)["--uz"]).toBe("14");
    expect(u.props.lang).toBe("de");
    const k = Secenek({ metin: "Guten Tag" }) as V;
    expect(sinif(k)).not.toContain("kit-uzun-sozcuk");
    expect(k.props.style).toBeUndefined();
    expect(sinif(Secenek({ metin: "Geburtstag" }) as V)).toContain("kit-uzun-sozcuk");
    expect(sinif(Secenek({ metin: "Feierabend" }) as V)).toContain("kit-uzun-sozcuk");
    expect(sinif(Secenek({ metin: "Kartoffel" }) as V)).not.toContain("kit-uzun-sozcuk");
  });
});
