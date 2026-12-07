// K-19b ses günlüğü deposu ve ünite sonu sahnesinin saf yardımcıları (fake-indexeddb ile).
import { describe, expect, it } from "vitest";
import { hedefKayitlari, sesDosyaAdi, sesHedefi, sesKaydet, sesKayitlari, type SesKaydi } from "./sesGunlugu.ts";
import { gorevParcala, sesimAltYazi } from "../../../core/rolProva.ts";

const kayit = (hedefNo: number, at: number, boyut: number): SesKaydi => ({
  id: `${sesHedefi("A1", 1, hedefNo)}:${at}`, hedef: sesHedefi("A1", 1, hedefNo), at, boyut, seviye: "A1", unite: 1, hedefNo,
  hedef_tr: "Kendimizi tanıtacağız.", sure: 12000, tip: "audio/webm", blob: new Blob([new Uint8Array(Math.min(boyut, 16))], { type: "audio/webm" })
});

describe("ses günlüğü", () => {
  it("kaydeder; ilk ve son kayıt hedef başına bulunur", async () => {
    expect(await sesKaydet(kayit(0, 1000, 10))).toBe("kaydedildi");
    expect(await sesKaydet(kayit(0, 2000, 10))).toBe("kaydedildi");
    expect(await sesKaydet(kayit(1, 2500, 10))).toBe("kaydedildi");
    const { ilk, son } = await hedefKayitlari(sesHedefi("A1", 1, 0));
    expect(ilk?.at).toBe(1000);
    expect(son?.at).toBe(2000);
    expect((await sesKayitlari()).length).toBe(3);
  });
  it("sınır aşılınca en eski ara kayıt silinir, ilk ve son korunur", async () => {
    // sınır 45: 0 hedefinde 1000, 2000 var (10+10), 1 hedefinde 2500 (10); yeni 3000 (10) → toplam 40 sığar; 4000 (10) → 50 > 45: ara (2000) silinir
    expect(await sesKaydet(kayit(0, 3000, 10), 45)).toBe("kaydedildi");
    expect(await sesKaydet(kayit(0, 4000, 10), 45)).toBe("kaydedildi");
    const ids = (await sesKayitlari()).filter((k) => k.hedefNo === 0).map((k) => k.at);
    expect(ids).toEqual([1000, 3000, 4000]);
  });
  it("ara kayıt silmek yetmezse yeni kayıt atlanır, eskilere dokunulmaz", async () => {
    const once = (await sesKayitlari()).length;
    expect(await sesKaydet(kayit(2, 5000, 1000), 45)).toBe("sigmadi");
    expect((await sesKayitlari()).length).toBe(once);
  });
  it("dosya adı yalnız harf, rakam, tire ve nokta", () => {
    const ad = sesDosyaAdi({ seviye: "A1", unite: 1, hedefNo: 0, at: new Date(2026, 11, 7).getTime(), tip: "audio/mp4" });
    expect(ad).toBe("sesim-A1-u01-hedef1-2026-12-07.m4a");
    expect(ad).toMatch(/^[A-Za-z0-9.-]+$/);
  });
});

describe("ünite sonu görev yazısı ve Ben satırı", () => {
  it("görev başlık ve maddelere bölünür", () => {
    expect(gorevParcala("Kendini tanıt: adın, nerelisin, hangi dilleri konuşuyorsun.")).toEqual({ baslik: "Kendini tanıt.", maddeler: ["adın", "nerelisin", "hangi dilleri konuşuyorsun"] });
    expect(gorevParcala("Sabah komşunla selamlaş.")).toEqual({ baslik: "Sabah komşunla selamlaş.", maddeler: [] });
    expect(gorevParcala("Selamlaş: nasılsın diye sor ve vedalaş").maddeler).toEqual(["nasılsın diye sor", "vedalaş"]);
  });
  it("Ben satırı yalnız ölçülen sayıyı yazar", () => {
    expect(sesimAltYazi({ bugunMs: 0, haftaMs: 0, bugunSatir: 0, metinsizToplam: 0 })).toBe("Ünite sonu konuşmaların ve konuşma süren burada");
    expect(sesimAltYazi({ bugunMs: 125000, haftaMs: 300000, bugunSatir: 4, metinsizToplam: 6 })).toBe("Bugün 2 dakika Almanca konuştun · metinsiz 6 satır");
    expect(sesimAltYazi({ bugunMs: 0, haftaMs: 45000, bugunSatir: 0, metinsizToplam: 0 })).toBe("Bu hafta 45 saniye konuştun");
  });
});
