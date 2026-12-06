import { describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { Kagit, KagitNotu, KuralKarti, KuralMaddeleri, KuralOrnegi, MetinParcasi, MetinSimdi } from "./kagit.tsx";

type V = VNode<Record<string, unknown>>;
const sinif = (v: V) => String(v.props.class ?? "");
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };

describe("kâğıt ailesi durumlarını çizer", () => {
  it("Kagit: düz ve akış; kanca ve test kimliği eklenir", () => {
    const v = Kagit({ children: "x", kanca: "kt-cerceve", test: "gorunum-metin" }) as V;
    expect(sinif(v)).toBe("kit kit-kagit kt-cerceve");
    expect(v.props["data-test"]).toBe("gorunum-metin");
    expect(sinif(Kagit({ children: "x", akis: true }) as V)).toContain("akis");
  });
  it("MetinParcasi: Almanca, durum sınıfı ve kancası; sonda boşluk (akan metin)", () => {
    for (const durum of ["cozuldu", "sonra"] as const) {
      const v = MetinParcasi({ metin: "Ich wohne hier.", durum }) as V;
      expect(v.props.lang).toBe("de");
      expect(sinif(v)).toBe(`kit-metin-parca ${durum}`);
      expect(v.props["data-durum"]).toBe(durum);
      expect(v.props.children).toEqual(["Ich wohne hier.", " "]);
    }
  });
  it("MetinSimdi: o anki yer işaretli (görünür tutma kancası)", () => {
    const v = MetinSimdi({ children: "madde" }) as V;
    expect(v.props).toMatchObject({ "data-simdi": "1", "data-durum": "simdi", class: "kit-metin-simdi", children: "madde" });
  });
  it("KagitNotu: Türkçe gövde yazısı (lang yok)", () => {
    const v = KagitNotu({ metin: "Fiil sonda durur." }) as V;
    expect(v.props.lang).toBeUndefined();
    expect(sinif(v)).toBe("kit-kagit-not");
  });
  it("KuralKarti: başlık rozeti ve içerik; kanca eklenir", () => {
    const v = KuralKarti({ baslik: "Kural", kanca: "kt-cerceve", test: "gorunum-kart", children: "ic" }) as V;
    expect(sinif(v)).toBe("kit kit-kural kt-cerceve");
    const [bas] = cocuklar(v);
    expect(sinif(bas!)).toBe("kit-kural-bas");
    expect(cocuklar(bas!).map((c) => c.props.children)).toContain("Kural");
  });
  it("KuralOrnegi ve KuralMaddeleri: dinle düğmesi sağda; boş madde listesi çizilmez", () => {
    const o = KuralOrnegi({ children: "de", dinle: "♪" }) as V;
    expect(sinif(o)).toBe("kit-kural-ornek");
    expect(o.props.children).toEqual([expect.objectContaining({ props: expect.objectContaining({ class: "kit-kural-ornek-ic" }) }), "♪"]);
    expect(KuralMaddeleri({ maddeler: [] })).toBeNull();
    const m = KuralMaddeleri({ maddeler: ["bir", "iki"] }) as V;
    expect(cocuklar(m)).toHaveLength(2);
  });
});
