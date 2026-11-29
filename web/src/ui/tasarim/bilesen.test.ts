import { describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { GeriBildirimPaneli, MikrofonDugmesi } from "./parcalar.tsx";
import { Brezi, BreziSoz } from "./brezi.tsx";

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };
const bul = (v: V, f: (x: V) => boolean): V | null => { if (f(v)) return v; for (const c of cocuklar(v)) { const r = bul(c, f); if (r) return r; } return null; };
const metin = (v: V): string => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).map((x) => (typeof x === "string" || typeof x === "number" ? String(x) : x && typeof x === "object" ? metin(x as V) : "")).join(""); };

describe("bileşenler seçimi çizer", () => {
  it("MikrofonDugmesi: düğmede aria-label, aria-pressed; işlerken kapalı ve meşgul", () => {
    const d = bul(MikrofonDugmesi({ durum: "dinliyor" }) as V, (x) => x.type === "button")!;
    expect(d.props).toMatchObject({ "aria-label": "Konuşmayı bitir", "aria-pressed": true, disabled: false });
    const i = bul(MikrofonDugmesi({ durum: "isliyor" }) as V, (x) => x.type === "button")!;
    expect(i.props).toMatchObject({ "aria-busy": true, disabled: true });
    expect(metin(MikrofonDugmesi({ durum: "bos" }) as V)).toContain("Dokun ve söyle");
  });
  it("GeriBildirimPaneli: tür başlığı h2'de, rol ve sınıf türe göre", () => {
    const v = GeriBildirimPaneli({ tur: "yakin", dogrusu: "Am Donnerstag um neun Uhr." }) as V;
    expect(v.props).toMatchObject({ role: "alert", "data-tur": "yakin" });
    expect(String(v.props.class)).toContain("bad");
    expect(metin(bul(v, (x) => x.type === "h2")!)).toBe("Az kaldı");
    expect(metin(bul(GeriBildirimPaneli({ tur: "dogru" }) as V, (x) => x.type === "h2")!)).toBe("Çok iyi! Tam böyle söylenir.");
  });
  it("Brezi: etiketsiz süs, etiketliyse görüntü; ≤ 32 px sade", () => {
    expect((Brezi({}) as V).props["aria-hidden"]).toBe("true");
    expect((Brezi({ etiket: "Brezi" }) as V).props).toMatchObject({ role: "img", "aria-label": "Brezi" });
    expect((Brezi({ boy: 24 }) as V).props["data-sade"]).toBe("1");
  });
  it("Brezi ayardan kapalı: alan kapanır, söz sade satır; söz yoksa hiçbir şey", () => {
    const k = BreziSoz({ soz: "Buradan başlıyoruz.", acik: false }) as V;
    expect(k.type).toBe("p");
    expect(k.props["data-brezi"]).toBe("kapali");
    expect(BreziSoz({ acik: false })).toBeNull();
  });
});
