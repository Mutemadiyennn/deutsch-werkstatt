import { describe, expect, it } from "vitest";
import { almancaBoyut, dengeliKir, dugmeBoyut, metinGenisligi, yetimVar } from "./almancaBoyut.ts";

/* üç kap genişliği: 375 (SE), 393 (15), 430 (15 Pro Max) ekranlarında kahraman kartının iç genişliği */
const GEN = { kucuk: 375 - 40 - 36, orta: 393 - 40 - 36, buyuk: 430 - 40 - 36 } as const;
const KISA = "Guten Tag!";
const ORTA = "Ich komme morgen um neun.";
const UZUN = "Entschuldigung, können Sie mir bitte sagen, wann der nächste Bus zum Hauptbahnhof fährt?";
const BILESIK = "Die Krankenversicherungskarte liegt auf dem Tisch.";
const AM = "Wir treffen uns morgen am";

describe("almancaBoyut", () => {
  it("kısa cümle her genişlikte en büyük basamakta tek satır", () => {
    for (const g of Object.values(GEN)) {
      const s = almancaBoyut(KISA, g, "kahraman");
      expect(s).toMatchObject({ px: 30, uyari: null });
      expect(s.satirlar).toHaveLength(1);
    }
  });
  it("orta cümle kahramanda 30 px, en çok üç satır, yetim yok (hedef 1–2)", () => {
    for (const g of Object.values(GEN)) {
      const s = almancaBoyut(ORTA, g, "kahraman");
      expect(s.px).toBe(30);
      expect(s.uyari).toBeNull();
      expect(s.satirlar.length).toBeLessThanOrEqual(3);
      expect(yetimVar(s.satirlar)).toBe(false);
    }
  });
  it("uzun cümle basamak küçültür, üç satırı geçmez; dar kapta daha küçük", () => {
    const k = almancaBoyut(UZUN, GEN.kucuk, "kahraman");
    const b = almancaBoyut(UZUN, GEN.buyuk, "kahraman");
    expect(k.px).toBeLessThan(30);
    expect(b.px).toBeGreaterThanOrEqual(k.px);
    for (const s of [k, b]) if (!s.uyari) expect(s.satirlar.length).toBeLessThanOrEqual(3);
  });
  it("liste maddesi en çok iki satır; balon en çok üç", () => {
    for (const g of Object.values(GEN)) {
      const l = almancaBoyut("Was möchten Sie trinken, einen Kaffee oder einen Tee?", g, "liste");
      if (!l.uyari) expect(l.satirlar.length).toBeLessThanOrEqual(2);
      expect(l.px).toBeLessThanOrEqual(22);
      const b = almancaBoyut(UZUN, g * 0.86, "balon");
      if (!b.uyari) expect(b.satirlar.length).toBeLessThanOrEqual(3);
    }
  });
  it("uzun bileşik kelime kabı taşmaz: taşacak basamak seçilmez", () => {
    for (const g of Object.values(GEN)) {
      const s = almancaBoyut(BILESIK, g, "kahraman");
      expect(metinGenisligi("Krankenversicherungskarte", s.px)).toBeLessThanOrEqual(g);
      expect(s.uyari).toBeNull();
    }
  });
  it("tek başına kalan kısa kelime ('am') ve tek kelimelik son satır yetimdir", () => {
    expect(yetimVar(["Wir treffen uns morgen", "am"])).toBe(true);
    expect(yetimVar(["Wir treffen uns", "morgen"])).toBe(true);
    expect(yetimVar(["Ich komme morgen", "um neun."])).toBe(false);
    expect(yetimVar(["Hallo"])).toBe(false);
    expect(yetimVar(["Die", "Krankenversicherungskarte liegt", "auf dem Tisch."])).toBe(false);
    for (const g of Object.values(GEN)) expect(yetimVar(almancaBoyut(AM, g, "kahraman").satirlar)).toBe(false);
  });
  it("dengeli kırılım satır sayısını artırmaz, satırları eşitler", () => {
    const s = dengeliKir(UZUN, 22, GEN.orta);
    const en = s.map((x) => metinGenisligi(x, 22));
    expect(Math.max(...en) - Math.min(...en)).toBeLessThan(GEN.orta * 0.5);
  });
  it("okuma bağlamı satır sınırı tanımaz, 22 px'ten başlar", () => {
    const s = almancaBoyut(`${UZUN} ${UZUN} ${UZUN}`, GEN.orta, "okuma");
    expect(s.px).toBe(22);
    expect(s.satirlar.length).toBeGreaterThan(3);
  });
  it("hiçbir basamak tutmazsa en küçük basamak ve kusur döner", () => {
    const s = almancaBoyut(UZUN + " " + UZUN, GEN.kucuk, "kahraman");
    expect(s.px).toBe(19);
    expect(s.uyari).toBe("satir");
  });
  it("düğme yazısı 17 px sığmazsa 15 px", () => {
    expect(dugmeBoyut("Kontrol et", 300)).toBe(17);
    expect(dugmeBoyut("Türkçesini göster ve yeniden dinle", 150)).toBe(15);
  });
});

describe("almancaBoyut üst sınırı (AyniBoy)", () => {
  it("üst sınır en büyük basamağı keser; sınırın altında kurallar yine geçerli", () => {
    const serbest = almancaBoyut("Ich habe einen Bruder.", 330, "balon");
    expect(serbest.px).toBe(26);
    expect(almancaBoyut("Ich habe einen Bruder.", 330, "balon", undefined, 22).px).toBe(22);
    expect(almancaBoyut("Ich habe einen Bruder.", 330, "balon", undefined, 24).px).toBe(22);
  });
  it("sınır bütün basamakların altındaysa en küçük basamak döner", () => {
    expect(almancaBoyut("Guten Tag!", 330, "kahraman", undefined, 10).px).toBe(19);
  });
});
