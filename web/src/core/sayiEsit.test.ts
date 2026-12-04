/**
 * PM-208 Kod-1 kabul 1: sayı eşitleme tablosu. Kabul biçimi yazıyla (ya da rakamla), öğrencinin cevabı yazıyla ya da
 * mikrofonun verdiği biçimde (rakam, €, virgül/nokta, karışık): hepsi kural yolunda doğru. Yanlış sayı çiftlerinde kural
 * "doğru" demez (yanlış ya da yapay zekâya sorulur).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ruleVerdict } from "./answer.ts";
import { esEsit, sayiCoz } from "./esdeger.ts";
import { norm, numWord } from "./grading.ts";

/** [kabul, cevap, tür] */
const DOGRU: [string, string, string][] = [
  // para — yazı biçimi
  ["Es kostet drei Euro siebzig.", "Es kostet 3,70 €.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet 3,70 Euro.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet 3 Euro 70.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet 3.70 €.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet 3,70€.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet € 3,70.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet EUR 3,70.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet 3,70 EUR.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet 3,7 €.", "para"],
  ["Es kostet drei Euro siebzig.", "Es kostet drei Euro und siebzig Cent.", "para"],
  ["Es kostet 3,70 €.", "Es kostet drei Euro siebzig.", "para"],
  ["Es kostet 3,70 €.", "Es kostet 3 Euro 70.", "para"],
  ["Das kostet zwei Euro fünfzig.", "Das kostet 2,50 €.", "para"],
  ["Das kostet zwei Euro.", "Das kostet 2 €.", "para"],
  ["Das kostet zwei Euro.", "Das kostet 2,00 €.", "para"],
  ["Das kostet zwei Euro.", "Das kostet 2,- €.", "para"],
  ["Das macht zwölf Euro neunzig.", "Das macht 12,90 €.", "para"],
  ["Das macht zwölf Euro neunzig.", "Das macht 12.90 Euro.", "para"],
  ["Ein Kaffee kostet einen Euro.", "Ein Kaffee kostet 1 €.", "para"],
  ["Ein Kaffee kostet einen Euro achtzig.", "Ein Kaffee kostet 1,80 €.", "para"],
  ["Die Briefmarke kostet siebzig Cent.", "Die Briefmarke kostet 0,70 €.", "para"],
  ["Die Briefmarke kostet siebzig Cent.", "Die Briefmarke kostet 70 Cent.", "para"],
  ["Die Briefmarke kostet 0,95 €.", "Die Briefmarke kostet fünfundneunzig Cent.", "para"],
  ["Das kostet hundertzwanzig Euro.", "Das kostet 120 Euro.", "para"],
  ["Das kostet hundertzwanzig Euro.", "Das kostet 120 €.", "para"],
  ["Das kostet hundertzwanzig Euro.", "Das kostet einhundertzwanzig Euro.", "para"],
  ["Die Miete ist achthundertfünfzig Euro.", "Die Miete ist 850 €.", "para"],
  ["Die Miete ist tausend Euro.", "Die Miete ist 1.000 €.", "para"],
  ["Die Miete ist tausend Euro.", "Die Miete ist 1000 Euro.", "para"],
  ["Das Fahrrad kostet zweitausendfünfhundert Euro.", "Das Fahrrad kostet 2.500 €.", "para"],
  // 100 ve üstü
  ["Ich wohne in Zimmer hundertzwölf.", "Ich wohne in Zimmer 112.", "100+"],
  ["Der Bus Nummer hundert kommt.", "Der Bus Nummer 100 kommt.", "100+"],
  ["Das sind dreihundert Meter.", "Das sind 300 Meter.", "100+"],
  ["Das sind dreihundert Meter.", "Das sind drei hundert Meter.", "100+"],
  ["Es sind hundertfünfzig Kilometer.", "Es sind 150 Kilometer.", "100+"],
  ["Es sind hundertfünfzig Kilometer.", "Es sind hundert fünfzig Kilometer.", "100+"],
  ["Ich wohne in der Hauptstraße hunderteins.", "Ich wohne in der Hauptstraße 101.", "100+"],
  ["Die Stadt hat fünftausend Einwohner.", "Die Stadt hat 5000 Einwohner.", "100+"],
  ["Die Stadt hat fünftausend Einwohner.", "Die Stadt hat 5.000 Einwohner.", "100+"],
  ["Das Formular hat zweihundertdreißig Seiten.", "Das Formular hat 230 Seiten.", "100+"],
  // yıl
  ["Ich bin neunzehnhundertneunzig geboren.", "Ich bin 1990 geboren.", "yıl"],
  ["Ich bin neunzehnhundertneunzig geboren.", "Ich bin tausendneunhundertneunzig geboren.", "yıl"],
  ["Ich bin 1990 geboren.", "Ich bin neunzehnhundertneunzig geboren.", "yıl"],
  ["Ich bin neunzehnhundertfünfundachtzig geboren.", "Ich bin 1985 geboren.", "yıl"],
  ["Ich bin neunzehnhundertfünfundachtzig geboren.", "Ich bin neunzehnhundert fünfundachtzig geboren.", "yıl"],
  ["Ich bin zweitausendeins nach Deutschland gekommen.", "Ich bin 2001 nach Deutschland gekommen.", "yıl"],
  ["Seit zweitausendzwanzig wohne ich hier.", "Seit 2020 wohne ich hier.", "yıl"],
  ["Im Jahr zweitausendsechsundzwanzig.", "Im Jahr 2026.", "yıl"],
  // yaş
  ["Ich bin achtzehn Jahre alt.", "Ich bin 18 Jahre alt.", "yaş"],
  ["Ich bin dreiundvierzig Jahre alt.", "Ich bin 43 Jahre alt.", "yaş"],
  ["Meine Tochter ist sieben.", "Meine Tochter ist 7.", "yaş"],
  ["Meine Oma ist hundertzwei Jahre alt.", "Meine Oma ist 102 Jahre alt.", "yaş"],
  ["Er ist einundsechzig.", "Er ist 61.", "yaş"],
  // saat
  ["Um halb neun.", "Um 8:30.", "saat"],
  ["Um halb neun.", "Um 8.30 Uhr.", "saat"],
  ["Um halb neun.", "Um halb 9.", "saat"],
  ["Der Termin ist um acht Uhr dreißig.", "Der Termin ist um 8:30 Uhr.", "saat"],
  ["Es ist Viertel nach acht.", "Es ist 8:15.", "saat"],
  ["Es ist Viertel vor neun.", "Es ist 8:45.", "saat"],
  ["Der Zug fährt um zwanzig Uhr fünfzehn.", "Der Zug fährt um 20:15 Uhr.", "saat"],
  ["Ich komme um neun Uhr.", "Ich komme um 9 Uhr.", "saat"],
  ["Ich komme um neun Uhr.", "Ich komme um 9.", "saat"],
  ["Es ist zehn nach elf.", "Es ist 11:10.", "saat"],
  // karışık (mikrofon: rakam + sözcük)
  ["Das Ticket kostet neunundvierzig Euro.", "Das Ticket kostet 49 €.", "para"],
  ["Das Ticket kostet neunundvierzig Euro.", "Das Ticket kostet neunundvierzig €.", "para"],
  ["Ich zahle vier Euro zwanzig.", "Ich zahle 4 € 20.", "para"],
  ["Ich zahle vier Euro zwanzig.", "Ich zahle vier Euro 20.", "para"]
];

/** [kabul, yanlış sayılı cevap] */
const YANLIS: [string, string][] = [
  ["Es kostet drei Euro siebzig.", "Es kostet 4,70 €."],
  ["Es kostet drei Euro siebzig.", "Es kostet 3,07 €."],
  ["Es kostet drei Euro siebzig.", "Es kostet 3 Euro 7."],
  ["Es kostet drei Euro siebzig.", "Es kostet 37 €."],
  ["Es kostet drei Euro siebzig.", "Es kostet 3,17 €."],
  ["Es kostet drei Euro siebzig.", "Es kostet 370 €."],
  ["Das kostet zwei Euro fünfzig.", "Das kostet 2,15 €."],
  ["Das kostet zwei Euro.", "Das kostet 2 Cent."],
  ["Die Briefmarke kostet siebzig Cent.", "Die Briefmarke kostet 70 €."],
  ["Das kostet ein Euro.", "Das kostet einen Euro."],
  ["Das kostet hundertzwanzig Euro.", "Das kostet 102 Euro."],
  ["Das kostet hundertzwanzig Euro.", "Das kostet 1200 Euro."],
  ["Die Miete ist achthundertfünfzig Euro.", "Die Miete ist 805 €."],
  ["Die Miete ist tausend Euro.", "Die Miete ist 100 €."],
  ["Ich wohne in Zimmer hundertzwölf.", "Ich wohne in Zimmer 120."],
  ["Das sind dreihundert Meter.", "Das sind 30 Meter."],
  ["Ich bin neunzehnhundertneunzig geboren.", "Ich bin 1909 geboren."],
  ["Ich bin neunzehnhundertneunzig geboren.", "Ich bin 1980 geboren."],
  ["Ich bin neunzehnhundertneunzig geboren.", "Ich bin 990 geboren."],
  ["Seit zweitausendzwanzig wohne ich hier.", "Seit 2002 wohne ich hier."],
  ["Ich bin achtzehn Jahre alt.", "Ich bin 80 Jahre alt."],
  ["Ich bin dreiundvierzig Jahre alt.", "Ich bin 34 Jahre alt."],
  ["Um halb neun.", "Um 9:30."],
  ["Es ist Viertel nach acht.", "Es ist 8:45."],
  ["Der Zug fährt um zwanzig Uhr fünfzehn.", "Der Zug fährt um 20:50 Uhr."]
];

describe("sayı eşitleme (PM-208 Kod-1)", () => {
  it(`tablo: ${DOGRU.length} doğru çift kural yolunda doğru`, () => {
    expect(DOGRU.length).toBeGreaterThanOrEqual(60);
    const kalan = DOGRU.filter(([k, c]) => ruleVerdict([k], c).kind !== "correct").map(([k, c, t]) => `${t}: „${c}“ ← „${k}“ → ${ruleVerdict([k], c).kind}`);
    expect(kalan).toEqual([]);
  });
  it(`tablo: ${YANLIS.length} yanlış sayı çiftinde kural "doğru" demez`, () => {
    expect(YANLIS.length).toBeGreaterThanOrEqual(20);
    const gecen = YANLIS.filter(([k, c]) => ruleVerdict([k], c).kind === "correct").map(([k, c]) => `„${c}“ ← „${k}“`);
    expect(gecen).toEqual([]);
  });
  it("her tür en az beş çiftle temsil edilir", () => {
    for (const t of ["para", "100+", "yıl", "yaş", "saat"]) expect(DOGRU.filter((x) => x[2] === t).length, t).toBeGreaterThanOrEqual(5);
  });
  it("numWord: 100–9999 ve yıl okunuşu; sayiCoz geri çevirir", () => {
    expect(numWord(100)).toBe("hundert");
    expect(numWord(101)).toBe("hunderteins");
    expect(numWord(120)).toBe("hundertzwanzig");
    expect(numWord(999)).toBe("neunhundertneunundneunzig");
    expect(numWord(1000)).toBe("tausend");
    expect(numWord(2026)).toBe("zweitausendsechsundzwanzig");
    expect(numWord(9999)).toBe("neuntausendneunhundertneunundneunzig");
    expect(numWord(1990, true)).toBe("neunzehnhundertneunzig");
    expect(numWord(1990)).toBe("tausendneunhundertneunzig");
    expect(numWord(2020, true)).toBe("zweitausendzwanzig");
    expect(numWord(12345)).toBe("12345");
    const n = (s: string) => s.replace(/ß/g, "ss").replace(/ü/g, "ue").replace(/ö/g, "oe").replace(/ä/g, "ae");
    for (let i = 0; i <= 9999; i += 7) {
      expect(sayiCoz(n(numWord(i)))).toBe(i);
      if (i >= 1100 && i <= 1999) expect(sayiCoz(n(numWord(i, true)))).toBe(i);
    }
    expect(sayiCoz("einhundertzwanzig")).toBe(120);
    expect(sayiCoz("eintausend")).toBe(1000);
    expect(sayiCoz("tausendundeins")).toBe(1001);
    expect(sayiCoz("hunderte")).toBeUndefined();
    expect(sayiCoz("zehnhundert")).toBeUndefined();
  });
  it("noktalama kuruşu ayırır; ardındaki isim kuruş değildir", () => {
    expect(esEsit("Drei Euro. Zwei Brötchen, bitte.", "3 €. 2 Brötchen, bitte.")).toBe(true);
    expect(esEsit("Ich habe fünf Euro zwanzig.", "Ich habe 5 € 20 Minuten.")).toBe(false);
    expect(esEsit("Drei Euro bitte.", "3 Euro bitte.")).toBe(true);
  });
});

/* ───────────── kabul 3: gün 1–14 tarama ───────────── */
const KOK = join(import.meta.dirname, "../../../content/v2/m1");
/** üretim maddeleri: tr_de, guided_response, dikte olmayan listen_and_respond, halka görev cümleleri; sayı dersi (strictNumberWords) ve yer tutuculu madde dışarıda */
function uretim(gun: number): { yer: string; accepted: string[] }[] {
  const out: { yer: string; accepted: string[] }[] = [];
  const gez = (x: unknown, yol: string) => {
    if (Array.isArray(x)) { x.forEach((y, i) => gez(y, `${yol}[${i}]`)); return; }
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>, acc = o.accepted;
    if (Array.isArray(acc) && acc.length && acc.every((a) => typeof a === "string") && !acc.some((a) => (a as string).includes("{")) && !o.strictNumberWords) {
      const dikte = typeof o.audio_de === "string" && (acc as string[]).some((a) => norm(a) === norm(o.audio_de as string));
      const tur = typeof o.k === "string" ? ["tr_de", "guided_response", "listen_and_respond", "transform"].includes(o.k) : /gorev_cumleleri/.test(yol);
      if (tur && !dikte && !(typeof o.de === "string" && o.de.includes("___"))) out.push({ yer: `gun-${String(gun).padStart(2, "0")}:${typeof o.id === "string" ? o.id : yol}`, accepted: acc as string[] });
    }
    for (const [k, v] of Object.entries(o)) if (k !== "accepted") gez(v, `${yol}.${k}`);
  };
  gez(JSON.parse(readFileSync(join(KOK, `gun-${String(gun).padStart(2, "0")}.json`), "utf8")), "");
  return out;
}
const TANIMLIK = new Set(["ein", "eine", "einen", "einem", "einer", "eines"]);
/** Öğrencinin rakamla yazacağı biçim: para "3,70 €", öbür sayı sözcükleri rakam ("halb 9", "8 Uhr 30", "18 Jahre") */
function rakamla(s: string): string {
  const deger = (w: string) => (TANIMLIK.has(norm(w)) ? undefined : sayiCoz(norm(w)));
  let t = s.replace(/(?<![\p{L}\d])(\p{L}+)\s+Euro(?![\p{L}])(?:\s+(?:und\s+)?(\p{L}+)(?:\s+Cent)?)?/gu, (m, a: string, c?: string) => {
    const eu = norm(a) === "einen" || norm(a) === "ein" ? 1 : deger(a);
    if (eu === undefined) return m;
    const k = c === undefined ? undefined : deger(c);
    if (c !== undefined && (k === undefined || k > 99)) return `${eu} € ${c}`;
    return k === undefined ? `${eu} €` : `${eu},${String(k).padStart(2, "0")} €`;
  });
  t = t.replace(/(?<![\p{L}\d])(\p{L}+)\s+Cent(?![\p{L}])/gu, (m, a: string) => { const v = deger(a); return v === undefined ? m : `${v} Cent`; });
  t = t.replace(/(?<![\p{L}])\p{L}+(?![\p{L}])/gu, (w) => { const v = deger(w); return v === undefined ? w : String(v); });
  return t;
}

describe("gün 1–14: sayılı üretim maddelerinin ilk kabulü rakamla yazılınca doğru (PM-208 Kod-1 kabul 3)", () => {
  it("tarama", () => {
    let madde = 0, sayili = 0;
    const kalan: string[] = [];
    for (let g = 1; g <= 14; g++) for (const m of uretim(g)) {
      madde++;
      const ilk = m.accepted[0]!, r = rakamla(ilk);
      if (r === ilk) continue;
      sayili++;
      const v = ruleVerdict(m.accepted, r);
      if (v.kind !== "correct") kalan.push(`${m.yer}: „${r}“ ← „${ilk}“ → ${v.kind}`);
    }
    console.log(`sayı tarama (gün 1–14): ${madde} üretim maddesi, ${sayili} sayılı, ${sayili - kalan.length} doğru`);
    expect(sayili).toBeGreaterThan(20);
    expect(kalan).toEqual([]);
  });
});

/* ───────────── kabul 6: kural yolu bu iki cevabı yapay zekâya bırakır ───────────── */
describe("kısa ve başka kuruluşlu cevap yapay zekâya ulaşır (PM-208 Kod-1 kabul 6)", () => {
  it("„Mein Urlaub ist im Sommer.“ ve „Im Sommer.“ kural yolunda yanlış sayılmaz; yapay zekâ doğru derse doğru", async () => {
    const { verdict } = await import("./answer.ts");
    const kabul = ["Ich habe im Sommer Urlaub."];
    for (const c of ["Mein Urlaub ist im Sommer.", "Im Sommer."]) {
      expect(ruleVerdict(kabul, c).kind, c).toBe("ask_ai");
      const v = await verdict(kabul, c, "Ne zaman tatil yapıyorsun?", async () => ({ ok: true, reason_tr: "Anlam aynı." }));
      expect(v.kind, c).toBe("correct");
    }
  });
});
