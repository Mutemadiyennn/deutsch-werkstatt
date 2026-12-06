import { describe, expect, it } from "vitest";
import type { kitap } from "@dw/shared";
import { KITAP_ORNEK } from "../../../packages/shared/src/kitapOrnek.ts";
import { a1Cilt, uniteDosyalari } from "./kitap.ts";

/** örnek üniteyi A1 dersi olarak (sayfalar o cildin PDF sırası) */
const a1 = (ders: number): kitap.Paket => ({ ...structuredClone(KITAP_ORNEK), seviye: "A1", unite: ders });

describe("K-3b: A1 sayfa görüntüleri indirme listesinde", () => {
  it("ders 3 → cilt 1: kb ve ub sayfaları pNNN.webp, medya da listede", () => {
    const d = uniteDosyalari(a1(3));
    expect(d.filter((y) => y.startsWith("a1/"))).toEqual(["a1/cilt1b/sayfa/p008.webp", "a1/cilt1b/sayfa/p009.webp", "a1/cilt1b/sayfa/p004.webp",
      "a1/cilt1b/sayfa/p010.webp", "a1/cilt1b/sayfa/p005.webp", "a1/cilt1b/sayfa/p006.webp"]);
    expect(d.some((y) => y.startsWith("a2/sayfa"))).toBe(false);
    expect(d).toContain("a2/ses/kb-1-02.mp3");
  });
  it("ders 8 ve 14 → cilt 2; ders 7 cilt 1 (sınır)", () => {
    expect(uniteDosyalari(a1(8)).filter((y) => y.includes("/sayfa/"))[0]).toBe("a1/cilt2/sayfa/p008.webp");
    expect(uniteDosyalari(a1(14)).every((y) => !y.includes("cilt1"))).toBe(true);
    expect([a1Cilt(1), a1Cilt(7), a1Cilt(8), a1Cilt(14)]).toEqual([1, 1, 2, 2]);
  });
});
