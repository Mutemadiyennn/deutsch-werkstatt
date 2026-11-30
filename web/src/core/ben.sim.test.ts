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
import { planGun, kayitCumleleri, POLITIKA, GUN_SINAVI, degerlendirmeGunleri, type Adim, type AkisPolitikasi, type GunPlani } from "./akis.ts";
import { availableTypes, collocOf, pathOf } from "./garden.ts";
import { boslukDoldur } from "./ikiParca.ts";
import { ilerle, simdiki, yeniKayit, durakGecisi, type AdimSonucu } from "./akisKayit.ts";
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

/**
 * #353 2. tur: EKRAN MODELİ — `screens/Akis.tsx` `AdimGovdesi`'nin dallarından, adım türüne göre ekranın gerçekten ne gösterdiği.
 * Planlayıcının kümesinden (`planCumleleri`, `core/cevapOrnek.ts`) BAĞIMSIZ yazılmıştır: hangi adım Bahçe sorusuna düşer, cevap
 * kartında (ve cümlesiz tanıtımda) hangi örnek görünür, tekrarda hangi boşluk cümlesi sorulur. `gorselYok`: resimden seç görseli
 * yüklenmedi (Bahçe sorusuna düşer; en kötü durum).
 */
interface EkranGosterimi { cumleler: string[]; /** cevap kartı / tanıtım örneği (`examples` dizini) */ ornek?: number; /** tekrarın boşluk cümlesi (`forms` dizini) */ bicim?: number; /** Bahçe sorusunun cevap kartı (örnekli ya da örneksiz) */ cevapKarti: boolean }
function ekranModeli(a: Adim, gorselYok: boolean, eskiEkran = false): EkranGosterimi {
  const yok: EkranGosterimi = { cumleler: [], cevapKarti: false };
  if (durakGecisi(a)) return yok;
  const l = a.kartlar[0] ? lexMap.get(a.kartlar[0]) : undefined;
  if (a.tur === "tekrar") {
    // Akis.tsx: planın türü, boşluk biçimleri ve örnekleri (Question'a `kapi` olarak); eski planda örnek yok
    if (!a.tekrar || !l) return yok;
    const t = a.tekrar, bosluk = (t.tip === "gap" || t.tip === "sep_perfekt") && t.bicimler?.length ? t.bicimler[0] : undefined;
    const f = bosluk !== undefined ? l.forms[bosluk] : undefined;
    return { cumleler: f ? [boslukDoldur(f.de, f.answer)!] : [], ...(bosluk !== undefined ? { bicim: bosluk } : {}), ...(t.ornekler.length ? { ornek: t.ornekler[0] } : {}), cevapKarti: true };
  }
  const metin = [...(a.cumle ? [a.cumle] : []), ...(a.satirlar ?? [])];
  // dersin alıştırma maddesi: DrillView (kartın örneği yok)
  const drill = a.ders && (a.ders.id === GUN_SINAVI ? gunler14.some((g) => g.gun_sinavi?.maddeler.some((m) => m.id === a.ders!.oge)) : !!dersler.get(a.ders.id)?.drills.some((m) => m.id === a.ders!.oge));
  if (drill && a.tur !== "kalip" && a.tur !== "tanit") return { cumleler: metin, cevapKarti: false };
  if (a.cumle && ["tr_de", "soyle", "dikte", "order", "gap"].includes(a.tur)) return { cumleler: metin, cevapKarti: false };
  if (a.tur === "kalip" || a.tur === "sahne" || a.tur === "tablo" || a.tur === "hatirlat" || a.tur === "eslestir" || a.tur === "serbest_konus") return { cumleler: metin, cevapKarti: false };
  if (a.tur === "resimden_sec" && !gorselYok) return { cumleler: metin, cevapKarti: false };
  if (a.tur === "tanit" && a.cumle) return { cumleler: metin, cevapKarti: false };
  const yedek = !!l && (a.tur === "tanit" || ["listen_meaning", "article", "colloc", "resimden_sec", "tr_de", "gap", "order", "soyle", "dikte"].includes(a.tur));
  if (!yedek) return { cumleler: metin, cevapKarti: false };
  // Bahçe sorusu: Akis.tsx `kapi: { ornekler: adim.ornekler }` → görünen örnek listenin ilki; liste yoksa ya da boşsa örnek yok
  // (eskiEkran: aad8e5c'deki ekran — kapısız, `examples[max(0, cümlenin dizini)]`)
  const o = eskiEkran ? (l!.examples.length ? [Math.max(0, l!.examples.findIndex((x) => x.de === a.cumle))] : []) : a.ornekler ?? [];
  return { cumleler: [...metin, ...(o.length ? [l!.examples[o[0]!]!.de] : [])], ...(o.length ? { ornek: o[0] } : {}), cevapKarti: true };
}

interface SimGun { gun: number; plan: GunPlani; bolunmus: GunPlani; kapali: GunPlani; tarih: string;
  /** plan anındaki durum: önceki günlerin planlarında gösterilen cümleler, kartların gösterim sayacı, K(t) girdileri */
  gosterilen: Set<string>; exSeen: Map<string, number>; exShown: Map<string, Set<number>>; lastQ: Map<string, string | undefined>; onceki: Set<string>; biten: Set<string> }
/**
 * `yanlis(gun, adimNo)` doğruysa o adımın kartları yanlış cevaplanır; her adım 20 sn. `takvim`: akış gününün yerel takvim günü
 * (varsayılan: n. gün Aralık'ın n'i); aynı takvim gününe düşen akış günleri aynı sabah art arda yapılır (saat ilerler).
 * Her gün planlayıcının kendi planı, ayrıca aynı durumda PM-201 kapalı planı (süre karşılaştırması için) tutulur.
 */
function simule(o: { gunler?: typeof gunler; yanlis?: (gun: number, n: number) => boolean; takvim?: (gun: number) => number; politika?: AkisPolitikasi;
  /** oynanan her adımın ekran modeli (gün, adım, ekranın gösterdiği) */ izle?: (gun: number, a: Adim, e: EkranGosterimi) => void;
  /** negatif kontrol: ekran halka cevap kartında eski kuralla gösterir */ eskiEkran?: boolean } = {}) {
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
      exSeen: new Map([...items.values()].map((x) => [x.itemId, x.exSeen ?? 0] as const)), exShown: new Map([...items.values()].map((x) => [x.itemId, new Set(x.exShown ?? [])] as const)), lastQ: new Map([...items.values()].map((x) => [x.itemId, x.lastQ] as const)), onceki: new Set(onceki), biten: new Set(biten) });
    let k = yeniKayit(bolunmus);
    const oturum = akisOturumu(g.day, sabah);
    let n = 0;
    for (; n < 5000; n++) {
      const s = simdiki(k); if (!s) break;
      const dogru = !yanlis(g.day, n);
      const an = new Date(sabah + n * 20_000);
      // tekrar adımı uygulamadaki gibi (Akis.tsx): planın seçtiği tür (bilgi kapısından geçmiş); sonuç o türün yoluna yazılır
      const tk = s.adim.tur === "tekrar" && s.adim.tekrar ? { tip: s.adim.tekrar.tip, yol: pathOf(s.adim.tekrar.tip) } : null;
      // ekranın gösterdiği örnek ve boşluk cümlesi sonuca yazılır (Akis.tsx: Question'ın bildirdiği gösterim); görsel yüklenmemiş sayılır
      const e = ekranModeli(s.adim, true, o.eskiEkran);
      o.izle?.(g.day, s.adim, e);
      const gos: Pick<AdimSonucu, "ornekler" | "bicimler"> = { ...(e.ornek !== undefined ? { ornekler: [e.ornek] } : {}), ...(e.bicim !== undefined ? { bicimler: [e.bicim] } : {}) };
      const sonuc = durakGecisi(s.adim) || (s.adim.tur === "tekrar" && !tk) ? [] : s.adim.kartlar.map((kart, i) => ({ kart, dogru, ...(tk ? { yol: tk.yol, tip: tk.tip } : {}), ...(i === 0 ? gos : {}) }));
      const r = ilerle(k, sonuc);
      akisKanitiYaz({ items, sonuclar: r.kayit.sonuclar.slice(k.sonuclar.length), adim: s.adim, kartVar: (x) => lex.has(x), oturum, simdi: an });
      k = r.kayit;
    }
    saat += n * 20_000 + 600_000;
    // uygulamadaki gibi (services/onceki.ts): günün kaydından (plan + sonuçlara yazılan gösterimler)
    for (const de of kayitCumleleri(k, lexMap)) gosterilen.add(de);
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
      const l = lexMap.get(a.kartlar[0]!)!, sp = a.tekrar!, ex = g.exSeen.get(l.id) ?? 0, goster = g.exShown.get(l.id) ?? new Set<number>();
      // eski kural (gösterim sayacındaki örnek) önceki günlerde gösterilmiş cümleye düşüyordu: bu sayaç düzeltmenin gerçekten çalıştığını gösterir
      const eski = l.examples[ex % Math.max(1, l.examples.length)];
      if (eski && g.gosterilen.has(eski.de)) eskiSecimTekrar++;
      for (const i of sp.ornekler) { expect(goster.has(i)).toBe(false); expect(anahtar(g.gosterilen).has(toksS(l.examples[i]!.de).join(" "))).toBe(false); }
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
  let tekrar = 0, bosluk = 0, trde = 0, kapidan = 0, uretim = 0, ornekYok = 0, ornekli = 0, halkaKart = 0, halkaOrneksiz = 0;
  for (const g of sim.kayit) {
    const kart = new Set(g.onceki), biten = new Set(g.biten);
    const kaliplar: string[][] = [];
    const K = () => ({ kart, biten, kaliplar });
    const bil = (de: string, haric: string[] = []) => bilinmeyenler(dizin, de, K(), haric);
    for (const d of g.plan.duraklar) for (const a of d.adimlar as Adim[]) {
      if (a.tur === "tanit") for (const k of a.kartlar) kart.add(k);
      // kalıp adımı: ekranın gösterim K(t)'siyle aynı (Akis.tsx `isaretli`: `kalipSecenekleri(a.cumle)`; halka ve ders kalıpları)
      if (a.tur === "kalip" && a.cumle) kaliplar.push(...kalipSecenekleri(a.cumle));
      if (a.ders && d.tur === "dil") biten.add(a.ders.id);
      // #353 2. tur takip 1: Bahçe sorusuna düşen halka adımının cevap kartı örneği de gösterim kapısından (ekran modeliyle)
      if (a.tur !== "tekrar") {
        const e = ekranModeli(a, true);
        if (!e.cevapKarti) continue;
        halkaKart++;
        if (e.ornek === undefined) { halkaOrneksiz++; continue; }
        const de = lexMap.get(a.kartlar[0]!)!.examples[e.ornek]!.de;
        if (de === a.cumle) continue;   // adımın kendi (plan kapısından geçmiş) cümlesi
        const b = bil(de);
        if (b.length > POLITIKA.gosterim_bilinmeyen_max) ihlal.push(`${g.gun} ${a.kartlar[0]} halka cevap kartı "${de}": ${b.map((x) => x.sozcuk).join(",")}`);
        continue;
      }
      if (!a.tekrar) continue;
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
  return { ihlal, tekrar, uretim, bosluk, trde, kapidan, ornekli, ornekYok, halkaKart, halkaOrneksiz };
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
      expect(r.halkaKart).toBeGreaterThan(0);
    }, 120_000);
  }
});

/**
 * #353 2. tur P1-2 (phases/10 H4 §4 "aynı cümleyle değil"): "daha önce gösterilmiş" kümesi EKRAN MODELİNDEN (`ekranModeli`) kurulur,
 * planlayıcının `planCumleleri`'nden değil. Her gün oynanan her adımın ekranda gösterdiği cümleler o günün sonunda kümeye girer;
 * cevap kartının örneği ve tekrarın boşluk cümlesi önceki günlerin kümesinde olamaz (adımın kendi plan cümlesi hariç).
 */
function donguTaramasi(yanlis?: (gun: number, n: number) => boolean, eskiEkran = false) {
  const anahtarOf = (de: string) => toksS(de).join(" ");
  const onceki = new Set<string>(), bugun = new Set<string>();
  let gun = 0;
  const tekrarlanan: string[] = [];
  const say = { tekrarKart: 0, tekrarOrneksiz: 0, halkaKart: 0, halkaOrneksiz: 0, bosluk: 0 };
  const sim = simule({ ...(yanlis ? { yanlis } : {}), eskiEkran, izle: (d, a, e) => {
    if (d !== gun) { for (const x of bugun) onceki.add(x); bugun.clear(); gun = d; }
    const l = lexMap.get(a.kartlar[0] ?? "");
    if (e.cevapKarti) {
      const t = a.tur === "tekrar";
      if (t) { say.tekrarKart++; if (e.ornek === undefined) say.tekrarOrneksiz++; } else { say.halkaKart++; if (e.ornek === undefined) say.halkaOrneksiz++; }
    }
    if (e.bicim !== undefined) say.bosluk++;
    const secilen = [...(e.ornek !== undefined && l ? [l.examples[e.ornek]!.de] : []), ...(e.bicim !== undefined && l ? [boslukDoldur(l.forms[e.bicim]!.de, l.forms[e.bicim]!.answer)!] : [])];
    for (const de of secilen) if (de !== a.cumle && onceki.has(anahtarOf(de))) tekrarlanan.push(`${d} ${a.kartlar[0]} ${a.tur}: "${de}"`);
    for (const de of e.cumleler) bugun.add(anahtarOf(de));
  } });
  return { tekrarlanan, ...say, anliyorum: sim.anliyorum() };
}

describe("#353 2. tur P1-2: döngüsüzlük ekran modeliyle (planCumleleri'nden bağımsız), 1.–7. gün", () => {
  for (const [ad, yanlis] of [["hatasız", undefined], ["%15 yanlış", yuzde(0.15)]] as const) {
    it(`${ad} öğrenci: önceki günlerde ekranda gösterilmiş cümle cevap kartında ya da boşlukta yeniden gösterilmez (0)`, () => {
      const r = donguTaramasi(yanlis);
      if (process.env.PM201_DONGU2) writeFileSync(`${process.env.PM201_DONGU2}-${ad === "hatasız" ? "0" : "15"}.json`, JSON.stringify({ ...r, tekrarlanan: r.tekrarlanan.slice(0, 40), tekrarSay: r.tekrarlanan.length }, null, 1));
      expect(r.tekrarlanan).toEqual([]);
      // tarama gerçekten bir şey sayıyor: tekrar ve halka cevap kartları, örnekli olanlar ve boşluk soruları var
      expect(r.tekrarKart).toBeGreaterThan(50);
      expect(r.halkaKart).toBeGreaterThan(50);
      expect(r.tekrarKart - r.tekrarOrneksiz).toBeGreaterThan(0);
      expect(r.halkaKart - r.halkaOrneksiz).toBeGreaterThan(0);
      expect(r.bosluk).toBeGreaterThan(0);
    }, 120_000);
  }
  it("takip 1 örneği: 1. gün halka cevap kartında öğretilmemiş sözcüklü örnek yok (\"Mittwochnachmittag ist die Praxis geschlossen.\")", () => {
    const g1 = simule({ gunler: gunler.slice(0, 1) }).kayit[0]!;
    const goster = g1.plan.duraklar.flatMap((d) => d.adimlar).map((a) => ({ a, e: ekranModeli(a, true) })).filter((x) => x.e.cevapKarti && x.e.ornek !== undefined)
      .map((x) => lexMap.get(x.a.kartlar[0]!)!.examples[x.e.ornek!]!.de);
    expect(goster.length).toBeGreaterThan(0);
    expect(goster).not.toContain("Mittwochnachmittag ist die Praxis geschlossen.");
    expect(goster).not.toContain("Die Nummer fängt mit null eins sieben eins an.");
  }, 120_000);
  it("negatif kontrol: ekran eski kuralla (`examples[max(0, cümlenin dizini)]`) gösterseydi tarama tekrarları bulurdu (kendini doğrulamıyor)", () => {
    const r = donguTaramasi(undefined, true);
    if (process.env.PM201_DONGU2) writeFileSync(`${process.env.PM201_DONGU2}-eski.json`, JSON.stringify({ ...r, tekrarlanan: r.tekrarlanan.slice(0, 40), tekrarSay: r.tekrarlanan.length }, null, 1));
    expect(r.tekrarlanan.length).toBeGreaterThan(0);
  }, 120_000);
});
