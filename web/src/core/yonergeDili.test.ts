/** K-41a: dil dengesi, saf kurallar. Kip seçimi (5), kalıp tanıma (2), uzun kart bölme (1); sayaç ve ayar `services/yonergeDili.test.ts`'te. */
import { describe, expect, it } from "vitest";
import { kipSec, uzunKartBol } from "./yonergeDili.ts";
import { kalipBul, kalipParcala, YONERGE_KALIPLARI } from "./yonergeSozluk.ts";

const kb = (id: string, ek: Record<string, unknown> = {}) => ({ id, kaynak: "kb" as const, yonerge_de: "Hören Sie und kreuzen Sie an.", ...ek });

describe("kip seçimi", () => {
  it("bizim ek adımımız hep Türkçe (Almancası olsa da)", () => {
    expect(kipSec({ id: "ek-07-A-01", kaynak: "ek", yonerge_de: "Hören Sie." }, "A2")).toBe("turkce");
  });
  it("uyarlanmış adım Türkçe (kitabın Almancası uygulamadaki görevi anlatmaz)", () => {
    expect(kipSec(kb("kb-07-B-3", { uyarlama: { neden: "esli", not_tr: "Kitapta eşinle; burada tek başına." } }), "A2")).toBe("turkce");
  });
  it("Almanca yönergesi olmayan adım Türkçe", () => {
    expect(kipSec(kb("kb-07-B-4", { yonerge_de: undefined }), "A2")).toBe("turkce");
    expect(kipSec(kb("kb-07-B-4", { yonerge_de: "  " }), "A1")).toBe("turkce");
  });
  it("A1 ders 3 iki dilli; A1 ders 4 iki dilli, ders 5 Almanca önde", () => {
    expect(kipSec(kb("kb-03-A-1a"), "A1")).toBe("iki_dil");
    expect(kipSec(kb("ub-04-2.1"), "A1")).toBe("iki_dil");
    expect(kipSec(kb("kb-05-A-1a"), "A1")).toBe("almanca_once");
    expect(kipSec(kb("kb-14-C-2"), "A1")).toBe("almanca_once");
  });
  it("A2'de Almanca önde (ünite 1 de); seviye bilinmiyorsa bugünkü hâl", () => {
    expect(kipSec(kb("kb-01-A-1b"), "A2")).toBe("almanca_once");
    expect(kipSec(kb("kb-12-D-3"), "A2")).toBe("almanca_once");
    expect(kipSec(kb("kb-12-D-3"), undefined)).toBe("turkce");
  });
});

describe("kalıp tanıma", () => {
  it("24 kalıbın her biri kendi yazılışıyla tanınır ve Türkçesi kısa buyruktur", () => {
    expect(YONERGE_KALIPLARI).toHaveLength(24);
    expect(new Set(YONERGE_KALIPLARI.map((k) => k.id)).size).toBe(24);
    for (const k of YONERGE_KALIPLARI) {
      const bulunan = kalipBul(`${k.de.replace(/ (zu|an)$/u, "")} bitte.`).map((y) => y.kalip.id);
      expect(bulunan, k.de).toContain(k.id);
      expect(k.tr.split(" ").length, k.tr).toBeLessThanOrEqual(3);
    }
    // iki fiilli yönerge: ikisi de, metindeki sırayla; altçizgi yalnız kalıba
    const y = kalipBul("Hören Sie und kreuzen Sie an.");
    expect(y.map((x) => x.kalip.id)).toEqual(["hoeren", "kreuzen"]);
    expect(kalipParcala("Hören Sie und kreuzen Sie an.", y).map((p) => p.metin)).toEqual(["Hören Sie", " und ", "kreuzen Sie", " an."]);
    expect(kalipBul("Hören und ergänzen Sie.").map((x) => x.kalip.id)).toEqual(["hoeren", "ergaenzen"]);
    // kelimenin içi kalıp değildir; Sie'siz fiil kalıp değildir
    expect(kalipBul("Zuhören Sie? Lesen.")).toEqual([]);
  });
  it("büyük-küçük harfe duyarsız (ö, ä dahil)", () => {
    expect(kalipBul("HÖREN SIE GENAU ZU.").map((x) => x.kalip.id)).toEqual(["hoeren"]);
    expect(kalipBul("dann wählen sie und ergänzen sie.").map((x) => x.kalip.id)).toEqual(["waehlen", "ergaenzen"]);
    expect(kalipBul("Was passt zusammen?").map((x) => x.kalip.id)).toEqual(["passt"]);
    expect(kalipBul("was ist richtig?").map((x) => x.kalip.id)).toEqual(["richtig"]);
  });
});

describe("uzun kart", () => {
  it("450 harfi aşan kartta ilk iki paragraf; kalandaki Almanca örnek görünen kısma; kısa kart bölünmez", () => {
    const p = (i: number) => `Paragraf ${i}: ${"açıklama ".repeat(12).trim()}.`;
    const uzun = [p(1), p(2), `${p(3)} Örnek: „Ich wohne in Ulm.“`, p(4)].join("\n");
    expect(uzun.length).toBeGreaterThan(450);
    const b = uzunKartBol(uzun);
    expect(b.gorunen).toBe([p(1), p(2)].join("\n"));
    expect(b.kalan).toBe([`${p(3)} Örnek: „Ich wohne in Ulm.“`, p(4)].join("\n"));
    expect(b.ornek).toEqual(["Ich wohne in Ulm."]);
    expect(`${b.gorunen}\n${b.kalan}`).toBe(uzun);   // metin değişmez
    expect(uzunKartBol(p(1))).toEqual({ gorunen: p(1), kalan: null, ornek: [] });
    expect(uzunKartBol(`${"x".repeat(500)}\n${"y".repeat(10)}`).kalan).toBeNull();   // iki paragraftan az: bölünecek yer yok
  });
});
