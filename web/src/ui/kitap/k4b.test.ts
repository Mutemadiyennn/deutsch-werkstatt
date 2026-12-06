/**
 * K-4b: test puanı (kitap puanı × doğru oranı, eşik puan üstünden, A1'de üç alan), döküm kuralı, adım bitişinin ilerleme
 * kaydı, gün oturumunun kaldığı yer ve gün yüzdesi. Sahte paketler bu depo için yazıldı; hiçbir kitaptan değildir.
 */
import { describe, expect, it } from "vitest";
import type { Adim, KitapBolumT, Paket } from "../../core/kitapTur.ts";
import {
  adimBitisi, dogruCevap, degerlendir, dokumAcilabilir, ekranlar, gunKonumAnahtari, ilerle, konumAnahtari, konumUyar, sayfaEtiketi, testPuani, yeniKonum,
  type Hukum, type Konum
} from "../../core/kitapOyna.ts";
import { gunAdimlari, gunYuzde, kaldigiAdim, uniteYuzde } from "../../core/kitap.ts";
import { adimSayfaYolu, kitapAdimKaydet, kitapIlerleme } from "../../services/kitap.ts";
import { konumOku, konumYaz } from "./oturum.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";

const bosluk = (id: string, n: number, puan?: number, alan?: Adim["test_alani"]): Adim => ({
  id, kaynak: "ub", sayfa: 1, evre: "test", kulvar: "dil", sure_sn: 60, yonerge_tr: "Boşlukları doldur.", ...(puan ? { puan } : {}), ...(alan ? { test_alani: alan } : {}),
  govde: { tur: "bosluk", ogeler: Array.from({ length: n }, (_, i) => ({ no: String(i + 1), once: `Satz ${i + 1}:`, kabul: [`wort${i + 1}`] })) }
});
const sec = (id: string, n: number, puan: number, alan?: Adim["test_alani"]): Adim => ({
  id, kaynak: "ub", sayfa: 1, evre: "test", kulvar: "dil", sure_sn: 60, yonerge_tr: "Doğrusunu seç.", puan, ...(alan ? { test_alani: alan } : {}),
  govde: { tur: "sec", ogeler: Array.from({ length: n }, (_, i) => ({ no: String(i + 1), secenekler: ["ja", "nein"], dogru: [0] })) }
});
/** A2 ünite testinin biçimi: üç görev, 5 + 5 + 10 = 20 puan, eşik 15 */
const A2_TEST: Pick<KitapBolumT, "adimlar" | "test"> = { test: { gecme_esigi: 15, toplam: 20 }, adimlar: [bosluk("ub-01-TEST-1", 5, 5), bosluk("ub-01-TEST-2", 5, 5), bosluk("ub-01-TEST-3", 10, 10)] };
/** A1 ders testinin biçimi: kelime 5 + 8, dil bilgisi 3 + 9, iletişim 5 = 30 puan, eşik 17; puansız giriş ve yazma adımı */
const A1_TEST: Pick<KitapBolumT, "adimlar" | "test"> = { test: { gecme_esigi: 17, toplam: 30 }, adimlar: [
  { id: "ek-01-TEST-01", kaynak: "ek", evre: "test", kulvar: "dil", sure_sn: 30, yonerge_tr: "Test başlıyor.", govde: { tur: "bilgi" } },
  bosluk("ub-01-TEST-1", 5, 5, "kelime"), bosluk("ub-01-TEST-2", 8, 8, "kelime"), sec("ub-01-TEST-3", 3, 3, "dilbilgisi"),
  bosluk("ub-01-TEST-4", 9, 9, "dilbilgisi"), bosluk("ub-01-TEST-5", 5, 5, "iletisim"),
  { id: "ek-01-TEST-02", kaynak: "ek", evre: "test", kulvar: "uretim", sure_sn: 120, yonerge_tr: "Kendin yaz.", govde: { tur: "yaz", model_de: "Ich heiße Mia." } }
] };
/** sonuç tablosu: her adımın ilk `dogru[id]` ekranı doğru, kalanı yanlış */
function sonuclar(b: Pick<KitapBolumT, "adimlar">, dogru: Record<string, number>): Konum["sonuc"] {
  const s: Konum["sonuc"] = {};
  for (const e of ekranlar(b)) { const a = b.adimlar[e.adim]!; s[e.anahtar] = a.govde.tur === "bilgi" || a.govde.tur === "yaz" ? null : e.oge < (dogru[a.id] ?? 0); }
  return s;
}
const hepsi = (b: Pick<KitapBolumT, "adimlar">) => Object.fromEntries(b.adimlar.map((a) => [a.id, 99]));

describe("K-4b test puanı: kitabın puanı × doğru oranı, eşik puan üstünden", () => {
  it("A2: hepsi doğru → 20 / 20, geçti; alan yok", () => {
    const t = testPuani(A2_TEST, sonuclar(A2_TEST, hepsi(A2_TEST)))!;
    expect(t).toMatchObject({ puan: 20, toplam: 20, esik: 15, gecti: true, alanlar: [] });
  });
  it("A2: 4/5 + 3/5 + 8/10 → 4 + 3 + 8 = 15 puan; eşikte geçer (oran %75 değil puan sayılır)", () => {
    const t = testPuani(A2_TEST, sonuclar(A2_TEST, { "ub-01-TEST-1": 4, "ub-01-TEST-2": 3, "ub-01-TEST-3": 8 }))!;
    expect(t.puan).toBe(15); expect(t.gecti).toBe(true);
  });
  it("A2: 5/5 + 5/5 + 4/10 → 14 puan, geçemez (ekran oranı %70 olsa da)", () => {
    const t = testPuani(A2_TEST, sonuclar(A2_TEST, { "ub-01-TEST-1": 5, "ub-01-TEST-2": 5, "ub-01-TEST-3": 4 }))!;
    expect(t.puan).toBe(14); expect(t.gecti).toBe(false);
  });
  it("A1: toplam 30, eşik 17; puansız giriş ve yazma adımı sayılmaz; hepsi doğru → üç alan yeşil", () => {
    const t = testPuani(A1_TEST, sonuclar(A1_TEST, hepsi(A1_TEST)))!;
    expect(t).toMatchObject({ puan: 30, toplam: 30, esik: 17, gecti: true });
    expect(t.alanlar.map((a) => [a.alan, a.puan, a.toplam, a.isik])).toEqual([["kelime", 13, 13, "yesil"], ["dilbilgisi", 12, 12, "yesil"], ["iletisim", 5, 5, "yesil"]]);
  });
  it("A1: kelime 13/13, dil bilgisi 7/12 (sarı), iletişim 0/5 (kırmızı) → 20 puan, geçti", () => {
    const t = testPuani(A1_TEST, sonuclar(A1_TEST, { "ub-01-TEST-1": 5, "ub-01-TEST-2": 8, "ub-01-TEST-3": 1, "ub-01-TEST-4": 6, "ub-01-TEST-5": 0 }))!;
    expect(t.puan).toBe(20); expect(t.gecti).toBe(true);
    expect(t.alanlar.map((a) => a.isik)).toEqual(["yesil", "sari", "kirmizi"]);
  });
  it("A1: 16 puan → eşiğin (17) altında, geçemez; kesirli puan iki basamakla", () => {
    const t = testPuani(A1_TEST, sonuclar(A1_TEST, { "ub-01-TEST-1": 5, "ub-01-TEST-2": 8, "ub-01-TEST-3": 3, "ub-01-TEST-4": 0, "ub-01-TEST-5": 0 }))!;
    expect(t.puan).toBe(16); expect(t.gecti).toBe(false);
    expect(t.alanlar.find((a) => a.alan === "dilbilgisi")).toMatchObject({ puan: 3, toplam: 12, isik: "kirmizi" });
    const k = testPuani(A1_TEST, sonuclar(A1_TEST, { "ub-01-TEST-3": 1 }))!;
    expect(k.puan).toBe(1);
  });
  it("bölümde test yoksa null", () => { expect(testPuani({ adimlar: A2_TEST.adimlar }, {})).toBeNull(); });
});

describe("K-4b döküm: kapalı adımda cevaptan sonra, bilgi ve açık adımda baştan", () => {
  const medya = { dokum_de: "A: Hallo! B: Hallo." };
  it("kapalı adım (bosluk, sec): cevaptan önce açılamaz, cevaptan sonra açılır", () => {
    const a = { ...bosluk("kb-01-A-1", 2), medya };
    expect(dokumAcilabilir(a, false)).toBe(false); expect(dokumAcilabilir(a, true)).toBe(true);
    expect(dokumAcilabilir({ ...sec("kb-01-A-2", 1, 1), medya }, false)).toBe(false);
  });
  it("bilgi ve konuşma adımı: baştan açılır; dökümü olmayan adımda hiç", () => {
    expect(dokumAcilabilir({ govde: { tur: "bilgi" }, medya }, false)).toBe(true);
    expect(dokumAcilabilir({ govde: { tur: "konus" }, medya }, false)).toBe(true);
    expect(dokumAcilabilir({ govde: { tur: "bilgi" } }, true)).toBe(false);
  });
});

describe("K-4b A1 sayfa ve etiket", () => {
  it("kırpımın görüntüsü A1'de cilt klasöründen; etikette sayı yok", () => {
    expect(adimSayfaYolu({ seviye: "A1", unite: 1 }, { kaynak: "kb", sayfa: 12 })).toBe("a1/cilt1b/sayfa/p012.webp");
    expect(adimSayfaYolu({ seviye: "A1", unite: 9 }, { kaynak: "ub", sayfa: 7 })).toBe("a1/cilt2/sayfa/p007.webp");
    expect(adimSayfaYolu({ seviye: "A2", unite: 1 }, { kaynak: "ub", sayfa: 7 })).toBe("a2/sayfa/ub/007.webp");
    expect(adimSayfaYolu({ seviye: "ornek", unite: 1 }, { kaynak: "kb", sayfa: 7 })).toBeNull();
    expect(sayfaEtiketi({ kaynak: "kb", sayfa: 12 }, "A1")).toBe("kitapta");
    expect(sayfaEtiketi({ kaynak: "kb", sayfa: 12 }, "A2")).toBe("kitapta: s. 12");
  });
});

/** gün oturumu: gerçek ekran zincirini `dogruCevap` ile oynar, sahte ünitenin 2. günü (bölüm sınırını aşar) */
const P: Paket = structuredClone(ORNEK_UNITE);
const SV = "A2" as const, U = 77;
async function oyna(adimlar: Adim[], anahtar: string, kac: number, k = yeniKonum(1)): Promise<Konum> {
  const d = ekranlar({ adimlar });
  for (let i = 0; i < kac && !k.bitti; i++) {
    const e = d[k.ekran]!; const a = adimlar[e.adim]!;
    const h: Hukum = degerlendir(a, e.oge, dogruCevap(a, e.oge));
    const gecilen = k.ekran;
    k = ilerle(k, d, adimlar, h); await konumYaz(anahtar, k);
    const b = adimBitisi(k, d, adimlar, gecilen);
    if (b) { const { id, ...s } = b; await kitapAdimKaydet(SV, U, id, s); }
  }
  return k;
}
describe("K-4b gün oturumu: bölüm sınırını aşar, yarıda kapanınca kaldığı ekrandan sürer, gün bitince %100", () => {
  it("gün 2 iki bölümden adım taşır; konum gün başına ayrı anahtarda", () => {
    const g = gunAdimlari(P, 2);
    const bolumler = new Set(g.map((a) => P.bolumler.find((b) => b.adimlar.includes(a))!.harf));
    expect(bolumler.size).toBeGreaterThan(1);
    expect(gunKonumAnahtari("A2", 1, 58)).toBe("kitap-oyna:A2:u01:gun58");
    expect(gunKonumAnahtari("A2", 1, 58)).not.toBe(konumAnahtari("A2", 1, "A"));
  });
  it("yarıda kapat, aç: kaldığı ekrandan sürer; gün bitince gunYuzde 100, kaldigiAdim sonraki güne geçer", async () => {
    const g = gunAdimlari(P, 2); const anahtar = gunKonumAnahtari(SV, U, 2); const d = ekranlar({ adimlar: g });
    const yarim = await oyna(g, anahtar, 5);
    // "kapat": yalnız kayıt kalır; "aç": kayıttan
    const geri = konumUyar(await konumOku(anahtar), d.length)!;
    expect(geri.ekran).toBe(5); expect(geri.bitti).toBe(false); expect(geri).toEqual(yarim);
    expect(gunYuzde(P, await kitapIlerleme(SV, U), 2)).toBeLessThan(100);
    const son = await oyna(g, anahtar, 999, geri);
    expect(son.bitti).toBe(true);
    const il = await kitapIlerleme(SV, U);
    expect(gunYuzde(P, il, 2)).toBe(100);
    expect(gunYuzde(P, il, 1)).toBe(0);
    expect(kaldigiAdim(P, il)?.gun).toBe(1);
    expect(uniteYuzde(P, il)).toBeGreaterThan(0);
    // test adımlarının puanı da kayıtta: puan × oran
    for (const a of g.filter((x) => x.puan)) expect(il.adimlar[a.id]?.puan).toBe(a.puan);
  });
});
