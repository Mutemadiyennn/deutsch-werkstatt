/** K-6c2 (2/2): dünün üç cümlesi, ısınma soruları (dosya yokken hata ve üç cümle), kimlik çözümü, bugün geri gelenler. */
import { beforeEach, describe, expect, it } from "vitest";
import { DwDB, useDb } from "../data/db.ts";
import { dersBittiPaket, dersHatasi, idCoz, isinmaDurumu, isinmaHazirla, isinmaSorulari, svAdi, ucCumleOku, ucCumleYaz, bugunGelenler } from "./tekrar.ts";

let n = 0;
beforeEach(() => { useDb(new DwDB(`tekrar2-${n++}`)); });
const G = (d: number, s = 9) => new Date(2026, 0, 5 + d, s);

describe("K-6c2: ısınma bağlama", () => {
  it("üç cümle: bugün yazılan yarın okunur; aynı gün ikinci ders birikir; yarım satır süzülür", async () => {
    await ucCumleYaz(["Ich heiße Anna.", "Schulabschluss und gute"], G(0));
    expect(await ucCumleOku(G(0))).toEqual([]);
    await ucCumleYaz(["Wie geht es dir?"], G(0, 18));
    expect((await ucCumleOku(G(1))).map((c) => c.de)).toEqual(["Ich heiße Anna.", "Wie geht es dir?"]);
    await ucCumleYaz(["Ich bin müde."], G(1));
    expect((await ucCumleOku(G(1))).map((c) => c.de)).toEqual(["Ich heiße Anna.", "Wie geht es dir?"]);
  });
  it("tekrar dosyası yok: ders bitişi yalnız üç cümleyi yazar; ısınma hata ve dikteyle kurulur, cevap soruda yazılı değil", async () => {
    expect(await dersBittiPaket("A2", 9, ["kb-09-A-1"], ["Ich komme aus Berlin."], G(0))).toBe(0);
    await dersHatasi({ id: "a2:u09:kb-09-A-1#0", adim: "kb-09-A-1", cevap: "komme", cumle: "Ich komme aus Berlin." }, G(0));
    const l = await isinmaHazirla(await ucCumleOku(G(1)), {}, G(1));
    const s = await isinmaSorulari(l, () => 0.5);
    expect(s.map((x) => x.soru.gorev).sort()).toEqual(["dinle_yaz", "hata"]);
    const h = s.find((x) => x.soru.gorev === "hata")!.soru;
    expect(h.gorev === "hata" && h.cevap).toBe("komme");
    const d = await isinmaDurumu(G(1));
    expect(d).toMatchObject({ sayi: 2, bitti: false });
    expect(await bugunGelenler(G(1))).toEqual([]);
  });
  it("kimlik ve seviye adı", () => {
    expect(idCoz("a2:u03:kalip:4")).toEqual({ sv: "a2", unite: 3, yerel: "kalip:4" });
    expect(idCoz("x")).toBeNull();
    expect(svAdi("A1")).toBe("a1"); expect(svAdi("ornek")).toBeNull();
  });
});
