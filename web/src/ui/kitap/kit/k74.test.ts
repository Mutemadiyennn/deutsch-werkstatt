/**
 * K-74: yönerge ayrıştırma (3). Ölçer sabit: her harf bir birim (yazı tipinden bağımsız).
 */
import { describe, expect, it } from "vitest";
import { baslikSigdir } from "./parcalar.tsx";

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
