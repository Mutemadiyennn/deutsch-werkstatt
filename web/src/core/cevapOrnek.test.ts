/** #353 inceleme 2. tur: cevap kartı örneğinin tek kaynağı, gösterilen örnek kümesi (göç), kayıttaki gösterimler, Isınma parça sonu */
import { describe, expect, it } from "vitest";
import type { LearnerItem, Lexeme } from "@dw/shared";
import type { Adim, Durak, GunPlani } from "./akis.ts";
import { kayitCumleleri, planCumleleri } from "./akis.ts";
import { adimCumleleri, cevapOrnekleri, gosterilenOrnekler, gunFarki, ornekGosterildi, soruYedegi } from "./cevapOrnek.ts";
import { akisKanitiYaz } from "./akisKanit.ts";
import { durakAdimlari, gunSonuTekrari, halkaOzeti, ilerle, isinmaMetni, yeniKayit } from "./akisKayit.ts";

const L = { id: "lx:a", de: "danke", tr: "teşekkürler", pos: "other", forms: [{ de: "___ schön!", answer: "Danke", tr: "çok teşekkürler" }],
  examples: [{ de: "Danke für Ihre Hilfe.", tr: "Yardımınız için teşekkürler." }, { de: "Danke, gut.", tr: "Teşekkürler, iyiyim." }, { de: "Nein, danke.", tr: "Hayır, teşekkürler." }],
  collocations: [] } as unknown as Lexeme;
const lex = new Map([[L.id, L]]);
const A = (x: Partial<Adim>): Adim => ({ id: "h:1", tur: "listen_meaning", kip: "duy", kartlar: ["lx:a"], kaynak: "halka", sn: 12, neden: "", ...x });
const D = (id: string, tur: Durak["tur"], adimlar: Adim[]): Durak => ({ id, tur, seans: 1, title_tr: id, tahmini_dk: 5, adimlar, neden: "" });
const P = (duraklar: Durak[]): GunPlani => ({ gun: 1, surum: 1, tohum: "t", toplam_dk: 30, neden: [], gevseme: [], duraklar } as GunPlani);
const item = (x: Partial<LearnerItem> = {}): LearnerItem => ({ itemId: "lx:a", kind: "lexeme", passive: {} as LearnerItem["passive"], active: { sessions: [] } as unknown as LearnerItem["active"], durable: false, gaps: [], inBank: false, u: 0, ...x });

describe("cevap kartı örneğinin tek kaynağı (core/cevapOrnek.ts)", () => {
  it("Bahçe sorusuna düşen adımlar: cümlesiz halka soruları, resimden seç, cümlesiz tanıtım; cümleli üretim, ders maddesi ve tekrar değil", () => {
    expect(soruYedegi(A({ tur: "listen_meaning" }))).toBe(true);
    expect(soruYedegi(A({ tur: "article" }))).toBe(true);
    expect(soruYedegi(A({ tur: "resimden_sec" }))).toBe(true);
    expect(soruYedegi(A({ tur: "tanit" }))).toBe(true);
    expect(soruYedegi(A({ tur: "tanit", cumle: "Danke für Ihre Hilfe." }))).toBe(false);
    expect(soruYedegi(A({ tur: "tr_de" }))).toBe(true);
    expect(soruYedegi(A({ tur: "tr_de", cumle: "Danke, gut." }))).toBe(false);
    expect(soruYedegi(A({ tur: "listen_meaning", ders: { id: "r0", oge: "d1" } }))).toBe(false);
    expect(soruYedegi(A({ tur: "tekrar" }))).toBe(false);
    expect(soruYedegi(A({ tur: "kalip", kartlar: [] }))).toBe(false);
  });
  it("ekran ve plan kümesi aynı örneği görür: halka `ornekler`, tekrar `tekrar.ornekler`; boşsa örnek yok", () => {
    expect(cevapOrnekleri(A({ ornekler: [2, 1] }))).toEqual([2, 1]);
    expect(cevapOrnekleri(A({ tur: "tekrar", tekrar: { yol: "passive", tip: "listen_meaning", ornekler: [1] } }))).toEqual([1]);
    expect(cevapOrnekleri(A({ ornekler: [] }))).toEqual([]);
    expect(adimCumleleri(A({ ornekler: [2, 1] }), L)).toEqual(["Nein, danke."]);
    expect(adimCumleleri(A({ ornekler: [] }), L)).toEqual([]);
    // tekrarın boşluk cümlesi ve örneği
    expect(adimCumleleri(A({ tur: "tekrar", tekrar: { yol: "active", tip: "gap", bicimler: [0], ornekler: [1] } }), L)).toEqual(["Danke schön!", "Danke, gut."]);
    // eski plan (alan yok): eski ekranın örneği gösterilmiş sayılır (eski kayıtlarda döngüsüzlük kümesi eksik kalmaz)
    expect(adimCumleleri(A({}), L)).toEqual(["Danke für Ihre Hilfe."]);
    expect(adimCumleleri(A({ tur: "tanit", cumle: "Nein, danke." }), L)).toEqual(["Nein, danke."]);
    expect(planCumleleri(P([D("h", "halka", [A({ ornekler: [1] }), A({ id: "h:2", tur: "tanit", ornekler: [0] })])]), lex)).toEqual(["Danke, gut.", "Danke für Ihre Hilfe."]);
  });
  it("takip 3: \"Başka cümle\" ile gösterilen örnekler ve boşluk cümleleri sonuçtan gösterilmiş kümesine girer", () => {
    const k = { plan: P([D("h", "halka", [A({ ornekler: [0, 1, 2] })])]), sonuclar: [{ kart: "lx:a", ornekler: [0, 2], bicimler: [0] }] };
    expect(new Set(kayitCumleleri(k, lex))).toEqual(new Set(["Danke für Ihre Hilfe.", "Nein, danke.", "Danke schön!"]));
  });
});

describe("takip 2: gösterilen örnekler küme (exShown); eski sayaç okunur", () => {
  it("eski kayıt (yalnız exSeen) → 0..exSeen-1 gösterilmiş; kayıt yok → boş; #353 takip 2: exShown ∪ {0..exSeen-1}", () => {
    expect(gosterilenOrnekler(undefined)).toEqual(new Set());
    expect(gosterilenOrnekler(item({ exSeen: 2 }))).toEqual(new Set([0, 1]));
    // eski sürüme dönüp Bahçe'de yalnız sayacı ilerletmiş kayıt: sayacın altındakiler de gösterilmiş
    expect(gosterilenOrnekler(item({ exSeen: 5, exShown: [3] }))).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(gosterilenOrnekler(item({ exSeen: 1, exShown: [3] }))).toEqual(new Set([0, 3]));
  });
  it("göç: eski sayaç kümeye çevrilir, yeni dizin eklenir; sayaç yalnız kesintisiz öneke ilerler; atlanan dizin tüketilmez", () => {
    const a = ornekGosterildi(item({ exSeen: 1 }), [3]);
    expect(a.exShown).toEqual([0, 3]);
    expect(a.exSeen).toBe(1);
    // 1 ve 2 (kapı yüzünden atlanmış) birleşimde de gösterilmemiş kalır
    expect(gosterilenOrnekler(a).has(1)).toBe(false);
    expect(gosterilenOrnekler(a).has(2)).toBe(false);
    expect(ornekGosterildi(a, [])).toBe(a);
    // önek kapanınca sayaç ilerler (Bahçe sıradakini oradan kurar)
    const b = ornekGosterildi(ornekGosterildi(a, [1]), [2]);
    expect(b.exSeen).toBe(4);
    expect(gosterilenOrnekler(b)).toEqual(new Set([0, 1, 2, 3]));
  });
  it("PM-204: gösterim günü yazılır; günü bilinmeyen eski gösterimlerin günü ilk dokunuşta bugünden başlar", () => {
    const g1 = new Date("2026-12-02T08:00:00"), g4 = new Date("2026-12-05T08:00:00");
    const a = ornekGosterildi(item({ exSeen: 2 }), [], g1);
    expect(a.exShownAt).toEqual({ 0: "2026-12-02", 1: "2026-12-02" });
    const b = ornekGosterildi(a, [1], g4);
    expect(b.exShownAt).toEqual({ 0: "2026-12-02", 1: "2026-12-05" });
    // tarih verilmezse (eski çağrı) gün yazılmaz
    expect(ornekGosterildi(item({}), [0]).exShownAt).toBeUndefined();
    expect(gunFarki("2026-12-02", "2026-12-05")).toBe(3);
    expect(gunFarki("2026-12-31", "2027-01-01")).toBe(1);
  });
  it("akış kanıtı: ekranın bildirdiği örnekler (\"Başka cümle\" dahil) kümeye; bildirilmezse adımın ilk örneği", () => {
    const items = new Map<string, LearnerItem>();
    const adim = A({ tur: "tekrar", tekrar: { yol: "passive", tip: "listen_meaning", ornekler: [2, 1] } });
    akisKanitiYaz({ items, sonuclar: [{ adim: adim.id, kart: "lx:a", dogru: true, ornekler: [2, 1] }], adim, kartVar: () => true, oturum: "akis:2@1764000000000", simdi: new Date("2026-12-02T08:00:00") });
    expect(items.get("lx:a")!.exShown).toEqual([1, 2]);
    akisKanitiYaz({ items, sonuclar: [{ adim: "h:9", kart: "lx:a", dogru: true }], adim: A({ id: "h:9", ornekler: [0] }), kartVar: () => true, oturum: "akis:3@1764100000000", simdi: new Date("2026-12-03T08:00:00") });
    expect(items.get("lx:a")!.exShown).toEqual([0, 1, 2]);
  });
});

describe("oynarken eklenen adımlar yeni örnek açmaz", () => {
  it("halkada geri gelen kart ve gün sonu tekrarı kartın bugünkü ilk örneğini gösterir", () => {
    const plan = P([D("h1", "halka", [A({ id: "h1:1", tur: "tanit", ornekler: [1] }), A({ id: "h1:2", ornekler: [2] })]), D("gs", "gunsonu", [])]);
    let k = yeniKayit(plan);
    k = ilerle(k, [{ kart: "lx:a", dogru: true }]).kayit;
    k = ilerle(k, [{ kart: "lx:a", dogru: false }]).kayit;
    expect(durakAdimlari(k, plan.duraklar[0]!).at(-1)!.ornekler).toEqual([1]);
    expect(gunSonuTekrari(k)[0]!.ornekler).toEqual([1]);
  });
});

describe("takip 4: Isınma parça sonu", () => {
  const isin = D("is", "isinma", [A({ id: "is:1", tur: "tekrar", kartlar: ["lx:a"] }), A({ id: "is:2", tur: "tekrar", kartlar: ["lx:b"] })]);
  const plan = P([isin]);
  it("alt metin sonuca göre: hepsi yanlışsa \"hatırladın\" denmez", () => {
    const hepsiYanlis = halkaOzeti({ ...yeniKayit(plan), sonuclar: [{ adim: "is:1", kart: "lx:a", dogru: false }, { adim: "is:2", kart: "lx:b", dogru: false }] }, isin);
    expect(isinmaMetni(hepsiYanlis)).not.toMatch(/hatırladın/);
    const yarim = halkaOzeti({ ...yeniKayit(plan), sonuclar: [{ adim: "is:1", kart: "lx:a", dogru: true, tip: "listen_meaning" }, { adim: "is:2", kart: "lx:b", dogru: false }] }, isin);
    expect(isinmaMetni(yarim)).toMatch(/2 karttan 1 tanesini hatırladın/);
    const hepsi = halkaOzeti({ ...yeniKayit(plan), sonuclar: [{ adim: "is:1", kart: "lx:a", dogru: true, tip: "listen_meaning" }, { adim: "is:2", kart: "lx:b", dogru: true, yol: "active", tip: "tr_de" }] }, isin);
    expect(isinmaMetni(hepsi)).toMatch(/^Önceki günlerin kartlarını hatırladın/);
  });
  it("\"söyle\" sütunu: sesle verilen üretim doğrusunda dolar (yazılı üretim yalnız \"kur\")", () => {
    const o = halkaOzeti({ ...yeniKayit(plan), sonuclar: [{ adim: "is:1", kart: "lx:a", dogru: true, yol: "active", tip: "tr_de", sesli: true }, { adim: "is:2", kart: "lx:b", dogru: true, yol: "active", tip: "tr_de" }] }, isin);
    expect(o[0]!.kip).toEqual({ gor: false, duy: false, kur: true, soyle: true });
    expect(o[1]!.kip).toEqual({ gor: false, duy: false, kur: true, soyle: false });
  });
});
