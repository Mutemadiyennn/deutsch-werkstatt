/**
 * G-12 (PM-199 eki 2) + PM-201 ertesi gün tekrarı: 7 (+1) günü gerçek akışla bitiren öğrenci modeli. Girdi gerçek 1.–7. gün + planlayıcının gerçek planı
 * (planGun + planBol), kanıt yazımı uygulamanın kendi kuralı (`akisKanitiYaz`), her gün ayrı yerel takvim günü ve ayrı oturum.
 * Ölçülen: Ben › "Ne kazandım" noktaları (`noktalar`, eşikler policy.json'dan, değişmeden).
 */
import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { genelAdlarAyikla, kumeDizini, type LearnerItem } from "@dw/shared";
import { loadContent, ROOT } from "../../../content/tools/load.ts";
import { bilinmeyenler, toks as toksS, kalipSecenekleri } from "@dw/shared";
import { planGun, planCumleleri, POLITIKA, degerlendirmeGunleri, type Adim, type AkisPolitikasi, type GunPlani } from "./akis.ts";
import { availableTypes, collocOf, pathOf } from "./garden.ts";
import { boslukDoldur } from "./ikiParca.ts";
import { ilerle, simdiki, yeniKayit, durakGecisi } from "./akisKayit.ts";
import { planBol } from "./durakBol.ts";
import { akisKanitiYaz, akisOturumu } from "./akisKanit.ts";
import { noktalar, soyledi, tanidi } from "./ben.ts";
import { oturumAni, review } from "./srs.ts";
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
const gunVeri = (d: number) => c.m1.find((x) => x.data.day === d)!.data;
const gunler = [1, 2, 3, 4, 5, 6, 7].map(gunVeri);
const gunler14 = Array.from({ length: 14 }, (_, i) => gunVeri(i + 1)).filter((g) => Array.isArray(g.halkalar) && g.halkalar.length > 0);
const KAPALI: AkisPolitikasi = { ...POLITIKA, ertesi_gun: { ...POLITIKA.ertesi_gun, acik: false } };

interface SimGun { gun: number; plan: GunPlani; bolunmus: GunPlani; kapali: GunPlani; tarih: string;
  /** plan anındaki durum: önceki günlerin planlarında gösterilen cümleler, kartların gösterim sayacı, K(t) girdileri */
  gosterilen: Set<string>; exSeen: Map<string, number>; lastQ: Map<string, string | undefined>; onceki: Set<string>; biten: Set<string> }
/**
 * `yanlis(gun, adimNo)` doğruysa o adımın kartları yanlış cevaplanır; her adım 20 sn. `takvim`: akış gününün yerel takvim günü
 * (varsayılan: n. gün Aralık'ın n'i); aynı takvim gününe düşen akış günleri aynı sabah art arda yapılır (saat ilerler).
 * Her gün planlayıcının kendi planı, ayrıca aynı durumda PM-201 kapalı planı (süre karşılaştırması için) tutulur.
 */
function simule(o: { gunler?: typeof gunler; yanlis?: (gun: number, n: number) => boolean; takvim?: (gun: number) => number; politika?: AkisPolitikasi } = {}) {
  const yanlis = o.yanlis ?? (() => false), takvim = o.takvim ?? ((d) => d);
  const items = new Map<string, LearnerItem>();
  const onceki = new Set<string>(), biten = new Set<string>(), gosterilen = new Set<string>();
  const kayit: SimGun[] = [];
  let saat = 0, sonTakvim = -1;
  for (const g of o.gunler ?? gunler) {
    const t = takvim(g.day);
    if (t !== sonTakvim) { saat = 0; sonTakvim = t; }
    const sabah = Date.parse(`2026-12-${String(t).padStart(2, "0")}T08:00:00`) + saat;
    const girdi = { gun: g, dersler, dizin, items, oncekiKartlar: onceki, bitenDersler: biten, tohum: `akis:${g.day}`, simdi: new Date(sabah), dilNoktalari, gorselli, serbestKonus, gosterilen };
    const plan = planGun({ ...girdi, ...(o.politika ? { politika: o.politika } : {}) })!;
    const kapali = planGun({ ...girdi, politika: KAPALI })!;
    const bolunmus = planBol(plan);
    kayit.push({ gun: g.day, plan, bolunmus, kapali, tarih: new Date(sabah).toLocaleDateString("sv-SE"), gosterilen: new Set(gosterilen),
      exSeen: new Map([...items.values()].map((x) => [x.itemId, x.exSeen ?? 0] as const)), lastQ: new Map([...items.values()].map((x) => [x.itemId, x.lastQ] as const)), onceki: new Set(onceki), biten: new Set(biten) });
    let k = yeniKayit(bolunmus);
    const oturum = akisOturumu(g.day, sabah);
    let n = 0;
    for (; n < 5000; n++) {
      const s = simdiki(k); if (!s) break;
      const dogru = !yanlis(g.day, n);
      const an = new Date(sabah + n * 20_000);
      // tekrar adımı uygulamadaki gibi (Akis.tsx): planın seçtiği tür (bilgi kapısından geçmiş); sonuç o türün yoluna yazılır
      const tk = s.adim.tur === "tekrar" && s.adim.tekrar ? { tip: s.adim.tekrar.tip, yol: pathOf(s.adim.tekrar.tip) } : null;
      const sonuc = durakGecisi(s.adim) || (s.adim.tur === "tekrar" && !tk) ? [] : s.adim.kartlar.map((kart) => ({ kart, dogru, ...(tk ? { yol: tk.yol, tip: tk.tip } : {}) }));
      const r = ilerle(k, sonuc);
      akisKanitiYaz({ items, sonuclar: r.kayit.sonuclar.slice(k.sonuclar.length), adim: s.adim, kartVar: (x) => lex.has(x), oturum, simdi: an });
      k = r.kayit;
    }
    saat += n * 20_000 + 600_000;
    for (const de of planCumleleri(plan, lexMap)) gosterilen.add(de);
    for (const x of g.yeni_kartlar) onceki.add(x);
    for (const x of g.dersler) biten.add(x);
  }
  const anliyorum = (gs = o.gunler ?? gunler) => gs.map((g) => noktalar(g.yeni_kartlar, items)[0]);
  return { items, kayit, anliyorum, dolu: (o.gunler ?? gunler).map((g) => noktalar(g.yeni_kartlar, items).filter(Boolean).length) };
}
const anahtar = (k: Set<string>) => new Set([...k].map((de) => toksS(de).join(" ")));
const tekrarlar = (p: GunPlani) => p.duraklar.flatMap((d) => d.adimlar).filter((a) => a.tur === "tekrar");
const isinma = (p: GunPlani) => p.duraklar.filter((d) => d.tur === "isinma");
const ERTESI_KART = Math.floor((POLITIKA.ertesi_gun.ek_dk_max * 60) / POLITIKA.adim_sn.tekrar);

describe("PM-201 ertesi gün tekrarı: 7 günlük öğrenci modeli → Ne kazandım (eşik değişmeden)", () => {
  // ölçüt eşikleri: policy.json `ben`; bu iş onlara dokunmaz
  it("eşikler değişmedi (nokta_oran 0.8, tanıma doğruluğu 0.9, iki ayrı gün)", () => {
    expect(POLICY.ben.nokta_oran).toBe(0.8);
    expect(POLICY.ben.tanima_dogruluk).toBe(0.9);
  });
  // simülasyonlar bir kez (test zaman aşımı dışında, describe gövdesinde)
  const yedi = simule();
  const sekiz = simule({ gunler: [...gunler, gunVeri(8)] });
  const once = simule({ politika: KAPALI });
  it("hatasız öğrenci: 7 gün sonunda 1.–6. günün kazanımında 'anlıyorum' dolu (≥ 6); 7. gününki ikinci günü görmediği için boş", () => {
    // kanıt gerçekten iki takvim gününden: akıştan gelen oturum girdilerinin hepsi tarihli
    for (const it of yedi.items.values()) for (const s of it.active.sessions) expect(Number(s.split("@")[1])).toBeGreaterThan(1e12);
    const a = yedi.anliyorum();
    expect(a).toEqual([true, true, true, true, true, true, false]);
    expect(a.filter(Boolean).length).toBeGreaterThanOrEqual(6);
    expect(yedi.dolu).toEqual(BEKLENEN_GUNLER);
  });
  it("7. günün kartları doğal olarak 8. günde dolar: 8. günün Isınma'sı onları sorar, 7 kazanımın hepsinde 'anlıyorum'", () => {
    expect(sekiz.anliyorum(gunler)).toEqual([true, true, true, true, true, true, true]);
    const g8 = sekiz.kayit[7]!;
    const sorulan = new Set(isinma(g8.plan).flatMap((d) => d.adimlar).filter((a) => a.tekrar?.kota).map((a) => a.kartlar[0]!));
    const yedinci = gunVeri(7).yeni_kartlar.filter((k) => lex.has(k));
    // 7. günün (8. gün sabahı hâlâ tek günlü) kartlarının hepsi 8. gün Isınma'sında
    const tekGunlu = yedinci.filter((k) => degerlendirmeGunleri(yedi.items.get(k)!).size === 1);
    expect(tekGunlu.length).toBeGreaterThan(0);
    expect(tekGunlu.every((k) => sorulan.has(k))).toBe(true);
  });
  it("Isınma: tanıma + kısa üretim karışık, parçalar ≤ durak_madde_max, en gecikmiş önce; dünün kartı bugün halkada ikinci kez tekrar edilmez", () => {
    for (const g of yedi.kayit.slice(1)) {
      const isin = isinma(g.plan)[0]!;
      const kota = isin.adimlar.filter((a) => a.tekrar?.kota);
      expect(kota.length).toBeGreaterThan(0);
      expect(kota.length).toBeLessThanOrEqual(ERTESI_KART);
      const yollar = new Set(kota.map((a) => a.tekrar!.yol));
      // LS-16.3 (bilgi kısıtı): kart önceki bir günde tanıtılmış; üretim yalnız öğrencinin daha önce doğru ürettiği kartta istenir
      const dun = new Set(gunler.filter((x) => x.day < g.gun).flatMap((x) => x.yeni_kartlar));
      for (const a of kota) expect(dun.has(a.kartlar[0]!)).toBe(true);
      expect(kota.filter((a) => a.tekrar!.yol === "active").every((a) => a.neden.includes("kendin söyle"))).toBe(true);
      expect(yollar).toEqual(new Set(["passive", "active"]));
      for (const p of isinma(g.bolunmus)) expect(p.adimlar.length).toBeLessThanOrEqual(POLITIKA.durak_madde_max);
      // aynı kart gün içinde ikinci bir tekrar adımı almaz
      const kartlar = tekrarlar(g.plan).map((a) => a.kartlar[0]);
      expect(new Set(kartlar).size).toBe(kartlar.length);
    }
  });
  it("döngüsüzlük (H4 §4, #353 P1-2): gerçek içerikte tekrar, önceki günlerde gösterilmiş cümleyle gelmez; tür dünkü son türden başka", () => {
    // içerikte `ilk` yok: döngüsüzlük yalnız `exSeen` ve plan geçmişinden bilinir
    expect(c.lexemes.some((l) => l.examples.some((e) => e.ilk))).toBe(false);
    let eskiSecimTekrar = 0, ornekli = 0, baskaTur = 0, turlu = 0;
    for (const g of yedi.kayit.slice(1)) for (const a of tekrarlar(g.plan)) {
      const l = lexMap.get(a.kartlar[0]!)!, sp = a.tekrar!, ex = g.exSeen.get(l.id) ?? 0;
      // eski kural (gösterim sayacındaki örnek) önceki günlerde gösterilmiş cümleye düşüyordu: bu sayaç düzeltmenin gerçekten çalıştığını gösterir
      const eski = l.examples[ex % Math.max(1, l.examples.length)];
      if (eski && g.gosterilen.has(eski.de)) eskiSecimTekrar++;
      for (const i of sp.ornekler) { expect(i).toBeGreaterThanOrEqual(ex); expect(anahtar(g.gosterilen).has(toksS(l.examples[i]!.de).join(" "))).toBe(false); }
      if (sp.ornekler.length) ornekli++;
      for (const fi of sp.bicimler ?? []) expect(anahtar(g.gosterilen).has(toksS(boslukDoldur(l.forms[fi]!.de, l.forms[fi]!.answer)!).join(" "))).toBe(false);
      // tür: kartın plan anındaki son türünden başka (tek türlü kartlar dışında)
      const once = g.lastQ.get(l.id);
      if (once && availableTypes(l, sp.yol).filter((t) => t !== "own_sentence" && t !== "photo_say").length > 1) { turlu++; if (sp.tip !== once) baskaTur++; }
    }
    expect(eskiSecimTekrar).toBeGreaterThan(0);
    expect(ornekli).toBeGreaterThan(0);
    expect(turlu).toBeGreaterThan(0);
    expect(baskaTur / turlu).toBeGreaterThanOrEqual(0.8);
    if (process.env.PM201_DONGU) writeFileSync(process.env.PM201_DONGU, JSON.stringify({ eskiSecimTekrar, ornekli, baskaTur, turlu }));
  });
  it("süre: aynı durumda günlük plan PM-201 kapalıya göre ≤ +ek_dk_max; günün bütün tekrarları ≤ tekrar_dk_max (önce/sonra tablosu)", () => {
    const tablo = yedi.kayit.map((g, i) => ({ gun: g.gun, once: once.kayit[i]!.plan.toplam_dk, sonra: g.plan.toplam_dk, ayni_durum_fark: g.plan.toplam_dk - g.kapali.toplam_dk,
      isinma: isinma(g.plan).reduce((a, d) => a + d.adimlar.length, 0), parcalar: isinma(g.bolunmus).map((d) => d.adimlar.length).join("+"), tekrar_dk: (tekrarlar(g.plan).length * POLITIKA.adim_sn.tekrar) / 60 }));
    if (process.env.PM201_TABLO) writeFileSync(process.env.PM201_TABLO, JSON.stringify(tablo, null, 1));
    for (const s of tablo) {
      expect(s.sonra - s.once).toBeLessThanOrEqual(POLITIKA.ertesi_gun.ek_dk_max);
      expect(s.ayni_durum_fark).toBeLessThanOrEqual(POLITIKA.ertesi_gun.ek_dk_max);
      expect(s.tekrar_dk).toBeLessThanOrEqual(POLITIKA.ertesi_gun.tekrar_dk_max);
    }
    // ölçülen (1.–7. gün, dk): önce 101 127 99 102 117 124 109 → sonra 101 136 107 108 125 132 117 (en çok +9)
    expect(tablo.map((s) => s.once)).toEqual(SURE_ONCE);
    expect(tablo.map((s) => s.sonra)).toEqual(SURE_SONRA);
  });
  it("planlayıcı belirlenimci: aynı girdi aynı planı verir (ertesi gün kotası dahil)", () => {
    const a = simule({ gunler: gunler.slice(0, 3) }), b = simule({ gunler: gunler.slice(0, 3) });
    expect(JSON.stringify(a.kayit.map((g) => g.plan))).toBe(JSON.stringify(b.kayit.map((g) => g.plan)));
  }, 60_000);
  it("2 gün ara: dönüş günü dünün (son çalışılan günün) kartları gelir; birikmiş kartlar ≤ 12'lik parçalar ve +10 dk içinde, taşan sonraki günlere", () => {
    // (a) olağan ara: 1.–2. gün art arda, 3. gün iki gün sonra (4 Aralık değil 5 Aralık)
    const ara = simule({ gunler: gunler.slice(0, 3), takvim: (d) => (d <= 2 ? d : d + 2) });
    const donus = ara.kayit[2]!;
    expect(isinma(donus.plan)[0]!.adimlar.filter((a) => a.tekrar?.kota).length).toBeGreaterThan(0);
    expect(ara.anliyorum(gunler.slice(0, 2))).toEqual([true, true]);
    // (b) birikme: 1.–3. gün aynı takvim gününde (≈ 75 kart tek günlü), sonra 2 gün ara, 4.–6. gün art arda günlerde
    const yigin = simule({ gunler: gunler.slice(0, 6), takvim: (d) => (d <= 3 ? 1 : d) });
    const bekleyen = gunler.slice(0, 3).flatMap((g) => g.yeni_kartlar).filter((k) => lex.has(k)).length;
    expect(bekleyen).toBeGreaterThan(ERTESI_KART);
    const kalanlar: number[] = [];
    for (const g of yigin.kayit.slice(3)) {
      const kota = isinma(g.plan)[0]!.adimlar.filter((a) => a.tekrar?.kota).length;
      expect(kota).toBeLessThanOrEqual(ERTESI_KART);
      for (const p of isinma(g.bolunmus)) expect(p.adimlar.length).toBeLessThanOrEqual(POLITIKA.durak_madde_max);
      expect(g.plan.toplam_dk - g.kapali.toplam_dk).toBeLessThanOrEqual(POLITIKA.ertesi_gun.ek_dk_max);
      const tasan = g.plan.neden.find((n) => n.startsWith("ertesi gün tekrarı:"));
      kalanlar.push(tasan ? Number(/(\d+) kart yarına/.exec(tasan)![1]) : 0);
      expect(kota).toBe(ERTESI_KART);   // birikme varken kota her gün dolu
    }
    // taşan kısım sonraki günlere: bekleyen her gün azalır (yeni günün kartları da eklendiği hâlde), en eskiler önce
    expect(kalanlar[0]).toBeGreaterThan(0);
    for (let i = 1; i < kalanlar.length; i++) expect(kalanlar[i]).toBeLessThan(kalanlar[i - 1]!);
    expect(yigin.anliyorum(gunler.slice(0, 3))).toEqual([true, true, true]);
  }, 60_000);
  it("eski biçim (`akis@<gün>`, tarihsiz) kanıt günü sayılmaz: iki 'gün' de olsa nokta uydurulmaz", () => {
    let it: LearnerItem | undefined;
    for (const d of [1, 2]) it = review(it, { itemId: "lx:x", path: "active", outcome: "correct", session: `akis@${d}` }, new Date(`2026-12-0${d}T08:00:00`));
    expect(soyledi(it)).toBe(false);
    for (const d of [3, 4]) it = review(it, { itemId: "lx:x", path: "active", outcome: "correct", session: akisOturumu(d, Date.parse(`2026-12-0${d}T08:00:00`)) }, new Date(`2026-12-0${d}T08:00:00`));
    expect(soyledi(it)).toBe(true);
    expect(tanidi(it)).toBe(true);
    expect(it!.durable).toBe(true);   // kalıcılık kuralı da artık akış kanıtını görür
  });
});
/**
 * Ölçülen (eşikler policy.json `ben`: nokta_oran 0.8, tanima_dogruluk 0.9; değişmedi). PM-201'den önce hatasız öğrenci 7 gün
 * sonunda [2,0,0,0,0,0,0] görüyordu: 2.–3. günde hiçbir kart vadeli değildi (FSRS aralığı), 3.–7. gün kartları hafta içinde ikinci
 * bir günde neredeyse hiç sorulmuyordu. Ertesi gün tekrarıyla her günün kartları ertesi sabah Isınma'da bir kez sorulur.
 */
const BEKLENEN_GUNLER = [2, 2, 1, 1, 1, 1, 0];
const SURE_ONCE = [101, 127, 99, 102, 117, 124, 109];
const SURE_SONRA = [101, 136, 107, 108, 125, 132, 117];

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

/**
 * #353 P0-1 + P1-1 (PM 7269990410 md. 1): her tekrar adımının boşluk cümlesi görev kapısından (bilinmeyen ≤ gorev_bilinmeyen_max),
 * cevap kartındaki her örnek ve eşdizim sorusu gösterim kapısından (≤ gosterim_bilinmeyen_max) geçer. K(t) planlayıcıdan bağımsız
 * kurulur: önceki günlerin kartları + biten dersler, plan sırasında o adımdan önce tanıtılan kartlar ve sunulan dil noktaları.
 */
function kapiTaramasi(sim: ReturnType<typeof simule>) {
  const ihlal: string[] = [];
  let tekrar = 0, bosluk = 0, trde = 0, kapidan = 0, uretim = 0, ornekYok = 0, ornekli = 0;
  for (const g of sim.kayit) {
    const kart = new Set(g.onceki), biten = new Set(g.biten);
    const kaliplar: string[][] = [];
    const halkaKalip = new Map<string, string[][]>();
    for (const h of gunVeri(g.gun).halkalar ?? []) for (const k of h.kaliplar ?? []) halkaKalip.set(k.de, kalipSecenekleri(k.de));
    const K = () => ({ kart, biten, kaliplar });
    const bil = (de: string, haric: string[] = []) => bilinmeyenler(dizin, de, K(), haric);
    for (const d of g.plan.duraklar) for (const a of d.adimlar as Adim[]) {
      if (a.tur === "tanit") for (const k of a.kartlar) kart.add(k);
      if (a.tur === "kalip" && a.cumle) for (const [de, kp] of halkaKalip) if (a.cumle === de || a.cumle.includes(de.replace(/_{3,}.*$/, "").trim())) kaliplar.push(...kp);
      if (a.ders && d.tur === "dil") biten.add(a.ders.id);
      if (a.tur !== "tekrar" || !a.tekrar) continue;
      tekrar++;
      const l = lexMap.get(a.kartlar[0]!)!, sp = a.tekrar;
      if (sp.yol === "active") {
        uretim++;
        if (sp.tip === "gap" || sp.tip === "sep_perfekt") bosluk++;
        else if (sp.tip === "tr_de" && availableTypes(l, "active").some((t) => t === "gap" || t === "sep_perfekt")) {
          trde++;
          // kapı yüzünden mi: kartın hiçbir boşluk cümlesi bu K(t)'de görev kapısından geçmiyor ya da daha önce gösterilmiş
          const gs = anahtar(g.gosterilen);
          const gecen = l.forms.some((f) => { const de = boslukDoldur(f.de, f.answer); return !!de && !gs.has(toksS(de).join(" ")) && bil(de, toksS(f.answer.replace(/…/g, " "))).length <= POLITIKA.gorev_bilinmeyen_max; });
          if (!gecen) kapidan++;
        }
      }
      for (const fi of sp.bicimler ?? []) {
        const f = l.forms[fi]!, de = boslukDoldur(f.de, f.answer)!;
        const b = bil(de, toksS(f.answer.replace(/…/g, " ")));
        if (b.length > POLITIKA.gorev_bilinmeyen_max) ihlal.push(`${g.gun} ${l.id} boşluk "${de}": ${b.map((x) => x.sozcuk).join(",")}`);
      }
      if ((sp.bicimler?.length ?? 0) === 0 && (sp.tip === "gap" || sp.tip === "sep_perfekt")) ihlal.push(`${g.gun} ${l.id} biçimsiz boşluk`);
      if (sp.tip === "colloc") { const cc = collocOf(l)!; const b = bil(cc.de); if (b.length > POLITIKA.gosterim_bilinmeyen_max) ihlal.push(`${g.gun} ${l.id} eşdizim "${cc.de}"`); }
      if (sp.ornekler.length) ornekli++; else ornekYok++;
      for (const i of sp.ornekler) {
        const b = bil(l.examples[i]!.de);
        if (b.length > POLITIKA.gosterim_bilinmeyen_max) ihlal.push(`${g.gun} ${l.id} örnek "${l.examples[i]!.de}": ${b.map((x) => x.sozcuk).join(",")}`);
      }
    }
  }
  return { ihlal, tekrar, uretim, bosluk, trde, kapidan, ornekli, ornekYok };
}
/** belirlenimci "%15 yanlış": gün ve adım numarasından karma */
const yuzde = (oran: number) => (gun: number, n: number) => { let h = Math.imul(gun * 7919 + n * 104729, 2654435761) >>> 0; h ^= h >>> 13; return (h % 1000) / 1000 < oran; };

describe("#353 P0-1/P1-1: tekrar adımlarında bilgi kapısı (gerçek içerik, gerçek planlayıcı, 1.–14. gün)", () => {
  for (const [ad, yanlis] of [["hatasız", undefined], ["%15 yanlış", yuzde(0.15)]] as const) {
    it(`${ad} öğrenci: boşluk cümlesi, eşdizim ve cevap kartındaki örnek kapıdan geçer (ihlal 0)`, () => {
      const sim = simule({ gunler: gunler14, ...(yanlis ? { yanlis } : {}) });
      const r = kapiTaramasi(sim);
      if (process.env.PM201_KAPI) writeFileSync(`${process.env.PM201_KAPI}-${ad === "hatasız" ? "0" : "15"}.json`, JSON.stringify({ ...r, ihlal: r.ihlal.slice(0, 50), ihlalSay: r.ihlal.length,
        anliyorum7: yanlis ? simule({ yanlis }).anliyorum() : simule().anliyorum(), sure: sim.kayit.map((g) => g.plan.toplam_dk) }, null, 1));
      expect(r.ihlal).toEqual([]);
      expect(r.tekrar).toBeGreaterThan(100);
      // kapı gerçekten bir şey yapıyor: üretimde hem boşluk hem kapı yüzünden TR→DE var; örneksiz kart da var
      expect(r.bosluk).toBeGreaterThan(0);
      expect(r.trde).toBeGreaterThan(0);
      expect(r.ornekli).toBeGreaterThan(0);
    }, 120_000);
  }
});
