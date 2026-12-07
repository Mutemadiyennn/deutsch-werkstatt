import { describe, expect, it, vi } from "vitest";
import type { VNode } from "preact";
import { Balon, Konfeti, Mikrofon, SesKahramani, SonucCekmecesi, Yuz, dalga } from "./sahne.tsx";

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };
const hepsi = (v: V, f: (x: V) => boolean, acc: V[] = []): V[] => { if (f(v)) acc.push(v); for (const c of cocuklar(v)) hepsi(c, f, acc); return acc; };
const sinif = (v: V) => String(v.props.class ?? "");

describe("kit sahne parçaları", () => {
  it("Yuz: bilinmeyen konuşan renkli nötr yüz (gri simge yok), role göre sınıf; ad erişilebilir", () => {
    const v = Yuz({ kim: "bilinmiyor", rol: "karsi", ad: "Garson" }) as V;
    expect(v.props["data-yuz"]).toBe("notr-renkli");
    expect(v.props["aria-label"]).toBe("Garson");
    expect(sinif(v)).toContain("karsi");
    expect((Yuz({ rol: "ogrenci" }) as V).props["aria-label"]).toBe("Sen");
  });
  it("Balon: öğrenci sağda (yüz sonda), sıradaki soluk", () => {
    const b = Balon({ kimin: "ogrenci", hal: "aktif", children: "Ich" }) as V;
    expect(sinif(b)).toContain("ben");
    const c = cocuklar(b);
    expect(c[c.length - 1]!.type).toBe(Yuz);
    const s = Balon({ de: "Gern. Mit Milch?", hal: "siradaki" }) as V;
    expect(sinif(s)).toContain("siradaki");
    expect(cocuklar(s)[0]!.type).toBe(Yuz);
  });
  it("SesKahramani: dalga metinden deterministik; ilerleme kadar çubuk dolu; büyükte Yavaş ve Kelime kelime", () => {
    expect(dalga("Hallo", 10)).toEqual(dalga("Hallo", 10));
    expect(dalga("Hallo", 10)).not.toEqual(dalga("Tschüss", 10));
    const f = vi.fn();
    const v = SesKahramani({ tohum: "Hallo", ilerleme: 0.5, onCal: f, onYavas: f, onKelime: f }) as V;
    expect(hepsi(v, (x) => x.type === "i" && sinif(x) === "dolu")).toHaveLength(12);
    expect(hepsi(v, (x) => x.props["data-test"] === "yavas")).toHaveLength(1);
    expect(hepsi(v, (x) => x.props["data-test"] === "kelime-kelime")).toHaveLength(1);
    const k = SesKahramani({ tohum: "Hallo", kucuk: true, onCal: f, onYavas: f }) as V;
    expect(hepsi(k, (x) => x.props["data-test"] === "yavas")).toHaveLength(0);
  });
  it("SonucCekmecesi: doğruda puan ve seri kutusu, yeşil Devam; yanlışta doğrusu, Neden?, Anladım", () => {
    const d = SonucCekmecesi({ tur: "dogru", baslik: "Tam isabet", puan: 15, seri: 4, onDevam: () => {} }) as V;
    expect(d.props["data-tur"]).toBe("dogru");
    expect(hepsi(d, (x) => x.props["data-test"] === "puan")).toHaveLength(1);
    expect(hepsi(d, (x) => x.props["data-test"] === "ust-uste")).toHaveLength(1);
    const ana = hepsi(d, (x) => typeof x.type === "function" && (x.type as { name: string }).name === "AnaEylem")[0]!;
    expect(ana.props).toMatchObject({ metin: "Devam", tur: "dogru" });
    const y = SonucCekmecesi({ tur: "yanlis", baslik: "Az kaldı", dogrusu: "Ich hätte gern einen Kaffee.", onNeden: () => {}, onDevam: () => {} }) as V;
    expect(hepsi(y, (x) => x.props["data-test"] === "neden")).toHaveLength(1);
    expect(hepsi(y, (x) => sinif(x) === "kit-cekmece-dogrusu")).toHaveLength(1);
    const ay = hepsi(y, (x) => typeof x.type === "function" && (x.type as { name: string }).name === "AnaEylem")[0]!;
    expect(ay.props).toMatchObject({ metin: "Anladım", tur: "yanlis" });
  });
  it("Mikrofon: hazırda dokunuş iletilir; işlerken ve izin yokken yok sayılır (aria-disabled)", () => {
    const f = vi.fn();
    const btn = (h: Parameters<typeof Mikrofon>[0]["hal"]) => hepsi(Mikrofon({ hal: h, onBas: f }) as V, (x) => x.type === "button")[0]!;
    (btn("hazir").props.onClick as () => void)();
    expect(f).toHaveBeenCalledOnce();
    for (const h of ["isliyor", "izinYok"] as const) {
      const b = btn(h);
      expect(b.props["aria-disabled"]).toBe(true);
      (b.props.onClick as () => void)();
    }
    expect(f).toHaveBeenCalledOnce();
    expect(btn("dinliyor").props["aria-label"]).toBe("Konuşmayı bitir");
  });
  it("Konfeti: süs (aria-hidden), istenen adet", () => {
    const v = Konfeti({ adet: 10 }) as V;
    expect(v.props["aria-hidden"]).toBe("true");
    expect(cocuklar(v)).toHaveLength(10);
  });
});
