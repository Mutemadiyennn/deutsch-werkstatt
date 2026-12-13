/**
 * K-43: A1 ve A2 paketlerinde aynı kimlikli adımlar var. Her kayıt türü için: aynı kimlikli A1 ve A2 adımı birbirinin kaydını etkilemez.
 * Değişen türlerde (hata işareti, hafıza oyunu en iyisi, yönerge gün kaydı) geçiş ve yedek testleri.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { DwDB, getMeta, setMeta, useDb } from "../data/db.ts";
import { adimHataBildir, adimHataIsaretli, hataBildir, hataSayisiOku, yedekDisaAktar, yedekGeriYukle } from "./kitapYol.ts";
import { kimlikGocu } from "./kimlikGoc.ts";
import { hataAnahtari, hataAnahtariSv, oyunEniyiAnahtari, seviyeliAdim } from "../core/kitapHata.ts";
import { yedekOku } from "../core/kitapYol.ts";
import { kitapAdimKaydet, kitapIlerleme } from "./kitap.ts";
import { gunKonumAnahtari, konumAnahtari, yaziAnahtari, yeniKonum } from "../core/kitapOyna.ts";
import { konumOku, konumYaz, yaziKaydet, yaziOku } from "../ui/kitap/oturum.ts";
import { dersBitti, dersHatasi, hatalarOku, merdivenOku } from "./tekrar.ts";
import { merdivenId } from "../core/merdiven.ts";
import { karisikAnahtari } from "../ui/kitap/tekrar/karisik.ts";
import { yildizYaz } from "../core/koyKitap.ts";
import { sesHedefi } from "../ui/kitap/prova/sesGunlugu.ts";
import { yonergeBellekSifirla, yonergeGunuOku, yonergeOlay } from "./yonergeDili.ts";

// düğüm ortamında localStorage yok: anahtar listesi de olan bellek deposu (geçiş anahtarları tarar)
const ls = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, String(v)), removeItem: (k: string) => void ls.delete(k),
  clear: () => ls.clear(), key: (i: number) => [...ls.keys()][i] ?? null, get length() { return ls.size; },
};

const ID = "kb-02-C-1d";
const simdi = new Date("2026-03-01T10:00:00Z");
let n = 0;
beforeEach(() => { useDb(new DwDB(`k43-${n++}`)); ls.clear(); yonergeBellekSifirla(); });
/** cihazın paket önbelleği (raf `meta` deposu) */
const paketSakla = (sv: "A1" | "A2", unite: number, ...idler: string[]) =>
  setMeta(`raf:depo:https://raf.example/${sv.toLowerCase()}/u${String(unite).padStart(2, "0")}/paket.json`, { ham: { seviye: sv, unite, bolumler: [{ adimlar: idler.map((id) => ({ id })) }] }, at: 1 });

describe("K-43: her kayıt türünde A1 ve A2 ayrı", () => {
  it("ünite ilerlemesi (`kitap:<seviye>:uNN`)", async () => {
    await kitapAdimKaydet("A1", 2, ID, { dogru: 3, toplam: 3, puan: 30 } as never, 1);
    expect((await kitapIlerleme("A1", 2)).adimlar[ID]).toBeTruthy();
    expect((await kitapIlerleme("A2", 2)).adimlar[ID]).toBeUndefined();
  });
  it("kaldığı yer (bölüm ve gün) ve yazı kartı", async () => {
    expect(konumAnahtari("A1", 2, "C")).not.toBe(konumAnahtari("A2", 2, "C"));
    expect(gunKonumAnahtari("A1", 2, 1)).not.toBe(gunKonumAnahtari("A2", 2, 1));
    await konumYaz(konumAnahtari("A1", 2, "C"), { ...yeniKonum(), ekran: 4, puan: 40 });
    expect(await konumOku(konumAnahtari("A2", 2, "C"))).toBeUndefined();
    await yaziKaydet(yaziAnahtari("A1", 2, ID), "Ich wohne in Köln.");
    expect(await yaziOku(yaziAnahtari("A2", 2, ID))).toBeUndefined();
    expect(await yaziOku(yaziAnahtari("A1", 2, ID))).toBe("Ich wohne in Köln.");
  });
  it("hata işareti: A1'de işaretlenen adım A2'de işaretsiz; sayaç ikisini ayrı sayar", async () => {
    await adimHataBildir("A1", ID, "ses yok", simdi);
    expect(await adimHataIsaretli("A1", ID)).toBe(true);
    expect(await adimHataIsaretli("A2", ID)).toBe(false);
    await adimHataBildir("A2", ID, "", simdi);
    expect(await hataSayisiOku()).toBe(2);
    expect((await getMeta<{ seviye?: string }>(hataAnahtariSv("A2", ID)))?.seviye).toBe("A2");
  });
  it("merdiven ve Hatalarım (kimlikte seviye ve ünite)", async () => {
    await dersBitti("a1", 2, ["Wohnung"], [], simdi); await dersBitti("a2", 2, ["Wohnung"], [], simdi);
    const m = await merdivenOku();
    expect(m[merdivenId("a1", 2, "Wohnung")]).toBeTruthy(); expect(m[merdivenId("a2", 2, "Wohnung")]).toBeTruthy();
    await dersHatasi({ id: `a1:u02:${ID}#0`, adim: ID, cevap: "wohne" }, simdi);
    await dersHatasi({ id: `a2:u02:${ID}#0`, adim: ID, cevap: "wohnst" }, simdi);
    const h = await hatalarOku();
    expect(h[`a1:u02:${ID}#0`]?.cevap).toBe("wohne"); expect(h[`a2:u02:${ID}#0`]?.cevap).toBe("wohnst");
  });
  it("ünite sonu karışık tekrar, köy yıldızı, ses günlüğü", () => {
    expect(karisikAnahtari("a1", 2)).not.toBe(karisikAnahtari("a2", 2));
    const y = yildizYaz(yildizYaz({}, "a1-u02-k1", 2, simdi), "a2-u02-k1", 3, simdi);
    expect(y["a1-u02-k1"]?.yildiz).toBe(2); expect(y["a2-u02-k1"]?.yildiz).toBe(3);
    expect(sesHedefi("A1", 2, 0)).not.toBe(sesHedefi("A2", 2, 0));
  });
  it("yönerge gün kaydı: aynı kimlik iki seviyede iki yönerge sayılır", async () => {
    await yonergeOlay("gorulen", seviyeliAdim("A1", ID), simdi); await yonergeOlay("gorulen", seviyeliAdim("A2", ID), simdi);
    await yonergeOlay("bakilan", seviyeliAdim("A2", ID), simdi);
    const g = await yonergeGunuOku(simdi);
    expect(g.gorulen).toHaveLength(2); expect(g.bakilan).toEqual([`A2:${ID}`]);
  });
  it("hafıza oyunu en iyisi: anahtar seviyeli", () => {
    expect(oyunEniyiAnahtari("A1", ID)).not.toBe(oyunEniyiAnahtari("A2", ID));
  });
});

describe("K-43 geçiş", () => {
  it("eski hata işareti: yalnız A2'de olan kimlik A2'ye, iki seviyede olan A1'e taşınır; eski anahtar silinir", async () => {
    const yalnizA2 = "kb-02-D-4";
    await hataBildir(ID, "ikisinde de", simdi); await hataBildir(yalnizA2, "yalnız A2", simdi);
    await paketSakla("A1", 2, ID); await paketSakla("A2", 2, ID, yalnizA2);
    expect(await kimlikGocu()).toEqual({ tasinan: 2, bekleyen: 0 });
    expect(await getMeta(hataAnahtari(ID))).toBeUndefined();
    expect(await adimHataIsaretli("A1", ID)).toBe(true); expect(await adimHataIsaretli("A2", ID)).toBe(false);
    expect(await adimHataIsaretli("A2", yalnizA2)).toBe(true); expect(await adimHataIsaretli("A1", yalnizA2)).toBe(false);
    expect((await getMeta<{ not: string }>(hataAnahtariSv("A2", yalnizA2)))?.not).toBe("yalnız A2");
    expect(await hataSayisiOku()).toBe(2);
  });
  it("paket önbellekte yokken eski kayıt yerinde kalır ve A1'de okunur; A1'de yeniden işaretlenince tek kayıt", async () => {
    await hataBildir(ID, "eski", simdi);
    expect(await kimlikGocu()).toEqual({ tasinan: 0, bekleyen: 1 });
    expect(await adimHataIsaretli("A1", ID)).toBe(true); expect(await adimHataIsaretli("A2", ID)).toBe(false);
    await adimHataBildir("A1", ID, "yeni", simdi);
    expect(await hataSayisiOku()).toBe(1);
  });
  it("hafıza oyunu: eski en iyi yalnız A2'de olan kimlikte A2'ye taşınır (iki kayıt varsa küçük olan)", async () => {
    ls.set(oyunEniyiAnahtari(null, ID), "9"); ls.set(oyunEniyiAnahtari("A2", ID), "7");
    await paketSakla("A1", 2, "kb-02-A-1"); await paketSakla("A2", 2, ID);
    expect(await kimlikGocu()).toEqual({ tasinan: 1, bekleyen: 0 });
    expect(ls.get(oyunEniyiAnahtari("A2", ID))).toBe("7"); expect(ls.has(oyunEniyiAnahtari(null, ID))).toBe(false);
    expect(ls.has(oyunEniyiAnahtari("A1", ID))).toBe(false);
  });
});

describe("K-43 yedek", () => {
  it("seviyeli ve eski hata anahtarı yedeğe girer; temiz cihaza geri yüklenince eski kayıt taşınır, seviyeli kayıt yerinde", async () => {
    await adimHataBildir("A2", ID, "A2 işareti", simdi);
    await hataBildir("kb-02-A-1", "eski", simdi);
    const { metin } = await yedekDisaAktar();
    const r = yedekOku(metin);
    if (!("yedek" in r)) throw new Error("yedek okunamadı");
    expect(Object.keys(r.yedek.anahtarlar).filter((k) => k.startsWith("kitap-hata:")).sort()).toEqual([hataAnahtariSv("A2", ID), hataAnahtari("kb-02-A-1")].sort());
    useDb(new DwDB(`k43-${n++}`));
    await yedekGeriYukle(r.yedek);
    await paketSakla("A1", 2, "kb-02-A-1", ID); await paketSakla("A2", 2, ID);
    expect(await hataSayisiOku()).toBe(2);
    expect(await adimHataIsaretli("A1", "kb-02-A-1")).toBe(true);
    expect(await adimHataIsaretli("A2", ID)).toBe(true); expect(await adimHataIsaretli("A1", ID)).toBe(false);
  });
});
