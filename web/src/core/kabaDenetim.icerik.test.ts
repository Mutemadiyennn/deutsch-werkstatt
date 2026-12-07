/**
 * PM kararı (#334 2. tur): cihaz içi kaba denetim gerçek içerikte 0 yanlış red. Betik: bütün serbest üretim maddelerinde (tr_de,
 * transform, guided_response, dikte olmayan listen_and_respond, halka görev cümleleri, senaryo build ve diyalog öğrenci satırları)
 * ve sıraya koy maddelerinde her kabul cevabı, öbür kabuller listedeyken "öğrencinin cevabı" olarak denenir (bir-dışarıda): kaba
 * denetim hiçbirine "yanlış" demez. Ek olarak dilbilimci taramasının Tablo A sıraları ve incelemenin örnekleri.
 */
import { describe, expect, it, vi } from "vitest";

// K-13 Ek md. 6: iki çekirdekli makinede yük altında 5 sn sınırı yalancı kırmızı verir; test mantığı değişmez
vi.setConfig({ testTimeout: 30_000 });
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { kabaDenetim } from "./answer.ts";
import { norm } from "./grading.ts";

const KOK = join(import.meta.dirname, "../../../content/v2");
const URETIM = new Set(["tr_de", "transform", "guided_response", "listen_and_respond", "order"]);
interface Madde { yer: string; accepted: string[] }
function maddeler(): Madde[] {
  const out: Madde[] = [];
  const gez = (x: unknown, yol: string, dosya: string) => {
    if (Array.isArray(x)) { x.forEach((y, i) => gez(y, `${yol}[${i}]`, dosya)); return; }
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    const acc = o.accepted;
    if (Array.isArray(acc) && acc.length >= 2 && acc.every((a) => typeof a === "string") && !acc.some((a) => (a as string).includes("{"))) {
      const dikte = typeof o.audio_de === "string" && (acc as string[]).every((a) => norm(a) === norm(o.audio_de as string));
      const tur = typeof o.k === "string" ? URETIM.has(o.k) : /gorev_cumleleri|build|lines/.test(yol);
      if (tur && !dikte && !(typeof o.de === "string" && o.de.includes("___"))) out.push({ yer: `${dosya}:${typeof o.id === "string" ? o.id : yol}`, accepted: acc as string[] });
    }
    for (const [k, v] of Object.entries(o)) if (k !== "accepted") gez(v, `${yol}.${k}`, dosya);
  };
  const dolas = (d: string) => { for (const ad of readdirSync(d)) { const p = join(d, ad); if (statSync(p).isDirectory()) { if (ad !== "registry") dolas(p); } else if (ad.endsWith(".json")) { try { gez(JSON.parse(readFileSync(p, "utf8")), "", ad); } catch { /* */ } } } };
  dolas(KOK);
  return out;
}

describe("kaba denetim gerçek içerikte doğru cevabı reddetmez (PM, #334 2. tur)", () => {
  it("bir-dışarıda: her kabul cevabı öbür kabullere karşı 'yanlış' değil", () => {
    const m = maddeler();
    expect(m.length).toBeGreaterThan(500);
    const red: string[] = []; let deneme = 0;
    for (const x of m) for (const c of x.accepted) {
      const geri = x.accepted.filter((a) => norm(a) !== norm(c));
      if (!geri.length) continue;
      deneme++;
      const v = kabaDenetim(geri, c, geri[0]!);
      if (v?.kind === "wrong") red.push(`${x.yer}: „${c}“ (${v.note})`);
    }
    if (red.length) console.log(red.slice(0, 40).join("\n"));
    expect(red, `${deneme} denemede yanlış red`).toEqual([]);
    console.log(`kaba denetim: ${m.length} madde, ${deneme} bir-dışarıda deneme, 0 yanlış red`);
  }, 60_000);  // gerçek içerikle tam tarama: yük altında (denetim koşusu, iki çekirdek) 5 sn varsayılanı aşıyor
  it("dilbilimci Tablo A sıraları ve inceleme örnekleri 'yanlış' değil; kesin yanlışlar yakalanır", () => {
    const iyi: [string[], string][] = [
      [["Es gibt am Mittwoch Gemüse mit Käse."], "Gemüse mit Käse gibt es am Mittwoch."],
      [["Ich bin zuverlässig und geduldig."], "Zuverlässig und geduldig bin ich."],
      [["Ich war gestern sehr müde.", "Gestern war ich sehr müde."], "Sehr müde war ich gestern."],
      [["Ja, ich gebe sie morgen zurück."], "Ja, ich gebe sie morgen zurück, Frau Brandl."],
      [["Mir tut der Rücken weh."], "Mir tut der Rücken sehr weh."],
      [["Ich habe seit gestern Bauchschmerzen.", "Seit gestern habe ich Bauchschmerzen."], "Bauchschmerzen habe ich seit gestern."],
      [["Es hat am Montag angefangen.", "Am Montag hat es angefangen."], "Angefangen hat es am Montag."],
      [["Ich möchte die Tasse zurückgeben."], "Die Tasse möchte ich zurückgeben."],
      [["Mein Deutsch ist noch nicht so gut.", "So gut ist mein Deutsch noch nicht."], "Noch ist mein Deutsch nicht so gut."],
      [["Ich habe nur Montag verstanden.", "Nur Montag habe ich verstanden."], "Verstanden habe ich nur Montag."],
      [["Ich möchte gern einen Termin machen."], "Einen Termin möchte ich gern machen."],
      [["Geht es auch früher?"], "Geht es früher auch?"],
      [["Das passt mir leider nicht.", "Leider passt mir das nicht."], "Mir passt das leider nicht."],
      [["Kann ich heute noch kommen?"], "Kann ich noch heute kommen?"],
      [["Wir hätten gern die Rechnung.", "Die Rechnung hätten wir gern."], "Wir hätten die Rechnung gern."],
      [["Ist Ihr Vater auch krank?"], "Ist auch Ihr Vater krank?"],
      [["Das Haus ist nicht weit vom Bahnhof."], "Vom Bahnhof ist das Haus nicht weit."],
      [["Ich stehe morgen um sechs auf.", "Morgen stehe ich um sechs auf."], "Morgen um sechs stehe ich auf."],
      [["Können Sie das bitte buchstabieren?"], "Bitte, können Sie das buchstabieren?"],
      [["Heute ist Donnerstag.", "Donnerstag."], "Donnerstag ist heute."],
      [["Heute ist Donnerstag.", "Donnerstag."], "Heute Donnerstag."]
    ];
    for (const [acc, c] of iyi) expect(kabaDenetim(acc, c, acc[0]!)?.kind, c).not.toBe("wrong");
    const kotu: [string[], string][] = [
      [["von Montag bis Freitag"], "bis Montag von Freitag"],
      [["Ich habe am Montag Zeit."], "Ich am Montag Zeit habe."],
    ];
    for (const [acc, c] of kotu) expect(kabaDenetim(acc, c, acc[0]!)?.kind, c).toBe("wrong");
    // kesin olmayan durumlarda hüküm yok (nötr panel): ortaç/önek yeri, eksik ya da fazladan sözcük
    for (const [acc, c] of [[["Warum ist die Praxis geschlossen?"], "Warum ist geschlossen die Praxis?"], [["Ich habe am Montag Zeit."], "Ich habe Zeit."], [["Mir tut der Kopf weh."], "Mir tut der Kopf sehr weh."]] as [string[], string][])
      expect(kabaDenetim(acc, c, acc[0]!), c).toBeNull();
  }, 60_000);
});
