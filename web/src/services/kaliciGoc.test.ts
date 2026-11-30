/** #352 inceleme takip notu (7267606202), PM-201 PR'ında: yanlış `durable` işaretlerinin sürümlü, tek seferlik göçü — eski (#352 öncesi) kayıtla */
import { describe, it, expect, beforeEach } from "vitest";
import type { LearnerItem } from "@dw/shared";
import { DwDB, useDb, putItems, getItem, getMeta, setMeta } from "../data/db.ts";
import { KALICI_GOC_ANAHTARI, KALICI_GOC_SURUM, kaliciDuzelt, kaliciKanitliKart as kaliciKanitli } from "../core/kaliciGoc.ts";
import { review, kaliciKanitli as kural } from "../core/srs.ts";
import { kaliciGocUygula } from "./kaliciGoc.ts";

let n = 0;
beforeEach(() => useDb(new DwDB(`kalici-goc-${n++}`)));

const G = (d: number, h = 9) => new Date(Date.UTC(2026, 10, 1 + d, h));
/** #352'den önce cihaza yazılmış kart: eski akış girdisi `akis@3` + bir Bahçe oturumu; eski kod 1970'i sayıp `durable: true` yazmıştı */
const eski = (id: string): LearnerItem => {
  let it = review(undefined, { itemId: id, kind: "lexeme", path: "passive", outcome: "correct", session: "akis@3" }, G(0));
  it = review(it, { itemId: id, kind: "lexeme", path: "active", outcome: "correct", session: "akis@3" }, G(0));
  it = review(it, { itemId: id, kind: "lexeme", path: "active", outcome: "correct", session: `garden@${G(1).getTime()}` }, G(1));
  return { ...it, durable: true, inBank: false };   // eski kodun yazdığı hâl
};
/** gerçekten kalıcı kart: iki gerçek oturum, aralarında bir gün */
const gercek = (id: string): LearnerItem => {
  let it = review(undefined, { itemId: id, kind: "lexeme", path: "active", outcome: "correct", session: `akis:1@${G(0).getTime()}` }, G(0));
  it = review(it, { itemId: id, kind: "lexeme", path: "active", outcome: "correct", session: `akis:2@${G(1).getTime()}` }, G(1));
  return it;
};

describe("#352 takip (PM-201 PR'ında): yanlış durable göçü", () => {
  it("kural srs.review ile aynı: yalnız gerçek ms damgalı iki oturum ≥ 3 sa", () => {
    expect(kaliciKanitli(eski("lx:a"))).toBe(false);
    expect(gercek("lx:b").durable).toBe(true);
    expect(kaliciKanitli(gercek("lx:b"))).toBe(true);
    // aynı gün 1 saat arayla iki gerçek oturum yetmez
    let it = review(undefined, { itemId: "lx:c", path: "active", outcome: "correct", session: `s@${G(0).getTime()}` }, G(0));
    it = review(it, { itemId: "lx:c", path: "active", outcome: "correct", session: `s@${G(0, 10).getTime()}` }, G(0, 10));
    expect(kaliciKanitli({ ...it, durable: true })).toBe(false);
    // #353 P2-2: kural tek yerde; göç srs'in fonksiyonunu kullanır, review de aynı fonksiyonla işaretler
    for (const k of [eski("lx:a"), gercek("lx:b"), it]) expect(kaliciKanitli(k)).toBe(kural(k.active.sessions));
    expect(kural("x")).toBe(false); expect(kural([null, 5])).toBe(false);
  });

  it("kaliciDuzelt: yalnız durable + kanıtsız kart değişir; değişen yalnız durable ve inBank; bankaya yalnız yanlışı olan kart döner (#353 P2-1)", () => {
    const e = eski("lx:a");
    expect(e.gaps).toEqual([]);
    // hiç yanlışı olmayan kart bankaya girmez (srs.review inBank'ı yalnız yanlışta açar)
    expect(kaliciDuzelt(e)).toEqual({ ...e, durable: false, inBank: false });
    // yanlışı olan kart bankaya döner; zaten bankadaki kart bankada kalır
    const yanlisli = review(e, { itemId: "lx:a", kind: "lexeme", path: "passive", outcome: "wrong", session: `garden@${G(2).getTime()}` }, G(2));
    const y = kaliciDuzelt({ ...yanlisli, durable: true, inBank: false })!;
    expect(y).toEqual({ ...yanlisli, durable: false, inBank: true });
    expect(kaliciDuzelt({ ...e, inBank: true })).toEqual({ ...e, durable: false, inBank: true });
    expect(kaliciDuzelt(gercek("lx:b"))).toBeNull();
    expect(kaliciDuzelt({ ...e, durable: false })).toBeNull();
    for (const b of [undefined, null, 3, "x", {}, { durable: true }, { durable: true, active: { sessions: "x" } }, { durable: true, active: { sessions: [null, 5] } }]) {
      const r = kaliciDuzelt(b);
      if (r) expect(r.durable).toBe(false);   // bozuk ama işaretli kayıt: kanıt yok → işaret kalkar, istisna yok
    }
  });

  it("eski kayıtla: yanlış işaret kalkar (yanlışı yoksa bankaya girmez); gerçek kalıcı kart, puan, seri ve tamamlanan duraklar değişmez; bir kez çalışır", async () => {
    const A = eski("lx:A"), B = gercek("lx:B"), C = { ...eski("lx:C"), durable: false, inBank: false };
    await putItems([A, B, C]);
    const xp = { toplam: 120, gunler: { "2026-11-02": 40 } }, seri = { n: 3, son: "2026-11-03" };
    const akis = { surum: 1, durak: 4, adim: 0, biten: ["m1:3:isinma", "m1:03:h1", "m1:03:h2", "m1:03:h3"], geri: {}, sonuclar: [{ adim: "x", kart: "lx:A", dogru: true }], plan: { gun: 3, duraklar: [] } };
    await setMeta("xp", xp); await setMeta("seri", seri); await setMeta("akis:3", akis); await setMeta("ilerleme:m1:gun:2", { bitti: true });
    const r = await kaliciGocUygula(G(10));
    expect(r).toEqual({ uygulandi: true, kart: 1 });
    expect(await getItem("lx:A")).toEqual({ ...A, durable: false, inBank: false });
    expect(await getItem("lx:B")).toEqual(B);
    expect(await getItem("lx:C")).toEqual(C);
    expect(await getMeta("xp")).toEqual(xp);
    expect(await getMeta("seri")).toEqual(seri);
    expect(await getMeta("akis:3")).toEqual(akis);
    expect(await getMeta("ilerleme:m1:gun:2")).toEqual({ bitti: true });
    expect(await getMeta(KALICI_GOC_ANAHTARI)).toEqual({ surum: KALICI_GOC_SURUM, at: G(10).toISOString(), kart: 1 });
    // ikinci açılış: hiçbir şey yapmaz (sonradan elle yanlış işaretlenmiş kart bile dokunulmaz: göç bir kez)
    await putItems([{ ...A, durable: true, inBank: false }]);
    expect(await kaliciGocUygula(G(11))).toEqual({ uygulandi: false, kart: 0 });
    expect((await getItem("lx:A"))!.durable).toBe(true);
  });

  it("sürümlü: eski sürüm işareti göçü yeniden çalıştırır; daha yeni sürüm dokunmaz; kartsız cihazda yalnız işaret", async () => {
    await putItems([eski("lx:A")]);
    await setMeta(KALICI_GOC_ANAHTARI, { surum: 0 });
    expect(await kaliciGocUygula(G(10))).toEqual({ uygulandi: true, kart: 1 });
    useDb(new DwDB(`kalici-goc-${n++}`));
    await putItems([eski("lx:A")]);
    await setMeta(KALICI_GOC_ANAHTARI, { surum: KALICI_GOC_SURUM + 1 });
    expect(await kaliciGocUygula(G(10))).toEqual({ uygulandi: false, kart: 0 });
    expect((await getItem("lx:A"))!.durable).toBe(true);
    useDb(new DwDB(`kalici-goc-${n++}`));
    expect(await kaliciGocUygula(G(10))).toEqual({ uygulandi: true, kart: 0 });
  });
});
