/** K-41a: beş görüş sayacı, gün kaydı ve yedek (1); ayarın üç değeri (1). */
import { beforeEach, describe, expect, it } from "vitest";
import { benSatiri, bulunmaEki, cipKaliplari, kipSec, sayacArtir, CIP_GORUS } from "../core/yonergeDili.ts";
import { YONERGE_KALIPLARI } from "../core/yonergeSozluk.ts";
import { yedekAnahtariMi } from "../core/kitapYol.ts";
import { DwDB, getMeta, useDb } from "../data/db.ts";
import { kalipGorus, yonergeAyari, yonergeAyariDinle, yonergeAyariYaz, yonergeBellekSifirla, yonergeGunAnahtari, yonergeGunuOku, yonergeOlay, YONERGE_SAYAC_ANAHTAR } from "./yonergeDili.ts";

const kb = (id: string, ek: Record<string, unknown> = {}) => ({ id, kaynak: "kb" as const, yonerge_de: "Hören Sie und kreuzen Sie an.", ...ek });

let n = 0;
beforeEach(() => { useDb(new DwDB(`yonerge-${n++}`)); yonergeBellekSifirla(); });

describe("beş görüş sayacı, gün kaydı ve yedek", () => {
  it("çip ilk beş görüşte durur, altıncıda kalkar; sayaç ve gün kaydı ilerleme yedeğine girer", async () => {
    const k = YONERGE_KALIPLARI.filter((x) => x.id === "hoeren" || x.id === "lesen");
    const goruler: number[] = [];
    for (let i = 0; i < CIP_GORUS + 1; i++) goruler.push(cipKaliplari(k, await kalipGorus(["hoeren"])).length);
    expect(goruler).toEqual([2, 2, 2, 2, 2, 1]);   // "lesen" hiç görülmedi: hep çipte
    expect(await getMeta(YONERGE_SAYAC_ANAHTAR)).toEqual({ hoeren: 6 });
    expect(sayacArtir({ a: 1 }, ["a", "a", "b"])).toEqual({ a: 2, b: 1 });
    const gun = new Date(2026, 11, 7, 10);
    await yonergeOlay("gorulen", "kb-07-A-1", gun); await yonergeOlay("gorulen", "kb-07-A-1", gun);
    await yonergeOlay("gorulen", "kb-07-A-2", gun); await yonergeOlay("bakilan", "kb-07-A-2", gun);
    expect(await yonergeGunuOku(gun)).toEqual({ gorulen: ["kb-07-A-1", "kb-07-A-2"], bakilan: ["kb-07-A-2"] });
    expect(benSatiri(await yonergeGunuOku(gun))).toBe("Bugün 2 Almanca yönergenin 1'inde Türkçeye baktın.");
    expect([3, 6, 9, 10, 40, 100].map((x) => `${x}'${bulunmaEki(x)}`)).toEqual(["3'ünde", "6'sında", "9'unda", "10'unda", "40'ında", "100'ünde"]);
    expect(benSatiri({ gorulen: [], bakilan: [] })).toBeNull();
    expect(yedekAnahtariMi(YONERGE_SAYAC_ANAHTAR)).toBe(true);
    expect(yedekAnahtariMi(yonergeGunAnahtari(gun))).toBe(true);
  });
});

describe("ayar", () => {
  it("üç değer: Kademeli varsayılan, Hep Türkçe bugünkü hâl, Hep Almanca ilk derslerde de Almanca; değişince dinleyici haber alır", () => {
    let haber = 0;
    const birak = yonergeAyariDinle(() => haber++);
    expect(yonergeAyari()).toBe("kademeli");
    const a1 = kb("kb-02-B-3");
    expect(kipSec(a1, "A1", yonergeAyari())).toBe("iki_dil");
    yonergeAyariYaz("turkce");
    expect(kipSec(a1, "A1", yonergeAyari())).toBe("turkce");
    expect(kipSec(kb("kb-08-B-3"), "A2", yonergeAyari())).toBe("turkce");
    yonergeAyariYaz("almanca");
    expect(kipSec(a1, "A1", yonergeAyari())).toBe("almanca_once");
    // Hep Almanca da ek ve uyarlanmış adımı Almancaya çevirmez
    expect(kipSec({ id: "ek-02-A-01", kaynak: "ek", yonerge_de: "Hören Sie." }, "A1", "almanca")).toBe("turkce");
    yonergeAyariYaz("kademeli");
    expect(haber).toBe(3);
    birak();
  });
});

