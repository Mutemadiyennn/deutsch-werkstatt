/**
 * K-46a: geri bildirim neyin yanlış olduğunu söyler. Düzeltilen yanlış (2) · yanlış çift listesi (2) · boşlukta öğrencinin cevabı ve
 * doğrusu (2) · çoklu seçim (2) · çok kabul (1) · sıra bağımsız küme (2) · etiketli seçenek (1).
 */
import { describe, expect, it } from "vitest";
import type { Adim } from "./kitapTur.ts";
import {
  boslukHavuzu, boslukKumesi, boslukSecenekleri, degerlendir, dogruCevap, ekranlar, esleHukmu, etiketliMi, hukumPuani, ilerle, kumeKullanilan, kumeTekrar, ogeCevabi,
  ozet, secimSirasi, yeniKonum, DOGRU_PUAN
} from "./kitapOyna.ts";

type G = Adim["govde"];
const adim = (govde: G, id = "kb-01-A-9"): Adim => ({ id, kaynak: "kb", evre: "alistir", kulvar: "dil", sure_sn: 60, yonerge_tr: "Dene.", govde });
type EsleG = Extract<G, { tur: "esle" }>;
type BoslukG = Extract<G, { tur: "bosluk" }>;
const esle = (n: number): EsleG => ({ tur: "esle", sol: Array.from({ length: n }, (_, i) => `Wort${i}`), sag: Array.from({ length: n }, (_, i) => `kelime${i}`), ciftler: Array.from({ length: n }, (_, i) => [i, i] as [number, number]) });
const dogruCiftler = (g: EsleG) => g.ciftler.map(([l, r]) => [l, r] as [number, number]);

describe("K-46a md. 6: düzeltilen yanlış, yanlış sayılmaz", () => {
  it("eşleştirmede yanlış dokunuştan sonra hepsi doğru bitti: doğru, düzeltildi, puan ilk deneme oranıyla azalır, özet doğru sayar", () => {
    const g = esle(4);
    const h = degerlendir(adim(g), 0, { tur: "esle", ciftler: [...dogruCiftler(g), [1, 2]] });
    expect(h.dogru).toBe(true);
    expect(h.duzeltildi).toBe(true);
    expect(h.ilkOran).toBe(0.75);
    expect(hukumPuani(h)).toBeLessThan(DOGRU_PUAN);
    expect(hukumPuani(h)).toBeGreaterThan(0);
    // çekmece ilk denemede karıştırılan çifti gösterir (doğru çiftler yinelenmez)
    expect(h.ayrinti).toEqual({ tur: "esle", toplam: 4, dogruSayi: 3, yanlis: [{ sol: "Wort1", senin: "kelime2", dogru: "kelime1" }] });
    const a = adim(g); const b = { adimlar: [a] };
    const k = ilerle(yeniKonum(), ekranlar(b), b.adimlar, h);
    expect(ozet(k)).toMatchObject({ dogru: 1, toplam: 1 });
  });
  it("tekrar kuyruğuna yalnız ilk denemede yanlış eşlenen çiftler girer; yanlışsız eşleştirme düzeltilmiş sayılmaz", () => {
    const g = esle(5);
    const h = esleHukmu(g, [...dogruCiftler(g), [3, 0], [3, 1], [0, 4]]);
    expect(h.tekrar).toEqual([{ ek: "s0", cevap: "Wort0 – kelime0" }, { ek: "s3", cevap: "Wort3 – kelime3" }]);
    const temiz = esleHukmu(g, dogruCiftler(g));
    expect(temiz).toMatchObject({ dogru: true });
    expect(temiz.duzeltildi).toBeUndefined();
    expect(temiz.tekrar).toBeUndefined();
    expect(hukumPuani(temiz)).toBe(DOGRU_PUAN);
  });
});

describe("K-46a md. 1: eşleştirmede yalnız yanlış çiftler", () => {
  it("yanlış eşlenen çift öğrencinin eşlemesi ve doğrusuyla; doğru çiftler sayılır; doğrusu bütün anahtar değil", () => {
    const g = esle(4);
    // zar oyunu gibi her çifte tek cevap: 1 ve 2 yer değiştirdi
    const h = degerlendir(adim(g), 0, { tur: "esle", ciftler: [[0, 0], [1, 2], [2, 1], [3, 3]] });
    expect(h.dogru).toBe(false);
    expect(h.ayrinti).toEqual({ tur: "esle", toplam: 4, dogruSayi: 2, yanlis: [{ sol: "Wort1", senin: "kelime2", dogru: "kelime1" }, { sol: "Wort2", senin: "kelime1", dogru: "kelime2" }] });
    expect(h.dogrusu).toBe("Wort1 – kelime1 · Wort2 – kelime2");
    expect(h.dogrusu).not.toContain("Wort0");
  });
  it("17 çiftte 6 yanlış ve 1 eşlenmemiş: yedi satırın hepsi ayrıntıda (çekmece dördünü gösterir), eşlenmemiş çift '—' ile yanlış", () => {
    const g = esle(17);
    const s = dogruCiftler(g).map(([l, r]) => (l < 6 ? [l, (r + 1) % 17] as [number, number] : [l, r] as [number, number])).filter(([l]) => l !== 16);
    const h = esleHukmu(g, s);
    expect(h.dogru).toBe(false);
    const a = h.ayrinti as Extract<NonNullable<typeof h.ayrinti>, { tur: "esle" }>;
    expect(a.yanlis).toHaveLength(7);
    expect(a.yanlis[6]).toEqual({ sol: "Wort16", senin: "—", dogru: "kelime16" });
    expect(a.dogruSayi).toBe(10);
    expect(h.tekrar).toHaveLength(7);
  });
});

describe("K-46a md. 1: boşlukta öğrencinin cevabı ve doğrusu", () => {
  it("yanlışta ayrıntı: öğrencinin yazdığı, doğrusu ve cümlenin iki yanı (konuşan adı düşer)", () => {
    const g: BoslukG = { tur: "bosluk", ogeler: [{ no: "1", once: "Lara: Guten Morgen, ich", sonra: "Lara.", kabul: ["heiße"] }] };
    const h = degerlendir(adim(g), 0, { tur: "bosluk", metin: " bin " });
    expect(h.dogru).toBe(false);
    expect(h.ayrinti).toEqual({ tur: "bosluk", once: "Guten Morgen, ich", senin: "bin", dogrular: ["heiße"], fazla: false, sonra: "Lara." });
    expect(h.dogrusu).toBe("heiße");
    // doğruda ayrıntı yok
    expect(degerlendir(adim(g), 0, { tur: "bosluk", metin: "heiße" }).ayrinti).toBeUndefined();
  });
  it("ümlautu unutulan cevapta not tam bu yanlışı söyler; uzun bağlam kırpılır", () => {
    const uzun = "Das ist eine sehr lange Einleitung mit vielen Wörtern, und am Ende sagt sie:";
    const g: BoslukG = { tur: "bosluk", ogeler: [{ no: "1", once: uzun, sonra: "und dann geht sie nach Hause zu ihrer Familie.", kabul: ["Tschüs"] }, { no: "2", kabul: ["schön"] }] };
    const h = degerlendir(adim(g), 1, { tur: "bosluk", metin: "schon" });
    expect(h.dogru).toBe(false);
    expect(h.not).toBeTruthy();
    const b = degerlendir(adim(g), 0, { tur: "bosluk", metin: "Hallo" }).ayrinti as Extract<NonNullable<ReturnType<typeof degerlendir>["ayrinti"]>, { tur: "bosluk" }>;
    expect(b.once.startsWith("…")).toBe(true);
    expect(b.once.length).toBeLessThanOrEqual(46);
    expect(b.once.endsWith("sagt sie:")).toBe(true);
    expect(b.sonra.endsWith("…")).toBe(true);
  });
});

describe("K-46a md. 1: çoklu seçim", () => {
  const g: Extract<G, { tur: "sec" }> = { tur: "sec", ogeler: [{ no: "1", secenekler: ["A, Lara: Ich bin Lara.", "B, Tom: Ich heißt Tom.", "C, Eva: Ich komme aus Wien.", "D, Ben: Mein Name Ben."], dogru: [0, 2] }] };
  it("işaretlenen ama yanlış olan ve kaçırılan ayrı; doğrusu kaçırılanlar", () => {
    const h = degerlendir(adim(g), 0, { tur: "sec", secilen: [0, 1] });
    expect(h.dogru).toBe(false);
    expect(h.ayrinti).toEqual({ tur: "sec", yanlis: ["B, Tom: Ich heißt Tom."], kacan: ["C, Eva: Ich komme aus Wien."] });
    expect(h.dogrusu).toBe("C, Eva: Ich komme aus Wien.");
  });
  it("hepsi doğru işaretlenince ayrıntı yok; tek doğrulu seçimde yanlış eskisi gibi (yalnız doğrusu)", () => {
    expect(degerlendir(adim(g), 0, { tur: "sec", secilen: [2, 0] })).toMatchObject({ dogru: true });
    expect(degerlendir(adim(g), 0, { tur: "sec", secilen: [2, 0] }).ayrinti).toBeUndefined();
    const tek: Extract<G, { tur: "sec" }> = { tur: "sec", ogeler: [{ no: "1", secenekler: ["Hallo", "Tschüs"], dogru: [1] }] };
    const h = degerlendir(adim(tek), 0, { tur: "sec", secilen: [0] });
    expect(h).toMatchObject({ dogru: false, dogrusu: "Tschüs" });
    expect(h.ayrinti).toBeUndefined();
  });
});

describe("K-46a md. 2: birden çok kabul", () => {
  it("bütün kabul biçimleri (yazımca aynılar bir kez), en çok üç; fazlası işaretli", () => {
    const g: BoslukG = { tur: "bosluk", ogeler: [{ no: "1", kabul: ["Tschüs", "tschüs", "Gute Nacht", "Auf Wiedersehen", "Bis bald"] }] };
    const b = degerlendir(adim(g), 0, { tur: "bosluk", metin: "Hallo" }).ayrinti;
    expect(b).toMatchObject({ tur: "bosluk", dogrular: ["Tschüs", "Gute Nacht", "Auf Wiedersehen"], fazla: true });
    const iki: BoslukG = { tur: "bosluk", ogeler: [{ no: "1", kabul: ["Tschüs", "Gute Nacht"] }] };
    expect(degerlendir(adim(iki), 0, { tur: "bosluk", metin: "x" }).ayrinti).toMatchObject({ dogrular: ["Tschüs", "Gute Nacht"], fazla: false });
  });
});

describe("K-46a md. 3: sıra bağımsız küme", () => {
  const kume: BoslukG = { tur: "bosluk", ogeler: [{ no: "a", once: "Abschied:", kabul: ["Tschüs", "Gute Nacht"] }, { no: "b", kabul: ["Tschüs", "Gute Nacht"] }, { no: "c", once: "Gruß:", kabul: ["Hallo"] }] };
  it("aynı kabul kümesi taşıyan öğeler havuzdur, sıra önemsiz; aynı tek cevabı isteyen öğeler küme değildir", () => {
    expect(boslukKumesi(kume, 0)).toEqual([0, 1]);
    expect(boslukKumesi(kume, 2)).toBeNull();
    expect(boslukKumesi({ tur: "bosluk", ogeler: [{ no: "a", kabul: ["habe"] }, { no: "b", kabul: ["habe"] }] }, 0)).toBeNull();
    // ilk öğeye kümenin ikinci cevabı, ikinci öğeye birincisi: ikisi de doğru
    expect(degerlendir(adim(kume), 0, { tur: "bosluk", metin: "Gute Nacht" }).dogru).toBe(true);
    expect(degerlendir(adim(kume), 1, { tur: "bosluk", metin: "Tschüs" }, ["Gute Nacht"]).dogru).toBe(true);
  });
  it("aynı cevap ikinci kez: tekrar sayılır (yanlış değil); doğrusu, şık, havuz ve e2e cevabı kullanılmamış cevaptan", () => {
    const kullanilan = kumeKullanilan(kume, 1, { 0: "Gute Nacht" });
    expect(kullanilan).toEqual(["Gute Nacht"]);
    expect(kumeTekrar(kume, 1, "gute nacht", kullanilan)).toBe(true);
    expect(kumeTekrar(kume, 1, "Tschüs", kullanilan)).toBe(false);
    expect(kumeTekrar(kume, 2, "Gute Nacht", kullanilan)).toBe(false);
    expect(dogruCevap(adim(kume), 1, kullanilan)).toEqual({ tur: "bosluk", metin: "Tschüs" });
    const yanlis = degerlendir(adim(kume), 1, { tur: "bosluk", metin: "Hallo" }, kullanilan);
    expect(yanlis.ayrinti).toMatchObject({ dogrular: ["Tschüs"] });
    const sik = boslukSecenekleri(kume, 1, "t", kullanilan)!;
    expect(sik).toContain("Tschüs");
    expect(sik).not.toContain("Gute Nacht");
    expect(boslukHavuzu(kume, "t")!.sort()).toEqual(["Gute Nacht", "Hallo", "Tschüs"]);
    // tablo satırlarında öğrencinin verdiği biçim; cevaplanmamış üye kalan biçimi gösterir (aynı biçim iki satırda yok)
    expect([ogeCevabi(kume, 0, { 0: "Gute Nacht" }), ogeCevabi(kume, 1, { 0: "Gute Nacht" }), ogeCevabi(kume, 2, {})]).toEqual(["Gute Nacht", "Tschüs", "Hallo"]);
    expect([ogeCevabi(kume, 0, {}), ogeCevabi(kume, 1, {})]).toEqual(["Tschüs", "Gute Nacht"]);
  });
});

describe("K-46a md. 4: etiketli seçenek karışmaz", () => {
  it("'A:', 'B)', '1.' gibi etiketle başlayan seçenekler paketteki sırada; etiketsizler karışır", () => {
    const et = ["A: Ich bin Lara.", "B: Ich heiße Tom.", "C: Ich komme aus Wien.", "D: Mein Name ist Ben."];
    expect(etiketliMi(et)).toBe(true);
    expect(etiketliMi(["1. Hallo", "2) Tschüs", "3. Danke"])).toBe(true);
    expect(etiketliMi(["Anna", "Bern"])).toBe(false);
    for (const t of ["x", "y", "z", "q"]) expect(secimSirasi(et, t)).toEqual([0, 1, 2, 3]);
    const duz = ["Hallo", "Tschüs", "Danke", "Bitte", "Gern"];
    expect(["x", "y", "z", "q"].some((t) => secimSirasi(duz, t).join() !== "0,1,2,3,4")).toBe(true);
  });
});
