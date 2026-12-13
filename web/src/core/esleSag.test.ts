/** K-91: eşleştirmede eşi olmayan sağ öğe (kitabın fazladan verdiği seçenek) baştan "doğru" görünmez.
 *  Öğrenci gözü yürüyüşü (12 Aralık): A2 ünite 4, `kb-04-C-2b`'de üç fazladan seçenek cevaptan önce yeşil ve işaretliydi. */
import { describe, it, expect } from "vitest";
import { esleSagKapali } from "./kitapOyna.ts";

describe("esleSagKapali", () => {
  // kitaptaki adım: iki sol öğe, beş sağ öğe; yalnız 2 ve 3 eşleşir, 0, 1 ve 4 fazladan
  const ciftler: [number, number][] = [[0, 2], [1, 3]];

  it("eşi olmayan sağ öğe hiçbir zaman kapanmaz (ne baştan ne sonda)", () => {
    for (const r of [0, 1, 4]) {
      expect(esleSagKapali(ciftler, [], r)).toBe(false);
      expect(esleSagKapali(ciftler, [[0, 2], [1, 3]], r)).toBe(false);
    }
  });

  it("eşi olan sağ öğe ancak çifti bitince kapanır", () => {
    expect(esleSagKapali(ciftler, [], 2)).toBe(false);
    expect(esleSagKapali(ciftler, [[0, 2]], 2)).toBe(true);
    expect(esleSagKapali(ciftler, [[0, 2]], 3)).toBe(false);
  });

  it("birden çok sola giden sağ öğe (gruplama) bütün çiftleri bitince kapanır", () => {
    const grup: [number, number][] = [[0, 0], [1, 0], [2, 1]];
    expect(esleSagKapali(grup, [[0, 0]], 0)).toBe(false);
    expect(esleSagKapali(grup, [[0, 0], [1, 0]], 0)).toBe(true);
  });
});
