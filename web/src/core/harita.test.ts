import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { genelAdlarAyikla, kumeDizini } from "@dw/shared";
import { loadContent, ROOT } from "../../../content/tools/load.ts";
import { planGun } from "./akis.ts";
import { planBol } from "./durakBol.ts";
import { yeniKayit } from "./akisKayit.ts";
import { akisOzeti } from "../services/akisOzet.ts";
import { altinDuraklari, breziSozu, dugumEtiketi, durakAdi, gunSahnesi, gunSuresi, haritaDugumleri, ilkKelimeler, sahneYeri, UST_USTE_SATIR, ustUsteDogru } from "./harita.ts";
import { durakKelimeleri } from "../services/akisOzet.ts";
import POLICY from "../policy.json" with { type: "json" };
import type { Adim, AkisOzet } from "./gun.ts";

const A = (id: string, tur: Adim["tur"], ek: Partial<Adim> = {}): Adim => ({ seans: 1, tur, id, title_tr: id, href: `#/${id}`, bitti: false, hazir: true, ...ek });
const g = { day: 2, adimlar: [A("bahce:2", "bahce"), A("m1:02:a1", "medya", { alt: "ses" }), A("prova:2", "prova")] };
const ozet: AkisOzet = {
  durak: 2, adim: 3, biten: ["m1:2:ses", "m1:02:h1/1"], altin: ["m1:02:h1/1"],
  duraklar: [
    { id: "m1:2:ses", tur: "ses", title_tr: "Sesler", tahmini_dk: 3 },
    { id: "m1:02:h1/1", tur: "halka", title_tr: "Gün ve saat 1/3", tahmini_dk: 4, bolum: { no: 1, toplam: 3 }, madde: 10, kelimeler: ["Montag", "Dienstag", "Mittwoch", "Uhr"] },
    { id: "m1:02:h1/2", tur: "halka", title_tr: "Gün ve saat 2/3", tahmini_dk: 4, bolum: { no: 2, toplam: 3 }, madde: 10, kelimeler: ["Donnerstag", "Freitag"] },
    { id: "m1:02:h1", tur: "halka", title_tr: "Gün ve saat 3/3", tahmini_dk: 4.4, bolum: { no: 3, toplam: 3 }, madde: 10, kelimeler: ["Samstag", "Sonntag", "Woche", "heute", "morgen"] },
    { id: "m1:2:prova", tur: "prova", title_tr: "Prova", tahmini_dk: 5 },
    { id: "m1:2:gunsonu", tur: "gunsonu", title_tr: "Gün sonu", tahmini_dk: 2 }
  ]
};

describe("harita düğümleri (A1, PM-192 parçalar)", () => {
  it("kayıt yoksa adımlar kendi sırasıyla, parçasız; BAŞLA'nın adımı etkin", () => {
    const n = haritaDugumleri(g, undefined, "bahce:2");
    expect(n.map((x) => [x.adim.id, x.durum, x.temsil])).toEqual([["bahce:2", "etkin", true], ["m1:02:a1", "gelmemis", true], ["prova:2", "gelmemis", true]]);
  });
  it("akış sırası; bölünmüş halka ayrı düğümler; tek sözleşme düğümü BAŞLA'nın parçası; yarım halka oranı; altın", () => {
    const n = haritaDugumleri({ ...g, adimlar: g.adimlar.map((a) => (a.id === "m1:02:a1" ? { ...a, bitti: true } : a)) }, ozet, "bahce:2", new Set(ozet.altin));
    expect(n.map((x) => x.anahtar)).toEqual(["m1:02:a1", "bahce:2@m1:02:h1/1", "bahce:2@m1:02:h1/2", "bahce:2@m1:02:h1", "prova:2"]);
    expect(n.map((x) => x.durum)).toEqual(["tamam", "altin", "yarim", "gelmemis", "gelmemis"]);
    expect(n.filter((x) => x.adim.id === "bahce:2" && x.temsil).map((x) => x.durak?.id)).toEqual(["m1:02:h1/2"]);
    expect(n[2]!.oran).toBeCloseTo(0.3);
    // PM-205 md. 2: biten = kendi ilk kelimeleri (Almanca); yarım = "M dk kaldı"; bekleyen = "N kelime · M dk"; alt satırlar yinelenmez
    expect(dugumEtiketi(n[1]!)).toEqual({ ad: "Kelimeler 1/3", alt: "Montag, Dienstag, Mittwoch", de: true });
    expect(dugumEtiketi(n[2]!).alt).toBe("3 dk kaldı");
    expect(dugumEtiketi(n[3]!).alt).toBe("5 kelime · 4 dk");
    expect(new Set(n.slice(1, 4).map((x) => dugumEtiketi(x).alt)).size).toBe(3);
    expect(breziSozu(n[2], true)).toBe("Kaldığın yerden: 3 dk kaldı.");
  });
  it("adımın bütün parçaları bitmişse sözleşme düğümü son parça", () => {
    const o = { ...ozet, durak: 4, adim: 0, biten: ozet.duraklar.slice(0, 4).map((d) => d.id) };
    const n = haritaDugumleri({ ...g, adimlar: g.adimlar.map((a) => (a.tur === "bahce" ? { ...a, akisTamam: true } : a)) }, o, "prova:2");
    expect(n.filter((x) => x.temsil && x.adim.tur === "bahce").map((x) => x.durak?.id)).toEqual(["m1:02:h1"]);
  });
});

describe("parça alt yazısı ve gün süresi (PM-205 md. 2, 6)", () => {
  it("kelime kartın görünen biçimi (planın `gorunen`ı; kimlikten değil); ilk kelimeler en çok 3 ve kısa; kelimesiz bekleyen parça yalnız süre, biten parça konusu", () => {
    // inceleme #355 P1-1: `lx:mögen#2` "möchten" öğretir, `lx:sie#2` "Sie", `lx:leid` "leidtun"; biçimi planda olmayan kart gösterilmez
    const gorunen = { "lx:mögen#2": "möchten", "lx:sie#2": "Sie", "lx:leid": "leidtun", "lx:Januar": "Januar" };
    expect(durakKelimeleri([{ kartlar: ["lx:mögen#2", "lx:sie#2"] }, { kartlar: ["lx:leid", "lx:mögen#2", "r0:x", "lx:Januar", "lx:yok#3"] }], gorunen)).toEqual(["möchten", "Sie", "leidtun", "Januar"]);
    // eski kayıt (alan yok): kelime yok, kimlikten biçim üretilmez
    expect(durakKelimeleri([{ kartlar: ["lx:mögen#2"] }], undefined)).toEqual([]);
    expect(ilkKelimeler(["Januar", "Februar", "März", "April"])).toBe("Januar, Februar, März");
    expect(ilkKelimeler(["Gute Besserung!", "Wie spät ist es?", "Hallo"])).toBe("Gute Besserung!");
    const yalin = { ...ozet, duraklar: ozet.duraklar.map((d) => { const { kelimeler: _k, ...x } = d; return x; }) };
    const n = haritaDugumleri(g, yalin, "bahce:2");
    expect(dugumEtiketi(n.find((x) => x.durak?.id === "m1:02:h1/1")!).alt).toBe("Gün ve saat");
    expect(dugumEtiketi(n.find((x) => x.durak?.id === "m1:02:h1")!).alt).toBe("4 dk");
  });
  it("durak sonu çekmecesinin 'Sıradaki' adı haritadaki düğüm adıyla aynı kural (inceleme #355 P2-1)", () => {
    const n = haritaDugumleri(g, ozet, "bahce:2");
    for (const x of n.filter((y) => y.durak)) expect(durakAdi(x.durak!)).toBe(dugumEtiketi(x).ad);
    expect(durakAdi({ tur: "halka", title_tr: "Ocaktan nisana 2/4", bolum: { no: 2, toplam: 4 } })).toBe("Kelimeler 2/4");
    expect(durakAdi({ tur: "isinma", title_tr: "Isınma", bolum: { no: 1, toplam: 2 } })).toBe("Isınma 1/2");
    expect(durakAdi({ tur: "dil", title_tr: "Artikel" })).toBe("Dil noktası");
    expect([durakAdi({ tur: "ses", title_tr: "Sesler" }), durakAdi({ tur: "video", title_tr: "x" }), durakAdi({ tur: "prova", title_tr: "x" })]).toEqual(["Dinle", "İzle", "Prova"]);
  });
  it("gün başında 'yaklaşık N dk' (kayıt yoksa paketteki tahmin), gün içinde biten duraklar düşülür ve 'kaldı'; bitmiş gün boş", () => {
    expect(gunSuresi(undefined, 101)).toBe("yaklaşık 101 dk");
    expect(gunSuresi(undefined, undefined)).toBe("");
    expect(gunSuresi({ ...ozet, biten: [] }, 101)).toBe("yaklaşık 22 dk");
    expect(gunSuresi(ozet, 101)).toBe("yaklaşık 15 dk kaldı");
    expect(gunSuresi(ozet, 101, true)).toBe("");
  });
  it("başarı çipi eşiği politikadan (odul.ustuste_min)", () => expect(UST_USTE_SATIR).toBe(POLICY.odul.ustuste_min));
});

describe("yerleşim ve sahne", () => {
  it("yan sahne düğümlerin aynı yanda kaldığı iki satırın öbür yanında; Brezi satırından kaçar", () => {
    expect(sahneYeri([35, 105, 35, -65], null)).toEqual({ satir: 0, yan: "sol" });
    expect(sahneYeri([35, 105, 35, -65], 0)).toEqual({ satir: 1, yan: "sol" });
    expect(sahneYeri([35, -65], 0)).toBeNull();
  });
  it("günün sahnesi ilk ses kaydının konuşanından; kısa ilk satır söz, tür nesne", () => {
    const s = gunSahnesi({ characters: ["ch:brandl"], sesler: [{ id: "x", tur: "sesli-mesaj", speaker: "ch:huber", script: [{ id: "c1", de: "Praxis Dr. Weber!", tr: "…" }] }] as never });
    expect(s).toEqual({ kim: "ch:huber", soz: "Praxis Dr. Weber!", nesne: "telefon" });
    expect(gunSahnesi({ characters: ["ch:brandl"], sesler: [] })).toEqual({ kim: "ch:brandl" });
  });
});

describe("altın ve başarı (PM-191 eki, PM-192 md. 3)", () => {
  const d = { id: "h", tur: "halka", seans: 1, title_tr: "", tahmini_dk: 4, neden: "", adimlar: [{ id: "a1" }, { id: "a2" }, { id: "a3" }] } as never;
  const k = { plan: { gun: 1, surum: 1, tohum: "", duraklar: [d], toplam_dk: 4, neden: [], gevseme: [] }, biten: ["h"], geri: {},
    sonuclar: [{ adim: "a1", kart: "k", dogru: true, yol: "active" as const }, { adim: "a2", kart: "k", dogru: true, yol: "active" as const }, { adim: "a3", kart: "k", dogru: false, yol: "active" as const }, { adim: "a3", kart: "k", dogru: true, yol: "active" as const, kanit: false as const }] };
  it("politika yoksa altın yok", () => expect(altinDuraklari(k, null)).toEqual([]));
  it("ipucusuz üretim doğrusu ≥ eşik ve yanlış ≤ sınır → altın; ipucuyla verilen sayılmaz", () => {
    expect(altinDuraklari(k, { uretim_min: 2, hata_max: 1 })).toEqual(["h"]);
    expect(altinDuraklari(k, { uretim_min: 3, hata_max: 1 })).toEqual([]);
    expect(altinDuraklari(k, { uretim_min: 2, hata_max: 0 })).toEqual([]);
  });
  it("üst üste doğru yalnız durağın adımlarında sayılır", () => {
    expect(ustUsteDogru(k.sonuclar, new Set(["a1", "a2", "a3"]))).toBe(2);
    expect(ustUsteDogru(k.sonuclar, new Set(["a1"]))).toBe(1);
  });
});

describe("içerik taraması: haritadaki her kelime kartın görünen biçimi (inceleme #355 P1-1)", () => {
  // gerçek içerik, 1.–60. günün halkalı günleri; uygulamanın planı (planGun + planBol) ve Bugün/Yol özeti (`akisOzeti`)
  const c = loadContent();
  const genel = genelAdlarAyikla(readFileSync(join(ROOT, "docs/v2/reviews/genel-adlar.md"), "utf8"));
  const temel = c.temel.map((t) => t.data);
  const dn = (c.dn ?? []).flatMap((x) => x.data);
  const dilNoktalari = new Map<string, any>([...c.grammar.map((x) => [x.id, x] as const), ...dn.map((d: any) => [d.id, d] as const)]);
  const dizin = kumeDizini(c.lexemes, temel, c.world, genel, [...c.grammar, ...dn] as any);
  const dersler = new Map(temel.map((t) => [t.id, t]));
  const lex = new Map(c.lexemes.map((l) => [l.id, l]));
  const gunler = c.m1.map((x) => x.data).filter((x) => x.day <= 60 && (x.halkalar?.length ?? 0) > 0).sort((a, b) => a.day - b.day);
  it("1.–60. gün: parça kelimeleri = kartların `de`si, kimlikten türeyen yanlış biçim yok (ör. 19. gün möchten)", () => {
    expect(gunler.length).toBeGreaterThan(40);
    const tumu = new Set<string>();
    for (const x of gunler) {
      const onceK = new Set(gunler.filter((y) => y.day < x.day).flatMap((y) => y.yeni_kartlar));
      const onceD = new Set(gunler.filter((y) => y.day < x.day).flatMap((y) => y.dersler));
      const p = planBol(planGun({ gun: x, dersler, dizin, items: new Map(), oncekiKartlar: onceK, bitenDersler: onceD, dilNoktalari, tohum: `akis:${x.day}`, simdi: new Date("2026-12-01T08:00:00Z") })!);
      const o = akisOzeti(yeniKayit(p));
      p.duraklar.forEach((d, i) => {
        const beklenen = [...new Set(d.adimlar.flatMap((a) => a.kartlar))].filter((k) => k.startsWith("lx:")).map((k) => lex.get(k)!.de);
        if (!["halka", "isinma", "dil"].includes(d.tur)) { expect(o.duraklar[i]!.kelimeler, `${x.day}. gün ${d.id}`).toBeUndefined(); return; }
        expect(o.duraklar[i]!.kelimeler ?? [], `${x.day}. gün ${d.id}`).toEqual(beklenen);
        for (const k of beklenen) tumu.add(k);
      });
    }
    // incelemenin örnekleri gerçekten tarandı ve doğru biçimle görünüyor
    for (const k of ["möchten", "leidtun", "weh (tun)", "deutsch, Deutsch"]) expect(tumu.has(k), k).toBe(true);
  }, 30_000);   // gerçek içerik taraması; yük altında 5 sn yetmiyor (K-12 ön uçuş: tek başına 7,2 sn)
});
