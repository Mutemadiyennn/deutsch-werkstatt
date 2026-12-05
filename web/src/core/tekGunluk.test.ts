/** PM-211 Kod-2b: tek günlük bağımsız ünite haftalık yola ve hafta listesine girmez (kısa yolla geçilen paketin sonu tıkanmaz) */
import { describe, expect, it } from "vitest";
import { haftaBitti, haftaOf, yolGunleri, yuklenecekHafta } from "./gun.ts";
import { haftaYoluGunleri, tekGunlukGunler } from "./kurs.ts";

const KURS = [
  { unite: 1, hafta: 1, ilk: 1, son: 7, konu_tr: "a" },
  { unite: 21, hafta: 29, ilk: 197, son: 197, konu_tr: "Deneme günü" }
];
const PAKET = [...Array.from({ length: 70 }, (_, i) => i + 1), 197];

describe("tek günlük ünite haftalık yolda yok (PM-211 Kod-2b)", () => {
  it("yalnız ilk = son olan ünitenin günü ayıklanır", () => {
    expect([...tekGunlukGunler(KURS)]).toEqual([197]);
    expect(haftaYoluGunleri(PAKET, KURS)).toEqual(PAKET.slice(0, 70));
    expect(haftaYoluGunleri(PAKET)).toEqual(PAKET);
  });
  it("1–10. haftalar bitince yüklenecek hafta 29 değil, son hafta (10) — paket biter", () => {
    const bitti = new Set(PAKET.slice(0, 70));
    expect(yuklenecekHafta(PAKET, bitti)).toBe(29);
    expect(yuklenecekHafta(yolGunleri(haftaYoluGunleri(PAKET, KURS)), bitti)).toBe(10);
  });
  it("öteki haftaların bitme kuralı değişmez", () => {
    const bitti = new Set([64, 65, 66, 67, 68, 69, 70]);
    expect(haftaBitti(10, haftaYoluGunleri(PAKET, KURS), bitti)).toBe(haftaBitti(10, PAKET, bitti));
    expect(haftaOf(197)).toBe(29);
  });
});
