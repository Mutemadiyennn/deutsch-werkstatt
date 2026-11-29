import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { kursUniteleri, kursUniteleriKur } from "./kurs.ts";

const ROOT = join(import.meta.dirname, "../..");

describe("kurs üniteleri (K-02)", () => {
  it("yalnız bütün günleri pakette olan ünite girer", () => {
    const iz = { uniteler: [{ unite: 1, hafta: 9, gunler: [57, 63], konu_tr: "a" }, { unite: 2, hafta: 10, gunler: [64, 70], konu_tr: "b" }, { unite: "x" }] };
    const gun = new Set([57, 64, 65, 66, 67, 68, 69, 70]);
    expect(kursUniteleriKur(iz, gun)).toEqual([{ unite: 2, hafta: 10, ilk: 64, son: 70, konu_tr: "b" }]);
    expect(kursUniteleriKur(null, gun)).toEqual([]);
  });
  it("gerçek izlence: Ü2 (64.–70. gün) pakette", () => {
    const gunler = new Set(readdirSync(join(ROOT, "content/v2/m1")).map((f) => /^gun-(\d+)\.json$/.exec(f)?.[1]).filter(Boolean).map(Number));
    const u = kursUniteleri(join(ROOT, "content/v2/curriculum/a2-kurs.json"), gunler);
    expect(u.find((x) => x.unite === 2)).toMatchObject({ hafta: 10, ilk: 64, son: 70 });
  });
});
