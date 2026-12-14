import { describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { enUzunSozcuk, TabloSatiri } from "./baglam.tsx";

type V = VNode<Record<string, unknown>>;
const bas = (v: V): V => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).find((x): x is V => !!x && typeof x === "object" && (x as V).props.role === "rowheader")!; };

describe("K-108 md. 1: tablo satır başında uzun sözcük", () => {
  it("en uzun sözcüğün harf sayısı (boşluk, eğik çizgi ve tire sözcük ayırır)", () => {
    expect(enUzunSozcuk("die Spülmaschine")).toBe(12);
    expect(enUzunSozcuk("er/sie")).toBe(3);
    expect(enUzunSozcuk("hundert – zweihundert")).toBe(11);
    expect(enUzunSozcuk("")).toBe(0);
  });
  it("8 harf ve üstü sözcükte satır başı küçülme sınıfını ve harf sayısını taşır; kısa başta yazı düz kalır", () => {
    const uzun = bas(TabloSatiri({ durum: "sonra", bas: "die Spülmaschine", children: "h" }) as V);
    expect(uzun.props.class).toBe("kit-tbas kit-tbas-uzun");
    expect(uzun.props.style).toEqual({ "--uz": "12" });
    expect((uzun.props.children as V).props.children).toBe("die Spülmaschine");
    const kisa = bas(TabloSatiri({ durum: "sonra", bas: "der Tisch", children: "h" }) as V);
    expect(kisa.props.class).toBe("kit-tbas");
    expect(kisa.props.children).toBe("der Tisch");
  });
});
