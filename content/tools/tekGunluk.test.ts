/** PM-211 Kod-2b: tek günlük bağımsız ünite hafta kapısında hafta sayılmaz (öteki haftalar eskisi gibi) */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { haftaOf } from "./dikis.ts";
import { tekGunlukHaftalar, tekGunlukUniteler } from "./hafta-kapisi.ts";
import { CDIR } from "./load.ts";

const IZLENCE = { uniteler: [
  { unite: 20, hafta: 28, gunler: [190, 196], konu_tr: "yedi günlük ünite" },
  { unite: 21, hafta: 29, gunler: [197, 197], konu_tr: "Deneme günü" },
  { unite: 22, hafta: 30, gunler: [204, 210], konu_tr: "sonraki ünite" },
  { unite: 23, gunler: [205] }, { gunler: [300, 300] }, { unite: 24, gunler: [220, 219] }
] };

describe("tek günlük ünite (PM-211 Kod-2b)", () => {
  it("izlencede ilk = son olan üniteler bulunur; bozuk kayıtlar ve çok günlükler alınmaz", () => {
    expect(tekGunlukUniteler(IZLENCE)).toEqual([{ unite: 21, gun: 197 }]);
    expect(tekGunlukUniteler(null)).toEqual([]);
    expect(tekGunlukUniteler({ uniteler: "x" })).toEqual([]);
  });
  it("yalnız tek günlük günden oluşan hafta atlanır; öteki haftalar listede kalır", () => {
    const gunler = [190, 191, 192, 193, 194, 195, 196, 197, 204];
    const m = tekGunlukHaftalar(tekGunlukUniteler(IZLENCE), gunler, haftaOf);
    expect([...m.keys()]).toEqual([29]);
    expect(m.get(29)).toEqual([{ unite: 21, gun: 197 }]);
  });
  it("tek günlük günün haftasında başka gün dosyası varsa hafta atlanmaz (normal hafta kapısı)", () => {
    expect(tekGunlukHaftalar([{ unite: 21, gun: 197 }], [197, 198], haftaOf).size).toBe(0);
  });
  it("tek günlük ünite yoksa hiçbir hafta atlanmaz", () => {
    expect(tekGunlukHaftalar([], [8, 9, 10, 197], haftaOf).size).toBe(0);
  });
  it("depodaki kurs izlencesi okunur; çok günlük üniteler tek günlük sayılmaz", () => {
    const iz = JSON.parse(readFileSync(join(CDIR, "curriculum/a2-kurs.json"), "utf8")) as { uniteler: { gunler: number[] }[] };
    const tek = tekGunlukUniteler(iz);
    for (const t of tek) expect(iz.uniteler.some((u) => u.gunler[0] === t.gun && u.gunler[1] === t.gun)).toBe(true);
    expect(tek.length).toBe(iz.uniteler.filter((u) => u.gunler?.[0] === u.gunler?.[1]).length);
  });
});
