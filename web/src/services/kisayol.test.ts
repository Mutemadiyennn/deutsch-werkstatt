/**
 * #345 inceleme (PM kararları): "Bu haftayı biliyorum" kısa yolu — sınavla geçilen gün ayrı durum, gerçek bitiş yazılmaz;
 * yanlış/itirazlı maddenin kartı yakın tekrara; seviye tespiti sınavla geçilen kartları silmez; deneme sayacı gün değişince sıfır.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import type { ContentIndex, Drill } from "@dw/shared";
import { DwDB, useDb, getMeta, setMeta, itemsMap, putItems } from "../data/db.ts";
import { emptyItem } from "../core/learner.ts";
import { haftaOf } from "../core/gun.ts";
import { kisayolGecti } from "../core/seviye.ts";
import { baslangicYaz, gecilenGunler, haftaSinavlaGec, kisayolBekleyenleriUygula, kisayolDenemeGeriAl, kisayolDenemeOku, kisayolDenemeYaz, kisayolKonumOku, kisayolKonumSil, kisayolKonumYaz, kisayolSonucYaz } from "./seviye.ts";
import { gunBitisleri } from "./ilerleme.ts";

let n = 0;
const GUN = 86_400_000;
const index = { m1: Array.from({ length: 14 }, (_, i) => ({ day: i + 1, kartlar: [`lx:Kart${i + 1}`, ...(i === 2 ? ["lx:Termin"] : [])] })), files: {} } as unknown as ContentIndex;
const madde = { id: "h1:3", k: "guided_response", situation_tr: "", prompt_de: "Wann?", accepted: ["Ich habe einen Termin."] } as unknown as Drill;

describe("kısa yol: sınavla geç (#345)", () => {
  beforeEach(() => {
    useDb(new DwDB(`kisayol-${n++}`));
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("ağ yok"); }));
  });

  it("gerçek gün bitişi yazılmaz; günler ayrı 'sınavla' durumunda, gün kilidi için geçilmiş", async () => {
    await setMeta("m1:gun:1", "2026-11-01T00:00:00Z");
    const gunler = await haftaSinavlaGec(1, index, haftaOf);
    expect(gunler).toEqual([2, 3, 4, 5, 6, 7]);
    expect([...(await gunBitisleri())]).toEqual([1]);
    const g = await gecilenGunler(index.m1.map((x) => x.day));
    expect([...g.sinavla].sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(g.atlanan.size).toBe(0);
    for (let d = 1; d <= 7; d++) expect(g.gecilen.has(d)).toBe(true);
    expect(g.gecilen.has(8)).toBe(false);
    // XP / seri yazılmaz
    expect(await getMeta("xp")).toBeUndefined();
  });

  it("gerçekten yapılınca normal tik: sınavla durumu düşer", async () => {
    await haftaSinavlaGec(1, index, haftaOf);
    await setMeta("m1:gun:4", new Date().toISOString());
    const g = await gecilenGunler(index.m1.map((x) => x.day));
    expect(g.sinavla.has(4)).toBe(false);
    expect(g.bitenler.has(4)).toBe(true);
  });

  it("kartlar: kaydı olmayan 'biliniyor' (seyrek), kaydı olan değişmez, yanlış maddenin kartı ertesi gün", async () => {
    const var1 = emptyItem("lx:Kart2"); var1.passive = { s: 3, n: 4, ok: 4, due: "2027-01-01T00:00:00.000Z" };
    await putItems([var1]);
    const once = Date.now();
    await haftaSinavlaGec(1, index, haftaOf, [madde]);
    const m = await itemsMap(["lx:Kart2", "lx:Kart5", "lx:Termin"]);
    expect(m.get("lx:Kart2")).toEqual(var1);
    expect(m.get("lx:Kart5")!.kaynak).toBe("sinavla");
    expect(new Date(m.get("lx:Kart5")!.passive.due!).getTime() - once).toBeGreaterThan(10 * GUN);
    const t = m.get("lx:Termin")!;
    expect(t.passive.n).toBe(0);
    const fark = new Date(t.passive.due!).getTime() - once;
    expect(fark).toBeGreaterThan(0.5 * GUN); expect(fark).toBeLessThan(1.5 * GUN);
  });

  it("sonradan seviye tespiti sınavla geçilen haftanın kartlarını silmez", async () => {
    await haftaSinavlaGec(2, index, haftaOf);
    expect((await itemsMap(["lx:Kart9"])).has("lx:Kart9")).toBe(true);
    await baslangicYaz(1, index);
    expect((await itemsMap(["lx:Kart9"])).get("lx:Kart9")?.kaynak).toBe("sinavla");
  });

  it("deneme sayacı: gün değişince sıfır; kaldığı yer kaydı okunur/silinir", async () => {
    const bugun = new Date(2026, 10, 29, 10), yarin = new Date(2026, 10, 30, 10);
    await kisayolDenemeYaz(1, bugun); await kisayolDenemeYaz(1, bugun);
    expect(await kisayolDenemeOku(1, bugun)).toBe(2);
    expect(await kisayolDenemeOku(1, yarin)).toBe(0);
    await kisayolKonumYaz(1, { q: 3, dogru: 2, yanlis: ["a"], itiraz: [] });
    expect(await kisayolKonumOku(1)).toEqual({ q: 3, dogru: 2, yanlis: ["a"], itiraz: [] });
    await setMeta("kisayol:konum:2", { q: "x" });
    expect(await kisayolKonumOku(2)).toBeNull();
    await kisayolKonumSil(1);
    expect(await kisayolKonumOku(1)).toBeNull();
  });

  it("geçme ölçütü sıkı: itirazlı madde paydadan düşmez (2 doğru + 8 itiraz geçmez)", () => {
    expect(kisayolGecti(2, 10, 0.8)).toBe(false);
    expect(kisayolGecti(8, 10, 0.8)).toBe(true);
    expect(kisayolGecti(7, 10, 0.8)).toBe(false);
    expect(kisayolGecti(0, 0, 0.8)).toBe(false);
  });

  it("T2: geçiş önce yerel kayda yazılır; yarım kalan geçiş bir sonraki açılışta tamamlanır (zayıf madde kartı yakın tekrar)", async () => {
    await kisayolSonucYaz(1, 9, 10, true, [madde.id]);
    expect((await getMeta<{ uygulandi: boolean }>("kisayol:sonuc:1"))!.uygulandi).toBe(false);
    expect((await gecilenGunler(index.m1.map((x) => x.day))).sinavla.size).toBe(0);
    const once = Date.now();
    expect(await kisayolBekleyenleriUygula(index, haftaOf, async () => [madde])).toEqual([1]);
    expect((await gecilenGunler(index.m1.map((x) => x.day))).sinavla.size).toBe(7);
    expect((await getMeta<{ uygulandi: boolean }>("kisayol:sonuc:1"))!.uygulandi).toBe(true);
    expect(new Date((await itemsMap(["lx:Termin"])).get("lx:Termin")!.passive.due!).getTime() - once).toBeLessThan(1.5 * GUN);
    // ikinci açılışta yeniden uygulanmaz; başarısız deneme hiç uygulanmaz
    expect(await kisayolBekleyenleriUygula(index, haftaOf, async () => [])).toEqual([]);
    await kisayolSonucYaz(2, 2, 10, false);
    expect(await kisayolBekleyenleriUygula(index, haftaOf, async () => [])).toEqual([]);
    expect([...(await gecilenGunler(index.m1.map((x) => x.day))).sinavla].some((d) => d > 7)).toBe(false);
  });

  it("T2: sonuç yazılamadıysa hak geri verilir", async () => {
    const t = new Date(2026, 10, 29, 10);
    await kisayolDenemeYaz(1, t); await kisayolDenemeYaz(1, t);
    await kisayolDenemeGeriAl(1, t);
    expect(await kisayolDenemeOku(1, t)).toBe(1);
    await kisayolDenemeGeriAl(3, t);
    expect(await kisayolDenemeOku(3, t)).toBe(0);
  });
});
