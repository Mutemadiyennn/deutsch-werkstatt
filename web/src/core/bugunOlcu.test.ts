import { describe, expect, it } from "vitest";
import { benOlcusu, dersCipleri, CIP_EN_COK } from "./bugunOlcu.ts";
import { gecmisYaz, type Merdiven, type MerdivenKaydi } from "./merdiven.ts";
import type { Adim } from "./kitapTur.ts";

const SIMDI = new Date(2026, 0, 14, 10, 0, 0); // Çarşamba
const gun = (n: number) => new Date(2026, 0, 14 + n, 9, 0, 0);
const kayit = (basamak: MerdivenKaydi["basamak"], vade: Date): MerdivenKaydi =>
  ({ tur: "kelime", basamak, vade: vade.toISOString(), son: gun(-1).toISOString(), dogru: 0, yanlis: 0 } as unknown as MerdivenKaydi);

let n = 0;
const adim = (govde: Adim["govde"], o: Partial<Adim> = {}): Adim =>
  ({ id: `kb-03-A-${++n}`, kaynak: "kb", evre: "alistir", kulvar: "girdi", sure_sn: 60, yonerge_tr: "Dinle ve seç.", govde, ...o } as Adim);
const SEC: Adim["govde"] = { tur: "sec", ogeler: [{ no: "1", secenekler: ["a", "b"], dogru: [0] }] };
const ESLE: Adim["govde"] = { tur: "esle", sol: ["a", "b"], sag: ["c", "d"], ciftler: [[0, 0], [1, 1]] };
const PARTNER: Adim["govde"] = { tur: "partner", durum_tr: "Kafede.", rol_ogrenci_tr: "Müşteri", rol_partner_tr: "Garson", acilis_de: "Hallo!", hedef_kalip_de: ["Ich möchte …"], en_az_tur: 2 };

describe("K-6c4 Ben: kelime ölçüsü", () => {
  it("kayıt yoksa null (Ben'de sıfırlarla dolu kutu çizilmez)", () => {
    expect(benOlcusu({}, {}, SIMDI)).toBeNull();
    expect(benOlcusu({}, gecmisYaz({}, gun(-2), 4), SIMDI)).toBeNull();
  });
  it("üç sayı: kalıcı (5+), unutuluyor (vadesi geçmiş), pekişiyor (kalan)", () => {
    const m: Merdiven = { a: kayit(5, gun(3)), b: kayit(6, gun(-2)), c: kayit(3, gun(-1)), d: kayit(2, gun(2)), e: kayit(1, gun(1)) };
    const o = benOlcusu(m, {}, SIMDI)!;
    expect(o.olcu).toEqual({ kalici: 2, pekisiyor: 2, unutulmak: 1, toplam: 5 });
  });
  it("yedi günlük çizgi: eskiden yeniye, kaydı olmayan gün öncekini taşır, son gün bugün ve canlı sayı", () => {
    let g = gecmisYaz({}, gun(-9), 1);
    g = gecmisYaz(g, gun(-4), 3);
    g = gecmisYaz(g, gun(-1), 4);
    const m: Merdiven = { a: kayit(5, gun(3)), b: kayit(5, gun(3)), c: kayit(5, gun(3)), d: kayit(5, gun(3)), e: kayit(6, gun(9)), f: kayit(2, gun(1)) };
    const o = benOlcusu(m, g, SIMDI)!;
    expect(o.cizgi.map((x) => x.kalici)).toEqual([1, 1, 3, 3, 3, 4, 5]);
    expect(o.cizgi.map((x) => x.harf)).toEqual(["Pe", "Cu", "Ct", "Pz", "Pt", "Sa", "Ça"]);
    expect(o.cizgi.filter((x) => x.bugun).length).toBe(1);
    expect(o.cizgi[6]!.bugun).toBe(true);
    expect(o.artis).toBe(4);
  });
});

describe("K-6c4 Bugün: dersin çipleri", () => {
  it("türler sayılır: tek oyun adıyla, dinleme sayıyla, konuşma tek çip; en çok üç", () => {
    const a = [
      adim(SEC, { medya: { ses: "a1/ses/1.mp3" } }), adim(SEC, { medya: { ses: "a1/ses/2.mp3" } }), adim({ tur: "dikte", cumleler: ["Hallo."] }),
      adim({ tur: "bosluk", ogeler: [{ no: "1", kabul: ["Café"] }] }, { yonerge_tr: "[oyun: anagram] Harfleri diz." }),
      adim(PARTNER), adim({ tur: "konus" }), adim({ tur: "yaz", model_de: "Ich heiße Ana." }),
    ];
    const c = dersCipleri(a);
    expect(c.map((x) => x.metin)).toEqual(["Harf oyunu", "3 dinleme", "Konuşma"]);
    expect(c.length).toBe(CIP_EN_COK);
    expect(c.find((x) => x.tur === "konusma")!.sayi).toBe(2);
  });
  it("başka çip yoksa kapalı alıştırmalar sayılır; sesli tekrar konuşmadır", () => {
    const a = [adim({ tur: "bosluk", ogeler: [{ no: "1", kabul: ["bin"] }] }), adim(ESLE), adim({ tur: "bilgi" })];
    expect(dersCipleri(a).map((x) => x.metin)).toEqual(["2 alıştırma"]);
    expect(dersCipleri([adim({ tur: "sirala", parcalar: ["a", "b"], dogru: [0, 1] }), adim({ tur: "tekrarla", satirlar: ["Hallo."] }, { medya: { ses: "s.mp3" } })]).map((x) => x.metin))
      .toEqual(["1 dinleme", "Konuşma", "1 alıştırma"]);
  });
  it("birden çok oyun türü sayıyla; oyun olan sesli adım dinleme sayılmaz; yazma ve okuma sıradaki yerleri doldurur", () => {
    const a = [
      adim(ESLE, { yonerge_tr: "[oyun: hafıza] Eşleri bul.", medya: { ses: "x.mp3" } }), adim(ESLE, { yonerge_tr: "[oyun: zar] Zar at." }),
      adim({ tur: "yaz", model_de: "Ich wohne in Bonn." }), adim({ tur: "metinde_isaretle", metin_de: "Ich bin hier.", hedefler: ["bin"] }), adim(SEC),
    ];
    expect(dersCipleri(a).map((x) => [x.tur, x.metin])).toEqual([["oyun", "2 oyun"], ["yazma", "Yazma"], ["okuma", "Okuma"]]);
    expect(dersCipleri([adim({ tur: "bilgi" })])).toEqual([]);
  });
});
