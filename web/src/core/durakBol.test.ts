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
import { baglar, BOLME, BOLME_SURUM, bolmeNoktalari, bolmeSonucu, durakParcalari, kayitBol, kayitGoc, parcaPayi, planBol } from "./durakBol.ts";
import { halkaOzeti, ilerle, simdiki, yeniKayit, type AkisKaydi } from "./akisKayit.ts";
import { gunSonuDurumu, seri, XP, XP_BOS, xpEkle, xpGocEkle, yerelGun, type Ilerleme } from "./gun.ts";
import { akisOzeti } from "../services/akisOzet.ts";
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
    expect(p.bolum).toBe(BOLME_SURUM);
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
      // bölüşü mümkün kılan sıkılıkta (önce tam; sığmazsa kart, en son yakın: öğretim parçanın son adımı olmaz)
      baglar(d0.adimlar, bolmeSonucu(d0.adimlar)!.sik).forEach((b, t) => expect(yer.get(d0.adimlar[b]!.id), `${d0.id} ${d0.adimlar[t]!.id}`).toBe(yer.get(d0.adimlar[t]!.id)));
      baglar(d0.adimlar, "yakin").forEach((b, t) => expect(yer.get(d0.adimlar[b]!.id)).toBe(yer.get(d0.adimlar[t]!.id)));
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

describe("PM-192 göç sağlamlığı (PM P2-a): hiçbir kayıtta istisna yok, kanıt silinmez", () => {
  const p2 = eskiPlan.get(2)!;
  const i = p2.duraklar.findIndex((d) => d.tur === "halka" && d.adimlar.length > 30);
  const tam: AkisKaydi = { ...yeniKayit(p2), durak: i, adim: 15, biten: p2.duraklar.slice(0, i).map((d) => d.id), sonuclar: [{ adim: "x", kart: "k", dogru: true }], geri: { [p2.duraklar[i]!.id]: ["k1"] } };
  const oynanir = (k: AkisKaydi | null) => { expect(k).not.toBeNull(); expect(() => { simdiki(k!); akisOzeti(k!); halkaOzeti(k!, k!.plan.duraklar[Math.min(k!.durak, k!.plan.duraklar.length - 1)]!); ilerle(k!, []); }).not.toThrow(); expect(simdiki(k!)).not.toBeNull(); };
  const sil = (alan: keyof AkisKaydi) => { const k = { ...tam } as Record<string, unknown>; delete k[alan]; return k; };

  it("eksik alan (biten, geri, sonuclar, adim, durak) boş sayılır; göç olağan sürer ve yazılır", () => {
    for (const alan of ["biten", "geri", "sonuclar", "adim", "durak"] as const) {
      const g = kayitGoc(sil(alan));
      expect(g.durum, alan).toBe("bolundu"); expect(g.yaz).toBe(true); expect(g.yedek).toBe(false);
      oynanir(g.kayit);
    }
    const g = kayitGoc(sil("biten"));
    expect(g.kayit!.biten.length).toBeGreaterThan(0);  // yarım durağın önceki parçaları
    expect(g.kayit!.sonuclar).toEqual(tam.sonuclar);
    // geri yoksa: aynı madde
    expect(simdiki(kayitGoc(sil("geri")).kayit!)!.adim.id).toBe(simdiki(kayitBol({ ...tam, geri: {} }).kayit)!.adim.id);
  });
  it("yanlış türde alan: göç YAZMAZ, yedek ister; durak bölünmemiş konumdan düştüğü parçanın başından açılır", () => {
    const parcaBasi = (() => { const y = kayitBol(tam).kayit; return { durak: y.durak, ilk: y.plan.duraklar[y.durak]!.adimlar[0]!.id }; })();
    const ornek: Record<string, unknown>[] = [
      { ...tam, biten: "dil:x" }, { ...tam, biten: [1, null] }, { ...tam, geri: ["k1"] }, { ...tam, geri: { h: "k1" } },
      { ...tam, sonuclar: { 0: 1 } }, { ...tam, sonuclar: [...tam.sonuclar, null] }, { ...tam, adim: "15" }, { ...tam, adim: NaN }, { ...tam, adim: -3 }, { ...tam, adim: 9999 },
      { ...tam, durak: "3" }, { ...tam, durak: 999 }, { ...tam, durak: 1.5 }
    ];
    for (const h of ornek) {
      const g = kayitGoc(h);
      expect(g.durum, JSON.stringify(h, (k, v) => (k === "plan" ? "…" : v))).toBe("bozuk");
      expect(g.yaz).toBe(false); expect(g.yedek).toBe(true);
      oynanir(g.kayit);
      expect(g.kayit!.adim).toBe(0);
    }
    // adım bozuk, durak sağlam: yarım durağın ilk parçası; adım sağlam, başka alan bozuk: düştüğü parçanın başı
    expect(kayitGoc({ ...tam, adim: "15" }).kayit!.durak).toBe(i);
    const g = kayitGoc({ ...tam, geri: ["k1"] });
    expect(g.kayit!.durak).toBe(parcaBasi.durak); expect(simdiki(g.kayit!)!.adim.id).toBe(parcaBasi.ilk);
    // geçerli sonuçlar korunur (yedek ayrıca hepsini saklar)
    expect(kayitGoc({ ...tam, sonuclar: [...tam.sonuclar, null] }).kayit!.sonuclar).toEqual(tam.sonuclar);
    // durak bozuksa biten olmayan ilk durak
    expect(kayitGoc({ ...tam, durak: "x" }).kayit!.plan.duraklar[kayitGoc({ ...tam, durak: "x" }).kayit!.durak]!.bolum?.kaynak ?? "").toBe(p2.duraklar[i]!.id);
  });
  it("boş nesne, gelecekteki sürüm, yarım yazılmış plan, çöp: kayıt kullanılmaz (yeni plan), yedeklenir; istisna yok", () => {
    const yarim = { ...tam, plan: { ...p2, duraklar: [...p2.duraklar.slice(0, 2), { id: "h9", tur: "halka" }] } };
    const yarim2 = { ...tam, plan: { ...p2, duraklar: p2.duraklar.map((d, n) => (n === i ? { ...d, adimlar: [...d.adimlar.slice(0, 3), { id: "a" }] } : d)) } };
    for (const h of [{}, { ...tam, surum: 2 }, { surum: 1 }, { surum: 1, plan: null }, { surum: 1, plan: { gun: 2, duraklar: [] } }, yarim, yarim2, "çöp", 42, [], [tam]] as unknown[]) {
      let g!: ReturnType<typeof kayitGoc>;
      expect(() => { g = kayitGoc(h); }).not.toThrow();
      expect(g.durum).toBe("yabanci"); expect(g.kayit).toBeNull(); expect(g.yedek).toBe(true); expect(g.yaz).toBe(false);
    }
    expect(kayitGoc(null)).toMatchObject({ durum: "yok", yedek: false });
    expect(kayitGoc(undefined)).toMatchObject({ durum: "yok", yedek: false });
  });
  it("zaten parçalı (ya da daha yeni bölme sürümü) kayda göç dokunmaz; alanı eksikse boş, bozuksa parça başı", () => {
    const y = kayitBol(tam).kayit;
    expect(kayitGoc(y)).toMatchObject({ durum: "bolunmus", yaz: false, yedek: false, tamamlanan: [] });
    expect(kayitGoc(y).kayit!.adim).toBe(y.adim);
    const ileri = { ...y, plan: { ...y.plan, bolum: BOLME_SURUM + 1 } };
    expect(kayitGoc(ileri)).toMatchObject({ durum: "bolunmus", yaz: false });
    oynanir(kayitGoc(ileri).kayit);
    const b = kayitGoc({ ...y, biten: 7 });
    expect(b).toMatchObject({ durum: "bozuk", yaz: false, yedek: true }); oynanir(b.kayit); expect(b.kayit!.adim).toBe(0);
  });
  it("Bugün/Yol özeti (akisOzetleri) göçlü kayıttan: Akış'ın yazacağı kayıtla aynı parça ve 'durak k/N'", () => {
    const o = akisOzeti(kayitGoc(tam).kayit!), a = akisOzeti(kayitBol(tam).kayit);
    expect(o).toEqual(a);
    expect(o.duraklar.length).toBeGreaterThan(p2.duraklar.length);
    expect(o.duraklar[o.durak]!.title_tr).toMatch(/ \d+\/\d+$/);
  });
  it("göç bozuk kayıtta da puan payını en çok bir kez önerir (tamamlanan yalnız yarım durağın önceki parçaları)", () => {
    const g = kayitGoc({ ...tam, geri: ["k1"] });
    const d = g.kayit!.plan.duraklar[g.kayit!.durak]!;
    expect(g.tamamlanan.map((x) => x.bolum!.no)).toEqual(Array.from({ length: d.bolum!.no - 1 }, (_, n) => n + 1));
  });
});

describe("PM-192 göç puanı (PM P2-b): tarihsiz; seri ve bugünkü puan değişmez, toplam tutarlı", () => {
  it("göç payı yalnız toplama: gunler, seri ve dondurulan aynı; durak bitince toplam 10", () => {
    const bugun = new Date("2026-12-02T10:00:00"), dun = new Date("2026-12-01T10:00:00");
    const once = { ...xpEkle(XP_BOS, 20, dun), dondurulan: ["2026-11-30"] };
    const sonra = xpGocEkle(once, 4);
    expect(sonra.gunler).toEqual(once.gunler); expect(sonra.dondurulan).toEqual(once.dondurulan);
    expect(sonra.gunler[yerelGun(bugun)] ?? 0).toBe(0);
    expect(seri(sonra, bugun)).toBe(seri(once, bugun));
    expect(sonra.toplam).toBe(once.toplam + 4);
    // durağın kalan parçaları sonra gerçekten yapılınca: 4 (göç) + 3 + 3 = 10
    const d = { bolum: { kaynak: "h", no: 1, toplam: 3 } };
    const son = xpEkle(xpEkle(sonra, parcaPayi({ bolum: { ...d.bolum, no: 2 } }, XP.adim), bugun), parcaPayi({ bolum: { ...d.bolum, no: 3 } }, XP.adim), bugun);
    expect(son.toplam - once.toplam).toBe(XP.adim);
  });
});

describe("Y7-1 (PM-199): dersin kalıplarını art arda öğreten uzun halka (m1:07:h1) bölünür", () => {
  // yürüyüşün 7. gün kaydındaki m1:07:h1'in adım dizisi (44 adım, 20,9 dk): tür, kart, ders (S = r0:08-sein-haben, M = r0:09-modalverben)
  const D = { S: "r0:08-sein-haben", M: "r0:09-modalverben" } as const;
  const dizi7: [Adim["tur"], string, (keyof typeof D)?, number?][] = [
    ["tanit", "sein"], ["listen_meaning", "sein"], ["tekrar", "Karte"], ["tanit", "müde"], ["resimden_sec", "müde"], ["tanit", "Fieber"], ["resimden_sec", "Fieber"],
    ["tanit", "arbeiten"], ["listen_meaning", "arbeiten"], ["kalip", ""], ["tekrar", "bar"], ["tanit", "sagen"], ["listen_meaning", "sagen"], ["order", "sagen"],
    ["tanit", "Wohnort"], ["listen_meaning", "Wohnort"], ["kalip", "", "S"], ["kalip", ""], ["kalip", "", "S"], ["kalip", "", "S"], ["order", "sein"], ["gap", "sein"],
    ["kalip", "", "S"], ["gap", "Wohnort"], ["kalip", "", "S"], ["kalip", "", "S"], ["kalip", "", "S"], ["kalip", "", "S"], ["kalip", "", "S"], ["kalip", "", "S"],
    ["kalip", "", "S"], ["tablo", "", "S", 40], ["kalip", "", "S"], ["kalip", "", "M"], ["gap", "müde"], ["order", "sagen"], ["kalip", "", "M"], ["gap", "Fieber"],
    ["soyle", "", "S"], ["order", "arbeiten"], ["gap", "", "S"], ["order", "Fieber"], ["eslestir", "sein"], ["sahne", "sein", undefined, 75]
  ];
  const SN: Partial<Record<Adim["tur"], number>> = { tanit: 30, listen_meaning: 12, tekrar: 20, resimden_sec: 14, kalip: 35, order: 25, gap: 18, soyle: 25, eslestir: 45 };
  const h1 = durak("m1:07:h1", dizi7.map(([tur, k, d, sn], i) => ({ ...adim(`m1:07:h1:a${i}`, tur, k ? [`lx:${k}`] : [], sn ?? SN[tur] ?? 20), ...(d ? { ders: { id: D[d], oge: `o${i}` } } : {}) })));
  it("kök: tam bağda 24–38 tek blok (15 > 14) → eski kural hiç bölmüyordu; şimdi her parça ≤ durak_madde_max", () => {
    expect(h1.adimlar).toHaveLength(44);
    const bag = baglar(h1.adimlar, "tam");
    expect(bag[32]).toBe(38);   // "haben-sie" kalıbı aynı dersin altı adım ötedeki söyle maddesine bağlı
    const p = durakParcalari(h1);
    expect(p.length).toBeGreaterThanOrEqual(4);
    for (const x of p) { expect(x.adimlar.length).toBeLessThanOrEqual(BOLME.durak_madde_max); expect(x.adimlar.length).toBeGreaterThanOrEqual(BOLME.durak_parca_min); }
    expect(p.flatMap((x) => x.adimlar.map((a) => a.id))).toEqual(h1.adimlar.map((a) => a.id));
    // öğretim adımı hiçbir parçanın sonunda değil; eşleştir + sahne aynı parçada; son parça eski kimlik
    for (const x of p) expect(["tanit", "kalip", "tablo", "hatirlat"]).not.toContain(x.adimlar.at(-1)!.tur);
    expect(p.at(-1)!.adimlar.slice(-2).map((a) => a.tur)).toEqual(["eslestir", "sahne"]);
    expect(p.at(-1)!.id).toBe("m1:07:h1");
  });
  it("göç: 1. sürümle bölünmüş (h1 tek parça kalmış) eski kayıt; h1 bölünür, öteki parçalar ve biten liste aynı, kaldığı madde aynı", () => {
    // eski kayıt: planın öbür durakları 1. sürümde bölünmüş, h1 yarıda (24. madde), önceki duraklar bitmiş
    const p7 = planBol(eskiPlan.get(7)!);
    const i = p7.duraklar.findIndex((d) => d.tur === "halka");
    const planEski: GunPlani = { ...p7, bolum: 1, duraklar: [...p7.duraklar.slice(0, i), h1, ...p7.duraklar.slice(i).filter((d) => (d.bolum?.kaynak ?? d.id) !== p7.duraklar[i]!.bolum?.kaynak && d.id !== p7.duraklar[i]!.id)] };
    const eski: AkisKaydi = { ...yeniKayit(planEski), durak: i, adim: 24, biten: planEski.duraklar.slice(0, i).map((d) => d.id), sonuclar: [{ adim: "m1:07:h1:a20", kart: "lx:sein", dogru: true }], geri: { "m1:07:h1": ["lx:sein"] } };
    const once = simdiki(eski)!.adim.id;
    const g = kayitGoc(eski);
    expect(g).toMatchObject({ durum: "bolundu", yaz: true, yedek: false });
    const k = g.kayit!;
    expect(k.plan.bolum).toBe(BOLME_SURUM);
    expect(simdiki(k)!.adim.id).toBe(once);
    const h = k.plan.duraklar.filter((d) => (d.bolum?.kaynak ?? d.id) === "m1:07:h1");
    expect(h.length).toBeGreaterThanOrEqual(4);
    for (const d of h) expect(d.adimlar.length).toBeLessThanOrEqual(BOLME.durak_madde_max);
    // 1. sürümün parçaları dokunulmadan (kimlik ve madde aynı)
    const digerEski = planEski.duraklar.filter((d) => d.id !== "m1:07:h1").map((d) => `${d.id}:${d.adimlar.length}`);
    expect(k.plan.duraklar.filter((d) => (d.bolum?.kaynak ?? d.id) !== "m1:07:h1").map((d) => `${d.id}:${d.adimlar.length}`)).toEqual(digerEski);
    for (const b of eski.biten) expect(k.biten).toContain(b);
    expect(k.sonuclar).toEqual(eski.sonuclar);
    // geçilen h1 parçaları göçle biter ve puan payını bir kez alır; yanlış kart kaybolmaz
    expect(g.tamamlanan.length).toBeGreaterThan(0);
    expect(Object.values(k.geri).flat()).toEqual(["lx:sein"]);
    // ikinci açılışta göç yok
    expect(kayitGoc(k)).toMatchObject({ durum: "bolunmus", yaz: false });
    // kalan dizi aynı
    // "bir kez daha" adımı (yanlış kart) mevcut göç kuralıyla şimdiki parçanın sonunda sorulur (kimliği parçanınki); öbür sıra aynı
    const sade = (x: AkisKaydi) => dizi(x).map((s) => s.replace(/→.*$/, "")).filter((s) => !s.includes(":geri"));
    expect(sade(k)).toEqual(sade(eski));
    expect(dizi(k).filter((s) => s.includes(":geri"))).toHaveLength(dizi(eski).filter((s) => s.includes(":geri")).length);
    // eski anahtarlar (Bahçe, ders bitişi) aynı sırayla yazılır
    const anahtar = (x: AkisKaydi) => dizi(x).filter((s) => s.includes("→")).map((s) => s.split("→")[1]);
    expect(anahtar(k)).toEqual(anahtar(eski));
  });
});
