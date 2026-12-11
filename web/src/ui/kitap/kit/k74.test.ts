/**
 * K-74: yönerge ayrıştırma (3) · başlık (1) · gölge yinelemesi (1). Ölçer sabit: her harf bir birim (yazı tipinden bağımsız).
 */
import { describe, expect, it } from "vitest";
import { baslikSigdir } from "./parcalar.tsx";
import { sonucBasligi } from "../AdimKabugu.tsx";
import { soruYeri } from "../govdeler.tsx";
import { degerlendir } from "../../../core/kitapOyna.ts";
import type { Adim } from "../../../core/kitapTur.ts";

const harf = (m: string) => m.length;

describe("K-74 md. 4: yönerge sıra sayılarında bölünmez", () => {
  it("\"1., 3. ve 4. konuşmanın\" listesi madde imi sayılmaz (\"…yaz: 1..\" başlığı yok)", () => {
    const m = "Dikte: kaydı dinle ve üç cümle yaz: 1., 3. ve 4. konuşmanın ilk cümlesi.";
    expect(baslikSigdir(m, null, 40, harf)).toEqual({ baslik: m, devam: null });
  });
  it("sıra sayısı listesini taşıyan yönerge gerçek virgül sınırından bölünür, liste bütün kalır", () => {
    expect(baslikSigdir("Dinle: 1., 2. ve 3. cümleyi yaz, sonra kendi cümleni kur.", null, 40, harf))
      .toEqual({ baslik: "Dinle: 1., 2. ve 3. cümleyi yaz.", devam: "Sonra kendi cümleni kur." });
  });
  it("hiçbir başlıkta çift nokta ya da sayıyla biten baş olmaz", () => {
    for (const m of ["Kaydı dinle ve yaz: 1., 3. ve 4. konuşma.", "Bak: 2., 5., 7. ve 9. resim, sonra yaz.", "Yaz: 1., 2., 3. ve 4. satırı, sonra dinle."]) {
      const r = baslikSigdir(m, null, 24, harf);
      expect(r.baslik).not.toMatch(/\.\.$|\d\.$/u);
    }
  });
});

describe("K-74 md. 7: gölge tekrarında yineleme yok", () => {
  it("tanımasız \"Söyledim\" sonucunda ekrandaki satır \"Örnek cevap\" diye yinelenmez; başlık örneğe göndermez", () => {
    const a = { id: "x", kaynak: "ub", evre: "pekistir", kulvar: "dil", sure_sn: 30, yonerge_tr: "Dinle ve tekrar et.",
      govde: { tur: "tekrarla", satirlar: ["Tag! Guten Tag!", "Abend! Guten Abend!"] } } as unknown as Adim;
    const h = degerlendir(a, 0, { tur: "tekrarla", duyulan: "" });
    expect(h.dogru).toBeNull();
    expect(h.dogrusu).toBeUndefined();
    expect(sonucBasligi(h).baslik).not.toBe("Şimdi örneğe bak.");
    expect(sonucBasligi({ dogru: null, dogrusu: "Ich heiße Lara." }).baslik).toBe("Şimdi örneğe bak.");
  });
});

describe("K-74 md. 5: soru başlığı seçeneklerin üstünde", () => {
  it("bağlamsız seçimde soru seçeneklerle aynı blokta ve onların üstünde (yapışkan blok onu örtemez); bağlamda satırın içinde", () => {
    expect(soruYeri(false, true)).toBe("secenek-ustu");
    expect(soruYeri(true, true)).toBe("baglam");
    expect(soruYeri(false, false)).toBeNull();
  });
});

describe("K-74 md. 10: tahmin sonucu", () => {
  it("tahmin çekmecesi bilgi tonunda, \"olmadı\" demez", () => {
    expect(sonucBasligi({ dogru: null, tahmin: true })).toEqual({ tur: "bilgi", baslik: "Tahminini yaptın." });
  });
});
