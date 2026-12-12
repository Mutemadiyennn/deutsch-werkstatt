/**
 * Sıranın görünümü (sahibinin telefon görüntüsü, 12.12): uzun satır cümle cümle söylenirken balonda "5. cümle / 6" yazıyor ama bütün
 * satır duruyordu; kendi bilgisi gününde kitaptaki kişinin satırı görünüyordu. Görünüm artık sıranın kendi metninden.
 * Sahte veriler bu depo için yazıldı; hiçbir kitaptan değildir.
 */
import { describe, expect, it } from "vitest";
import { cumlelereBol, siraGorunumu, turSiralari, type RolSahneT } from "./rolProva.ts";

const UZUN = "Also gut: Guten Abend. Mein Name ist Tobias Kern. Ähm … ich komme aus Österreich. Ich spreche Deutsch und ein bisschen Italienisch. Tschüss. Puh. So, fertig.";
const sahne: RolSahneT = {
  id: "a1-u01-ornek", adim: "adim-ornek", gun: 1, ses: "ses/ornek.mp3", parca: null, durum_tr: "Tobias kendini tanıtıyor.",
  roller: ["Tobias", "Nele"],
  satirlar: [
    { kim: "Tobias", de: UZUN, tr: "Uzun tanıtım.", ipucu_tr: "Kendini tanıt." },
    { kim: "Nele", de: "Super, danke!", tr: "Harika, teşekkürler!", ipucu_tr: "Teşekkür et." }
  ],
  kisisel: [{ satir: 1, alan: "ad", de: "Ich heiße {ad}.", ipucu_tr: "Kendi adını söyle." }],
  sure_sn: 60
};

describe("siraGorunumu", () => {
  it("uzun satırın her cümlesi balonda yalnız kendisi olarak görünür (2. ve 3. tur)", () => {
    const parcalar = cumlelereBol(UZUN);
    expect(parcalar.length).toBeGreaterThan(1);
    // 2. turda herkes kayıtla birlikte söyler; 3. turda uzun satır öğrencinin rolünde olsun diye roller ters sırada
    const ters: RolSahneT = { ...sahne, roller: ["Nele", "Tobias"], kisisel: [] };
    for (const [sh, tur] of [[sahne, 2], [ters, 3]] as const) {
      const siralar = turSiralari(sh, tur).filter((x) => x.satir === 0 && x.kim !== "karsi");
      expect(siralar.length).toBeGreaterThan(1);
      expect(siralar.map((x) => siraGorunumu(sh, x, tur))).toEqual(parcalar.map((de) => ({ tur: "tam", de })));
    }
  });
  it("4. turda baştaki iki kelime cümlenin kendisinden gelir", () => {
    const x = turSiralari(sahne, 4).find((q) => q.satir === 0 && q.parca === 1 && q.kim === "ogrenci");
    expect(x).toBeDefined(); if (!x) return;
    const g = siraGorunumu(sahne, x, 4);
    expect(g.tur).toBe("bas");
    expect(g.tur === "bas" && g.de).toBe(x.de.split(/\s+/).slice(0, 2).join(" "));
  });
  it("kendi bilgisi gününde öğrencinin doldurulmuş satırı görünür, kitaptaki kişinin satırı değil", () => {
    const x = turSiralari(sahne, 3, true, { ad: "Deniz" }).find((q) => q.kisisel);
    expect(x).toBeDefined(); if (!x) return;
    expect(siraGorunumu(sahne, x, 3)).toEqual({ tur: "tam", de: "Ich heiße Deniz." });
  });
  it("kısa satır değişmez; 1. tur gizli kalır", () => {
    const x = turSiralari(sahne, 2).find((q) => q.satir === 1)!;
    expect(siraGorunumu(sahne, x, 2)).toEqual({ tur: "tam", de: "Super, danke!" });
    expect(siraGorunumu(sahne, turSiralari(sahne, 1)[0]!, 1)).toEqual({ tur: "gizli" });
  });
});
