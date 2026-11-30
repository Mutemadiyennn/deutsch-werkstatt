import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BREZI_SADE_BOY, KARAKTERLER, breziSecim, geriBildirimBasligi, karakterBul, mikrofonMetni, type BreziPoz, type GeriBildirimTur, type MikDurum } from "./secim.ts";

const world = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../content/v2/world/world.json", import.meta.url)), "utf8")) as { characters: { id: string; name: string }[] };

describe("KarakterYuzu kimlik eşlemesi", () => {
  it("12 kalıcı karakterin hepsi WORLD'deki kimlikle birebir", () => {
    expect(KARAKTERLER).toHaveLength(12);
    expect(KARAKTERLER.map((k) => k.kim).sort()).toEqual(world.characters.map((c) => c.id).sort());
    expect(new Set(KARAKTERLER.map((k) => k.cizim)).size).toBe(12);
  });
  it.each(KARAKTERLER.map((k) => [k.kim, k.cizim] as const))("%s → %s çizimi", (kim, cizim) => {
    expect(karakterBul(kim)?.cizim).toBe(cizim);
    expect(karakterBul(kim.slice(3))?.kim).toBe(kim);
    expect(karakterBul(` ${kim.toUpperCase()} `)?.kim).toBe(kim);
  });
  it("görünen kısa ad WORLD'deki soyadını ya da takma adı taşır", () => {
    for (const k of KARAKTERLER) {
      const tam = world.characters.find((c) => c.id === k.kim)!.name;
      const ozel = k.ad.replace(/^(Frau|Herr|Dr\.) /, "");
      expect(tam).toContain(ozel);
    }
  });
  it.each([undefined, null, "", "ogrenci", "der Verkäufer", "ch:...", "ch:yok", "rosa"])("bilinmeyen kimlik (%s) → nötr yüz", (kim) => {
    expect(karakterBul(kim)).toBeNull();
  });
});

describe("Brezi duruş ve boyut seçimi", () => {
  const POZ: [BreziPoz, string][] = [["bekleyen", "bekleyen"], ["isaretEden", "isaret"], ["sevinen", "sevinen"], ["cesaretVeren", "cesaret"], ["dinleyen", "dusunen"]];
  it.each(POZ)("%s → %s çizimi", (poz, cizim) => { expect(breziSecim(poz).cizim).toBe(cizim); });
  it("varsayılan: bekleyen, 64 px, ayrıntılı", () => { expect(breziSecim()).toEqual({ cizim: "bekleyen", boy: 64, sade: false, ayna: false }); });
  it("32 px ve altı sade sürüm; üstü ayrıntılı", () => {
    expect(BREZI_SADE_BOY).toBe(32);
    expect(breziSecim("sevinen", 24).sade).toBe(true);
    expect(breziSecim("sevinen", 32).sade).toBe(true);
    expect(breziSecim("sevinen", 33).sade).toBe(false);
    expect(breziSecim("sevinen", 150).sade).toBe(false);
  });
  it("boy en az 16 px, tamsayı; geçersiz boy 64", () => {
    expect(breziSecim("bekleyen", 4).boy).toBe(16);
    expect(breziSecim("bekleyen", 40.6).boy).toBe(41);
    expect(breziSecim("bekleyen", Number.NaN).boy).toBe(64);
  });
  it("yalnız işaret eden yöne bakar: sol aynalanır, sağ ve diğer duruşlar aynalanmaz", () => {
    expect(breziSecim("isaretEden", 64, "sol").ayna).toBe(true);
    expect(breziSecim("isaretEden", 64, "sag").ayna).toBe(false);
    expect(breziSecim("sevinen", 64, "sol").ayna).toBe(false);
  });
});

describe("MikrofonDugmesi durum → etiket ve aria", () => {
  const DURUM: MikDurum[] = ["bos", "dinliyor", "isliyor", "hata"];
  it("her durumun ayrı etiketi ve ayrı erişilebilir adı var", () => {
    const m = DURUM.map(mikrofonMetni);
    expect(new Set(m.map((x) => x.etiket)).size).toBe(4);
    expect(new Set(m.map((x) => x.aria)).size).toBe(4);
    for (const x of m) { expect(x.etiket.trim()).not.toBe(""); expect(x.aria.trim()).not.toBe(""); }
  });
  it("dinlerken dur simgesi ve bitir eylemi; işlerken meşgul; basılı bilgisi yok (ad eylemi söyler)", () => {
    expect(mikrofonMetni("dinliyor")).toMatchObject({ mesgul: false, simge: "dur", aria: "Konuşmayı bitir" });
    expect(mikrofonMetni("isliyor")).toMatchObject({ mesgul: true });
    expect(mikrofonMetni("bos")).toMatchObject({ mesgul: false, simge: "mik", aria: "Konuşmaya başla" });
    expect(mikrofonMetni("hata")).toMatchObject({ mesgul: false, aria: "Yeniden konuş" });
    for (const d of ["bos", "dinliyor", "isliyor", "hata"] as const) expect(mikrofonMetni(d)).not.toHaveProperty("basili");
  });
});

describe("GeriBildirimPaneli tür → başlık", () => {
  it.each([
    ["dogru", "Çok iyi! Tam böyle söylenir.", "ok", "status"],
    ["yakin", "Az kaldı", "bad", "alert"],
    ["yanlis", "Olmadı, birlikte bakalım", "bad", "alert"],
    ["denetlenemedi", "Bunu şimdi denetleyemedim", "notr", "status"]
  ] as [GeriBildirimTur, string, string, string][])("%s → %s", (tur, baslik, sinif, rol) => {
    expect(geriBildirimBasligi(tur)).toMatchObject({ baslik, sinif, rol });
  });
  it("\"Az kaldı\" yalnız yakın cevapta (PM-198 G3 c)", () => {
    const hepsi: GeriBildirimTur[] = ["dogru", "yakin", "yanlis", "denetlenemedi"];
    expect(hepsi.filter((t) => geriBildirimBasligi(t).baslik.includes("Az kaldı"))).toEqual(["yakin"]);
  });
  it("öğrenciye görünen metinde =, +, → yok", () => {
    const metin = [...(["dogru", "yakin", "yanlis", "denetlenemedi"] as GeriBildirimTur[]).map((t) => geriBildirimBasligi(t).baslik),
      ...(["bos", "dinliyor", "isliyor", "hata"] as MikDurum[]).flatMap((d) => [mikrofonMetni(d).etiket, mikrofonMetni(d).aria])];
    for (const t of metin) expect(t).not.toMatch(/[=+→]/);
  });
});
