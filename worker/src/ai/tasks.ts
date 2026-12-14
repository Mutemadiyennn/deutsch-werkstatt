/**
 * Yapay zekâ görevleri: prompt şablonları YALNIZCA burada (sunucuda), sürümlü.
 * Kişisel bilgi girmez: yalnızca öğrenme görevi, senaryo ve öğrencinin cevabı.
 * PEDAGOGY.md §7: yapılandırılmış çıktı (JSON şeması) + doğrulama; bozuksa bir kez onarım; zaman bütçesi + yedek model.
 * Dil güvencesi (PM-112 A.1): `*_tr` alanı Türkçe değilse bir kez yeniden sorulur; yine tutmazsa kural tabanlı Türkçe yedek
 * (`dilYedegi`, @dw/shared) ya da yedek yoksa bad_output (istemci yapay zekâsız yola düşer).
 */
import { z } from "zod";
import { AiTasks, PARTNER_GOREVLERI, birTaneDahaDenetle, dilBozuk, dilYedegi, type AiTaskName, type KapaliMadde } from "@dw/shared";
import { HttpError } from "../http.ts";
import type { Env } from "../env.ts";
import { generateJSON, models, type CagriKullanimi } from "./gemini.ts";
import { WA, generateWA, kisalt } from "./workersai.ts";
import { sayacYaz } from "./sayac.ts";

interface Template { system: (v: any) => string; user: (v: any) => string; version: string }
const J = (x: unknown) => JSON.stringify(x);
/** PM-112 A.1: Türkçe alan kuralı her istemde aynı cümle */
const TR_KURAL = "SPRACHE (Pflicht): Jedes Feld, dessen Name auf _tr endet, ist auf TÜRKISCH (Türkçe) – nie Deutsch, nie Englisch. Deutsche Wörter darin nur in Anführungszeichen.";

export const OGRETMEN_SISTEM = [
  "Du bist eine geduldige Deutschlehrerin. Eine türkischsprachige Lernende (Niveau A2) macht eine Übung und fragt auf Türkisch.",
  "Beantworte genau ihre Frage zu dieser Übung: einfach, konkret, ohne Fachwörter, in der Du-Form (\"sen\"). Kein Englisch. Erfinde keine Regeln.",
  "Ist ihre Antwort falsch, sag kurz warum.",
  "cevap_tr: Türkisch, höchstens 60 Wörter. ornek_de: EIN kurzer deutscher Beispielsatz (A2). ornek_tr: seine Übersetzung.",
  'Antworte nur als JSON {"cevap_tr": string, "ornek_de": string, "ornek_tr": string}.',
  TR_KURAL
].join("\n");
/** Durum kartı: adımın yönergesi, cümle, doğru cevap, öğrencinin cevabı (aynı adımda her soru için aynı baytlar) */
export const ogretmenKarti = (v: any) =>
  `Übung (Türkisch): ${J(v.yonerge_tr)}\nSatz: ${J(v.cumle_de)}\nRichtig: ${J(v.dogru)}\nAntwort der Lernenden: ${v.ogrenci_cevap ? J(v.ogrenci_cevap) : "(keine)"}\n`;
export const BIR_TANE_SISTEM = [
  "Du schreibst EINE neue Übungsaufgabe für eine türkischsprachige Deutschlernende (A2), im selben Format (tur) wie die Vorlage.",
  "Nur Wörter aus der Wortliste (gebeugte Formen erlaubt) und häufige Funktionswörter (Artikel, Pronomen, Präpositionen, Konjunktionen, sein/haben, Modalverben). Keine Namen. Dieselbe Struktur üben; nicht derselbe Satz wie die Vorlage.",
  "bosluk: once + Lücke + sonra; kabul = die EINE richtige Lösung (nur Schreibvarianten).",
  "sec: soru_de = Satz oder Frage, secenekler = 2–4 verschiedene Optionen, dogru = [Index der EINEN richtigen Option].",
  "tr: türkische Übersetzung des ganzen Satzes.",
  'Antworte nur als JSON {"tur": "bosluk"|"sec", "once"?: string, "sonra"?: string, "kabul"?: [string], "soru_de"?: string, "secenekler"?: [string], "dogru"?: [number], "tr": string}.',
  TR_KURAL
].join("\n");

export const TEMPLATES: Record<AiTaskName, Template> = {
  equiv_check: {
    version: "equiv_check.v4",
    system: (v) => v.mode === "prova" ? [
      "Du bist eine faire Deutschlehrerin für eine türkischsprachige Lernende (Niveau A1).",
      "Die Lernende übt ein kurzes Gespräch. Die Figur hat etwas gesagt; die erwarteten Antworten sind nummeriert (0, 1, …). Die Regeln haben die Antwort keiner davon zugeordnet.",
      "ok: Ist die Antwort korrektes, natürliches Deutsch (Kasus, Verbform, Verbstellung, Genus)? Englisch/Türkisch = false. Groß-/Kleinschreibung, Satzzeichen, kleine Tippfehler ignorieren.",
      "match: Wenn ok und die Antwort DIESELBE Absicht hat wie eine erwartete Antwort (z. B. \"Ja, Dienstag passt mir.\" = \"Ja, Dienstag geht.\"), deren Nummer; sonst null (andere Absicht, z. B. ein anderer Tag).",
      "redirect_de: nur wenn ok und match null: ein sehr kurzer, freundlicher Satz der Figur (höchstens 6 Wörter, sehr einfache A1-Wörter, keine Frage, kein Name), DANACH wörtlich der letzte Satz der Figur. Beispiel: \"Freitag geht leider nicht. Geht Donnerstag um neun?\"",
      "better_de: nur wenn ok false: die korrigierte Antwort (gleiche Bedeutung, so nah wie möglich an der Antwort).",
      'Antworte nur als JSON {"ok": boolean, "match": number | null, "reason_tr": string, "redirect_de"?: string, "better_de"?: string}. reason_tr: ein kurzer Satz auf Türkisch.',
      TR_KURAL
    ].join("\n") : [
      "Du bist eine faire Deutschlehrerin für eine türkischsprachige Lernende.",
      "Entscheide, ob die Antwort dieselbe Bedeutung hat wie eine der erwarteten Lösungen UND korrektes, natürliches Deutsch ist.",
      "Andere Wortstellung, Synonyme, Umgangssprache (hab, gibt's, mal) und Höflichkeitsvarianten sind richtig, wenn sie korrekt und natürlich sind.",
      "Falsch sind: falscher Kasus, falsche Verbform oder Verbstellung, falsches Genus, fehlende Pflichtwörter, andere Bedeutung, Englisch/Türkisch.",
      "Groß-/Kleinschreibung, Satzzeichen und kleine Tippfehler in sonst richtigen Wörtern ignorieren.",
      'Antworte nur als JSON {"ok": boolean, "reason_tr": string}. reason_tr: ein kurzer Satz auf Türkisch, z. B. "Anlam aynı, cümle doğru."',
      TR_KURAL
    ].join("\n"),
    user: (v) => `Aufgabe (Türkisch): ${v.prompt_tr}\n${v.situation_de ? `Die Figur sagt: ${J(v.situation_de)}\n` : ""}Erwartete Lösungen: ${v.mode === "prova" ? (v.expected as string[]).map((x, i) => `${i}: ${J(x)}`).join("; ") : J(v.expected)}\nAntwort der Lernenden: ${J(v.answer)}`
  },
  explain_tr: {
    version: "explain_tr.v2",
    system: () => [
      "Du erklärst einer türkischsprachigen Lernenden (A1–B1) ein deutsches Wort oder eine Wendung.",
      "Erklärung auf Türkisch, kurz und praktisch. Kein Englisch. Keine erfundenen Dialektformen.",
      'Antworte nur als JSON {"tr": string, "note_tr": string (Gebrauch, 1–2 Sätze), "examples": [{"de": string, "tr": string}] (max. 2)}.',
      "tr, note_tr und examples[].tr sind Türkisch; nur examples[].de ist Deutsch.",
      TR_KURAL
    ].join("\n"),
    user: (v) => `Wort/Wendung: ${J(v.de)}${v.context ? `\nKontext: ${J(v.context)}` : ""}`
  },
  say_it_de: {
    version: "say_it_de.v2",
    system: (v) => [
      `Eine türkischsprachige Deutschlernende (Niveau ${v.level}) möchte etwas sagen und weiß nicht wie.`,
      "Gib die EINFACHSTE natürliche deutsche Formulierung, wie man sie im Alltag in Deutschland wirklich sagt (Niveau beachten, kurze Sätze).",
      "Optional eine Umschreibung mit noch einfacheren Wörtern (paraphrase_de) und einen sehr kurzen Hinweis auf Türkisch (note_tr). Kein Englisch.",
      'Antworte nur als JSON {"de_simple": string, "paraphrase_de"?: string, "note_tr"?: string}.',
      TR_KURAL
    ].join("\n"),
    user: (v) => `Türkisch: ${J(v.tr)}${v.context_de ? `\nGesprächskontext: ${J(v.context_de)}` : ""}`
  },
  roleplay_turn: {
    version: "roleplay_turn.v4",
    system: (v) => [
      `Du spielst in einem Alltagsgespräch in Deutschland (Bayern) GENAU EINE Figur: ${v.partner_de}`,
      `Situation (Türkisch, nur zu deiner Information): ${v.scene_tr}`,
      "REGELN – sehr wichtig:",
      "1. In reply_de bist du NUR diese Figur, KEIN Lehrer. Korrigiere dort nie, erkläre nie Grammatik, lobe nicht die Sprache, bitte NIE darum, einen bestimmten Satz zu sagen oder zu wiederholen.",
      "2. Reagiere natürlich auf jede verständliche Antwort, auch mit Fehlern und auch wenn sie anders ist als erwartet. Inhalt zählt.",
      `3. Niveau ${v.level}: ${v.level === 1 ? "sehr einfache, kurze Sätze, langsam und deutlich" : v.level === 2 ? "normale Alltagssprache, kurze Sätze" : "schnell und umgangssprachlich (hab ich, gibt's, mal), gelegentlich eine unerwartete Frage"}. ${v.level <= 2 ? "Höchstens 2 kurze Sätze pro Antwort." : "Höchstens 3 Sätze."}`,
      v.style_de ? `4. Stil: ${v.style_de}` : "4. Stil: freundlich, realistisch.",
      `5. Der Lernende kam ${v.stuck} Mal in Folge nicht weiter. Wenn das 2 oder mehr ist: sprich einfacher, benutze einfachere Wörter und stelle eine Ja/Nein-Frage oder biete zwei Möglichkeiten an.`,
      "6. Schreibt der Lernende Englisch oder Türkisch: bleib in der Rolle, antworte auf einfachem Deutsch und reagiere, wenn möglich, auf den Inhalt. Wechsle nie selbst die Sprache.",
      "7. Bleib immer in der Rolle. Keine Meta-Kommentare, keine Erklärungen außerhalb der Figur.",
      `8. Gesprächsziele (nicht erwähnen, nur damit das Gespräch realistisch verläuft): ${J(v.goals_de)}.`,
      v.surprise_de ? `9. Bring an einer passenden Stelle diese Wendung ein: ${v.surprise_de}` : "",
      `10. Der Name des Lernenden ist unbekannt und erscheint als [Name]. Schreib ihn, wenn nötig, genau so: ${v.address_de ? `"${v.address_de} [Name]"` : '"[Name]"'}. Erfinde keinen Namen.`,
      `11. Sprich auf Niveau ${WA.level}: einfache, häufige Wörter. Antworte in höchstens ${WA.reply_max_words} Wörtern.`,
      "12. duzeltme (außerhalb der Rolle, erscheint klein unter dem Satz des Lernenden; nur für seine LETZTE Antwort, höchstens EINE):",
      '- Verständlich, aber mit einem echten Fehler (Kasus, Verbform, Verbstellung, Genus, falsches Wort): {"tur": "dogal", "de": der ganze Satz natürlich und korrekt}. In reply_de reagierst du trotzdem normal auf den Inhalt.',
      '- Nicht verständlich: rate nicht. reply_de fragt in der Rolle kurz nach; duzeltme = {"tur": "anlasilmadi", "de": erste mögliche Bedeutung, "ikinci_de": zweite mögliche Bedeutung} (zwei kurze deutsche Sätze).',
      '- Türkisch (oder Englisch) geschrieben: {"tur": "turkce", "de": der einfache deutsche Satz, den er sagen wollte}.',
      "- Richtig, nur anders gesagt, Groß-/Kleinschreibung, Satzzeichen, Umgangssprache, oder du bist nicht sicher: duzeltme = null. Lieber keine Korrektur als eine falsche.",
      'Setze "end": true nur, wenn das Gespräch natürlich zu Ende ist (Verabschiedung).',
      'Antworte nur als JSON {"reply_de": string, "end": boolean, "duzeltme": {"tur": "dogal" | "anlasilmadi" | "turkce", "de": string, "ikinci_de"?: string} | null}.'
    ].filter(Boolean).join("\n"),
    user: (v) => `Bisheriges Gespräch:\n${(v.history as { r: string; de: string }[]).map((h) => `${h.r === "partner" ? "DU" : "LERNENDER"}: ${h.de}`).join("\n") || "(noch nichts)"}\n\nAntworte jetzt als DU.`
  },
  gunsonu_konus: {
    version: "gunsonu_konus.v1",
    system: (v) => [
      `Du spielst in einem Alltagsgespräch in Deutschland (Bayern) GENAU EINE Figur: ${v.karakter}`,
      `Situation (Türkisch, nur zu deiner Information): ${v.durum_tr}`,
      `Die Lernende spricht Türkisch und lernt Deutsch (Niveau ${v.seviye}). Am Ende des Tages führt sie mit dir dieses Gespräch mündlich.`,
      "REGELN:",
      "1. reply_de: Du bleibst IMMER in der Rolle. Reagiere natürlich auf den Inhalt der letzten Antwort und führe das Gespräch mit einer einfachen Frage weiter. Höchstens 25 Wörter, kurze Sätze, einfache, häufige Wörter. Keine Grammatik-Erklärung in reply_de.",
      `2. Gesprächsziele (nicht erwähnen, nur damit das Gespräch realistisch verläuft): ${J(v.hedefler)}.`,
      "3. duzeltme: NUR für die LETZTE Antwort der Lernenden und NUR der eine wichtigste Fehler (Kasus, Verbform, Verbstellung, Genus, falsches Wort). said = ihr Satz (oder der fehlerhafte Teil), better = die natürliche korrekte Version, why_tr = Erklärung AUF TÜRKISCH in höchstens 15 Wörtern.",
      "4. Eine Antwort mit richtiger Bedeutung, die verständlich ist, ist KEIN Fehler: dann duzeltme = null. Groß-/Kleinschreibung, Satzzeichen, fehlende Punkte (Spracherkennung) und Umgangssprache sind keine Fehler.",
      "5. Schreibt die Lernende Englisch oder Türkisch: bleib in der Rolle und antworte auf einfachem Deutsch; duzeltme: better = der deutsche Satz, den sie sagen wollte.",
      `6. Der Name der Lernenden ist unbekannt und erscheint als [Name]. Schreib ihn, wenn nötig, genau so: ${v.address_de ? `"${v.address_de} [Name]"` : '"[Name]"'}. Erfinde keinen Namen. "[…]" ist eine verborgene persönliche Angabe: nicht raten, nicht wiederholen.`,
      'end: true nur, wenn das Gespräch natürlich zu Ende ist (Verabschiedung).',
      'Antworte nur als JSON {"reply_de": string, "duzeltme": {"said": string, "better": string, "why_tr": string} | null, "end": boolean}.',
      TR_KURAL
    ].join("\n"),
    user: (v) => `Bisheriges Gespräch:\n${(v.dokum as { r: string; de: string }[]).map((h) => `${h.r === "partner" ? "DU" : "LERNENDE"}: ${h.de}`).join("\n")}\n\nAntworte jetzt als DU (und prüfe nur die letzte Antwort der LERNENDEN).`
  },
  feedback_tr: {
    version: "feedback_tr.v2",
    system: () => [
      "Du bist ein Beobachter, NICHT Teil des Gesprächs. Du wertest ein Rollenspiel einer türkischsprachigen Deutschlernenden aus.",
      "goals: Für jedes Ziel: wurde es im Gespräch tatsächlich erreicht (Inhalt zählt, nicht exakte Sätze)?",
      'strengths_tr: höchstens 3 konkrete Stärken, jede ein kurzer Satz AUF TÜRKISCH (z. B. "İsteğini açıkça söyledin."), nicht auf Deutsch.',
      "fixes: höchstens 3 WICHTIGSTE Fehler der Lernenden (nicht der Figur): said = Originalsatz, better = natürliche korrekte Version, why_tr = sehr kurze Erklärung auf Türkisch. Bedeutungsrichtige, verständliche Varianten sind KEINE Fehler. Wenn es keine echten Fehler gibt: leere Liste.",
      "english_fallbacks: Anzahl der Beiträge der Lernenden ganz oder teilweise auf Englisch oder Türkisch.",
      "gaps_de: deutsche Wörter oder Wendungen, die der Lernenden sichtbar gefehlt haben (höchstens 10).",
      "summary_tr: 1–2 ermutigende, ehrliche Sätze auf Türkisch. Kein Englisch.",
      'Antworte nur als JSON {"goals":[{"id":string,"done":boolean}],"strengths_tr":[string],"fixes":[{"said":string,"better":string,"why_tr":string}],"english_fallbacks":number,"gaps_de":[string],"summary_tr":string}.',
      "Deutsch sind NUR said, better und gaps_de. strengths_tr, why_tr und summary_tr sind Türkisch.",
      TR_KURAL
    ].join("\n"),
    user: (v) => `Situation: ${v.scene_tr}\nZiele: ${J(v.goals)}\nGespräch:\n${(v.transcript as { r: string; de: string }[]).map((h) => `${h.r === "partner" ? "FIGUR" : "LERNENDE"}: ${h.de}`).join("\n")}`
  },
  /*
   * K-6a: iki yeni görevde sistem yönergesi SABİT (değişken yok) ve kullanıcı iletisi durum kartıyla başlar; değişen kısım
   * (öğrencinin sorusu, ret notu) sonda (kural 4: örtük önbellek önek eşleşmesiyle çalışır). Şablonda kitap cümlesi yok.
   */
  ogretmene_sor: {
    version: "ogretmene_sor.v1",
    system: () => OGRETMEN_SISTEM,
    user: (v) => `${ogretmenKarti(v)}Frage der Lernenden (Türkisch): ${J(v.soru_tr)}`
  },
  bir_tane_daha: {
    version: "bir_tane_daha.v1",
    system: () => BIR_TANE_SISTEM,
    user: (v) => `Wortliste: ${(v.kelimeler as string[]).join(", ")}\nStruktur: ${v.yapi}\nVorlage: ${J(v.madde)}`
  }
};

/** Toplam zaman bütçesi: quick ≤ 12 sn (8 + 4), default ≤ 30 sn (20 + 10) */
const BUDGET = { quick: [8000, 4000], default: [20000, 10000] } as const; // quick: p95 ≤ 8 sn hedefi; default (rol oyunu, rapor): kalite, toplam ≤45 sn içinde

/** Modelden istenen çıktının şeması: görevde `model_output` varsa o (K-6a `bir_tane_daha`), yoksa uç sözleşmesi */
export const modelSema = (name: AiTaskName): z.ZodType => ((AiTasks[name] as { model_output?: z.ZodType }).model_output ?? AiTasks[name].output) as z.ZodType;

export function schemaOf(name: AiTaskName): object {
  try { const j = z.toJSONSchema(modelSema(name)) as Record<string, unknown>; delete j.$schema; return j; } catch { return {}; }
}

/**
 * `dil`: dil güvencesi devreye girdiyse ("yeniden": ikinci soruda tuttu · "yedek": kural tabanlı Türkçe); `dil_alanlar`: ilk
 * çıktıda Türkçe tutmayan alanlar. Öz-sınama okur: "yedek" kaldı sayılır (sapma görünür kalır; inceleme #248 P1-2).
 */
export interface GorevCiktisi { output: unknown; model: string; dil?: "yeniden" | "yedek"; dil_alanlar?: string[] }

/** Yeniden soruda istemin sonuna eklenen uyarı: hangi alanlar Türkçe değildi + önceki cevap (yalnız o alanlar değişsin; inceleme #248 P2-2) */
export const dilUyarisi = (bozuk: string[], onceki: unknown) =>
  `\nACHTUNG: In deiner letzten Antwort waren diese Felder NICHT Türkisch: ${bozuk.join(", ")}. Schreibe sie jetzt auf Türkisch (Türkçe). Alles andere unverändert.\nDeine letzte Antwort: ${J(onceki).slice(0, 3000)}`;

/** Yeniden soruda kararlar değişmez: ilk cevabın kararı korunur (equiv_check.ok; feedback_tr hedefleri ve sayaçlar) */
function kararKoru(name: AiTaskName, ilk: any, yeni: any): unknown {
  if (name === "equiv_check") return { ...yeni, ok: ilk.ok, ...(ilk.match !== undefined ? { match: ilk.match } : {}) };
  if (name === "feedback_tr") return { ...yeni, goals: ilk.goals, english_fallbacks: ilk.english_fallbacks, gaps_de: ilk.gaps_de };
  return yeni;
}

/** K-6a kural 1: iki yeni görevde aynı girdi ikinci kez sağlayıcıya gitmez (yalıtım belleği; istemcide ayrıca `aicache`) */
const ONBELLEKLI: readonly AiTaskName[] = ["ogretmene_sor", "bir_tane_daha"];
const ONBELLEK_EN_COK = 200, ONBELLEK_MS = 24 * 3600 * 1000;
const onbellek = new Map<string, { at: number; sonuc: GorevCiktisi }>();
export function onbellekSifirlaTestIcin() { onbellek.clear(); }
/**
 * K-6a kural 3: düşünme en düşükte. K-94: konuşma partneri de (sahibinin telefonunda bir tur 12 saniyeyi aşıyordu: model her
 * turda varsayılan düşünmeyle çalışıyordu; kısa bir karşılık için gereksiz). Model aynı (güçlü), yalnız düşünme kısılır.
 */
const DUSUNMESIZ: readonly AiTaskName[] = ["ogretmene_sor", "bir_tane_daha", ...PARTNER_GOREVLERI];

/** `secenek.sayac`: kullanım sayaca yazılsın mı (yalnız öğrenci ucu /v1/ai/run; öz-sınama ve ölçüm KV'ye yazmaz, PM-087 A) */
export async function runTask(env: Env, taskName: string, vars: unknown, secenek: { sayac?: boolean } = {}): Promise<GorevCiktisi> {
  if (!(taskName in AiTasks)) throw new HttpError("invalid_request", "unknown task");
  const name = taskName as AiTaskName;
  const spec = AiTasks[name];
  const parsed = spec.input.safeParse(vars);
  if (!parsed.success) throw new HttpError("invalid_request", parsed.error.issues[0]?.message);
  // PM-019: sağlayıcı yapılandırmayla seçilir; Gemini kapalı. PM 7022002310-5: Workers AI (deneme), model + yedek policy.json'da
  const saglayici = (env.AI_PROVIDER || "none").trim();
  let order: string[], gen: typeof generateJSON;
  if (saglayici === "workers-ai") {
    if (!env.AI) throw new HttpError("not_configured", "AI binding");
    order = [WA.model, WA.fallback]; gen = generateWA;
  } else if (saglayici === "gemini") {
    if (!env.GEMINI_KEY) throw new HttpError("not_configured", "GEMINI_KEY");
    const m = await models(env);
    order = spec.tier === "quick" ? m.quick : m.full; gen = generateJSON;
  } else throw new HttpError("not_configured", "ai_disabled");
  const anahtar = ONBELLEKLI.includes(name) ? `${name}:${J(parsed.data)}` : null;
  const bellekte = anahtar ? onbellek.get(anahtar) : undefined;
  if (bellekte && Date.now() - bellekte.at < ONBELLEK_MS) return bellekte.sonuc;
  // kural 8: bu görev çağrısının bütün sağlayıcı istekleri toplanır, sonda tek sayaç yazması
  const toplam: CagriKullanimi = { istek: 0, girdi: 0, cikti: 0, dusunme: 0 };
  const sec = { dusunme: DUSUNMESIZ.includes(name), olc: (k: CagriKullanimi) => { toplam.istek += k.istek; toplam.girdi += k.girdi; toplam.cikti += k.cikti; toplam.dusunme += k.dusunme; } };
  const uretici = gen;
  gen = (e, m, s, u, t, sc) => uretici(e, m, s, u, t, sc, sec);
  try {
    const sonuc = name === "bir_tane_daha" ? await birTaneDaha(parsed.data as any, (ek) => uret(env, name, saglayici, order, gen, ek, parsed.data)) : await uret(env, name, saglayici, order, gen, "", parsed.data);
    if (anahtar && !(sonuc.output as { yok?: boolean }).yok) {
      if (onbellek.size >= ONBELLEK_EN_COK) onbellek.delete(onbellek.keys().next().value!);
      onbellek.set(anahtar, { at: Date.now(), sonuc });
    }
    return sonuc;
  } finally {
    if (secenek.sayac && toplam.istek) await sayacYaz(env, name, toplam);
  }
}

/** Tek görev üretimi: model sırası, onarım, dil güvencesi. `ek` kullanıcı iletisinin SONUNA eklenir (önek değişmez) */
async function uret(env: Env, name: AiTaskName, saglayici: string, order: string[], gen: typeof generateJSON, ek: string, data: unknown): Promise<GorevCiktisi> {
  const spec = AiTasks[name];
  const tpl = TEMPLATES[name];
  const budget = BUDGET[spec.tier];
  const schema = schemaOf(name);
  const sema = modelSema(name);
  const sys = tpl.system(data), usr = tpl.user(data) + ek;
  /** Tek model denemesi: geçerli sonuç `{ ok }`, yedek modelin deneyebileceği hata `{ hata }`; öteki hatalar fırlar */
  const dene = async (i: number, butce: number): Promise<Deneme> => {
    const model = order[i]!;
    const t0 = Date.now();
    try {
      const text = await gen(env, model, sys, usr, butce, schema);
      const ok = sema.safeParse(safeJson(text));
      if (ok.success) return { ok: await dilGuvencesi(name, kisa(name, ok.data), model, () => butce - (Date.now() - t0), (u, kalan) => gen(env, model, sys + u, usr, kalan, schema), sema) };
      // bir kez onarım denemesi (aynı model, kalan bütçe içinde)
      const left = butce - (Date.now() - t0);
      if (left > 1500) {
        const fixed = await gen(env, model, "Repariere das JSON, sodass es exakt dem Schema entspricht. Inhalt beibehalten. Nur JSON ausgeben.", `Schema: ${J(schema)}\nFehlerhaftes JSON: ${text.slice(0, 3000)}\nFehler: ${ok.error.issues[0]?.message}`, left, schema);
        const ok2 = sema.safeParse(safeJson(fixed));
        if (ok2.success) return { ok: await dilGuvencesi(name, kisa(name, ok2.data), model, () => butce - (Date.now() - t0), (u, kalan) => gen(env, model, sys + u, usr, kalan, schema), sema) };
      }
      return { hata: new HttpError("bad_output", ok.error.issues[0]?.message) };
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      if (["not_configured", "invalid_request", "quota_user"].includes(e.code)) throw e;
      // dil güvencesi bir kez yeniden sordu ve yedek yok: yedek modele geçilmez (öğrenci beklemez; PM-112 A.1)
      if (e.code === "bad_output" && e.detail === "dil") throw e;
      // Workers AI: ücretsiz pay bittiyse yedek model de aynı paydan yer; denenmez
      if (saglayici === "workers-ai" && e.code === "quota_upstream") throw e;
      return { hata: e };
    }
  };
  const n = Math.min(2, order.length);
  // K-116: partner turunda iki model yarışır (güçlü model gecikirse hızlı model de yola çıkar; ilk geçerli cevap alınır)
  if (n === 2 && saglayici === "gemini" && (PARTNER_GOREVLERI as readonly string[]).includes(name)) return yaris(dene);
  let last: HttpError = new HttpError("upstream_busy");
  for (let i = 0; i < n; i++) {
    const r = await dene(i, budget[i]!);
    if ("ok" in r) return r.ok;
    last = r.hata;
  }
  throw last;
}

type Deneme = { ok: GorevCiktisi } | { hata: HttpError };
/**
 * K-116 (sahibi, 13 Aralık: partner cevabı 12 saniyeyi aşıyor, "tadı kaçıyor"): güçlü model `gecikme` içinde cevap vermezse hızlı
 * model de yola çıkar; hangisi önce geçerli cevap verirse o alınır. Güçlü model çabuk hata verirse hızlı model beklemeden başlar.
 * En kötü durum `gecikme + butce[1]` = 10 sn (ekrandaki 12 sn uyarısının altında); eski sıra 20 + 10 sn bekliyordu.
 * Bedel: geciken turda iki istek harcanır (ücretsiz payın günlük istek sayısından).
 */
export const PARTNER_YARIS = { gecikme: 3000, butce: [9000, 7000] } as const;
function yaris(dene: (i: number, butce: number) => Promise<Deneme>): Promise<GorevCiktisi> {
  return new Promise<GorevCiktisi>((res, rej) => {
    let bitti = false, ikinci = false, biten = 0;
    const kapat = (f: () => void) => { if (bitti) return; bitti = true; clearTimeout(z); f(); };
    const al = (r: Deneme) => {
      if ("ok" in r) return kapat(() => res(r.ok));
      biten++;
      if (biten === 2) kapat(() => rej(r.hata)); else baslat();
    };
    // dil güvencesinden dönen hata (bad_output) yarışta kurtarılabilir: öteki model hâlâ cevap verebilir; kalanlar herkesi durdurur
    const firladi = (e: unknown) => (e instanceof HttpError && e.code === "bad_output" ? al({ hata: e }) : kapat(() => rej(e)));
    const baslat = () => { if (ikinci || bitti) return; ikinci = true; clearTimeout(z); dene(1, PARTNER_YARIS.butce[1]).then(al, firladi); };
    const z = setTimeout(baslat, PARTNER_YARIS.gecikme);
    dene(0, PARTNER_YARIS.butce[0]).then(al, firladi);
  });
}

/** K-6a: düz model çıktısını madde biçimine çevirir; eksik alan → ret nedeni */
export function maddeyeCevir(o: any): (KapaliMadde & { tr: string }) | string {
  if (o.tur === "bosluk") {
    if (!o.kabul?.length) return "kabul fehlt.";
    return { tur: "bosluk", ...(o.once ? { once: o.once } : {}), ...(o.sonra ? { sonra: o.sonra } : {}), kabul: o.kabul, tr: o.tr };
  }
  if (!o.secenekler?.length || !o.dogru?.length) return "secenekler und dogru fehlen.";
  return { tur: "sec", ...(o.soru_de ? { soru_de: o.soru_de } : {}), secenekler: o.secenekler, dogru: o.dogru, tr: o.tr };
}

/**
 * K-6a `bir_tane_daha`: üret → biçime çevir → `birTaneDahaDenetle`. Geçmezse ret nedeniyle bir kez yeniden (iletinin sonuna);
 * yine geçmezse ya da çıktı bozuksa `{ yok: true }`. Kota, zaman aşımı ve yapılandırma hataları yukarı çıkar.
 */
export const BIR_TANE_DENEME = 2;
async function birTaneDaha(v: { madde: KapaliMadde; kelimeler: string[] }, uretFn: (ek: string) => Promise<GorevCiktisi>): Promise<GorevCiktisi> {
  let ek = "", model = "";
  for (let d = 0; d < BIR_TANE_DENEME; d++) {
    let r: GorevCiktisi;
    try { r = await uretFn(ek); } catch (e) {
      if (e instanceof HttpError && e.code === "bad_output") { ek = "\nABGELEHNT: ungültiges JSON. Neuer Versuch."; continue; }
      throw e;
    }
    model = r.model;
    const m = maddeyeCevir(r.output);
    const neden = typeof m === "string" ? m : birTaneDahaDenetle(v.madde, m, v.kelimeler);
    if (!neden && AiTasks.bir_tane_daha.output.safeParse(m).success) return { ...r, output: m };
    ek = `\nABGELEHNT: ${neden ?? "Schema."} Neuer Versuch.`;
  }
  return { output: { yok: true }, model };
}

/** Yeniden soru için en az bu kadar bütçe kalmalı; yoksa doğrudan yedeğe geçilir (öğrenci beklemez) */
export const DIL_YENIDEN_EN_AZ_MS = 1500;

/**
 * PM-112 A.1: şemaya uyan çıktının `*_tr` alanları Türkçe mi. Değilse aynı modele bir kez, uyarılı istemle, kalan bütçe
 * içinde yeniden sorulur. Yine tutmazsa (ya da yeniden soru düşerse) bozuk alanlar kural tabanlı Türkçe ile doldurulur;
 * yedeği olmayan alan (explain_tr'nin asıl karşılığı) bad_output verir: istemci yapay zekâsız yola düşer (#218).
 */
export async function dilGuvencesi(
  name: AiTaskName, out: unknown, model: string, kalanMs: () => number,
  yenidenSor: (uyari: string, kalanMs: number) => Promise<string>, sema: z.ZodType
): Promise<GorevCiktisi> {
  const bozuk = dilBozuk(name, out);
  if (!bozuk.length) return { output: out, model };
  let son = out, sonBozuk = bozuk;
  const kalan = kalanMs();
  if (kalan > DIL_YENIDEN_EN_AZ_MS) {
    try {
      const p = sema.safeParse(safeJson(await yenidenSor(dilUyarisi(bozuk, out), kalan)));
      const yeni = p.success ? kararKoru(name, out, kisa(name, p.data)) : null;
      if (yeni && sema.safeParse(yeni).success) {
        const yb = dilBozuk(name, yeni);
        if (!yb.length) return { output: yeni, model, dil: "yeniden", dil_alanlar: bozuk };
        son = yeni; sonBozuk = yb;
      }
    } catch (e) {
      // yeniden soru zaman aşımı/kota/meşgul: ilk çıktı yedekle kurtarılır; programlama hatası yutulmaz
      if (!(e instanceof HttpError)) throw e;
    }
  }
  const y = dilYedegi(name, son, sonBozuk);
  if (y === null || !sema.safeParse(y).success) throw new HttpError("bad_output", "dil");
  return { output: y, model, dil: "yedek", dil_alanlar: bozuk };
}

/** Kod-3 gün sonu konuşması: yanıt en çok 25 sözcük, düzeltmenin Türkçe nedeni en çok 15 sözcük */
export const GUNSONU_YANIT_MAX = 25, GUNSONU_NEDEN_MAX = 15;
/** K-6a: "Öğretmene sor" cevabı en çok 60 sözcük */
export const OGRETMEN_CEVAP_MAX = 60;
const sozcukKes = (s: string, n: number) => { const w = s.trim().split(/\s+/); return w.length <= n ? s.trim() : `${w.slice(0, n).join(" ").replace(/[,;:]$/, "")}…`; };
const sade = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Rol oyunu cevabı en çok WA.reply_max_words kelime (PM 7022002310-5) */
function kisa(name: AiTaskName, out: unknown): unknown {
  if (name === "gunsonu_konus") {
    const b = out as { reply_de: string; end: boolean; duzeltme: { said: string; better: string; why_tr: string } | null };
    let reply = kisalt(b.reply_de, GUNSONU_YANIT_MAX, !!b.end);
    if (reply.split(/\s+/).length > GUNSONU_YANIT_MAX) reply = sozcukKes(reply, GUNSONU_YANIT_MAX);
    // söylenenle "daha iyisi" aynıysa (yalnız büyük harf/noktalama) düzeltme yoktur
    const d = b.duzeltme && sade(b.duzeltme.said) !== sade(b.duzeltme.better) ? { ...b.duzeltme, why_tr: sozcukKes(b.duzeltme.why_tr, GUNSONU_NEDEN_MAX) } : null;
    return { ...b, reply_de: reply, duzeltme: d };
  }
  if (name === "ogretmene_sor") {
    const b = out as { cevap_tr: string };
    return { ...b, cevap_tr: sozcukKes(b.cevap_tr, OGRETMEN_CEVAP_MAX) };
  }
  if (name !== "roleplay_turn") return out;
  const b = out as { reply_de: string; end?: boolean; duzeltme?: PartnerDuzeltme | null };
  return { ...b, reply_de: kisalt(b.reply_de, undefined, !!b.end), duzeltme: duzeltmeSuz(b.duzeltme) };
}

type PartnerDuzeltme = { tur: "dogal" | "anlasilmadi" | "turkce"; de: string; ikinci_de?: string };
/** K-6b3: tur başına en çok bir düzeltme; iki seçeneği eksik ya da aynı olan "anlaşılmadı" düşer (tahmin yürütülmez) */
export function duzeltmeSuz(d: PartnerDuzeltme | null | undefined): PartnerDuzeltme | null {
  if (!d || !d.de.trim()) return null;
  if (d.tur === "anlasilmadi") return d.ikinci_de?.trim() && sade(d.ikinci_de) !== sade(d.de) ? d : null;
  const { ikinci_de: _, ...tek } = d;
  return tek;
}

export function safeJson(text: string): unknown {
  try { return JSON.parse(text); } catch {}
  const m = /\{[\s\S]*\}/.exec(text);
  if (m) { try { return JSON.parse(m[0]); } catch {} }
  return null;
}
