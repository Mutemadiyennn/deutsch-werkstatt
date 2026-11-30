/**
 * PM P0-6 (gerçek telefon): "Sıraya koy" — istem "pazartesiden cumaya kadar", öğrenci "bis Montag von Freitag" dizdi; uygulama
 * "denetleyemedi" paneli ve "Benimki de aynı anlamda" gösterdi. Kök: drillVerdict sıraya koyda da serbest üretim yoluna giriyordu;
 * aynı sözcükler başka sırada olunca anahtar kümesi aynı kalıyor, sonuç "unchecked" oluyordu. Kapalı uçlu maddede bu yol yok.
 */
import { describe, expect, it } from "vitest";
import type { Drill } from "@dw/shared";
import { drillVerdict, kapaliMi } from "../ui/drill.tsx";
import { countsAsCorrect, kabaDenetim, verdict } from "./answer.ts";
import { yakinTekrar, review } from "./srs.ts";
import { ilerle, yeniKayit } from "./akisKayit.ts";
import type { Adim, Durak, GunPlani } from "./akis.ts";

const d = (x: Record<string, unknown>) => x as unknown as Drill;
const order = d({ id: "o", k: "order", tr: "pazartesiden cumaya kadar", de: "von Montag bis Freitag", accepted: ["von Montag bis Freitag"] });

describe("kapalı uçlu görev 'denetleyemedi'ye düşmez (P0-6)", () => {
  it("sıraya koy: aynı taşlar yanlış sırada → yanlış, 'sıra yanlış' notu", () => {
    const v = drillVerdict(order, "bis Montag von Freitag");
    expect(v.kind).toBe("wrong"); expect(v.note).toBe("Sözcükler doğru, sıra yanlış."); expect(v.best).toBe("von Montag bis Freitag");
  });
  it("tür listesi: sıraya koy, boşluk, seçmeli, dikte kapalı; Türkçeden Almancaya, cevap ver, dönüştür serbest", () => {
    expect(kapaliMi(order)).toBe(true);
    expect(kapaliMi(d({ k: "gap", de: "Ich ___ müde.", accepted: ["bin"] }))).toBe(true);
    expect(kapaliMi(d({ k: "pick", opts: ["a"], ans: 0 }))).toBe(true);
    expect(kapaliMi(d({ k: "listen_and_respond", audio_de: "Haben Sie Zeit?", accepted: ["Haben Sie Zeit?"] }))).toBe(true);
    expect(kapaliMi(d({ k: "listen_and_respond", audio_de: "Haben Sie Zeit?", accepted: ["Ja, ich habe Zeit."] }))).toBe(false);
    for (const k of ["tr_de", "guided_response", "transform"]) expect(kapaliMi(d({ k, accepted: ["x"] }))).toBe(false);
  });
  it("dikte: duyulanın sözcükleri başka sırada → yanlış", () => {
    expect(drillVerdict(d({ id: "l", k: "listen_and_respond", audio_de: "Haben Sie am Montag Zeit?", situation_tr: "Duyduğunu yaz.", accepted: ["Haben Sie am Montag Zeit?"] }), "Sie haben am Montag Zeit?").kind).toBe("wrong");
  });
  it("serbest üretim: önce cihaz içi kaba denetim (inceleme #334 P1-4) — telefondaki cümle Türkçeden Almancada da yanlış", () => {
    const t = d({ id: "t", k: "tr_de", tr: "pazartesiden cumaya kadar", accepted: ["von Montag bis Freitag"] });
    const v = drillVerdict(t, "bis Montag von Freitag");
    expect(v.kind).toBe("wrong"); expect(v.note).toBe("Sözcükler doğru, sıra yanlış."); expect(v.best).toBe("von Montag bis Freitag");
    // PM kararı (2. tur): eksik/fazla sözcük kesin değil → hüküm yok (nötr panel); fiil sona gitmişse kesin yanlış
    const g = d({ id: "g", k: "tr_de", tr: "Pazartesi vaktim var.", accepted: ["Ich habe am Montag Zeit.", "Am Montag habe ich Zeit."] });
    // (gün adı eksik cevap: önceden de anahtar sözcük kuralıyla yanlış; kaba denetimden bağımsız)
    expect(drillVerdict(g, "Ich habe am Montag keine Zeit.").kind).toBe("unchecked");
    expect(drillVerdict(g, "Ich am Montag Zeit habe.")).toMatchObject({ kind: "wrong", note: "Sözcükler doğru, sıra yanlış: fiil ikinci yerde olur." });
    // kabul listesindeki öbür sıra doğru; dolgu sözcüğü (ja, gern…) içerik sayılmaz
    expect(drillVerdict(g, "Am Montag habe ich Zeit").kind).toBe("correct");
    expect(drillVerdict(g, "Ja, ich habe am Montag Zeit.").kind).not.toBe("wrong");
  });
  it("kaba denetimin dışında kalan farklı cümle yine öğrenciye/yapay zekâya kalır (doğru cevabın reddi 0, PM-032)", () => {
    const g = d({ id: "g2", k: "tr_de", tr: "Pazartesi vaktim var.", accepted: ["Ich habe am Montag Zeit."] });
    expect(drillVerdict(g, "Montags passt es mir gut.").kind).not.toBe("correct");
    expect(drillVerdict(g, "Am Montag kann ich.").kind).toBe("unchecked");
  });
  it("verdict: kaba denetim yapay zekâdan önce — sıra yanlışı yapay zekâya gitmez", async () => {
    let soruldu = 0;
    const ai = async () => { soruldu++; return { ok: true, reason_tr: "" }; };
    const v = await verdict(["von Montag bis Freitag"], "bis Montag von Freitag", "pazartesiden cumaya kadar", ai);
    expect(v.kind).toBe("wrong"); expect(soruldu).toBe(0);
  });
  it("senaryo oynatıcısı: taşlarla kurulan cevap (kapali) yapay zekâya gitmez, yanlış", async () => {
    let soruldu = 0;
    const ai = async () => { soruldu++; return { ok: true, reason_tr: "" }; };
    const v = await verdict(["von Montag bis Freitag"], "bis Montag von Freitag", "pazartesiden cumaya kadar", ai, true);
    expect(v.kind).toBe("wrong"); expect(soruldu).toBe(0);
    expect((await verdict(["von Montag bis Freitag"], "bis Montag von Freitag", "p", undefined, false)).kind).toBe("wrong");
  });
  it("itiraz ('Benimki de aynı anlamda') hiçbir yerde doğru sayılmaz; kart kanıtsız yakın tekrara girer", () => {
    expect(countsAsCorrect("unchecked", true)).toBe(false);
    expect(countsAsCorrect("wrong", true)).toBe(false);
    const t0 = new Date("2026-11-20T10:00:00Z"), t1 = new Date("2026-11-21T10:00:00Z");
    const once = review(undefined, { itemId: "lx:a", kind: "lexeme", path: "active", outcome: "correct", session: "s@1" }, t0);
    const sonra = yakinTekrar(once, { itemId: "lx:a", kind: "lexeme", path: "active" }, t1);
    expect(sonra.active.due).toBe(t1.toISOString());
    expect(sonra.active.ok).toBe(once.active.ok); expect(sonra.active.n).toBe(once.active.n); expect(sonra.active.s).toBe(once.active.s);
    expect(sonra.gaps).toEqual(once.gaps); expect(sonra.inBank).toBe(once.inBank);
    expect(sonra.passive).toEqual(once.passive);
  });
  it("akışta itiraz: sonuç kanıtsız (kanit:false) ama halkada kart yakın tekrara girer", () => {
    const A = (id: string, kartlar: string[]): Adim => ({ id, tur: "tr_de", kip: "kur", kartlar, kaynak: "halka", sn: 12, neden: "" });
    const D = (id: string, adimlar: Adim[]): Durak => ({ id, tur: "halka", seans: 1, title_tr: id, tahmini_dk: 5, adimlar, neden: "" });
    const plan: GunPlani = { gun: 1, surum: 1, tohum: "t", toplam_dk: 10, neden: [], gevseme: [], duraklar: [D("h1", [A("h1:1", ["lx:a"]), A("h1:2", ["lx:b"])])] };
    const r = ilerle(yeniKayit(plan), [{ kart: "lx:a", dogru: false, kanit: false }]);
    expect(r.kayit.sonuclar[0]).toMatchObject({ kart: "lx:a", dogru: false, kanit: false });
    expect(r.kayit.geri["h1"]).toEqual(["lx:a"]);
  });
});

describe("Y3-4 (PM-199): açık uçlu maddede kesin yanlış 'denetleyemedi' yolunu açmaz", () => {
  const trde = d({ id: "r0:11:d18", k: "tr_de", tr: "Burada oturuyorum.", accepted: ["Ich wohne hier.", "Hier wohne ich.", "Ich wohn hier.", "Hier wohn ich."] });
  const tf = d({ id: "t", k: "transform", instr_tr: "Tobi'ye burada oturup oturmadığını sor (du ile).", from_de: "Ich wohne hier.", accepted: ["Wohnst du hier?", "Wohnst du auch hier?", "Du wohnst hier?"] });
  it("kök: kaba denetim yalnız sıra kurallarını biliyordu; tek sözcük takası anahtar kümesini değiştirmediği için 'unchecked' oluyordu", () => {
    const v = drillVerdict(trde, "Ich wohne Haus.");
    expect(v.kind).toBe("wrong"); expect(v.best).toBe("Ich wohne hier."); expect(v.note).toBe("„Haus“ burada olmaz; bu cümlede „hier“ gerekir.");
    expect(drillVerdict(tf, "Wohnst du Haus?").kind).toBe("wrong");
  });
  it("aynı kural yapay zekâ/denetleyemedi yolunda da (verdict)", async () => {
    expect((await verdict(["Ich wohne hier.", "Hier wohne ich."], "Ich wohne Haus.", "Burada oturuyorum.")).kind).toBe("wrong");
  });
  it("kesin olmayan durumda susar: eş anlamlı, isim yerine isim, yazım hatası, doğru cevap", () => {
    expect(drillVerdict(trde, "Ich wohne da.").kind).toBe("unchecked");        // işlev sözcüğü takası: hüküm yok
    expect(drillVerdict(trde, "Ich wohne hir.").kind).not.toBe("wrong");        // yazım hatası
    expect(drillVerdict(trde, "Hier wohne ich.").kind).toBe("correct");
    const gr = d({ id: "g", k: "guided_response", situation_tr: "İznin temmuzda.", prompt_de: "Wann hast du Urlaub?", accepted: ["Ich habe im Juli Urlaub.", "Im Juli habe ich Urlaub.", "Im Juli."] });
    expect(drillVerdict(gr, "Ich habe im Juli Haus.").kind).toBe("unchecked");  // isim yerine isim: eş anlamlıdan ayrılamaz
  });
  it("inceleme #352 P1-2: Almancası doğru (ya da yakın) eş anlamlı cevaplar kesin yanlış SAYILMAZ (YZ'ye / nötr panele gider)", () => {
    const h = (acc: string[], c: string) => kabaDenetim(acc, c, acc[0]!);
    expect(h(["Ich habe morgen frei.", "Morgen habe ich frei."], "Ich habe morgen Urlaub.")).toBeNull();
    expect(h(["Das ist super."], "Das ist Klasse.")).toBeNull();
    expect(h(["Das ist toll."], "Das ist Spitze.")).toBeNull();
    expect(h(["Ich komme gleich."], "Ich komme Sofort.")).toBeNull();
    expect(h(["Ich bin krank."], "Ich bin Patient.")).toBeNull();
    // dar kural Y3-4'ü yine yakalar
    expect(h(["Ich wohne hier.", "Hier wohne ich."], "Ich wohne Haus.")?.kind).toBe("wrong");
  });
  it("inceleme #352 2. tur takip: zamirin yerine ad (istemdeki kişi) kesin yanlış SAYILMAZ; yer zarfı/edat takası yine yakalanır", () => {
    const h = (acc: string[], c: string) => kabaDenetim(acc, c, acc[0]!);
    expect(h(["Kommt er heute?"], "Kommt Tobi heute?")).toBeNull();
    expect(h(["Wo wohnt sie?"], "Wo wohnt Anna?")).toBeNull();
    expect(h(["Ich spreche mit ihm."], "Ich spreche mit Tobi.")).toBeNull();
    expect(h(["Ich rufe sie an."], "Ich rufe Mama an.")).toBeNull();
    expect(h(["Ich wohne hier.", "Hier wohne ich."], "Ich wohne Haus.")?.kind).toBe("wrong");
    expect(h(["Wohnst du hier?", "Wohnst du auch hier?"], "Wohnst du Haus?")?.kind).toBe("wrong");
    expect(h(["Ich wohne in München."], "Ich wohne Nähe München.")?.kind).toBe("wrong");  // edat takası
  });
  it("inceleme #352 2. tur takip: edatın yerine edat işlevli isim (Punkt, Anfang, Ende, Mitte, Richtung) hüküm almaz; Nähe ve isim takası kesin yanlış kalır", () => {
    const h = (acc: string[], c: string) => kabaDenetim(acc, c, acc[0]!);
    expect(h(["Ich komme um acht."], "Ich komme Punkt acht.")).toBeNull();
    expect(h(["Ich komme gegen acht."], "Ich komme Punkt acht.")).toBeNull();
    expect(h(["Wir treffen uns um drei Uhr."], "Wir treffen uns Punkt drei Uhr.")).toBeNull();
    expect(h(["Der Kurs beginnt im Januar."], "Der Kurs beginnt Anfang Januar.")).toBeNull();
    expect(h(["Der Kurs beginnt im Januar."], "Der Kurs beginnt Ende Januar.")).toBeNull();
    expect(h(["Der Kurs beginnt im Januar."], "Der Kurs beginnt Mitte Januar.")).toBeNull();
    expect(h(["Ich komme im Mai."], "Ich komme Ende Mai.")).toBeNull();
    expect(h(["Ich fahre im Sommer nach Italien."], "Ich fahre Mitte Sommer nach Italien.")).toBeNull();
    expect(h(["Ich fahre nach München."], "Ich fahre Richtung München.")).toBeNull();
    // kesin yanlışlar yerinde
    expect(h(["Ich wohne hier.", "Hier wohne ich."], "Ich wohne Haus.")?.kind).toBe("wrong");
    expect(h(["Wohnst du hier?", "Wohnst du auch hier?"], "Wohnst du Haus?")?.kind).toBe("wrong");
    expect(h(["Ich wohne in München."], "Ich wohne Nähe München.")?.kind).toBe("wrong");
    // edat işlevli isim edatın değil yer zarfının yerine gelirse kural yine işler
    expect(h(["Ich wohne hier."], "Ich wohne Ende.")?.kind).toBe("wrong");
  });
});
