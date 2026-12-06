import { describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { SonucCekmecesi } from "./sahne.tsx";
import { sonucBasligi } from "../AdimKabugu.tsx";

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };
const hepsi = (v: V, f: (x: V) => boolean, acc: V[] = []): V[] => { if (f(v)) acc.push(v); for (const c of cocuklar(v)) hepsi(c, f, acc); return acc; };

describe("K-13 md. 3: oynatıcının sonucu kitin çekmecesidir", () => {
  it("hüküm → çekmece türü ve tek cümlelik başlık (doğru, yanlış, açık uçlu, denetlenemedi)", () => {
    expect(sonucBasligi({ dogru: true })).toEqual({ tur: "dogru", baslik: "Tam isabet!" });
    expect(sonucBasligi({ dogru: false, dogrusu: "hätte" }).tur).toBe("yanlis");
    expect(sonucBasligi({ dogru: null }).tur).toBe("bilgi");
    expect(sonucBasligi({ dogru: null, oran: 0.4 }).baslik).not.toBe(sonucBasligi({ dogru: null }).baslik);
    // "Az kaldı" yalnız yakın cevaptadır (PM-198 G3 c); kitap hükmünde yakın yok
    for (const h of [{ dogru: true }, { dogru: false }, { dogru: null }] as const) expect(sonucBasligi(h).baslik).not.toMatch(/Az kaldı/);
  });
  it("açık uçluda (bilgi) etiket \"Örnek cevap\", Brezi yalnız doğruda", () => {
    const b = SonucCekmecesi({ tur: "bilgi", baslik: "x", dogrusu: "Ich hätte gern einen Tee.", onDevam: () => {} }) as V;
    const etiket = hepsi(b, (x) => String(x.props.class ?? "") === "kit-cekmece-dogrusu")[0]!;
    expect(cocuklar(etiket)[0]!.props.children).toBe("Örnek cevap");
    const brezi = (t: "dogru" | "yanlis" | "bilgi") => hepsi(SonucCekmecesi({ tur: t, baslik: "x", onDevam: () => {} }) as V, (x) => String(x.props.class ?? "") === "kit-cekmece-brezi").length;
    expect([brezi("dogru"), brezi("yanlis"), brezi("bilgi")]).toEqual([1, 0, 0]);
  });
  it("kancalar ekrana göre adlandırılır; seri yoksa kutu çizilmez, puan kutusu tek başına satırı doldurur", () => {
    const d = SonucCekmecesi({ tur: "dogru", baslik: "Tam isabet!", puan: 10, onDevam: () => {}, testler: { puan: "puan-ucus", seri: "ustuste" } }) as V;
    expect(hepsi(d, (x) => x.props["data-test"] === "puan-ucus")).toHaveLength(1);
    expect(hepsi(d, (x) => x.props["data-test"] === "ustuste")).toHaveLength(0);
    const s = SonucCekmecesi({ tur: "dogru", baslik: "Tam isabet!", puan: 10, seri: 4, onDevam: () => {}, testler: { puan: "puan-ucus", seri: "ustuste" } }) as V;
    expect(hepsi(s, (x) => x.props["data-test"] === "ustuste")).toHaveLength(1);
    const v = SonucCekmecesi({ tur: "dogru", baslik: "x", puan: 10, onDevam: () => {} }) as V;
    expect(hepsi(v, (x) => x.props["data-test"] === "puan")).toHaveLength(1);
  });
});

describe("K-13: çekmece başlığı tek satır", () => {
  it("bütün başlıklar kısa söz (26 px'te tek satıra sığar: en çok 21 harf)", () => {
    for (const h of [{ dogru: true }, { dogru: false }, { dogru: null }, { dogru: null, oran: 0.4 }] as const) expect(sonucBasligi(h).baslik.length).toBeLessThanOrEqual(21);
  });
});
