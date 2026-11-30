/**
 * G-12 (PM-199 eki 2): 7 günü gerçek akışla bitiren öğrenci modeli. Girdi gerçek 1.–7. gün + planlayıcının gerçek planı
 * (planGun + planBol), kanıt yazımı uygulamanın kendi kuralı (`akisKanitiYaz`), her gün ayrı yerel takvim günü ve ayrı oturum.
 * Ölçülen: Ben › "Ne kazandım" noktaları (`noktalar`, eşikler policy.json'dan, değişmeden).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { genelAdlarAyikla, kumeDizini, type LearnerItem } from "@dw/shared";
import { loadContent, ROOT } from "../../../content/tools/load.ts";
import { planGun } from "./akis.ts";
import { ilerle, simdiki, yeniKayit, durakGecisi } from "./akisKayit.ts";
import { planBol } from "./durakBol.ts";
import { akisKanitiYaz, akisOturumu } from "./akisKanit.ts";
import { noktalar, soyledi } from "./ben.ts";
import { oturumAni, review } from "./srs.ts";
import { tekrarSorusu } from "./tekrarSoru.ts";
import POLICY from "../policy.json" with { type: "json" };

const c = loadContent();
const genel = genelAdlarAyikla(readFileSync(join(ROOT, "docs/v2/reviews/genel-adlar.md"), "utf8"));
const temel = c.temel.map((t) => t.data);
// uygulamanın planGun girdileri (Akis.tsx): dil noktaları kume dizininde ve planda, görselli kartlar (açık fotoğraf + Noto haritası
// `#kart`), serbest konuşma policy'deki varsayılanla
const dn = (c.dn ?? []).flatMap((x) => x.data);
const dilNoktalari = new Map<string, { h_tr: string }>([...c.grammar.map((g) => [g.id, g] as const), ...dn.map((d) => [d.id, d] as const)]);
const dizin = kumeDizini(c.lexemes, temel, c.world, genel, [...c.grammar, ...dn]);
const oku = (y: string) => JSON.parse(readFileSync(join(ROOT, y), "utf8"));
const gorselli = new Set<string>([
  ...Object.keys(oku("content/v2/media/foto/acik.json").foto ?? {}).filter((k) => k.endsWith("#kart")).map((k) => k.slice(0, -"#kart".length)),
  ...Object.keys(oku("content/v2/media/resim/harita.json").kartlar ?? {})
]);
const serbestKonus = POLICY.serbest_konus.acik === true;
const dersler = new Map(temel.map((t) => [t.id, t]));
const lexMap = new Map(c.lexemes.map((l) => [l.id, l]));
const lex = new Set(lexMap.keys());
const gunler = [1, 2, 3, 4, 5, 6, 7].map((d) => c.m1.find((x) => x.data.day === d)!.data);

/** `yanlis(gun, adimNo)` doğruysa o adımın kartları yanlış cevaplanır; her gün kendi sabahında, her adım 20 sn */
function yedıGun(yanlis: (gun: number, n: number) => boolean) {
  const items = new Map<string, LearnerItem>();
  const onceki = new Set<string>(), biten = new Set<string>();
  for (const g of gunler) {
    const sabah = Date.parse(`2026-12-0${g.day}T08:00:00`);
    const plan = planGun({ gun: g, dersler, dizin, items, oncekiKartlar: onceki, bitenDersler: biten, tohum: `akis:${g.day}`, simdi: new Date(sabah), dilNoktalari, gorselli, serbestKonus })!;
    let k = yeniKayit(planBol(plan));
    const oturum = akisOturumu(g.day, sabah);
    for (let n = 0; n < 5000; n++) {
      const s = simdiki(k); if (!s) break;
      const dogru = !yanlis(g.day, n);
      const an = new Date(sabah + n * 20_000);
      // tekrar adımı uygulamadaki gibi vadesi gelen yolun sorusunu sorar (tekrarSorusu; sonuç o yola yazılır)
      const tk = s.adim.tur === "tekrar" && lexMap.get(s.adim.kartlar[0]!) ? tekrarSorusu(lexMap.get(s.adim.kartlar[0]!)!, items.get(s.adim.kartlar[0]!), an, () => 0.5) : null;
      const sonuc = durakGecisi(s.adim) || (s.adim.tur === "tekrar" && !tk) ? [] : s.adim.kartlar.map((kart) => ({ kart, dogru, ...(tk ? { yol: tk.yol } : {}) }));
      const r = ilerle(k, sonuc);
      akisKanitiYaz({ items, sonuclar: r.kayit.sonuclar.slice(k.sonuclar.length), adim: s.adim, kartVar: (x) => lex.has(x), oturum, simdi: an });
      k = r.kayit;
    }
    for (const x of g.yeni_kartlar) onceki.add(x);
    for (const x of g.dersler) biten.add(x);
  }
  return { items, dolu: gunler.map((g) => noktalar(g.yeni_kartlar, items).filter(Boolean).length) };
}

describe("G-12: 7 günlük öğrenci modeli → Ne kazandım noktaları (eşik değişmeden)", () => {
  it("hatasız öğrenci: ilk günlerde 'anlıyorum' ve 'söyleyebiliyorum' dolar; 7. günün kartı ikinci günü görmediği için boş", () => {
    const { dolu, items } = yedıGun(() => false);
    // kanıt gerçekten iki takvim gününden: akıştan gelen oturum girdilerinin hepsi tarihli
    for (const it of items.values()) for (const s of it.active.sessions) expect(Number(s.split("@")[1])).toBeGreaterThan(1e12);
    expect(dolu[6]).toBe(0);   // 7. gün kartları yalnız 7. gün görüldü: "iki ayrı gün" kuralı
    expect(dolu.reduce((a, b) => a + b, 0)).toBe(BEKLENEN_HATASIZ);
    expect(dolu).toEqual(BEKLENEN_GUNLER);
  });
  it("eski biçim (`akis@<gün>`, tarihsiz) kanıt günü sayılmaz: iki 'gün' de olsa nokta uydurulmaz", () => {
    let it: LearnerItem | undefined;
    for (const d of [1, 2]) it = review(it, { itemId: "lx:x", path: "active", outcome: "correct", session: `akis@${d}` }, new Date(`2026-12-0${d}T08:00:00`));
    expect(soyledi(it)).toBe(false);
    for (const d of [3, 4]) it = review(it, { itemId: "lx:x", path: "active", outcome: "correct", session: akisOturumu(d, Date.parse(`2026-12-0${d}T08:00:00`)) }, new Date(`2026-12-0${d}T08:00:00`));
    expect(soyledi(it)).toBe(true);
    expect(it!.durable).toBe(true);   // kalıcılık kuralı da artık akış kanıtını görür
  });
});
/**
 * Ölçülen (eşikler policy.json `ben`: nokta_oran 0.8, tanima_dogruluk 0.9; değişmedi): hatasız öğrenci 1. günde iki nokta görür
 * (25/25 tanındı, 20/25 iki günde üretildi), 2. gün 16/26 (< 0.8), 3.–7. gün kartları hafta içinde ikinci bir günde neredeyse hiç
 * sorulmaz (akış tekrarı halka başına `halka_tekrar` [1, 2] + ısınma; en gecikmiş önce, 1.–2. gün kartları önde). Düzeltmeden önce
 * (`akis@<gün>`) aynı öğrenci yalnız 1 nokta görüyordu, yürüyüşteki (kasıtlı yanlışlı) öğrenci 0. Kalan boşluk eşik/planlayıcı
 * kapasitesi: PM'e öneri (PR açıklaması), burada değiştirilmez.
 */
const BEKLENEN_GUNLER = [2, 0, 0, 0, 0, 0, 0];
const BEKLENEN_HATASIZ = 2;

describe("inceleme #352 P1-1: eski + yeni girdi karışık", () => {
  it("eski `akis@<gün>` girdisi gün saymaz: yanına gelen tek yeni oturum söyleyebiliyorum/kalıcı/durable açmaz", () => {
    let it = review(undefined, { itemId: "lx:y", path: "active", outcome: "correct", session: "akis@3" }, new Date("2026-11-28T10:00:00"));
    it = review(it, { itemId: "lx:y", path: "active", outcome: "correct", session: akisOturumu(4, Date.parse("2026-11-29T10:00:00")) }, new Date("2026-11-29T10:00:00"));
    expect(soyledi(it)).toBe(false);
    expect(it.durable).toBe(false);
    expect(oturumAni("akis@3")).toBeNull();
    expect(oturumAni(akisOturumu(4, Date.parse("2026-11-29T10:00:00")))).toBe(Date.parse("2026-11-29T10:00:00"));
    // ikinci gerçek gün gelince açılır
    it = review(it, { itemId: "lx:y", path: "active", outcome: "correct", session: akisOturumu(5, Date.parse("2026-11-30T10:00:00")) }, new Date("2026-11-30T10:00:00"));
    expect(soyledi(it)).toBe(true); expect(it.durable).toBe(true);
  });
});
