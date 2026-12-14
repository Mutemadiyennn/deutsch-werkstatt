// K-114 md. 5: boşluktan sonra gelen noktalama kutuyla aynı satırda (bölünmez parçada) kalır (cümleler bu test için yazıldı)
import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { BoslukCumle, BoslukYeri } from "./parcalar.tsx";

const cocuklar = (v: VNode): unknown[] => { const c = (v.props as { children?: unknown }).children; return Array.isArray(c) ? c : [c]; };
const bitisik = (v: VNode) => cocuklar(v).find((x) => (x as VNode | null)?.type === "span" && ((x as VNode).props as { class?: string }).class === "kit-bitisik") as VNode | undefined;

describe("K-114 md. 5 boşluktan sonraki noktalama", () => {
  it("virgül kutuyla aynı bölünmez parçada; cümlenin kalanı ardından", () => {
    const v = BoslukCumle({ once: "Heute regnet es nicht,", sonra: ", es ist warm.", children: h(BoslukYeri, {}) }) as VNode;
    const b = bitisik(v);
    expect(b).toBeTruthy();
    expect(cocuklar(b!)).toContain(",");
    expect(cocuklar(v)).toContain(" es ist warm.");
  });
  it("noktalamasız devam bugünkü düzende kalır (bölünmez parça yok)", () => {
    const v = BoslukCumle({ once: "Wir gehen", sonra: "nach Hause.", children: h(BoslukYeri, {}) }) as VNode;
    expect(bitisik(v)).toBeUndefined();
  });
});
