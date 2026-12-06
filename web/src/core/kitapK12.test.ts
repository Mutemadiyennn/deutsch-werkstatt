import { describe, expect, it } from "vitest";
import { etiketSatiriMi, ucAdayMi } from "./kitapYonerge.ts";
import { kitapYuzdesi, uniteAnahtari, uniteSonuOzeti } from "./kitapYol.ts";
import { ORNEK_UNITE } from "../ui/kitap/ornekUnite.ts";
import { bosIlerleme, type KitapIlerleme } from "./kitap.ts";

describe("K-12 md. 2: etiket ve başlık satırı üç cümle adayı olmaz", () => {
  it("harf ya da sayı + tire/iki nokta ile başlayan satır etikettir", () => {
    for (const s of ["A – Im Café und im Restaurant", "B - Wohnen", "C: Familie", "1) Termine", "D — Ich wohne in Köln."]) {
      expect(etiketSatiriMi(s), s).toBe(true);
      expect(ucAdayMi(s), s).toBe(false);
    }
  });
  it("fiilsiz başlık (noktalamasız, küçük harfli yalnız işlev sözcüğü) aday değildir", () => {
    for (const s of ["Im Café", "Familie und Freunde", "Wohnen in der Stadt", "Arbeit Freizeit Urlaub"]) expect(ucAdayMi(s), s).toBe(false);
  });
  it("cümleler, selamlamalar ve hitaplar aday kalır", () => {
    for (const s of ["Ich wohne in Köln.", "Guten Morgen", "Frau Weber", "Danke schön", "Wie geht's?", "Im Café trinke ich Tee.", "Was möchten Sie trinken?", "Ich bin a. b."])
      expect(ucAdayMi(s), s).toBe(true);
  });
});

describe("K-12 md. 1: ünite sonu özeti", () => {
  const p = ORNEK_UNITE;
  const adimlar = p.bolumler.flatMap((b) => b.adimlar);
  it("boş ilerlemede sayılar sıfır, hedefler paketten", () => {
    const o = uniteSonuOzeti(p, bosIlerleme());
    expect(o.ilkDogru).toBe(0); expect(o.cumle).toBe(0);
    expect(o.kelime).toBe(p.kelimeler.length); expect(o.hedefler).toEqual(p.hedefler_tr);
  });
  it("ilk denemede tam doğru yüzdesi ve kurulan cümle", () => {
    const il: KitapIlerleme = { surum: 1, adimlar: {} };
    adimlar.forEach((a, i) => { il.adimlar[a.id] = { tamam: true, oran: i % 2 ? 1 : 0.5, deneme: 1, sure_sn: 10, ilk: 0, son: 0, puan: 1 }; });
    const o = uniteSonuOzeti(p, il);
    expect(o.ilkDogru).toBe(Math.round((100 * Math.floor(adimlar.length / 2)) / adimlar.length));
    const beklenen = adimlar.filter((a) => ["yaz", "konus", "partner", "dikte", "tekrarla", "sirala"].includes(a.govde.tur)).length;
    expect(o.cumle).toBe(beklenen);
  });
  it("ikinci denemede doğru, ilk denemede doğru sayılmaz", () => {
    const il: KitapIlerleme = { surum: 1, adimlar: {} };
    for (const a of adimlar) il.adimlar[a.id] = { tamam: true, oran: 1, deneme: 2, sure_sn: 10, ilk: 0, son: 0 };
    expect(uniteSonuOzeti(p, il).ilkDogru).toBe(0);
  });
});

describe("K-12 md. 1 ve 3: kitabın yüzdesi", () => {
  it("bütün hat eşit ağırlıkla; eksik ünite 0", () => {
    expect(kitapYuzdesi("A1", new Map())).toBe(0);
    expect(kitapYuzdesi("A1", new Map([[uniteAnahtari("A1", 1), 100], [uniteAnahtari("A1", 2), 40]]))).toBe(Math.round(140 / 14));
    expect(kitapYuzdesi("A2", new Map(Array.from({ length: 20 }, (_, i) => [uniteAnahtari("A2", i + 1), 100] as [string, number])))).toBe(100);
    expect(kitapYuzdesi("A2", new Map([[uniteAnahtari("A2", 1), 250]]))).toBe(5);
  });
});

describe("K-12 md. 4–5: uzun gün, bugünün dakikası, yolda dinle", () => {
  it("45 dakikayı aşan gün uzundur", async () => {
    const { uzunGunMu } = await import("./kitapYol.ts");
    expect(uzunGunMu(45)).toBe(false); expect(uzunGunMu(46)).toBe(true); expect(uzunGunMu(0)).toBe(false);
  });
  it("bugünün dakikası yalnız bugün kaydı olan adımlardan; boş ve null ilerleme 0", async () => {
    const { bugunDakika } = await import("./kitapYol.ts");
    const k = (son: number, sure_sn: number) => ({ tamam: true, deneme: 1, sure_sn, ilk: son, son });
    const il: KitapIlerleme = { surum: 1, adimlar: { a: k(1000, 600), b: k(500, 900), c: k(2000, 300) } };
    expect(bugunDakika([il, null, undefined], 1000)).toBe(15);
    expect(bugunDakika([], 0)).toBe(0);
  });
  it("yolda dinle: yalnız biten günlerin sesleri, sıralı ve tekrarsız; biten gün yoksa boş", async () => {
    const { bitenGunSesleri } = await import("./kitapYol.ts");
    const { gunAdimlari } = await import("./kitap.ts");
    const P = ORNEK_UNITE;
    expect(bitenGunSesleri(P, bosIlerleme())).toEqual([]);
    const g1 = [...P.gunler].sort((a, b) => a.gun - b.gun)[0]!.gun;
    const il: KitapIlerleme = { surum: 1, adimlar: Object.fromEntries(gunAdimlari(P, g1).map((a) => [a.id, { tamam: true, deneme: 1, sure_sn: 10, ilk: 1, son: 1 }])) };
    const beklenen = [...new Set(gunAdimlari(P, g1).map((a) => a.medya?.ses).filter((x): x is string => !!x))];
    expect(bitenGunSesleri(P, il)).toEqual(beklenen);
  });
});

describe("K-12 md. 5: Bugün'ün hafta şeridi", () => {
  it("son yedi gün, son öğe bugün; çalışılan ve dondurulan gün dolu", async () => {
    const { haftaSeridi } = await import("./kitapYol.ts");
    const s = haftaSeridi({ "2026-03-10": 20, "2026-03-08": 0, "2026-03-05": 4 }, ["2026-03-07"], new Date(2026, 2, 10, 9));
    expect(s.map((x) => x.tarih)).toEqual(["2026-03-04", "2026-03-05", "2026-03-06", "2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10"]);
    expect(s.map((x) => x.dolu)).toEqual([false, true, false, true, false, false, true]);
    expect(s[6]!.bugun).toBe(true); expect(s[6]!.harf).toBe("Sa");
    expect(s.filter((x) => x.bugun)).toHaveLength(1);
  });
});

describe("K-12: yüzdenin iyelik eki okunuşa göre", () => {
  it("birler, onlar, yüz ve sıfır", async () => {
    const { yuzdeEki } = await import("./kitapYol.ts");
    const b: Record<number, string> = { 0: "%0'ı", 1: "%1'i", 2: "%2'si", 3: "%3'ü", 4: "%4'ü", 5: "%5'i", 6: "%6'sı", 7: "%7'si", 8: "%8'i", 9: "%9'u",
      10: "%10'u", 20: "%20'si", 30: "%30'u", 40: "%40'ı", 50: "%50'si", 60: "%60'ı", 70: "%70'i", 80: "%80'i", 90: "%90'ı", 100: "%100'ü", 36: "%36'sı", 55: "%55'i", 99: "%99'u" };
    for (const [n, e] of Object.entries(b)) expect(yuzdeEki(Number(n))).toBe(e);
  });
});

describe("K-12 md. 3–4: kapak kırpımı kutuyu örter, kırpımı kesmez", () => {
  it("geniş kutu: en dolar, kırpım dikeyde ortalanır", async () => {
    const { kapakKirp } = await import("./kitapYol.ts");
    const k = kapakKirp([0.1, 0.1, 0.8, 0.3], 400, 200, 1.4);   // kırpım 0.8 × 0.42 (oran 1.9), kutu 2.0
    expect(k.boyut).toBe(500);                                   // 400 / 0.8
    expect(k.x).toBe(-50);                                       // 0.1 × 500
    // görünen boy 200/500 = 0.4; kırpım boyu 0.42 → üst = 0.14 + 0.01 = 0.15 → -75
    expect(k.y).toBe(-75);
  });
  it("dar kutu: boy dolar, kırpım yatayda ortalanır; sayfa dışına taşmaz", async () => {
    const { kapakKirp } = await import("./kitapYol.ts");
    const k = kapakKirp([0.1, 0.1, 0.8, 0.3], 300, 300, 1.4);   // kutu 1.0 < 1.9
    expect(k.boyut).toBeCloseTo(300 / 0.42, 0);
    const gorEn = 300 / k.boyut;
    expect(-k.x / k.boyut).toBeCloseTo(0.1 + (0.8 - gorEn) / 2, 3);
    expect(-k.y / k.boyut).toBeCloseTo(0.14, 3);
    const kenar = kapakKirp([0.9, 0.9, 0.1, 0.1], 400, 100, 1.4);
    expect(-kenar.x / kenar.boyut + 400 / kenar.boyut).toBeLessThanOrEqual(1.0001);
    expect(-kenar.y / kenar.boyut + 100 / kenar.boyut).toBeLessThanOrEqual(1.4001);
  });
});

describe("K-12 md. 1: ünite sonunda tek cümlelik hedef", () => {
  it("ilk hedef, parantez içi not atılır; boş listede boş", async () => {
    const { tekHedef } = await import("./kitapYonerge.ts");
    expect(tekHedef(["günlük işleri söylemek (ayrılabilen fiiller: aufstehen, einkaufen)", "saati sormak"])).toBe("günlük işleri söylemek");
    expect(tekHedef(["  (yalnız not)  ", "Hesabı istemek."])).toBe("Hesabı istemek");
    expect(tekHedef([])).toBe("");
  });

  it("hedef cümlesi: mastar öbeği tam cümle olur; ad, Almanca not ve yüklem olmayan mastar korunur (üslup, PM 6 Ara 12:45)", async () => {
    const { hedefCumlesi } = await import("./kitapYonerge.ts");
    expect(hedefCumlesi("kendini tanıtmak")).toBe("Kendini tanıtacaksın.");
    expect(hedefCumlesi("selamlaşmak ve vedalaşmak (resmî ve samimi)")).toBe("Selamlaşacak ve vedalaşacaksın (resmî ve samimi).");
    expect(hedefCumlesi("yiyeceklerin fiyatını ve miktarını sormak, söylemek ve anlamak")).toBe("Yiyeceklerin fiyatını ve miktarını soracak, söyleyecek ve anlayacaksın.");
    expect(hedefCumlesi("büfede yemek ve içecek istemek (nesne: den, einen, keinen)")).toBe("Büfede yemek ve içecek isteyeceksin (nesne: den, einen, keinen).");
    expect(hedefCumlesi("ne yapmak istediğini söylemek ve öneride bulunmak")).toBe("Ne yapmak istediğini söyleyecek ve öneride bulunacaksın.");
    expect(hedefCumlesi("kısa bir şiir yazmak; önemli kelimeleri kendin için seçmek")).toBe("Kısa bir şiir yazacaksın; önemli kelimeleri kendin için seçeceksin.");
    expect(hedefCumlesi("öneriye evet ya da kibarca hayır demek")).toBe("Öneriye evet ya da kibarca hayır diyeceksin.");
    expect(hedefCumlesi("rica etmek ve gitmek")).toBe("Rica edecek ve gideceksin.");
    expect(hedefCumlesi("dass ile yan cümle kurmak (fiil sonda): Ich denke, dass …")).toBe("dass ile yan cümle kuracaksın (fiil sonda): Ich denke, dass …");
    expect(hedefCumlesi("kendini tanıtmak", "yeterlilik", false)).toBe("kendini tanıtabilirsin.");
    expect(hedefCumlesi("yardım istemek", "yeterlilikGelecek", false)).toBe("yardım isteyebileceksin.");
    expect(hedefCumlesi("Kafede kibarca sipariş vermek", "yeterlilik", false)).toBe("kafede kibarca sipariş verebilirsin.");
    expect(hedefCumlesi("Almanca konuşulan ülkeleri tanımak", "yeterlilik", false)).toBe("Almanca konuşulan ülkeleri tanıyabilirsin.");
    expect(hedefCumlesi("")).toBe("");
  });
});

