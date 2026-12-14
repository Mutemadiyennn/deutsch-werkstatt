import { describe, expect, it } from "vitest";
import { baslikSigdir } from "./parcalar.tsx";

/* K-106 md. 2: yönergeler bu test için uyduruldu; hiçbir kitaptan alınmadı */
const birlesik = (r: { baslik: string; devam: string | null }) => `${r.baslik} ${r.devam ?? ""}`.trim();

describe("K-106 md. 2: başlık Almanca tırnak içinde, \"x, y ya da z\" sayımında ve soru cümlesinde bölünmez", () => {
  it("Almanca tırnak içindeki virgül sınır değildir", () => {
    const m = "Komşuna „Ja, gern, danke schön.“ diye cevap ver ve sonra kendi cümleni kur, arkadaşına oku.";
    for (const g of [200, 260, 300, 340]) {
      const r = baslikSigdir(m, null, g);
      expect(r.baslik.includes("„") && !r.baslik.includes("“")).toBe(false);
    }
  });
  it("\"x, y ya da z\" sayımı bölünmez", () => {
    for (const m of ["Konuşmadaki her boşluğa du, Sie ya da ihr yaz.", "İki kısa mesajı mein, dein ya da sein ile tamamla."]) {
      for (const g of [160, 200, 260]) expect(baslikSigdir(m, null, g)).toEqual({ baslik: m, devam: null });
    }
  });
  it("soru cümlesinin içindeki virgül sınır değildir; ardındaki cümle yine ayrılabilir", () => {
    const m = "Komşu Bay Demir bugün nasıl, kasiyer Bayan Arslan nasıl? İşaretle.";
    for (const g of [160, 200, 260]) {
      const r = baslikSigdir(m, null, g);
      expect(r.baslik.endsWith("nasıl.")).toBe(false);
      expect(birlesik(r)).toBe(m);
    }
  });
  it("var olan bölme yine çalışır", () => {
    expect(baslikSigdir("Sorulara sesli cevap ver, kaydını dinle.", null, 300)).toEqual({ baslik: "Sorulara sesli cevap ver.", devam: "Kaydını dinle." });
  });
});
