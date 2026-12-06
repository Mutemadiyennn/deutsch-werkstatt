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
