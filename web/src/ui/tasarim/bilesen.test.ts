import { describe, expect, it, vi } from "vitest";
import type { VNode } from "preact";
import { GeriBildirimPaneli, MikrofonDugmesi } from "./parcalar.tsx";
import { Brezi, BreziSoz } from "./brezi.tsx";
import { tuzakHedefi } from "./katman.ts";

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };
const bul = (v: V, f: (x: V) => boolean): V | null => { if (f(v)) return v; for (const c of cocuklar(v)) { const r = bul(c, f); if (r) return r; } return null; };
const metin = (v: V): string => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).map((x) => (typeof x === "string" || typeof x === "number" ? String(x) : x && typeof x === "object" ? metin(x as V) : "")).join(""); };

describe("bileşenler seçimi çizer", () => {
  it("MikrofonDugmesi: ad yalnız eylem (aria-pressed yok); durum yazısı canlı bölge; işlerken aria-disabled, dokunuş yok sayılır", () => {
    const d = bul(MikrofonDugmesi({ durum: "dinliyor" }) as V, (x) => x.type === "button")!;
    expect(d.props).toMatchObject({ "aria-label": "Konuşmayı bitir" });
    expect(d.props["aria-pressed"]).toBeUndefined();
    expect(d.props.disabled).toBeUndefined();
    const etiket = bul(MikrofonDugmesi({ durum: "hata" }) as V, (x) => x.type === "p")!;
    expect(etiket.props).toMatchObject({ "aria-live": "polite" });
    expect(etiket.props["aria-hidden"]).toBeUndefined();
    expect(metin(etiket)).toBe("Duyamadım. Bir daha dene.");
    const sayac = vi.fn();
    const i = bul(MikrofonDugmesi({ durum: "isliyor", onBas: sayac }) as V, (x) => x.type === "button")!;
    expect(i.props).toMatchObject({ "aria-busy": true, "aria-disabled": true });
    expect(i.props.disabled).toBeUndefined();
    (i.props.onClick as () => void)();
    expect(sayac).not.toHaveBeenCalled();
    const k = bul(MikrofonDugmesi({ durum: "bos", onBas: sayac, kapali: true }) as V, (x) => x.type === "button")!;
    (k.props.onClick as () => void)();
    expect(sayac).not.toHaveBeenCalled();
    const b = bul(MikrofonDugmesi({ durum: "bos", onBas: sayac }) as V, (x) => x.type === "button")!;
    (b.props.onClick as () => void)();
    expect(sayac).toHaveBeenCalledTimes(1);
    expect(metin(MikrofonDugmesi({ durum: "bos" }) as V)).toContain("Dokun ve söyle");
  });
  it("tuzakHedefi: Tab sondan başa, Shift+Tab baştan sona; arada tarayıcıya bırakır; dışarıdaysa içeri alır", () => {
    const o = ["a", "b", "c"];
    expect(tuzakHedefi(o, "c", false)).toBe("a");
    expect(tuzakHedefi(o, "a", true)).toBe("c");
    expect(tuzakHedefi(o, "b", false)).toBeNull();
    expect(tuzakHedefi(o, "b", true)).toBeNull();
    expect(tuzakHedefi(o, null, false)).toBe("a");
    expect(tuzakHedefi(o, null, true)).toBe("c");
    expect(tuzakHedefi([], null, false)).toBeNull();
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
