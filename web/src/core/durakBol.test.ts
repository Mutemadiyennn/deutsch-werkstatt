/**
 * PM-192 durak bölme: kural (en çok 12 madde, dengeli, öğretim ile ilk alıştırması aynı parçada, içerik silinmez) ve göç
 * (cihazdaki bölünmemiş kayıt → parçalı kayıt; biten durak biter, yarım durak kaldığı maddeden sürer, hiçbir şey iki kez yazılmaz).
 * Girdi gerçek içerik (1.–14. gün; önceki günlerin kartları ve dersleri bilinir) + uygulamanın tohumu.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { genelAdlarAyikla, kumeDizini } from "@dw/shared";
import { loadContent, ROOT } from "../../../content/tools/load.ts";
import { planGun, politikaHatalari, POLITIKA, type Adim, type Durak, type GunPlani } from "./akis.ts";
import { baglar, BOLME, bolmeNoktalari, durakParcalari, kayitBol, parcaPayi, planBol } from "./durakBol.ts";
import { halkaOzeti, ilerle, simdiki, yeniKayit, type AkisKaydi } from "./akisKayit.ts";
import { gunSonuDurumu, XP, type Ilerleme } from "./gun.ts";
import { akisDersBitti } from "./onceki.ts";

const c = loadContent();
const genel = genelAdlarAyikla(readFileSync(join(ROOT, "docs/v2/reviews/genel-adlar.md"), "utf8"));
const dn = (c.dn ?? []).flatMap((x) => x.data);
const dilNoktalari = new Map<string, { h_tr: string }>([...c.grammar.map((g) => [g.id, g] as const), ...dn.map((d) => [d.id, d] as const)]);
const dizin = kumeDizini(c.lexemes, c.temel.map((t) => t.data), c.world, genel, [...c.grammar, ...dn]);
const dersler = new Map(c.temel.map((t) => [t.data.id, t.data]));
const gunler = c.m1.map((x) => x.data).filter((g) => (g.halkalar?.length ?? 0) > 0 && g.day <= 14).sort((a, b) => a.day - b.day);
const simdi = new Date("2026-12-01T08:00:00Z");
/** eski biçim plan: bölünmemiş (cihazda bugün duran kayıtların planı) */
const eskiPlan = new Map<number, GunPlani>(gunler.map((g) => {
  const onceK = new Set(gunler.filter((x) => x.day < g.day).flatMap((x) => x.yeni_kartlar));
  const onceD = new Set(gunler.filter((x) => x.day < g.day).flatMap((x) => x.dersler));
  return [g.day, planGun({ gun: g, dersler, dizin, items: new Map(), oncekiKartlar: onceK, bitenDersler: onceD, dilNoktalari, tohum: `akis:${g.day}`, simdi })!];
}));
const BOLUNUR = new Set(["halka", "dil", "isinma"]);
const adim = (id: string, tur: Adim["tur"], kartlar: string[] = [], sn = 20): Adim => ({ id, tur, kip: "gor", kartlar, kaynak: "halka", sn, neden: "" });
const durak = (id: string, adimlar: Adim[], ek: Partial<Durak> = {}): Durak => ({ id, tur: "halka", seans: 1, title_tr: "Kelimeler", tahmini_dk: Math.round((adimlar.reduce((s, a) => s + a.sn, 0) / 60) * 10) / 10, adimlar, neden: "", ...ek });

describe("PM-192 kural: policy tek kaynak", () => {
  it("eşikler policy.json'da; bozuk değer politika denetiminde yakalanır", () => {
    expect(POLITIKA.durak_madde_max).toBe(12); expect(POLITIKA.durak_dk_hedef).toEqual([4, 6]);
    expect(BOLME.durak_madde_max).toBe(POLITIKA.durak_madde_max); expect(BOLME.durak_parca_min).toBe(4); expect(BOLME.durak_madde_esnek).toBe(14);
    expect(politikaHatalari(POLITIKA)).toEqual([]);
    expect(politikaHatalari({ ...POLITIKA, durak_madde_max: 5 }).join()).toMatch(/durak_madde_max/);
    expect(politikaHatalari({ ...POLITIKA, durak_madde_esnek: 10 }).join()).toMatch(/durak_madde_esnek/);
    expect(politikaHatalari({ ...POLITIKA, durak_dk_hedef: [6, 4] }).join()).toMatch(/durak_dk_hedef/);
  });
});

describe("PM-192 kural: sentetik duraklar", () => {
  it("26 düz madde dengeli: 9+9+8 (12+12+2 değil); etiket 'Ad n/k'; son parça eski kimliği ve eski anahtarı taşır", () => {
    const d = durak("h1", Array.from({ length: 26 }, (_, i) => adim(`a${i}`, "order")), { eski_anahtar: "m1:bahce:1" });
    const p = durakParcalari(d);
    expect(p.map((x) => x.adimlar.length)).toEqual([9, 9, 8]);
    expect(p.map((x) => x.title_tr)).toEqual(["Kelimeler 1/3", "Kelimeler 2/3", "Kelimeler 3/3"]);
    expect(p.map((x) => x.id)).toEqual(["h1/1", "h1/2", "h1"]);
    expect(p.map((x) => x.eski_anahtar)).toEqual([undefined, undefined, "m1:bahce:1"]);
    expect(p.flatMap((x) => x.adimlar)).toEqual(d.adimlar);
    expect(Math.round(p.reduce((s, x) => s + x.tahmini_dk, 0) * 10) / 10).toBe(d.tahmini_dk);
  });
  it("12 ve altı (kısa süreli) bölünmez; prova, okuma, video, ses ve gün sonu hiç bölünmez", () => {
    expect(durakParcalari(durak("h", Array.from({ length: 12 }, (_, i) => adim(`a${i}`, "order", [], 25))))).toHaveLength(1);
    for (const tur of ["prova", "okuma", "video", "ses", "gunsonu"] as const) expect(durakParcalari(durak("x", Array.from({ length: 30 }, (_, i) => adim(`a${i}`, "order")), { tur }))).toHaveLength(1);
  });
  it("tanıtım ile ilk alıştırması aynı parçada: kesim tanıtımın arkasına düşmez", () => {
    // 13 madde: ideal kesim 6/7; 6. madde tanıtım, alıştırması 9.'da → kesim 9'dan sonra ya da 6'dan önce
    const a = Array.from({ length: 16 }, (_, i) => adim(`a${i}`, "order", [`k${i}`]));
    a[6] = adim("t", "tanit", ["yeni"]); a[7] = adim("o1", "order", ["x"]); a[8] = adim("o2", "gap", ["yeni"]);
    const kes = bolmeNoktalari(a)!;
    for (const j of kes) expect(j <= 6 || j > 8, `kesim ${j}`).toBe(true);
    expect(baglar(a)[6]).toBe(8);
  });
  it("halka sonu eşleştir + sahne ayrılmaz; son parça 4 maddeden kısa kalmaz", () => {
    const a = [...Array.from({ length: 23 }, (_, i) => adim(`a${i}`, "order")), adim("e", "eslestir"), adim("s", "sahne")];
    const p = durakParcalari(durak("h", a));
    expect(p.at(-1)!.adimlar.map((x) => x.id).slice(-2)).toEqual(["e", "s"]);
    for (const x of p) expect(x.adimlar.length).toBeGreaterThanOrEqual(4);
  });
  it("bölme noktası yoksa parça 14'e esner; esnese de olmuyorsa durak olduğu gibi kalır (içerik silinmez)", () => {
    // 4 tanıtım + 4 alıştırma blokları: ancak 8'in katlarında kesilir → 24 = 8+8+8 (her biri ≤ 12)
    const blok = (b: number) => [0, 1, 2, 3].flatMap((i) => [adim(`t${b}${i}`, "kalip", [`k${b}${i}`])]).concat([0, 1, 2, 3].map((i) => adim(`o${b}${i}`, "order", [`k${b}${3 - i}`])));
    const p = durakParcalari(durak("h", [0, 1, 2].flatMap(blok)));
    expect(p.map((x) => x.adimlar.length)).toEqual([8, 8, 8]);
    // tek uzun öğretim zinciri (13 kalıp, sonra alıştırma): kesilemez → bölünmez
    const zincir = [...Array.from({ length: 13 }, (_, i) => adim(`t${i}`, "kalip", ["k"])), adim("o", "order", ["k"])];
    expect(durakParcalari(durak("z", zincir))).toHaveLength(1);
  });
  it("puan payı parçalara oransal: toplam aynı (10 → 4+3+3)", () => {
    const b = (no: number) => ({ bolum: { kaynak: "h", no, toplam: 3 } });
    expect([1, 2, 3].map((n) => parcaPayi(b(n), XP.adim))).toEqual([4, 3, 3]);
    expect(parcaPayi({}, XP.adim)).toBe(XP.adim);
  });
});

describe("PM-192 kural: gerçek içerik 1.–14. gün", () => {
  for (const [gun, p0] of eskiPlan) it(`${gun}. gün: madde dizisi durakları ≤ 12 (esneme ≤ 14), parçalar ≥ 4, sıra ve süre aynı, bağlar korunur`, () => {
    const p = planBol(p0);
    expect(p.bolum).toBe(1);
    expect(p.duraklar.flatMap((d) => d.adimlar.map((a) => a.id))).toEqual(p0.duraklar.flatMap((d) => d.adimlar.map((a) => a.id)));
    expect(Math.round(p.duraklar.reduce((s, d) => s + d.tahmini_dk, 0))).toBe(p0.toplam_dk);
    expect(p.duraklar.filter((d) => d.tur === "gunsonu")).toHaveLength(1);
    for (const d of p.duraklar) {
      if (!BOLUNUR.has(d.tur)) continue;
      expect(d.adimlar.length, d.id).toBeLessThanOrEqual(BOLME.durak_madde_esnek);
      if (!d.bolum) continue;
      expect(d.adimlar.length, d.id).toBeGreaterThanOrEqual(BOLME.durak_parca_min);
      expect(d.title_tr.endsWith(` ${d.bolum.no}/${d.bolum.toplam}`)).toBe(true);
    }
    // öğretim adımı ile ilk alıştırması aynı parçada
    for (const d0 of p0.duraklar) {
      const parca = p.duraklar.filter((d) => (d.bolum?.kaynak ?? d.id) === d0.id);
      if (parca.length < 2) continue;
      const yer = new Map(parca.flatMap((d, i) => d.adimlar.map((a) => [a.id, i] as const)));
      baglar(d0.adimlar).forEach((b, t) => expect(yer.get(d0.adimlar[b]!.id), `${d0.id} ${d0.adimlar[t]!.id}`).toBe(yer.get(d0.adimlar[t]!.id)));
      expect(parca.at(-1)!.id).toBe(d0.id);
      expect(parca.at(-1)!.eski_anahtar).toBe(d0.eski_anahtar);
    }
  });
  it("12'den uzun kalan durak yok denecek kadar az (yalnız esneme; 1.–14. günde en çok 1)", () => {
    const uzun = [...eskiPlan.values()].flatMap((p) => planBol(p).duraklar.filter((d) => BOLUNUR.has(d.tur) && d.adimlar.length > BOLME.durak_madde_max));
    expect(uzun.length).toBeLessThanOrEqual(1);
  });
});

/** kaydı `n` adım ilerletir (cevapsız) */
const yuru = (k: AkisKaydi, n: number) => { let x = k; for (let i = 0; i < n && simdiki(x); i++) x = ilerle(x, []).kayit; return x; };
/** kayıttan sonuna kadar (adım kimliği, yazılan eski anahtar) dizisi */
const dizi = (k: AkisKaydi) => { const o: string[] = []; let x = k; for (let n = 0; n < 3000 && simdiki(x); n++) { const s = simdiki(x)!; const r = ilerle(x, []); o.push(`${s.adim.id}${r.yazilacak ? `→${r.yazilacak}` : ""}`); x = r.kayit; } return o; };

describe("PM-192 göç: cihazdaki eski kayıt", () => {
  const p1 = eskiPlan.get(1)!, p2 = eskiPlan.get(2)!;
  it("1. gün kapalı (bütün duraklar biter): bütün parçalar biter, gün sonu tamam, puan yazılmaz", () => {
    const eski = yuru(yeniKayit(p1), 5000);
    expect(eski.durak).toBe(p1.duraklar.length);
    const { kayit, tamamlanan, degisti } = kayitBol(eski);
    expect(degisti).toBe(true);
    expect(kayit.durak).toBe(kayit.plan.duraklar.length);
    expect(kayit.plan.duraklar.every((d) => kayit.biten.includes(d.id))).toBe(true);
    expect(tamamlanan).toEqual([]);
    expect(kayit.sonuclar).toBe(eski.sonuclar);
    const ilr = { akisOzet: new Map([[1, { durak: kayit.durak, biten: kayit.biten, duraklar: kayit.plan.duraklar }]]) } as unknown as Ilerleme;
    expect(gunSonuDurumu(1, ilr)).toBe("tamam");
  });
  it("2. günün ortası, uzun halkanın içinde: kaldığı madde aynı; önceki parçalar biter ve puan payını bir kez alır", () => {
    const i = p2.duraklar.findIndex((d) => d.tur === "halka" && d.adimlar.length > 30);
    expect(i).toBeGreaterThan(0);
    let eski: AkisKaydi = { ...yeniKayit(p2), durak: i, adim: 0, biten: p2.duraklar.slice(0, i).map((d) => d.id), sonuclar: [{ adim: "x", kart: "k", dogru: true }] };
    eski = yuru(eski, 26);
    expect(eski.durak).toBe(i);
    const { kayit, tamamlanan } = kayitBol(eski);
    expect(simdiki(kayit)!.adim.id).toBe(simdiki(eski)!.adim.id);
    const d = simdiki(kayit)!.durak;
    expect(d.bolum!.no).toBeGreaterThan(1);
    expect(tamamlanan.map((x) => x.bolum!.no)).toEqual(Array.from({ length: d.bolum!.no - 1 }, (_, n) => n + 1));
    for (const x of tamamlanan) expect(kayit.biten).toContain(x.id);
    expect(kayit.biten).not.toContain(d.id);
    expect(kayit.sonuclar).toEqual(eski.sonuclar);
    // bundan sonra aynı maddeler aynı sırayla; eski anahtarlar aynı yerde ve bir kez
    expect(dizi(kayit)).toEqual(dizi(eski));
    // göç bir kez: ikinci çağrı hiçbir şey değiştirmez, puan yazmaz
    const b = kayitBol(kayit); expect(b.degisti).toBe(false); expect(b.tamamlanan).toEqual([]); expect(b.kayit).toBe(kayit);
  });
  it("her olası konumda (1. ve 2. gün, her durak, her madde) göçten sonra şimdiki madde ve kalan dizi aynı", () => {
    for (const p of [p1, p2]) {
      let k = yeniKayit(p);
      for (let n = 0; n < 2000 && simdiki(k); n++) {
        const y = kayitBol(k).kayit;
        expect(simdiki(y)?.adim.id, `${p.gun}. gün ${k.durak}/${k.adim}`).toBe(simdiki(k)?.adim.id);
        const kok = (id: string) => y.plan.duraklar.find((d) => d.id === id)?.bolum?.kaynak ?? id;
        for (const id of y.biten) if (!k.biten.includes(kok(id))) { expect(kok(id)).toBe(k.plan.duraklar[k.durak]!.id); expect(y.plan.duraklar.findIndex((d) => d.id === id)).toBeLessThan(y.durak); }
        for (const d of y.plan.duraklar) if (k.biten.includes(kok(d.id))) expect(y.biten).toContain(d.id);
        if (n % 7 === 0) expect(dizi(y)).toEqual(dizi(k));
        k = ilerle(k, []).kayit;
      }
    }
  });
  it("halkada 'bir kez daha' adımlarındaysa son parçada sürer; yanlış kartlar kaybolmaz", () => {
    const i = p2.duraklar.findIndex((d) => d.tur === "halka" && d.adimlar.length > 30);
    const d0 = p2.duraklar[i]!;
    const eski: AkisKaydi = { ...yeniKayit(p2), durak: i, adim: d0.adimlar.length, biten: p2.duraklar.slice(0, i).map((d) => d.id), geri: { [d0.id]: ["k1", "k2"] } };
    expect(simdiki(eski)!.adim.id).toBe(`${d0.id}:geri0`);
    const { kayit } = kayitBol(eski);
    expect(simdiki(kayit)!.adim.id).toBe(`${d0.id}:geri0`);
    expect(simdiki(kayit)!.durak.id).toBe(d0.id);
    expect(kayit.geri[d0.id]).toEqual(["k1", "k2"]);
    // yarım parçada yanlış kartlar o parçanın sonunda gelir
    const ortada: AkisKaydi = { ...eski, adim: 15 };
    const y = kayitBol(ortada).kayit;
    expect(y.geri[simdiki(y)!.durak.id]).toEqual(["k1", "k2"]);
  });
  it("dil durağı: ders bitişi (önceki günlerin K(t)'si) parçalı kayıtta da yalnız son parça bitince", () => {
    const p = planBol(p1);
    const dil = p.duraklar.filter((d) => d.tur === "dil" && d.bolum);
    expect(dil.length).toBeGreaterThan(0);
    const ders = dil[0]!.bolum!.kaynak.replace(/^dil:/, "");
    const ilk = p.duraklar.filter((d) => d.bolum?.kaynak === dil[0]!.bolum!.kaynak);
    expect(akisDersBitti({ biten: ilk.slice(0, -1).map((d) => d.id) }, ders)).toBe(false);
    expect(akisDersBitti({ biten: ilk.map((d) => d.id) }, ders)).toBe(true);
  });
  it("halka sonu özeti 2. parçada da halkanın kartlarını gösterir", () => {
    const p = planBol(p2);
    const ikinci = p.duraklar.find((d) => d.tur === "halka" && d.bolum && d.bolum.no === 2 && !d.adimlar.some((a) => a.tur === "tanit"))
      ?? p.duraklar.find((d) => d.tur === "halka" && d.bolum?.no === 2)!;
    const o = halkaOzeti(yeniKayit(p), ikinci);
    expect(o.length).toBeGreaterThan(0);
  });
});
