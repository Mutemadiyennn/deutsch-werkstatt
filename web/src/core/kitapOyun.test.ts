import { describe, expect, it } from "vitest";
import { bulmacaIpucu, hafizaTurlari, kelimeAnlami, bulmacaKur, bulmacaKurulur, eslenemeyen, hecele, izgaraSecim, izgaraUret, karoDogru, notEsle, oyunSec } from "./kitapOyun.ts";

describe("K-8b md. 1: oyunSec", () => {
  it("alan varsa alan (nottan önce)", () => {
    expect(oyunSec({ yonerge_tr: "[oyun: zar] Oyna.", oyun: "quiz" })).toEqual({ oyun: "quiz" });
    expect(oyunSec({ yonerge_tr: "Oyna.", oyun: "hafiza" })).toEqual({ oyun: "hafiza" });
  });
  it("alan yoksa not; Türkçe adlar şemadaki adlara eşlenir", () => {
    expect(oyunSec({ yonerge_tr: "[oyun: kart oyunu] Eşleştir." })).toEqual({ oyun: "kart" });
    expect(oyunSec({ yonerge_tr: "[oyun: kelime avı] Bul." })).toEqual({ oyun: "kelime_avi", alt: "izgara" });
    expect(oyunSec({ yonerge_tr: "[biçim: liste] [oyun: resimde bul] Bul." })).toEqual({ oyun: "resimde_bul" });
    expect(oyunSec({ yonerge_tr: "[oyun: hafıza] Eşleştir." })).toEqual({ oyun: "hafiza" });
    expect(oyunSec({ yonerge_tr: "[oyun: hece bulmacası] Kur." })).toEqual({ oyun: "bulmaca", alt: "hece" });
    expect(oyunSec({ yonerge_tr: "[oyun: çapraz bulmaca] Bul." })).toEqual({ oyun: "bulmaca", alt: "izgara" });
    expect(oyunSec({ yonerge_tr: "[oyun: anagram] Bul." })).toEqual({ oyun: "bulmaca", alt: "harf" });
    expect(oyunSec({ yonerge_tr: "[oyun: kelime yılanı] Bul." })).toEqual({ oyun: "bulmaca", alt: "izgara" });
  });
  it("bulmacanın alt türü yönerge metninden", () => {
    expect(oyunSec({ yonerge_tr: "[oyun: bulmaca] Harfler karışık: kelimeyi bul." })).toEqual({ oyun: "bulmaca", alt: "harf" });
    expect(oyunSec({ yonerge_tr: "[oyun: bulmaca] Hecelerden kelime kur." })).toEqual({ oyun: "bulmaca", alt: "hece" });
    expect(oyunSec({ yonerge_tr: "[oyun: bulmaca] Harf yılanında cümleleri bul." })).toEqual({ oyun: "bulmaca", alt: "izgara" });
  });
  it("eşlenemeyen not oyunu açmaz ve sayaca yazılır (konsola değil)", () => {
    eslenemeyen.clear();
    expect(oyunSec({ yonerge_tr: "[oyun: tekerleme] Söyle." })).toBeNull();
    expect(eslenemeyen.get("tekerleme")).toBe(1);
    expect(notEsle("uçan balon")).toBeNull();
  });
  it("not ve alan yoksa null", () => { expect(oyunSec({ yonerge_tr: "Boşluğu doldur." })).toBeNull(); });
});

describe("K-8b md. 2: bulmaca tahtası", () => {
  it("harf karoları: cevabın harfleri karışık, hedefle aynı sırada değil", () => {
    const b = bulmacaKur({ once: "b – cekruZ", kabul: ["Zucker"] }, "harf", "t")!;
    expect(b.birim).toBe("harf");
    expect(b.hedef.join("")).toBe("Zucker");
    expect([...b.karo].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(b.karo.map((i) => b.hedef[i]).join("")).not.toBe("Zucker");
    expect(b.ipucu).toBeNull();
  });
  it("aynı tohum aynı karışım", () => {
    const o = { kabul: ["Wohnzimmer"] };
    expect(bulmacaKur(o, "harf", "x")!.karo).toEqual(bulmacaKur(o, "harf", "x")!.karo);
  });
  it("hece karoları", () => {
    expect(hecele("Kartoffeln")).toEqual(["Kar", "tof", "feln"]);
    expect(hecele("Zucker")).toEqual(["Zu", "cker"]);
    expect(hecele("Unterkunft").join("")).toBe("Unterkunft");
    const b = bulmacaKur({ kabul: ["Unterkunft"] }, "hece", "t")!;
    expect(b.birim).toBe("hece");
    expect(b.hedef.join("")).toBe("Unterkunft");
  });
  it("harf yılanındaki uzun cümle kelime karosuyla; noktalama cevaba eklenir", () => {
    const b = bulmacaKur({ once: "KANNSTDUPETERWECKEN →", kabul: ["Kannst du Peter wecken?"] }, "izgara", "t")!;
    expect(b.birim).toBe("kelime");
    expect(b.hedef).toEqual(["Kannst", "du", "Peter", "wecken"]);
    expect(b.cevap).toBe("Kannst du Peter wecken?");
    // harf yılanı oyunun malzemesidir: ipucunda kalır
    expect(b.ipucu?.once).toBe("KANNSTDUPETERWECKEN");
  });
  it("iki kelimeli kısa cevapta kelime sınırı korunur", () => {
    const b = bulmacaKur({ once: "2 – sprto mchaen", kabul: ["Sport machen"] }, "harf", "t")!;
    expect(b.birim).toBe("harf");
    expect(b.ara.filter(Boolean)).toHaveLength(1);
    expect(b.ara[4]).toBe(true);
  });
  it("sayı bulmacasında harfli kabul seçilir; yalnız sayıysa kurulamaz", () => {
    expect(bulmacaKur({ once: "b:", kabul: ["1", "eins"] }, "harf", "t")!.hedef.join("")).toBe("eins");
    expect(bulmacaKur({ once: "1.", kabul: ["21"] }, "harf", "t")).toBeNull();
    expect(bulmacaKurulur({ tur: "bosluk", ogeler: [{ no: "1", kabul: ["21"] }] }, "harf")).toBe(false);
    expect(bulmacaKurulur({ tur: "bosluk", ogeler: [{ no: "1", kabul: ["Salz"] }] }, "harf")).toBe(true);
  });
  it("ipucu: tanım ve cümle bağlamı kalır, karışık dizi ve etiket atılır", () => {
    expect(bulmacaIpucu({ once: "ein anderes Wort für „Hilfe“:" }, "Unterstützung")).toEqual({ once: "ein anderes Wort für „Hilfe“:", sonra: "" });
    expect(bulmacaIpucu({ once: "a – Die (ennSo)" }, "Sonne")).toEqual({ once: "Die", sonra: "" });
    expect(bulmacaIpucu({ once: "3. Zeile:" }, "sind")).toBeNull();
  });
  it("aynı harften iki karo ikisi de doğru", () => {
    const b = bulmacaKur({ kabul: ["Butter"] }, "harf", "t")!;
    const t1 = b.hedef.indexOf("t"), t2 = b.hedef.lastIndexOf("t");
    expect(karoDogru(b, 2, t1) && karoDogru(b, 2, t2)).toBe(true);
    expect(karoDogru(b, 2, 0)).toBe(false);
  });
});

describe("K-8b md. 2: kelime ızgarası", () => {
  const ks = ["schwimmen", "wandern", "lesen", "kochen"];
  it("aynı tohum aynı ızgara; farklı tohum farklı", () => {
    const a = izgaraUret(ks, "ub-06-D-23")!, b = izgaraUret(ks, "ub-06-D-23")!;
    expect(a).toEqual(b);
    expect(JSON.stringify(izgaraUret(ks, "baska"))).not.toBe(JSON.stringify(a));
  });
  it("her kelime yerleşir ve iki uç dokunuşla bulunur", () => {
    const iz = izgaraUret(ks, "t")!;
    expect(iz.boy).toBe(9);
    expect(iz.kelimeler).toHaveLength(4);
    for (const y of iz.kelimeler) {
      const son: [number, number] = y.yon === "yatay" ? [y.satir, y.sutun + y.kelime.length - 1] : [y.satir + y.kelime.length - 1, y.sutun];
      expect(izgaraSecim(iz, [y.satir, y.sutun], son)).toBe(y);
      expect(izgaraSecim(iz, son, [y.satir, y.sutun])).toBe(y);
      const harfler = [...y.kelime].map((_, i) => (y.yon === "yatay" ? iz.hucre[y.satir]![y.sutun + i] : iz.hucre[y.satir + i]![y.sutun])).join("");
      expect(harfler).toBe(y.kelime);
    }
  });
  it("12 harften uzun kelime ızgaraya girmez", () => { expect(izgaraUret(["Donaudampfschifffahrt"], "t")).toBeNull(); });
});

describe("K-8b: ipucu kartının Türkçesi", () => {
  const k = [{ de: "Apfel", artikel: "der", tr: "elma" }, { de: "Sport machen", tr: "spor yapmak" }];
  it("artikelli ve artikelsiz", () => {
    expect(kelimeAnlami(k, "Apfel")).toBe("elma");
    expect(kelimeAnlami(k, "der Apfel")).toBe("elma");
    expect(kelimeAnlami(k, "sport machen")).toBe("spor yapmak");
    expect(kelimeAnlami(k, "Birne")).toBeNull();
  });
});

describe("K-8b md. 3: hafıza turları", () => {
  const g = (n: number) => ({ sol: Array.from({ length: n }, (_, i) => `de${i}`), sag: Array.from({ length: n }, (_, i) => `tr${i}`), ciftler: Array.from({ length: n }, (_, i) => [i, i] as [number, number]) });
  it("altı çifte kadar tek tur; aynı tohum aynı sıra", () => {
    const t = hafizaTurlari(g(4), "x")!;
    expect(t).toHaveLength(1); expect(t[0]).toHaveLength(8);
    expect(hafizaTurlari(g(4), "x")).toEqual(t);
  });
  it("altı çiftten çoksa turlara bölünür (9 → 5 + 4 değil, eşit: 5 ve 4)", () => {
    const t = hafizaTurlari(g(9), "x")!;
    expect(t).toHaveLength(2); expect(t.map((x) => x.length / 2)).toEqual([5, 4]);
    expect(t.flat().filter((k) => k.taraf === "sol").map((k) => k.cift).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it("aynı yazılı iki yüz ya da çiftsiz gövde kurulamaz", () => {
    expect(hafizaTurlari({ sol: ["a", "b"], sag: ["a", "c"], ciftler: [[0, 0]] }, "x")).toBeNull();
    expect(hafizaTurlari({ sol: ["a", "b"], sag: ["c", "d"], ciftler: [] }, "x")).toBeNull();
  });
});
