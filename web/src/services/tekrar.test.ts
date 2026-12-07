/** K-6c2 md. 6: merdiven ve Hatalarım cihazda; yedekten geri yüklenince merdiven aynı; tekrar dosyası yokken ısınma hatalarla çalışır. */
import { beforeEach, describe, expect, it } from "vitest";
import { DwDB, useDb } from "../data/db.ts";
import { dersBitti, dersHatasi, hatalarOku, isinmaCevap, isinmaHazirla, merdivenOku, tekrarDosyasi } from "./tekrar.ts";
import { yedekDisaAktar, yedekGeriYukle } from "./kitapYol.ts";
import { yedekOku } from "../core/kitapYol.ts";

let n = 0;
beforeEach(() => { useDb(new DwDB(`tekrar-${n++}`)); });
const G = (d: number) => new Date(2026, 0, 5 + d, 9);

describe("K-6c2: tekrar kaydı", () => {
  it("ders bitince madde merdivene girer, ertesi gün ısınmada sorulur, doğru cevap basamağı yükseltir", async () => {
    await dersBitti("a2", 2, ["kel-02-01", "kel-02-02"], [0], G(0));
    expect(await isinmaHazirla([], {}, G(0))).toHaveLength(0);
    const l = await isinmaHazirla([], {}, G(1));
    expect(l).toHaveLength(3);
    const r = await isinmaCevap(l[0]!, true, G(1));
    expect(r.basamak).toBe(3);
  });
  it("tekrar dosyası yok (raf bağlı değil): null; ısınma yalnız hatalar ve üç cümleyle", async () => {
    expect(await tekrarDosyasi("a2", 9)).toBeNull();
    await dersHatasi({ id: "kb-09-A-1#1", adim: "kb-09-A-1", cevap: "ja" }, G(0));
    const l = await isinmaHazirla([{ de: "Ich bin müde." }], {}, G(1));
    expect(l.map((x) => x.kaynak).sort()).toEqual(["hata", "uc"]);
    const hata = l.find((x) => x.kaynak === "hata")!;
    for (const d of [1, 4, 11]) await isinmaCevap(hata, true, G(d));
    expect(await hatalarOku()).toEqual({});
  });
  it("yedek → temiz cihaz → geri yükleme: merdiven ve Hatalarım aynı", async () => {
    await dersBitti("a2", 2, ["kel-02-01"], [], G(0));
    await dersHatasi({ id: "ub#1", adim: "ub", cevap: "x" }, G(0));
    const l = await isinmaHazirla([], {}, G(1));
    await isinmaCevap(l.find((x) => x.kaynak === "merdiven")!, true, G(1));
    const once = await merdivenOku(), hOnce = await hatalarOku();
    const dosya = await yedekDisaAktar();
    useDb(new DwDB(`tekrar-temiz-${n++}`));
    expect(await merdivenOku()).toEqual({});
    const okunan = yedekOku(dosya.metin);
    if (!("yedek" in okunan)) throw new Error("yedek okunamadı");
    await yedekGeriYukle(okunan.yedek);
    expect(await merdivenOku()).toEqual(once);
    expect(await hatalarOku()).toEqual(hOnce);
  });
});
