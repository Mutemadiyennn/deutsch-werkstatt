import { describe, expect, it } from "vitest";
import { personalizeDeep } from "./persona.ts";
import { yapbozSozcukleri, yapbozYuvalari, yuvaCoz } from "./yapbozYuva.ts";

// D-1 P1-3 (m1:02:h3:a131): profil boşken yapbozda "(ülken)" taşı
const ham = { de: "Ich komme aus {ulke}, aber ich wohne in Wendlfing.", tr: "Memleketim …, ama Wendlfing'de oturuyorum.",
  accepted: ["Ich komme aus {ulke}, aber ich wohne in Wendlfing.", "Ich komme aus {ulke}. Aber ich wohne in Wendlfing."] };

describe("yapboz: profil boşken yuvalı cümle", () => {
  const bos = personalizeDeep(ham, { profil: {} });
  it("ekrana gelen cümlede boş yuvalar bulunur", () => {
    expect(bos.de).toContain("(ülken)");
    expect(yapbozYuvalari(bos.de)).toEqual(["ulke"]);
    expect(yapbozYuvalari("Ich heiße (adın).")).toEqual(["name"]);
    expect(yapbozYuvalari("Ich wohne in Wendlfing.")).toEqual([]);
  });
  it("değer yoksa yuva '…' olur: taş değildir, karşılaştırmaya girmez", () => {
    const b = yuvaCoz(bos, {});
    expect(b.de).toBe("Ich komme aus …, aber ich wohne in Wendlfing.");
    expect(yapbozSozcukleri(b.de)).toEqual(["Ich", "komme", "aus", "aber", "ich", "wohne", "in", "Wendlfing"]);
    expect(b.accepted.map(yapbozSozcukleri)).toContainEqual(yapbozSozcukleri(b.de));
    expect(yapbozSozcukleri(b.de).some((t) => /[()…]/.test(t))).toBe(false);
  });
  it("o an verilen değer taşa ve kabul listesine girer", () => {
    const b = yuvaCoz(bos, { ulke: "Polen" });
    expect(b.de).toBe("Ich komme aus Polen, aber ich wohne in Wendlfing.");
    expect(yapbozSozcukleri(b.de)).toContain("Polen");
    expect(b.accepted[1]).toBe("Ich komme aus Polen. Aber ich wohne in Wendlfing.");
  });
  it("profil doluysa cümle zaten değerle gelir, yuva yok", () => {
    const dolu = personalizeDeep(ham, { profil: { ulke: "Polen" } });
    expect(yapbozYuvalari(dolu.de)).toEqual([]);
    expect(yuvaCoz(dolu, {})).toEqual(dolu);
  });
});
