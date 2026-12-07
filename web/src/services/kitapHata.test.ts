/** K-13 md. 5: "bu adımda hata var" kaydı cihazda tutulur, aynı adım tek kayıt, ilerleme yedeğine girer, geri yüklenince sayaç döner. */
import { beforeEach, describe, expect, it } from "vitest";
import { DwDB, getMeta, useDb } from "../data/db.ts";
import { hataBildir, hataIsaretliMi, hataSayisiOku, yedekDisaAktar, yedekGeriYukle } from "./kitapYol.ts";
import { hataAnahtari, type HataKaydi } from "../core/kitapHata.ts";
import { yedekOku } from "../core/kitapYol.ts";

let n = 0;
beforeEach(() => { useDb(new DwDB(`kitaphata-${n++}`)); });

describe("bu adımda hata var: kayıt, yedek, sayaç", () => {
  it("kayıt cihazda; aynı adım yeniden işaretlenince tek kayıt (not güncellenir)", async () => {
    expect(await hataSayisiOku()).toBe(0);
    await hataBildir("ek-01-K-01", "cevap yanlış", new Date("2026-03-01T10:00:00Z"));
    await hataBildir("ek-01-K-01", "ses yok", new Date("2026-03-02T10:00:00Z"));
    await hataBildir("ek-01-K-02", "");
    expect(await hataSayisiOku()).toBe(2);
    expect(await hataIsaretliMi("ek-01-K-01")).toBe(true);
    expect(await hataIsaretliMi("ek-01-K-09")).toBe(false);
    expect(await getMeta<HataKaydi>(hataAnahtari("ek-01-K-01"))).toEqual({ adim: "ek-01-K-01", not: "ses yok", tarih: "2026-03-02T10:00:00.000Z" });
  });
  it("ilerleme yedeğine girer; temiz cihaza geri yüklenince sayaç aynı", async () => {
    await hataBildir("ek-01-K-01", "x"); await hataBildir("ek-01-K-03", "");
    const { metin } = await yedekDisaAktar();
    const r = yedekOku(metin);
    if (!("yedek" in r)) throw new Error("yedek okunamadı");
    expect(Object.keys(r.yedek.anahtarlar).filter((k) => k.startsWith("kitap-hata:"))).toHaveLength(2);
    useDb(new DwDB(`kitaphata-${n++}`));
    expect(await hataSayisiOku()).toBe(0);
    await yedekGeriYukle(r.yedek);
    expect(await hataSayisiOku()).toBe(2);
  });
});
