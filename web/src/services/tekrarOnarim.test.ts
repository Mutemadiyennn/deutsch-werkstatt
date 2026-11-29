import { describe, it, expect, beforeEach } from "vitest";
import { DwDB, useDb, db, putItems, getItem, getMeta, setMeta } from "../data/db.ts";
import { review } from "../core/srs.ts";
import { ONARIM_ANAHTARI, sahteTekrarlar, vadeyiCek } from "../core/tekrarOnarim.ts";
import { tekrarOnarimiUygula } from "./tekrarOnarim.ts";

let n = 0;
beforeEach(() => useDb(new DwDB(`onarim-${n++}`)));

const G = (d: number) => new Date(Date.UTC(2026, 10, 1 + d, 9));
const SIMDI = G(10);
/** tanıma + üretim doğru, sonra eski koddaki gibi tanıma yoluna sahte doğrular (vade ileri kayar) */
const kart = (id: string, sahte = 0) => {
  let it = review(undefined, { itemId: id, kind: "lexeme", path: "passive", outcome: "correct", session: "s@1", source: "drill" }, G(0));
  it = review(it, { itemId: id, kind: "lexeme", path: "active", outcome: "correct", session: "s@1", source: "drill" }, G(0));
  for (let i = 0; i < sahte; i++) it = review(it, { itemId: id, kind: "lexeme", path: "passive", outcome: "correct", session: `akis@${2 + i}`, source: "drill", ctx: "tekrar" }, G(2 + i));
  return it;
};
const adim = (id: string, tur: string, kart: string) => ({ id, tur, kip: "duy", kartlar: [kart], kaynak: "bahce", sn: 15, neden: "" });
/** eski kodun akış kaydı: ısınmada iki tekrar (A, B), halkada bir tanıtım (C) */
const kayit = (sonuclar: unknown[]) => ({
  surum: 1, durak: 1, adim: 0, geri: {}, biten: ["m1:2:isinma"], sonuclar,
  plan: { gun: 2, tohum: "akis:2", duraklar: [
    { id: "m1:2:isinma", tur: "isinma", adimlar: [adim("i1", "tekrar", "lx:A"), adim("i2", "tekrar", "lx:B")] },
    { id: "m1:02:h1", tur: "halka", adimlar: [adim("h1", "tanit", "lx:C"), adim("h2", "listen_meaning", "lx:C")] }] }
});
const ESKI = kayit([{ adim: "i1", kart: "lx:A", dogru: true }, { adim: "i2", kart: "lx:B", dogru: true }, { adim: "h2", kart: "lx:C", dogru: true }]);

describe("D-1 P0-1 onarımı: sahte 'doğru' tekrar kayıtları", () => {
  it("etkilenen kartlar yalnız planda `tekrar` olan adımların yol'suz doğru sonuçları", () => {
    expect([...sahteTekrarlar(ESKI)]).toEqual([["lx:A", 1], ["lx:B", 1]]);
    // düzeltilmiş kodun sonucu (yol alanı var) ve yanlış sonuç etkilenmez
    expect([...sahteTekrarlar(kayit([{ adim: "i1", kart: "lx:A", dogru: true, yol: "active" }, { adim: "i2", kart: "lx:B", dogru: false, yol: "passive" }]))]).toEqual([]);
  });

  it("bozuk, boş ve eski biçimli kayıt: sessizce boş", () => {
    for (const k of [undefined, null, 3, "x", [], {}, { surum: 2, plan: { duraklar: [] }, sonuclar: [] }, { surum: 1, plan: null, sonuclar: [] },
      { surum: 1, plan: { duraklar: "x" }, sonuclar: [] }, { surum: 1, plan: { duraklar: [null, { adimlar: [null, 5] }] }, sonuclar: [null, { adim: 1 }] }])
      expect(sahteTekrarlar(k).size).toBe(0);
  });

  it("vadeyiCek: yalnız tanıma vadesi (ve aynası) değişir; vadesi zaten gelmiş ya da tanıma yolu olmayan kart değişmez", () => {
    const it0 = kart("lx:A", 3);
    const y = vadeyiCek(it0, SIMDI)!;
    expect(y.passive.fsrs!.due).toBe(SIMDI.toISOString());
    expect(y.passive.due).toBe(SIMDI.toISOString());
    expect({ ...y, passive: { ...y.passive, due: it0.passive.due, fsrs: { ...y.passive.fsrs!, due: it0.passive.fsrs!.due } } }).toEqual(it0);
    expect(vadeyiCek(y, SIMDI)).toBeNull();
    expect(vadeyiCek(undefined, SIMDI)).toBeNull();
    const yalnizUretim = review(undefined, { itemId: "lx:Z", kind: "lexeme", path: "active", outcome: "correct", session: "s@1" }, G(0));
    expect(vadeyiCek(yalnizUretim, SIMDI)).toBeNull();
  });

  it("etkilenen kart tekrar sırasına döner; etkilenmeyen kart, sayaçlar, üretim yolu ve öteki kayıtlar değişmez", async () => {
    const A = kart("lx:A", 4), B = kart("lx:B", 2), C = kart("lx:C", 0);
    expect(Date.parse(A.passive.fsrs!.due)).toBeGreaterThan(SIMDI.getTime());  // sahte doğrularla vade ileri kaymış
    await putItems([A, B, C]);
    await setMeta("akis:2", ESKI); await setMeta("akis:k10", { x: 1 }); await setMeta("xp", { toplam: 50 });
    const r = await tekrarOnarimiUygula(SIMDI);
    expect(r).toMatchObject({ uygulandi: true, sahte: 2 });
    const a = (await getItem("lx:A"))!, c = (await getItem("lx:C"))!;
    expect(a.passive.fsrs!.due).toBe(SIMDI.toISOString());
    expect([a.passive.n, a.passive.ok, a.passive.s, a.passive.fsrs!.stability, a.passive.fsrs!.reps]).toEqual([A.passive.n, A.passive.ok, A.passive.s, A.passive.fsrs!.stability, A.passive.fsrs!.reps]);
    expect(a.active).toEqual(A.active);
    expect(a.u).toBe(A.u);
    expect(c).toEqual(C);
    expect(await getMeta("xp")).toEqual({ toplam: 50 });
    expect(await getMeta("akis:2")).toEqual(ESKI);
    expect(await getMeta(ONARIM_ANAHTARI)).toMatchObject({ kart: r.kart, sahte: 2 });
  });

  it("ikinci çalıştırma hiçbir şey yapmaz (işaret var)", async () => {
    await putItems([kart("lx:A", 4), kart("lx:B", 2)]); await setMeta("akis:2", ESKI);
    expect((await tekrarOnarimiUygula(SIMDI)).uygulandi).toBe(true);
    const once = await db.items.toArray();
    // öğrenci bu arada kartı yeniden çalıştı: işaret varken ikinci çalıştırma vadeye dokunmaz
    await putItems([kart("lx:A", 5)]);
    const sonra0 = await db.items.toArray();
    expect(await tekrarOnarimiUygula(G(30))).toMatchObject({ uygulandi: false, kart: 0 });
    expect(await db.items.toArray()).toEqual(sonra0);
    expect(once.length).toBe(2);
  });

  it("akış kaydı olmayan öğrenci ve bozuk kayıt: kart değişmez, yalnız işaret yazılır, hata yok", async () => {
    const A = kart("lx:A", 4);
    await putItems([A]);
    expect(await tekrarOnarimiUygula(SIMDI)).toEqual({ uygulandi: true, kart: 0, sahte: 0 });
    expect(await getItem("lx:A")).toEqual(A);
    useDb(new DwDB(`onarim-${n++}`));
    await putItems([A]); await setMeta("akis:2", { surum: 1, plan: "bozuk" }); await setMeta("akis:3", null);
    expect(await tekrarOnarimiUygula(SIMDI)).toMatchObject({ uygulandi: true, kart: 0 });
    expect(await getItem("lx:A")).toEqual(A);
  });

  it("veritabanı hatasında fırlatmaz, işaret yazılmaz (sonraki açılışta yeniden denenir)", async () => {
    db.close();
    await expect(tekrarOnarimiUygula(SIMDI)).resolves.toEqual({ uygulandi: false, kart: 0, sahte: 0 });
  });
});
