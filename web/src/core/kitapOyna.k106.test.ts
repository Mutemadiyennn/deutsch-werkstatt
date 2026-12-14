import { describe, expect, it } from "vitest";
import { alintilar, dokumAlintilari } from "./kitapOyna.ts";

/* K-106 md. 3: metinler bu test için uyduruldu; hiçbir kitaptan alınmadı */
describe("K-106 md. 3: Türkçe özetteki tırnaklı Türkçe söz Almanca satır olmaz", () => {
  const dokum = "A: Wie geht's? B: Danke, gut. Und dir? A: Auch gut, danke.";
  it("dökümde geçen alıntı Almanca satır kalır; geçmeyen Türkçe söz düşer", () => {
    const ozet = "İki arkadaş karşılaşıyor. Biri „çok“ yorgun olduğunu söylüyor; öteki „Und dir?“ diye soruyor.";
    expect(dokumAlintilari(alintilar(ozet), dokum)).toEqual(["Und dir?"]);
    expect(dokumAlintilari(["Haa, öyle!", "Banyo şurada. Ama dikkat: büyük değil."], dokum)).toEqual([]);
  });
  it("karşılaştırma küçük harfle ve noktalamasız; sözcük ortası eşleşmez", () => {
    expect(dokumAlintilari(["und DIR"], dokum)).toEqual(["und DIR"]);
    expect(dokumAlintilari(["Auch gut …"], dokum)).toEqual(["Auch gut …"]);
    expect(dokumAlintilari(["gu"], dokum)).toEqual([]);
    expect(dokumAlintilari(["…"], dokum)).toEqual([]);
  });
  it("dökümü olmayan adım değişmez", () => {
    expect(dokumAlintilari(["çok", "Und dir?"], undefined)).toEqual(["çok", "Und dir?"]);
    expect(dokumAlintilari(["çok"], "  ")).toEqual(["çok"]);
  });
});
