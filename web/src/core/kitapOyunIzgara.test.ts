/** K-8c1: kelime ızgarası (sayfalı ızgara, ızgara kelimesi, kelime avı) ve oyun seçimi kancası */
import { describe, expect, it } from "vitest";
import { IZGARA_SAYFA_SUTUN, izgaraBosluk, izgaraKelimesi, izgaraKur, izgaraModel, izgaraSayfa, izgaraSecim } from "./kitapOyun.ts";
import { oyunBulmaca, oyunIzgara } from "../ui/kitap/oyun/sec.ts";
import type { Adim } from "./kitapTur.ts";

const BES = ["HALTESTELLE", "SCHREIBTISCH", "TEE", "UBAHN", "AMPEL"];

describe("ızgara sayfası", () => {
  it("7 sütuna kadar tek sayfa, daha genişi iki sayfa (12 → 6 + 6)", () => {
    expect(izgaraSayfa(6)).toBe(6);
    expect(izgaraSayfa(IZGARA_SAYFA_SUTUN)).toBe(7);
    expect(izgaraSayfa(8)).toBe(4);
    expect(izgaraSayfa(12)).toBe(6);
  });
  it("12 sütunlu ızgarada yatay kelime iki sayfaya yayılmaz, her kelime yerinde ve seçilebilir", () => {
    for (const tohum of ["ek-04-A-08", "a", "b", "c", "d", "e", "f", "g"]) {
      const iz = izgaraKur(BES, tohum)!;
      expect(iz.boy).toBe(12);
      expect(iz.sayfa).toBe(6);
      expect(iz.kelimeler).toHaveLength(5);
      for (const y of iz.kelimeler) {
        if (y.yon === "yatay") expect(Math.floor(y.sutun / iz.sayfa)).toBe(Math.floor((y.sutun + y.kelime.length - 1) / iz.sayfa));
        const son: [number, number] = y.yon === "yatay" ? [y.satir, y.sutun + y.kelime.length - 1] : [y.satir + y.kelime.length - 1, y.sutun];
        expect(izgaraSecim(iz, [y.satir, y.sutun], son)).toBe(y);
        // harfler ızgarada
        expect([...y.kelime].every((h, i) => (y.yon === "yatay" ? iz.hucre[y.satir]![y.sutun + i] : iz.hucre[y.satir + i]![y.sutun]) === h)).toBe(true);
      }
    }
  });
  it("aynı tohum aynı ızgara, başka tohum başka ızgara", () => {
    expect(JSON.stringify(izgaraKur(BES, "t1"))).toBe(JSON.stringify(izgaraKur(BES, "t1")));
    expect(JSON.stringify(izgaraKur(BES, "t2"))).not.toBe(JSON.stringify(izgaraKur(BES, "t1")));
  });
});

describe("ızgara kelimesi", () => {
  it("artikel atılır, büyük harf, kısa çizgi düşer", () => {
    expect(izgaraKelimesi("die Straßenbahn")).toBe("STRASSENBAHN");
    expect(izgaraKelimesi("U-Bahn")).toBe("UBAHN");
    expect(izgaraKelimesi("das Meer.")).toBe("MEER");
  });
  it("çok sözcüklü, kısa ya da 12 harften uzun cevap ızgaraya girmez", () => {
    expect(izgaraKelimesi("spazieren gehen")).toBeNull();
    expect(izgaraKelimesi("ab")).toBeNull();
    expect(izgaraKelimesi("Kaffeemaschine")).toBeNull();
    expect(izgaraKelimesi("21")).toBeNull();
  });
  it("bosluk öğeleri: yinelenen ya da uygunsuz cevap varsa null (adım karolarla oynanır)", () => {
    expect(izgaraBosluk([{ kabul: ["Bad"] }, { kabul: ["die Küche"] }])).toEqual(["BAD", "KÜCHE"]);
    expect(izgaraBosluk([{ kabul: ["Bad"] }, { kabul: ["Bad"] }])).toBeNull();
    expect(izgaraBosluk([{ kabul: ["Bad"] }, { kabul: ["Wir treffen uns."] }])).toBeNull();
  });
  it("kelime avı örnek metninden en çok 8 tekil kelime", () => {
    const m = izgaraModel("AUTOBAHN: der Stau, die Ausfahrt, die Baustelle.\nBUCHUNG: die Anreise, die Abreise, das Einzelzimmer, die Pension, stornieren, bestätigen")!;
    expect(m.map((x) => x.kelime)).toEqual(["AUTOBAHN", "STAU", "AUSFAHRT", "BAUSTELLE", "BUCHUNG", "ANREISE", "ABREISE", "EINZELZIMMER"]);
    expect(m[1]!.yazim).toBe("der Stau");
    expect(izgaraModel("ja, nein")).toBeNull();
    expect(izgaraModel(undefined)).toBeNull();
  });
});

const adim = (yonerge_tr: string, govde: Adim["govde"]): Adim => ({ id: "t-1", kaynak: "ek", evre: "alistir", kulvar: "dil", sure_sn: 60, yonerge_tr, govde } as Adim);

describe("oyun seçimi: kelime ızgarası", () => {
  it("kelime avı notu bosluk adımında ızgarayı açar; karo oyunu açılmaz", () => {
    const a = adim("[oyun: kelime avı] Bul ve yerleştir.", { tur: "bosluk", ogeler: [{ no: "1", once: "Die", sonra: "ist rot.", kabul: ["Ampel"] }, { no: "2", once: "Ich warte an der", sonra: ".", kabul: ["Haltestelle"] }] });
    expect(oyunIzgara(a)).toEqual({ kip: "bosluk", kelimeler: ["AMPEL", "HALTESTELLE"], yazim: ["Ampel", "Haltestelle"] });
    expect(oyunBulmaca(a)).toBeNull();
  });
  it("kelime avı notu yaz adımında ön ısınma ızgarası açar (av kipi)", () => {
    const a = adim("[oyun: kelime avı] Aklına gelen bütün kelimeleri yaz.", { tur: "yaz", model_de: "der Bahnhof, die Brücke, das Rathaus, der Markt" } as Adim["govde"]);
    expect(oyunIzgara(a)?.kip).toBe("av");
    expect(oyunIzgara(a)?.yazim).toEqual(["der Bahnhof", "die Brücke", "das Rathaus", "der Markt"]);
  });
  it("harf yılanında cümle cevabı ızgaraya girmez: adım karolarla oynanır", () => {
    const a = adim("[oyun: bulmaca] Harf yılanında cümleyi bul.", { tur: "bosluk", ogeler: [{ no: "1", once: "WIRTREFFENUNS", kabul: ["Wir treffen uns."] }] });
    expect(oyunIzgara(a)).toBeNull();
    expect(oyunBulmaca(a)).toBe("harf");
  });
  it("notsuz yaz adımı ızgara açmaz", () => {
    expect(oyunIzgara(adim("Yaz.", { tur: "yaz", model_de: "der Bahnhof, die Brücke, das Rathaus" } as Adim["govde"]))).toBeNull();
  });
});
