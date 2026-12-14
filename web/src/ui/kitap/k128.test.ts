import { describe, expect, it } from "vitest";
import { esleSagDili, esleSagUzunMu } from "./govdeler.tsx";
import { paketYukle } from "./yukle.ts";

describe("K-128 eşleştirmede uzun cevap kartları", () => {
  it("sağ öğelerden biri 25 harften uzunsa sağ küme tek sütun", () => {
    expect(esleSagUzunMu(["çay", "hesap", "pasta", "su"])).toBe(false);
    expect(esleSagUzunMu(["Ja, gern.", "In zehn Minuten, aber nur bis zur Brücke."])).toBe(true);
    expect(esleSagUzunMu(["abcdefghijklmnopqrstuvwxy"])).toBe(false); // tam 25 harf: iki sütun kalır
    expect(esleSagUzunMu(["abcdefghijklmnopqrstuvwxyz"])).toBe(true);
    expect(esleSagUzunMu(["metrekare", "yan masraflar (su, ısınma, çöp, aidat)"])).toBe(false); // ayraç içi açıklama sayılmaz
  });
  it("kartın dili: Türkçe metin tr, Almanca metin de", () => {
    expect(esleSagDili(["çay", "hesap", "pasta", "su"], 0)).toBe("tr");
    expect(esleSagDili(["çay", "hesap", "pasta", "su"], 1)).toBe("tr"); // işaretsiz Türkçe sözcük: adımın öteki kartları Türkçe
    expect(esleSagDili(["Ja, das kann ich.", "Ich finde die Arbeit interessant."], 0)).toBe("de");
    expect(esleSagDili(["Natürlich, gerne.", "Leider nicht."], 1)).toBe("de"); // işaretsiz Almanca kart: öteki kart Almanca
    expect(esleSagDili(["Bu akşam değil, yarın gelirim.", "Evet, çok güzel."], 1)).toBe("tr");
    expect(esleSagDili(["doktor", "randevu"], 0)).toBe("tr"); // hiç işaret yok: Türkçe karşılık sayılır
  });
  it("ö ve ü Almanca işareti sayılmaz; Türkçe işaret önce gelir", () => {
    expect(esleSagDili(["lütfen", "teşekkürler"], 0)).toBe("tr");
    expect(esleSagDili(["güzel", "büyük", "ev"], 2)).toBe("tr");
    expect(esleSagDili(["süt", "kahve"], 0)).toBe("tr");
    expect(esleSagDili(["Brötchen", "Käse", "Müsli"], 0)).toBe("de"); // ö/ü'lü Almanca kart: öteki kartlarda ä var
    expect(esleSagDili(["Wir fahren morgen früh.", "Ich bin müde."], 0)).toBe("de");
    expect(esleSagDili(["-den (… -li)", "…'den …'e kadar"], 0)).toBe("tr"); // Türkçe ek açıklaması: "den" Almanca sözcük değil
  });
  it("sahte ünite 9: sağı tam cümle olan eşleştirme", async () => {
    const y = await paketYukle("ornek", 9);
    expect(y.durum).toBe("hazir");
    if (y.durum !== "hazir") return;
    const g = y.paket.bolumler[0]!.adimlar[0]!.govde;
    expect(g.tur).toBe("esle");
    if (g.tur !== "esle") return;
    expect(esleSagUzunMu(g.sag)).toBe(true);
    expect(g.sag.every((_, i) => esleSagDili(g.sag, i) === "de")).toBe(true);
  });
});
