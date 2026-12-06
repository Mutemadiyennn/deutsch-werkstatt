/** K-5: ünite ekranının adresi `#/kitap/<seviye>/<unite>` (bölüm boş); eski adresler değişmez */
import { describe, expect, it } from "vitest";
import { parseHash } from "../../state.ts";

describe("K-5 ünite ekranı adresi", () => {
  it("#/kitap/A1/3 ünite ekranı; bölümlü ve günlü adresler eskisi gibi", () => {
    expect(parseHash("#/kitap/A1/3")).toEqual({ name: "kitap", seviye: "A1", unite: 3, bolum: "" });
    expect(parseHash("#/kitap/A2/12")).toEqual({ name: "kitap", seviye: "A2", unite: 12, bolum: "" });
    expect(parseHash("#/kitap/A2/3/B")).toEqual({ name: "kitap", seviye: "A2", unite: 3, bolum: "B" });
    expect(parseHash("#/kitap/A1/2/gun/208")).toEqual({ name: "kitap", seviye: "A1", unite: 2, bolum: "gun", gun: 208 });
    expect(parseHash("#/kitap")).toEqual({ name: "kitap", seviye: "A2", unite: 1, bolum: "A" });
  });
});
