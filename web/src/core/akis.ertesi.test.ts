/**
 * PM-201 ertesi gün tekrarı: planlayıcının birim özellikleri (gerçek içerik, 1. gün halka fikstürü; akis.test.ts ile aynı girdi).
 * Öğrenci modeliyle 7 günlük ölçüm ben.sim.test.ts'de.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { Halka, genelAdlarAyikla, kumeDizini, type LearnerItem } from "@dw/shared";
import { loadContent, ROOT } from "../../../content/tools/load.ts";
import { planGun, politikaHatalari, POLITIKA, type GunPlani, type PlanGirdi } from "./akis.ts";
import { planBol } from "./durakBol.ts";
import { pathOf } from "./garden.ts";

const c = loadContent();
const genel = genelAdlarAyikla(readFileSync(join(ROOT, "docs/v2/reviews/genel-adlar.md"), "utf8"));
const dizin = kumeDizini(c.lexemes, c.temel.map((t) => t.data), c.world, genel);
const dersler = new Map(c.temel.map((t) => [t.data.id, t.data]));
const g1 = c.m1.find((x) => x.data.day === 1)!.data;
const halkalar = z.array(Halka).parse(JSON.parse(readFileSync(join(ROOT, "docs/v2/reviews/halka/gun-01-halkalar.json"), "utf8")).halkalar);
const gun = { ...g1, halkalar };
const lexMap = new Map(c.lexemes.map((l) => [l.id, l]));
const simdi = new Date("2026-12-05T08:00:00");
const fsrs = (due: string) => ({ due, stability: 3, difficulty: 5, scheduled_days: 1, reps: 2, lapses: 0, learning_steps: 0, state: 2 });
/** `gun`: kartın değerlendirildiği tek gün (yerel); `uretim`: o gün doğru üretim de var mı */
const kart = (id: string, due: string, gunTarih: string | string[], uretim = true): LearnerItem => {
  const g = Array.isArray(gunTarih) ? gunTarih : [gunTarih];
  const t0 = new Date(`${g[0]}T09:00:00`).toISOString(), t1 = new Date(`${g[g.length - 1]}T09:00:00`).toISOString();
  return { itemId: id, kind: "lexeme", passive: { s: 1, n: 2, ok: 2, last: t1, fsrs: fsrs(due) }, active: uretim ? { s: 1, n: 1, ok: 1, last: t0, sessions: [`akis:1@${Date.parse(t0)}`], fsrs: fsrs(due) } : { s: 0, n: 0, ok: 0, sessions: [] },
    firstAt: { passive: t0, ...(uretim ? { active: t0 } : {}) }, durable: false, gaps: [], inBank: false, u: 0 } as unknown as LearnerItem;
};
const onceki = c.lexemes.filter((l) => l.card !== false && l.tier !== "passive" && !g1.yeni_kartlar.includes(l.id) && l.examples.length > 1).slice(0, 50).map((l) => l.id);
const girdi = (items: Map<string, LearnerItem>, ek: Partial<PlanGirdi> = {}): PlanGirdi =>
  ({ gun, dersler, dizin, items, oncekiKartlar: new Set(onceki), bitenDersler: new Set(), tohum: "1:e", simdi, ...ek });
const tekrarlar = (p: GunPlani) => p.duraklar.flatMap((d) => d.adimlar).filter((a) => a.tur === "tekrar");
const isinma = (p: GunPlani) => p.duraklar.find((d) => d.tur === "isinma")?.adimlar ?? [];
const N = Math.floor((POLITIKA.ertesi_gun.ek_dk_max * 60) / POLITIKA.adim_sn.tekrar);

describe("PM-201 planlayıcı: ertesi gün kotası", () => {
  // 1–20: yalnız dün (4 Aralık) görülmüş, vadesi gelecekte; 21–30: iki ayrı günde görülmüş, vadeli; 31–50: hiç değerlendirilmemiş
  const items = new Map<string, LearnerItem>();
  onceki.forEach((id, i) => {
    if (i < 20) items.set(id, kart(id, `2026-12-${String(6 + (i % 5)).padStart(2, "0")}T00:00:00Z`, "2026-12-04", i % 4 !== 3));
    else if (i < 30) items.set(id, kart(id, `2026-12-0${1 + (i % 4)}T00:00:00Z`, ["2026-12-02", "2026-12-03"]));
  });
  const p = planGun(girdi(items))!;
  const kota = isinma(p).filter((a) => a.tekrar?.kota);

  it("yalnız tek günlü (bugünden önce) kartlar kotaya girer; iki günlü ve hiç görülmemiş kart girmez", () => {
    expect(new Set(kota.map((a) => a.kartlar[0]))).toEqual(new Set(onceki.slice(0, 20)));
  });
  it("Isınma 'en gecikmiş önce': kota ve vadeli tekrarlar vadesine göre tek sırada", () => {
    const v = (id: string) => Math.min(...[items.get(id)!.passive.fsrs?.due, items.get(id)!.active.fsrs?.due].filter((x): x is string => !!x).map((x) => Date.parse(x)));
    const vs = isinma(p).map((a) => v(a.kartlar[0]!));
    expect(vs).toEqual([...vs].sort((a, b) => a - b));
    // vadeli (iki günlü) kartlar ısınmada kotalılardan önce: onların vadesi geçmiş
    expect(isinma(p)[0]!.tekrar?.kota).toBeUndefined();
  });
  it("tanıma + kısa üretim karışık: iki yolda ilk gün kanıtı olanlarda her uretim_her'den biri üretim; yalnız tanıması olan tanıma", () => {
    const iki = kota.filter((a) => items.get(a.kartlar[0]!)!.active.sessions.length > 0);
    expect(iki.filter((a) => a.tekrar!.yol === "active").length).toBe(Math.floor(iki.length / POLITIKA.ertesi_gun.uretim_her));
    for (const a of kota.filter((x) => !items.get(x.kartlar[0]!)!.active.sessions.length)) expect(a.tekrar!.yol).toBe("passive");
    // soru planın yolundan (vadeden bağımsız: kotalı kart vadeli değil); planın seçtiği tür o yolun türü
    for (const a of kota) expect(pathOf(a.tekrar!.tip)).toBe(a.tekrar!.yol);
  });
  it("#353 P1-2: cevap kartının örnekleri gösterim sayacından (exSeen) sonra ve önceki planlarda gösterilmemiş; hiçbiri yoksa örneksiz", () => {
    // gerçek içerikte `ilk` bayrağı yok: döngüsüzlük `exSeen` ve plan geçmişinden bilinir (kendini doğrulayan koşul yok)
    expect(c.lexemes.some((l) => l.examples.some((e) => e.ilk))).toBe(false);
    for (const a of kota) for (const i of a.tekrar!.ornekler) expect(i).toBeGreaterThanOrEqual(items.get(a.kartlar[0]!)!.exSeen ?? 0);
    const a0 = kota.find((a) => a.tekrar!.ornekler.length >= 2)!;
    expect(a0).toBeDefined();
    const id = a0.kartlar[0]!, l = lexMap.get(id)!, ilk = a0.tekrar!.ornekler[0]!;
    // (a) sayaç ilerleyince önceki örnekler bir daha seçilmez
    const ileri = new Map(items); ileri.set(id, { ...items.get(id)!, exSeen: ilk + 1 });
    const b = isinma(planGun(girdi(ileri))!).find((x) => x.kartlar[0] === id)!;
    expect(b.tekrar!.ornekler).not.toContain(ilk);
    expect(b.tekrar!.ornekler.every((i) => i > ilk)).toBe(true);
    // (b) önceki bir günün planında gösterilmiş cümle (yazım farkıyla da) seçilmez
    const g = isinma(planGun(girdi(items, { gosterilen: new Set([l.examples[ilk]!.de.toUpperCase()]) }))!).find((x) => x.kartlar[0] === id)!;
    expect(g.tekrar!.ornekler).not.toContain(ilk);
    // (c) bütün örnekler gösterilmişse cevap kartında örnek yok
    const hepsi = new Map(items); hepsi.set(id, { ...items.get(id)!, exSeen: l.examples.length });
    expect(isinma(planGun(girdi(hepsi))!).find((x) => x.kartlar[0] === id)!.tekrar!.ornekler).toEqual([]);
  });
  it("kotalı kart gün içinde ikinci tekrar adımı almaz; bugün görülmüş kart kotaya girmez", () => {
    const k = tekrarlar(p).map((a) => a.kartlar[0]);
    expect(new Set(k).size).toBe(k.length);
    const bugun = new Map(items); bugun.set(onceki[0]!, kart(onceki[0]!, "2026-12-09T00:00:00Z", "2026-12-05"));
    expect(isinma(planGun(girdi(bugun))!).some((a) => a.kartlar[0] === onceki[0] && a.tekrar?.kota)).toBe(false);
  });
  it("kota ek_dk_max ile sınırlı; taşan kart nedene yazılır; Isınma parçaları ≤ durak_madde_max", () => {
    const cok = new Map<string, LearnerItem>();
    onceki.forEach((id, i) => cok.set(id, kart(id, `2026-12-${String(6 + (i % 9)).padStart(2, "0")}T00:00:00Z`, "2026-12-04")));
    const q = planGun(girdi(cok))!;
    expect(isinma(q).filter((a) => a.tekrar?.kota).length).toBe(N);
    expect(q.neden).toContain(`ertesi gün tekrarı: ${onceki.length - N} kart yarına kaldı (günlük +${POLITIKA.ertesi_gun.ek_dk_max} dk sınırı)`);
    for (const d of planBol(q).duraklar.filter((x) => x.tur === "isinma")) expect(d.adimlar.length).toBeLessThanOrEqual(POLITIKA.durak_madde_max);
    // aynı durumda kapalı plana göre artış ≤ ek_dk_max
    const kapali = planGun(girdi(cok, { politika: { ...POLITIKA, ertesi_gun: { ...POLITIKA.ertesi_gun, acik: false } } }))!;
    expect(q.toplam_dk - kapali.toplam_dk).toBeLessThanOrEqual(POLITIKA.ertesi_gun.ek_dk_max);
    expect(tekrarlar(kapali).some((a) => a.tekrar?.kota)).toBe(false);
  });
  it("günün tekrar tavanı (tekrar_dk_max): kota önce, vadeli tekrarlar kısılır; belirlenimci", () => {
    const dar = { ...POLITIKA, ertesi_gun: { ...POLITIKA.ertesi_gun, tekrar_dk_max: 5 } };
    const q = planGun(girdi(items, { politika: dar }))!;
    expect(tekrarlar(q).length).toBe(Math.max(kota.length, Math.floor((5 * 60) / POLITIKA.adim_sn.tekrar)));
    expect(tekrarlar(q).filter((a) => a.tekrar?.kota).length).toBe(kota.length);
    expect(JSON.stringify(planGun(girdi(items))!)).toBe(JSON.stringify(p));
  });
  it("bozuk ertesi_gun politikası girişte reddedilir", () => {
    expect(politikaHatalari(POLITIKA)).toEqual([]);
    for (const eg of [undefined, { acik: true, ek_dk_max: -1, uretim_her: 2, tekrar_dk_max: 25 }, { acik: true, ek_dk_max: 10, uretim_her: 0, tekrar_dk_max: 25 }, { acik: "x", ek_dk_max: 10, uretim_her: 2, tekrar_dk_max: 25 }])
      expect(politikaHatalari({ ...POLITIKA, ertesi_gun: eg as never }).join()).toMatch(/ertesi_gun/);
  });
});

describe("PM-201 döngüsüzlük izi: akış kanıtı kartın son soru türünü ve gösterilen örneği yazar", () => {
  it("halka adımı lastQ'yu, ertesi gün tekrarı lastQ + gösterilen örneği (exShown, gün) yazar; itiraz (kanıt yok) yazmaz", async () => {
    const { akisKanitiYaz } = await import("./akisKanit.ts");
    const id = onceki[0]!, m = new Map<string, LearnerItem>();
    const adim = (tur: "article" | "tekrar", ek = {}) => ({ id: `x:${tur}`, tur, kip: "gor" as const, kartlar: [id], kaynak: "halka" as const, sn: 10, neden: "", ...ek });
    akisKanitiYaz({ items: m, sonuclar: [{ adim: "x:article", kart: id, dogru: true }], adim: adim("article"), kartVar: () => true, oturum: "akis:1@1764572400000", simdi });
    expect(m.get(id)!.lastQ).toBe("article");
    akisKanitiYaz({ items: m, sonuclar: [{ adim: "x:tekrar", kart: id, dogru: true, yol: "passive", tip: "listen_meaning" }], adim: adim("tekrar", { tekrar: { yol: "passive", tip: "listen_meaning", ornekler: [2] } }), kartVar: () => true, oturum: "akis:2@1764658800000", simdi });
    expect(m.get(id)!.lastQ).toBe("listen_meaning");
    // #353 takip 2: gösterilen örnek kümede; Bahçe sayacı yalnız kesintisiz öneke ilerler (0 ve 1 gösterilmedi); PM-204: günü yazılır
    expect(m.get(id)!.exShown).toEqual([2]);
    expect(m.get(id)!.exSeen ?? 0).toBe(0);
    expect(m.get(id)!.exShownAt?.["2"]).toBe(simdi.toLocaleDateString("sv-SE"));
    akisKanitiYaz({ items: m, sonuclar: [{ adim: "x:article", kart: id, dogru: false, kanit: false }], adim: adim("article"), kartVar: () => true, oturum: "akis:2@1764658800000", simdi });
    expect(m.get(id)!.lastQ).toBe("listen_meaning");
  });
});

describe("#354 P2-2: cümlesiz tanıtım adımında örnek yeniden gösterilmez (PM-204 yalnız cevap kartı)", () => {
  // kartın tek örneği kendi sözcüğünü içermez (tanıtım cümlesi olamaz → cümlesiz tanıtım) ama gösterim kapısından geçer; örnek
  // ≥ ornek_yeniden_gun önce gösterilmiş. Eskiden tanıtım kartı onu `ornekYeniden` ile yeniden gösteriyordu.
  const id = "lx:gehen", de = "Danke, Frau Huber.", eski = "2026-11-01";
  const l0 = lexMap.get(id)!;
  const kartlar = new Map(dizin.kartlar); kartlar.set(id, { ...l0, examples: [{ ...l0.examples[0]!, de }] });
  const gunX = { ...gun, halkalar: gun.halkalar.map((h) => ({ ...h, gorev_cumleleri: h.gorev_cumleleri.filter((x) => x.kart !== id) })) };
  const items = new Map<string, LearnerItem>([[id, { itemId: id, kind: "lexeme", passive: { s: 0, n: 0, ok: 0 }, active: { s: 0, n: 0, ok: 0, sessions: [] },
    durable: false, gaps: [], inBank: false, u: 0, exShown: [0], exShownAt: { 0: eski } } as unknown as LearnerItem]]);
  const plan = () => planGun(girdi(items, { gun: gunX, dizin: { ...dizin, kartlar } }))!.duraklar.flatMap((d) => d.adimlar);
  it("cümlesiz tanıtım örneği yeniden göstermez (her zaman gösterilmemiş örnek ya da hiç)", () => {
    const t = plan().find((a) => a.tur === "tanit" && a.kartlar[0] === id)!;
    expect(t).toBeDefined();
    expect(t.cumle).toBeUndefined();
    expect(t.ornekler).toEqual([]);
  });
  it("negatif kontrol: aynı örnek gösterilmemişse cümlesiz tanıtım onu gösterir", () => {
    const y = new Map(items); y.set(id, { ...items.get(id)!, exShown: [], exShownAt: {} });
    const t = planGun(girdi(y, { gun: gunX, dizin: { ...dizin, kartlar } }))!.duraklar.flatMap((d) => d.adimlar).find((a) => a.tur === "tanit" && a.kartlar[0] === id)!;
    expect(t.ornekler).toEqual([0]);
  });
});
