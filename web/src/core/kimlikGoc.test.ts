/** K-43: eski (seviyesiz) kaydın seviye kararı ve anahtar yardımcıları */
import { describe, expect, it } from "vitest";
import { enIyiBirlesik, gocSeviyesi, paketKimlikleri, type PaketKimlik } from "./kimlikGoc.ts";
import { eskiHataAnahtariMi, eskiOyunAnahtariMi, hataAnahtari, hataAnahtariSv, oyunEniyiAnahtari, seviyeliAdim, svNormal } from "./kitapHata.ts";

const pk = (seviye: "A1" | "A2", unite: number, ...idler: string[]): PaketKimlik => ({ seviye, unite, idler: new Set(idler) });

describe("K-43 anahtarlar", () => {
  it("seviyeli ve eski anahtar ayrılır; A1 ve A2 anahtarı farklı", () => {
    expect(hataAnahtariSv("A1", "kb-02-C-1d")).not.toBe(hataAnahtariSv("A2", "kb-02-C-1d"));
    expect(eskiHataAnahtariMi(hataAnahtari("kb-02-C-1d"))).toBe(true);
    expect(eskiHataAnahtariMi(hataAnahtariSv("A2", "kb-02-C-1d"))).toBe(false);
    expect(eskiOyunAnahtariMi(oyunEniyiAnahtari(null, "kb-02-C-1d"))).toBe(true);
    expect(eskiOyunAnahtariMi(oyunEniyiAnahtari("A1", "kb-02-C-1d"))).toBe(false);
    expect(svNormal("a2")).toBe("A2"); expect(svNormal("X1")).toBeNull(); expect(svNormal(undefined)).toBeNull();
    expect(seviyeliAdim("A1", "x")).toBe("A1:x"); expect(seviyeliAdim("sahte", "x")).toBe("x");
  });
});

describe("K-43 geçiş kararı", () => {
  const id = "kb-02-C-1d";
  it("iki seviyede de varsa A1; yalnız A2'de varsa A2; yalnız A1'de varsa A1", () => {
    expect(gocSeviyesi(id, [pk("A1", 2, id), pk("A2", 2, id)])).toBe("A1");
    expect(gocSeviyesi(id, [pk("A1", 2, "baska"), pk("A2", 2, id)])).toBe("A2");
    expect(gocSeviyesi(id, [pk("A1", 2, id), pk("A2", 2)])).toBe("A1");
  });
  it("paket önbellekte yoksa karar yok; A1 bilinip orada yoksa A2; ikisinde de yoksa A1", () => {
    expect(gocSeviyesi(id, [])).toBeNull();
    expect(gocSeviyesi(id, [pk("A2", 2, id)])).toBeNull();
    expect(gocSeviyesi(id, [pk("A1", 2, "baska")])).toBe("A2");
    expect(gocSeviyesi(id, [pk("A2", 2, "baska")])).toBe("A1");
    expect(gocSeviyesi(id, [pk("A1", 2), pk("A2", 2)])).toBe("A1");
    // başka ünitenin paketi karar vermez
    expect(gocSeviyesi(id, [pk("A1", 3, "kb-03-A-1")])).toBeNull();
  });
  it("ham paketten kimlikler; paket değilse null; en iyi hamle küçük olandır", () => {
    const p = paketKimlikleri({ seviye: "A2", unite: 2, bolumler: [{ adimlar: [{ id }, { id: "kb-02-C-2" }] }, { adimlar: null }] });
    expect(p && [...p.idler]).toEqual([id, "kb-02-C-2"]);
    expect(paketKimlikleri({ seviye: "B1", unite: 1, bolumler: [] })).toBeNull();
    expect(paketKimlikleri(null)).toBeNull();
    expect(enIyiBirlesik("9", "7")).toBe("7"); expect(enIyiBirlesik(null, "5")).toBe("5"); expect(enIyiBirlesik("x", null)).toBeNull();
  });
});
