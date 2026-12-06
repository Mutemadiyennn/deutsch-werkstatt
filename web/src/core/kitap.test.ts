import { describe, expect, it } from "vitest";
import { KITAP_ORNEK } from "../../../packages/shared/src/kitapOrnek.ts";
import { adimBolumu, adimKaydet, bolumYuzde, bosIlerleme, gunAdimlari, gunDagilimi, gunYuzde, kaldigiAdim, kulvarOzet, testSonucu, uniteYuzde, type KitapIlerleme } from "./kitap.ts";
import type { kitap } from "@dw/shared";

const P = KITAP_ORNEK;
const T0 = 1_800_000_000_000;
const bitir = (ids: string[], il = bosIlerleme()): KitapIlerleme => ids.reduce((x, id, i) => adimKaydet(x, id, { tamam: true }, T0 + i), il);

describe("kitap dersi saf mantığı (K-3): kayıt", () => {
  it("ilk sonuç kaydı: deneme 1, ilk ve son zaman, son adım", () => {
    const il = adimKaydet(bosIlerleme(), "kb-01-A-2", { tamam: true, oran: 0.5, sure_sn: 40 }, T0);
    expect(il.adimlar["kb-01-A-2"]).toEqual({ tamam: true, oran: 0.5, deneme: 1, sure_sn: 40, ilk: T0, son: T0 });
    expect(il.son_adim).toBe("kb-01-A-2");
  });
  it("tekrar: tamam geri gitmez, en iyi oran ve puan kalır, süre toplanır", () => {
    let il = adimKaydet(bosIlerleme(), "x", { tamam: true, oran: 0.8, puan: 3, sure_sn: 30 }, T0);
    il = adimKaydet(il, "x", { tamam: false, oran: 0.4, puan: 1, sure_sn: 20 }, T0 + 5);
    expect(il.adimlar.x).toMatchObject({ tamam: true, oran: 0.8, puan: 3, deneme: 2, sure_sn: 50, ilk: T0, son: T0 + 5 });
  });
  it("kayıt eski nesneyi değiştirmez; oran 0..1'e kırpılır", () => {
    const a = bosIlerleme();
    const b = adimKaydet(a, "x", { tamam: false, oran: 1.7 }, T0);
    expect(a.adimlar).toEqual({}); expect(b.adimlar.x!.oran).toBe(1);
  });
});

describe("kitap dersi saf mantığı (K-3): yüzde", () => {
  it("boş ilerleme: bölüm ve ünite %0", () => {
    expect(bolumYuzde(P, bosIlerleme(), "A")).toBe(0); expect(uniteYuzde(P, bosIlerleme())).toBe(0);
  });
  it("bölüm yüzdesi tamamlanan adım payıdır (A: 7 adımın 2'si → %29)", () => {
    expect(bolumYuzde(P, bitir(["kb-01-A-1a", "kb-01-A-1b"]), "A")).toBe(29);
  });
  it("tamamlanmamış deneme yüzdeye girmez; başka bölümün adımı bu bölümü etkilemez", () => {
    const il = adimKaydet(bitir(["kb-01-B-1"]), "kb-01-A-2", { tamam: false }, T0);
    expect(bolumYuzde(P, il, "A")).toBe(0); expect(bolumYuzde(P, il, "B")).toBe(25);
  });
  it("ünite yüzdesi bütün adımlardan (11'in 11'i → %100); olmayan bölüm %0", () => {
    const hepsi = P.bolumler.flatMap((b) => b.adimlar.map((a) => a.id));
    expect(uniteYuzde(P, bitir(hepsi))).toBe(100); expect(bolumYuzde(P, bitir(hepsi), "TEST")).toBe(0);
    expect(uniteYuzde(P, bitir(hepsi.slice(0, 3)))).toBe(27);
  });
  it("gün yüzdesi: 1. gün iki adımın biri → %50", () => {
    expect(gunYuzde(P, bitir(["kb-01-A-1a"]), 1)).toBe(50);
  });
  it("TEST bölümü puanı eşikle karşılaştırılır; TEST yoksa null", () => {
    expect(testSonucu(P, bosIlerleme())).toBeNull();
    const t: kitap.Paket = structuredClone(P);
    t.bolumler[1] = { ...t.bolumler[1]!, harf: "TEST", test: { gecme_esigi: 5, toplam: 8 } };
    const il = adimKaydet(adimKaydet(bosIlerleme(), "kb-01-B-1", { tamam: true, puan: 3 }, T0), "ub-01-2.1", { tamam: true, puan: 2 }, T0);
    expect(testSonucu(t, il)).toEqual({ puan: 5, toplam: 8, gecti: true });
  });
});

describe("kitap dersi saf mantığı (K-3): kaldığı adım", () => {
  it("hiç başlanmamış: 1. günün ilk adımı", () => {
    expect(kaldigiAdim(P, bosIlerleme())).toMatchObject({ gun: 1, sira: 0, adim: { id: "kb-01-A-1a" } });
  });
  it("1. gün bitti: 2. günün ilk adımı", () => {
    expect(kaldigiAdim(P, bitir(["kb-01-A-1a", "kb-01-A-1b"]))).toMatchObject({ gun: 2, sira: 0, adim: { id: "kb-01-A-2" } });
  });
  it("atlanan adım geri gelir: sonraki günler bitmiş olsa da ilk eksik adım", () => {
    const hepsi = P.gunler.flatMap((g) => g.adimlar).filter((id) => id !== "kb-01-A-3");
    expect(kaldigiAdim(P, bitir(hepsi))).toMatchObject({ gun: 2, sira: 1, adim: { id: "kb-01-A-3" } });
  });
  it("hepsi bitmiş: null", () => {
    expect(kaldigiAdim(P, bitir(P.gunler.flatMap((g) => g.adimlar)))).toBeNull();
  });
  it("adımın bölümü bulunur", () => {
    expect(adimBolumu(P, "ek-01-B-01")).toBe("B"); expect(adimBolumu(P, "yok")).toBeNull();
  });
});

describe("kitap dersi saf mantığı (K-3): kulvar ve gün dağılımı", () => {
  it("ünitenin kulvar saniyeleri ve payları (toplam 1920 sn)", () => {
    const k = kulvarOzet(P);
    expect(k.sure).toEqual({ girdi: 540, uretim: 720, dil: 390, akicilik: 270 });
    expect(k.pay.girdi + k.pay.uretim + k.pay.dil + k.pay.akicilik).toBeCloseTo(1);
    expect(k.pay.uretim).toBeCloseTo(0.375);
  });
  it("tek günün kulvar payı: 5. gün girdi 240 + akıcılık 150", () => {
    const k = kulvarOzet(P, 5);
    expect(k.sure).toEqual({ girdi: 240, uretim: 0, dil: 0, akicilik: 150 });
    expect(k.pay.girdi).toBeCloseTo(240 / 390);
  });
  it("gün → adımlar günde yazılan sırayla; olmayan gün boş", () => {
    expect(gunAdimlari(P, 3).map((a) => a.id)).toEqual(["ub-01-1.1", "ek-01-A-01"]);
    expect(gunAdimlari(P, 9)).toEqual([]);
  });
  it("gün dağılımı: 7 gün, adım sayıları ve süreler; toplam süre ünitenin süresi", () => {
    const d = gunDagilimi(P);
    expect(d.map((g) => g.adim)).toEqual([2, 2, 2, 1, 2, 1, 1]);
    expect(d.map((g) => g.sure_sn)).toEqual([300, 270, 240, 240, 390, 300, 180]);
    expect(d.reduce((t, g) => t + g.sure_sn, 0)).toBe(1920);
    expect(d[3]!.kulvar.uretim).toBe(240);
  });
  it("gün dağılımı gün numarasına göre sıralanır (paketteki sıra karışık olsa da)", () => {
    const t: kitap.Paket = structuredClone(P); t.gunler.reverse();
    expect(gunDagilimi(t).map((g) => g.gun)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(kaldigiAdim(t, bosIlerleme())!.gun).toBe(1);
  });
});
