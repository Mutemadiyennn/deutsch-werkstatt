import { describe, expect, it } from "vitest";
import { Paket, type Adim } from "./kitap.ts";
import { adimMetinleri, cumleNormal, kulvarPayi, paketAdimlari, paketDenetle, type KitapDenetleSecenek } from "./kitapDenetle.ts";
import { KITAP_ORNEK, KITAP_ORNEK_SECENEK } from "./kitapOrnek.ts";

const kopya = (): Paket => structuredClone(KITAP_ORNEK);
const adim = (p: Paket, id: string): Adim => paketAdimlari(p).find((a) => a.id === id)!;

describe("kitap paketi: sahte örnek ünite (K-3)", () => {
  it("şemadan geçer; 2 bölüm, 11 gövde türünün her biri en az bir kez", () => {
    expect(Paket.safeParse(KITAP_ORNEK).success).toBe(true);
    expect(KITAP_ORNEK.bolumler).toHaveLength(2);
    const turler = new Set(paketAdimlari(KITAP_ORNEK).map((a) => a.govde.tur));
    expect([...turler].sort()).toEqual(["bilgi", "bosluk", "dikte", "esle", "konus", "metinde_isaretle", "partner", "sec", "sirala", "tekrarla", "yaz"]);
  });
  it("denetleyiciden bütün seçeneklerle 0 bulguyla geçer", () => {
    expect(paketDenetle(KITAP_ORNEK, KITAP_ORNEK_SECENEK)).toEqual([]);
  });
  it("kulvar payları sınırların içinde", () => {
    const p = kulvarPayi(paketAdimlari(KITAP_ORNEK));
    expect(p.girdi).toBeGreaterThanOrEqual(0.25); expect(p.girdi).toBeLessThanOrEqual(0.35);
    expect(p.uretim).toBeGreaterThanOrEqual(0.25); expect(p.dil).toBeLessThanOrEqual(0.35); expect(p.akicilik).toBeGreaterThanOrEqual(0.1);
  });
  it("cümle biçimi: büyük harf ve noktalama farkı sayılmaz; boşluklu cümle ilk kabulle birleşir", () => {
    expect(cumleNormal("Der Zug, kommt!")).toBe(cumleNormal("der zug kommt"));
    expect(adimMetinleri(adim(KITAP_ORNEK, "kb-01-A-2")).map(cumleNormal)).toContain(cumleNormal("Wir treffen uns am Bahnhof."));
    expect(adimMetinleri(adim(KITAP_ORNEK, "ub-01-1.1")).map(cumleNormal)).toContain(cumleNormal("Wir treffen uns am Bahnhof."));
  });
});

/** Her kural için bir bozuk örnek: paketi bozan işlev ve gerekirse seçenek değişikliği */
const BOZUK: { kural: number; ad: string; boz: (p: Paket, s: KitapDenetleSecenek) => void }[] = [
  { kural: 1, ad: "adım iki günde", boz: (p) => { p.gunler[1]!.adimlar.push("kb-01-A-1a"); } },
  { kural: 2, ad: "beklenen madde pakette yok", boz: (_p, s) => { s.beklenen = ["kb-01-A-1a", "kb-01-C-1"]; } },
  { kural: 3, ad: "boş kabul", boz: (p) => { const g = adim(p, "kb-01-A-2").govde; if (g.tur === "bosluk") g.ogeler[0]!.kabul = ["  "]; } },
  { kural: 4, ad: "medya rafta yok", boz: (p) => { adim(p, "kb-01-A-1b").medya!.ses = "a2/ses/kb-1-99.mp3"; } },
  { kural: 5, ad: "kutu sayfadan taşıyor", boz: (p) => { adim(p, "kb-01-A-1a").kutu = [0.5, 0.5, 0.6, 0.2]; } },
  { kural: 6, ad: "seçme adımında uyarlama", boz: (p) => { adim(p, "kb-01-A-1b").uyarlama = { neden: "sinif", not_tr: "x" }; } },
  { kural: 7, ad: "dil kulvarı şişkin", boz: (p) => { adim(p, "kb-01-A-2").sure_sn = 900; } },
  { kural: 8, ad: "ünite cümlesi pakette yok", boz: (_p, s) => { s.cumleler = [...(s.cumleler ?? []), "Das Wetter ist heute schön."]; } },
  { kural: 9, ad: "başlıkta yasak sözcük", boz: (p) => { p.baslik_de = "Yasaksoz Einheit"; } }
];

describe("kitap denetleyicisi: her kural için bozuk örnek (K-3 kabul 3)", () => {
  for (const b of BOZUK) {
    it(`kural ${b.kural}: ${b.ad}`, () => {
      const p = kopya(), s: KitapDenetleSecenek = structuredClone(KITAP_ORNEK_SECENEK);
      b.boz(p, s);
      const bulgu = paketDenetle(p, s);
      expect(bulgu.length).toBeGreaterThan(0);
      expect(new Set(bulgu.map((x) => x.kural))).toEqual(new Set([b.kural]));
    });
  }
  it("9 kuralın 9'u ayrı bir bozuk örnekle sınanıyor", () => {
    expect(BOZUK.map((b) => b.kural)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it("şemaya uymayan paket yalnız 1. kural bulgusu verir ve öteki kurallara geçmez", () => {
    const b = paketDenetle({ surum: 1, seviye: "A2" });
    expect(b.length).toBeGreaterThan(0); expect(b.every((x) => x.kural === 1)).toBe(true);
  });
  it("ek denetimler: kimlik öneki, kapalı türlerde dizin, dikte sessiz, kullanılmayan ses, sayfasız kitap adımı", () => {
    const p = kopya();
    const s = adim(p, "kb-01-A-1b").govde; if (s.tur === "sec") s.ogeler[0]!.dogru = [4];
    const r = adim(p, "ub-01-1.1").govde; if (r.tur === "sirala") r.dogru = [0, 0, 1, 2];
    delete adim(p, "ek-01-B-01").medya;
    delete adim(p, "kb-01-B-2").sayfa;
    const b = paketDenetle(p, { ...KITAP_ORNEK_SECENEK, beklenen: { ...KITAP_ORNEK_SECENEK.beklenen as object, maddeler: [], videolar: ["v01", "v02"] } });
    expect(b.filter((x) => x.kural === 3).map((x) => x.adim)).toEqual(["kb-01-A-1b", "ub-01-1.1"]);
    expect(b.some((x) => x.kural === 4 && x.adim === "ek-01-B-01")).toBe(true);
    expect(b.some((x) => x.kural === 4 && x.ileti.includes("v02"))).toBe(true);
    expect(b.some((x) => x.kural === 5 && x.adim === "kb-01-B-2")).toBe(true);
    const q = kopya(); adim(q, "kb-01-A-3").id = "ub-01-A-3"; q.gunler[1]!.adimlar[1] = "ub-01-A-3";
    expect(paketDenetle(q).filter((x) => x.kural === 1).map((x) => x.adim)).toEqual(["ub-01-A-3", "kb-01-A-3"]); // önek + kelimenin geçiş adresi
  });
  it("yasak sözcük bulgusu sözcüğün kendisini yazmaz (liste gizli tarafta)", () => {
    const p = kopya(); adim(p, "kb-01-A-1b").medya!.ses = "a2/ses/yasaksoz-1.mp3";
    const b = paketDenetle(p, { yasak: ["YASAKSOZ"] });
    expect(b).toHaveLength(1); expect(b[0]!.ileti).toMatch(/dosya adı/); expect(b[0]!.ileti.toLowerCase()).not.toContain("yasaksoz");
  });
});
