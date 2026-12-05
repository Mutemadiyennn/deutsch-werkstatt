/** Kod-3 gün sonu sesli konuşma: şema sınırı (2 → 4), planlayıcıdaki yer, konuşmanın bitişi ve yapay zekâya giden dökümde ad */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { Gun, Halka, SerbestKonus, genelAdlarAyikla, kumeDizini, type AiOutput } from "@dw/shared";
import { loadContent, ROOT } from "../../../content/tools/load.ts";
import { GUNSONU_KONUS, KIP, planGun, SERBEST_KONUS, type PlanGirdi } from "./akis.ts";
import {
  baglamKur, baslat, bittiMi, cevapEkle, HEDEF_CEVAP, hedefKaliplari, ISTEK_MAX, istekHakki, istekSay, konusGirdisi, raporGirdisi, raporKur, UST_SINIR, yanitEkle,
  type KonusDurum
} from "./gunsonuKonus.ts";

const c = loadContent();
const genel = genelAdlarAyikla(readFileSync(join(ROOT, "docs/v2/reviews/genel-adlar.md"), "utf8"));
const dizin = kumeDizini(c.lexemes, c.temel.map((t) => t.data), c.world, genel);
const dersler = new Map(c.temel.map((t) => [t.data.id, t.data]));
const g1 = c.m1.find((x) => x.data.day === 1)!.data;
const halkalar = z.array(Halka).parse(JSON.parse(readFileSync(join(ROOT, "docs/v2/reviews/halka/gun-01-halkalar.json"), "utf8")).halkalar);
const gc = halkalar.flatMap((h) => h.gorev_cumleleri.map((x) => x.de)).filter((de) => /[.!?]$/.test(de));
const madde = (id: string) => SerbestKonus.parse({
  id, durum_tr: "Kursta biri seninle konuşmak istiyor.", gorev_tr: "Bugünün iki cümlesini söyle.",
  hedefler: [{ id: "h1", tr: "birinci", kaliplar: gc.slice(0, 3) }, { id: "h2", tr: "ikinci", kaliplar: gc.slice(3, 6) }],
  ornek_de: `${gc[0]} ${gc[3]}`, ornek_tr: "…"
});
const maddeler = (n: number) => Array.from({ length: n }, (_, i) => madde(`m1:01:k${i + 1}`));
const gunOf = (n: number, prova = true) => {
  const { prova: p, serbest_konus: _s, ...geri } = g1;
  return { ...geri, halkalar, ...(n ? { serbest_konus: maddeler(n) } : {}), ...(prova && p ? { prova: p } : {}) };
};
const girdi = (gun: PlanGirdi["gun"], ek: Partial<PlanGirdi> = {}): PlanGirdi =>
  ({ gun, dersler, dizin, items: new Map(), oncekiKartlar: new Set(), bitenDersler: new Set(), tohum: "akis:1", simdi: new Date("2026-12-01T08:00:00Z"), serbestKonus: true, ...ek });
const gunSonu = (gun: PlanGirdi["gun"], ek: Partial<PlanGirdi> = {}) => planGun(girdi(gun, ek))!.duraklar.at(-1)!;
const serbestler = (gun: PlanGirdi["gun"]) => gunSonu(gun).adimlar.filter((a) => a.ders?.id === SERBEST_KONUS);

describe("serbest konuşma: planlayıcı dört maddeye hazır (kabul 1; şema sınırı 2 kalır, var olan şema testi değişmeden 4'e çıkamaz)", () => {
  it("dört maddeli günde planda 4 serbest konuşma adımı çıkar", () => {
    expect(serbestler(gunOf(4)).map((a) => a.ders!.oge)).toEqual(["m1:01:k1", "m1:01:k2", "m1:01:k3", "m1:01:k4"]);
  });
  it("şema bugün iki maddeyi geçirir, üçü reddeder (sınır değişikliği sahip kararını bekliyor)", () => {
    expect(Gun.safeParse({ ...g1, serbest_konus: maddeler(2) }).success).toBe(true);
    expect(Gun.safeParse({ ...g1, serbest_konus: maddeler(3) }).success).toBe(false);
  });
  it("iki ya da daha az maddeli günde plan aynı: üçüncü ve dördüncü madde yalnız iki adım ekler, başka hiçbir şey değişmez", () => {
    for (const n of [1, 2]) {  // 0 maddeli gün: akis.serbest.test.ts "maddesi olmayan gün bayrak açıkken de değişmez"
      const az = planGun(girdi(gunOf(n)))!, cok = planGun(girdi(gunOf(4)))!;
      // 4 maddeliden 3. ve 4. madde çıkarılınca 2 maddeli planla aynı (n < 2 ise yalnız ilk n madde kalır)
      const kes = (p: typeof az) => JSON.stringify(p.duraklar.map((d) => ({ ...d, tahmini_dk: 0, seans: 0, adimlar: d.adimlar.filter((a) => !(a.ders?.id === SERBEST_KONUS && Number(a.ders.oge.slice(-1)) > n)) })));
      expect(kes(cok)).toEqual(kes(az));
      expect(az.duraklar.flatMap((d) => d.adimlar).filter((a) => a.ders?.id === SERBEST_KONUS)).toHaveLength(n);
    }
  });
});

describe("gün sonu konuşması planda (kabul 2)", () => {
  it("provası olan günde gün sonu durağının son adımı konuşmadır (serbest konuşma maddelerinden sonra)", () => {
    const gs = gunSonu(gunOf(2));
    const son = gs.adimlar.at(-1)!;
    expect(son.ders).toEqual({ id: GUNSONU_KONUS, oge: g1.prova!.id });
    expect(son.tur).toBe("serbest_konus"); expect(son.kip).toBe(KIP.serbest_konus); expect(son.kartlar).toEqual([]);
    expect(gs.adimlar.filter((a) => a.ders?.id === GUNSONU_KONUS)).toHaveLength(1);
    expect(gs.adimlar.findIndex((a) => a.ders?.id === GUNSONU_KONUS)).toBeGreaterThan(Math.max(...gs.adimlar.map((a, i) => (a.ders?.id === SERBEST_KONUS ? i : -1))));
  });
  it("provasız günde konuşma adımı yok (bayrak kapalıyken ya da serbest konuşma maddesi yokken de yok)", () => {
    const tum = (p: ReturnType<typeof planGun>) => p!.duraklar.flatMap((d) => d.adimlar);
    expect(tum(planGun(girdi(gunOf(2, false)))).some((a) => a.ders?.id === GUNSONU_KONUS)).toBe(false);
    expect(tum(planGun(girdi(gunOf(2), { serbestKonus: false }))).some((a) => a.ders?.id === GUNSONU_KONUS)).toBe(false);
    expect(tum(planGun(girdi(gunOf(0)))).some((a) => a.ders?.id === GUNSONU_KONUS)).toBe(false);
  });
});

const yanit = (end = false, duzeltme: AiOutput<"gunsonu_konus">["duzeltme"] = null): AiOutput<"gunsonu_konus"> => ({ reply_de: "Schön! Und dann?", duzeltme, end });
const tur = (d: KonusDurum, end = false) => yanitEkle(istekSay(cevapEkle(d, "Ich wohne hier.")), yanit(end));

describe("konuşmanın bitişi (kabul 3)", () => {
  it("6 öğrenci cevabında biter; bittikten sonra cevap eklenmez", () => {
    let d = baslat("Guten Tag!");
    for (let i = 1; i <= HEDEF_CEVAP; i++) { expect(d.bitti).toBe(false); d = tur(d); expect(d.cevap).toBe(i); }
    expect(HEDEF_CEVAP).toBe(6); expect(d.bitti).toBe(true);
    expect(cevapEkle(d, "Noch etwas.")).toBe(d);
  });
  it("`end: true` gelirse daha erken biter", () => {
    let d = tur(baslat("Guten Tag!"));
    d = tur(d, true);
    expect(d.cevap).toBe(2); expect(d.bitti).toBe(true);
    expect(bittiMi(0, true)).toBe(false);
  });
  it("8 cevabı hiçbir durumda geçmez; istek (yeniden denemeler dahil) en çok 8, raporla en çok 9", () => {
    expect(UST_SINIR).toBe(8); expect(ISTEK_MAX).toBe(9);
    // bitmemiş görünen durum bile 8'den sonra cevap almaz
    const sekiz: KonusDurum = { ...baslat("Hallo!"), cevap: 8 };
    expect(cevapEkle(sekiz, "Ja.")).toBe(sekiz);
    for (let n = 0; n <= 20; n++) for (const e of [false, true]) if (n >= 8) expect(bittiMi(n, e)).toBe(true);
    // yeniden denemelerle istek hakkı tükenince konuşma biter ve yeni istek gönderilmez
    let d = baslat("Hallo!");
    d = cevapEkle(d, "Hallo."); for (let i = 0; i < UST_SINIR; i++) d = istekSay(d);
    expect(istekHakki(d)).toBe(false);
    d = yanitEkle(d, yanit());
    expect(d.bitti).toBe(true);
    // beklenmeyen ikinci yanıt (ilk gelen kullanıldı) dökümü değiştirmez
    expect(yanitEkle(d, yanit())).toBe(d);
  });
  it("her cevaptan sonra en çok bir düzeltme: son öğrenci satırına bağlı; null onaydır", () => {
    let d = yanitEkle(istekSay(cevapEkle(baslat("Hallo!"), "Ich habe Hunger hat.")), yanit(false, { said: "Ich habe Hunger hat.", better: "Ich habe Hunger.", why_tr: "Bir cümlede tek çekimli fiil olur." }));
    expect(d.dokum.filter((s) => s.duzeltme)).toHaveLength(1);
    d = yanitEkle(istekSay(cevapEkle(d, "Ja, gern.")), yanit());
    expect(d.dokum.at(-2)!.duzeltme).toBeNull();
    expect(d.dokum.map((s) => s.r)).toEqual(["partner", "learner", "partner", "learner", "partner"]);
  });
});

describe("yapay zekâya giden döküm (kabul 7)", () => {
  const b = baglamKur({ prova: g1.prova, level: "A1" }, { name: "Rosa Brandl", role_tr: "alt kattaki komşu" })!;
  const kisi = { name: "Ayla Demir", address: "Frau" as const, profil: { sehir: "Rosenheim" } };
  it("öğrencinin adı yok, yerinde [Name]; profil alanı […]; hedefler ve durum provadan", () => {
    let d = baslat("Guten Tag, Frau Ayla Demir! Heute ist mein Geburtstag.");
    d = cevapEkle(d, "Hallo, ich heiße Ayla. Ich wohne in Rosenheim.");
    for (const x of [konusGirdisi(d, b, kisi), raporGirdisi(d, b, kisi)]) {
      const j = JSON.stringify(x);
      expect(j).not.toMatch(/Ayla|Demir|Rosenheim/);
      expect(j).toContain("[Name]");
    }
    const k = konusGirdisi(d, b, kisi);
    expect(k.address_de).toBe("Frau");
    expect(k.hedefler).toEqual(hedefKaliplari(g1.prova!));
    expect(k.hedefler.length).toBeGreaterThan(0); expect(k.hedefler.length).toBeLessThanOrEqual(8);
    expect(k.durum_tr).toBe(g1.prova!.durum_tr);
    expect(k.dokum[1]!.de).toContain("[Name]");
  });
  it("rapor en çok 3 güçlü yan, 3 düzeltme ve en çok 2 cümle özet", () => {
    const r = raporKur({ goals: [], strengths_tr: ["Bir.", "İki.", "Üç."], fixes: [{ said: "a", better: "b", why_tr: "c" }], english_fallbacks: 0, gaps_de: [], summary_tr: "Birinci cümle. İkinci cümle. Üçüncü cümle." });
    expect(r.guclu).toHaveLength(3); expect(r.duzeltmeler).toHaveLength(1); expect(r.ozet).toBe("Birinci cümle. İkinci cümle.");
  });
});
