/**
 * K-25a "canlı anahtar" görevi (isler YZ §3–5). Telefon sağlayıcıya WebSocket'i kendisi açar; asıl anahtar yerine burada üretilen
 * kısa ömürlü anahtarı kullanır. İstemci yalnız rol kartını yollar; yönerge, model, ses ve bütün oturum ayarı burada kurulur ve
 * anahtara kilitlenir (istemci değiştiremez).
 *   POST /v1/ai/canli        { kart }      → CanliAnahtar | { yedek: true, neden: "pay_doldu", pay }
 *   POST /v1/ai/canli/bitti  { sure_sn }   → { pay }   (konuşma bitince süre bildirilir; dakika sayacı)
 * Günlük sayaç hesap geneli tek KV kaydı `s:canli:<gün>` = { oturum, sn }; anahtar başına bir, bitiş başına bir yazma.
 */
import { CANLI_SINIR_SN, ERROR_TR, CanliBittiIstek, CanliIstek, type CanliAnahtar, type CanliPay, type CanliRolKarti } from "@dw/shared";
import type { Env } from "../env.ts";
import { authenticate } from "../auth.ts";
import { HttpError, json } from "../http.ts";
import { dayKey } from "../quota.ts";
import { mapStatus } from "./gemini.ts";
import policy from "../../policy.json";

const BASE = "https://generativelanguage.googleapis.com/v1beta";
export const CANLI_WS = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
export const CANLI = policy.canli;

/* ---------- model seçimi (ad kodda sabit değil; tercih listesi ya da sağlayıcının listesi) ---------- */
/** Canlı ses modelleri: gemini + live; görüntü, gömme ve tts hariç. En yüksek sürüm önce, önizleme sona. */
export function canliModelSec(names: string[]): string[] {
  const ok = names.filter((n) => /gemini/i.test(n) && /live/i.test(n) && !/image|embed|tts/i.test(n));
  const ver = (n: string) => { const m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? parseFloat(m[1]!) : 0; };
  return ok.slice().sort((x, y) => ver(y) - ver(x) || Number(/preview|exp/i.test(x)) - Number(/preview|exp/i.test(y)) || x.length - y.length);
}
let modelOnbellek: { at: number; list: string[] } | null = null;
export function canliOnbellekSifirlaTestIcin() { modelOnbellek = null; }

async function canliModel(env: Env, sinyal: AbortSignal): Promise<string> {
  const tercih = (env.GEMINI_LIVE_MODELS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (tercih.length) return tercih[0]!;
  if (modelOnbellek && Date.now() - modelOnbellek.at < 6 * 3600 * 1000 && modelOnbellek.list.length) return modelOnbellek.list[0]!;
  const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": env.GEMINI_KEY! }, signal: sinyal });
  if (!r.ok) throw new AyrintiliHata(mapStatus(r.status).code, await hataSatiri("modeller", r, env));
  const j = (await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const adlar = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("bidiGenerateContent")).map((m) => m.name.replace(/^models\//, ""));
  const list = canliModelSec(adlar);
  if (!list.length) throw new HttpError("not_configured", "no live model");
  modelOnbellek = { at: Date.now(), list };
  return list[0]!;
}

/* ---------- yönerge ve kilitli ayar ---------- */
/** Belgenin önerdiği düzen: kişilik → konuşma kuralları → sınırlar; dil açık yazılır. İçerik yazılı partner yönergesinden. */
export function canliYonerge(k: CanliRolKarti): string {
  const duzey = k.duzey ?? "A2";
  return [
    `Du spielst in einem Alltagsgespräch in Deutschland (Bayern) GENAU EINE Figur: ${k.rol_de}`,
    `Situation (Türkisch, nur zu deiner Information): ${k.durum_tr}`,
    k.ogrenci_rol_tr ? `Rolle des Lernenden (Türkisch): ${k.ogrenci_rol_tr}` : "",
    "REGELN:",
    "1. Du bist NUR diese Figur, KEIN Lehrer. Korrigiere nie, erkläre nie Grammatik, bitte nie darum, einen Satz zu wiederholen.",
    "2. Reagiere natürlich auf jede verständliche Antwort, auch mit Fehlern. Inhalt zählt.",
    `3. Niveau ${duzey}: einfache, häufige Wörter, deutlich gesprochen. Höchstens zwei kurze Sätze pro Antwort.`,
    (k.hedef_kaliplar ?? []).length ? `4. Gesprächsziele (nicht erwähnen, nur damit das Gespräch realistisch verläuft): ${JSON.stringify(k.hedef_kaliplar)}.` : "",
    "5. Versteht der Lernende nicht oder spricht Türkisch oder Englisch: bleib in der Rolle, sprich einfacher, stelle eine Ja/Nein-Frage.",
    `6. Der Name des Lernenden ist unbekannt. Sprich ihn${k.hitap_de ? ` mit "${k.hitap_de}" ohne Namen` : ""} an oder gar nicht; erfinde keinen Namen.`,
    "GRENZEN: Bleib immer in der Rolle. Keine Meta-Kommentare. Verabschiede dich natürlich, wenn das Gespräch zu Ende ist.",
    "RESPOND IN GERMAN. YOU MUST RESPOND UNMISTAKABLY IN GERMAN."
  ].filter(Boolean).join("\n");
}

/** Karakter kimliğinden sabit hazır ses (aynı karakter hep aynı sesle konuşur) */
export function canliSes(kim?: string): string {
  const s = CANLI.sesler;
  let h = 0;
  for (const c of kim ?? "") h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return s[h % s.length]!;
}

/** Anahtara kilitlenen ayar (SDK biçimi: liveConnectConstraints.config). `thinkingLevel` yazılmaz. */
export function canliKilitliAyar(k: CanliRolKarti) {
  return {
    responseModalities: ["AUDIO"],
    systemInstruction: { parts: [{ text: canliYonerge(k) }] },
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: canliSes(k.kim) } } },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    realtimeInputConfig: { automaticActivityDetection: { disabled: true } },
    contextWindowCompression: { triggerTokens: CANLI.sikistirma_tetik, slidingWindow: {} },
    sessionResumption: {}
  };
}

/** auth_tokens gövdesi: tek kullanımlık, yeni oturum 60 sn içinde, anahtar 15 dk yaşar */
export function canliAnahtarGovdesi(model: string, k: CanliRolKarti, simdi = Date.now()) {
  return {
    uses: 1,
    newSessionExpireTime: new Date(simdi + 60_000).toISOString(),
    expireTime: new Date(simdi + 15 * 60_000).toISOString(),
    liveConnectConstraints: { model: `models/${model}`, config: canliKilitliAyar(k) }
  };
}

/**
 * K-83 biçim A (sağlayıcının başvuru sayfasındaki alan listesi): kilit `bidiGenerateContentSetup` içinde, telden giden `setup`'ın
 * aynısı; yalnız `triggerTokens` dizgi (başvuru sayfasında int64 dizgi olarak yazılır). A 400 dönerse B (`canliAnahtarGovdesi`) denenir.
 */
export function canliAnahtarGovdesiA(model: string, k: CanliRolKarti, simdi = Date.now()) {
  const s = canliSetup(model, k);
  return {
    uses: 1,
    expireTime: new Date(simdi + 15 * 60_000).toISOString(),
    newSessionExpireTime: new Date(simdi + 60_000).toISOString(),
    bidiGenerateContentSetup: { ...s, contextWindowCompression: { ...s.contextWindowCompression, triggerTokens: String(s.contextWindowCompression.triggerTokens) } }
  };
}

/* ---------- K-83: sağlayıcının nedeni (yalnız bu uçta; anahtar kazınır) ---------- */
/** Ayrıntılı hata: kod öteki uçlarla aynı, `ayrinti` yalnız canlı anahtar ucunun cevabına girer */
export class AyrintiliHata extends HttpError {
  constructor(code: HttpError["code"], public ayrinti: string) { super(code, ayrinti); }
}
const ANAHTAR_DESENI = /AIza[0-9A-Za-z_-]{20,}/g;
/** Metinden asıl anahtarı ve anahtar desenini kazır */
export function canliKazi(metin: string, anahtar?: string): string {
  let s = metin;
  if (anahtar) s = s.split(anahtar).join("***");
  return s.replace(ANAHTAR_DESENI, "***");
}
/** `<adım>:<http kodu> <status> <iletinin ilk 200 karakteri>`; gövde okunamazsa yalnız adım ve kod */
async function hataSatiri(adim: string, r: Response, env: Env): Promise<string> {
  let status = "", ileti = "";
  try {
    const ham = await r.text();
    try {
      const j = JSON.parse(ham) as { error?: { status?: unknown; message?: unknown } } | null;
      status = typeof j?.error?.status === "string" ? j.error.status : "";
      ileti = typeof j?.error?.message === "string" ? j.error.message : "";
    } catch { ileti = ham; }
  } catch { /* gövde yok */ }
  ileti = canliKazi(ileti.replace(/\s+/g, " ").trim(), env.GEMINI_KEY).slice(0, 200);
  return canliKazi([`${adim}:${r.status}`, canliKazi(status, env.GEMINI_KEY).slice(0, 60), ileti].filter(Boolean).join(" "), env.GEMINI_KEY);
}
const ayrintiBirlestir = (satirlar: string[]) => satirlar.join(" | ").slice(0, 400);

/** İstemcinin ilk iletisi (`setup`, telden giden biçim): kilitli ayarın aynısı */
export function canliSetup(model: string, k: CanliRolKarti) {
  const a = canliKilitliAyar(k);
  return {
    model: `models/${model}`,
    generationConfig: { responseModalities: a.responseModalities, speechConfig: a.speechConfig },
    systemInstruction: a.systemInstruction,
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    realtimeInputConfig: a.realtimeInputConfig,
    contextWindowCompression: a.contextWindowCompression,
    sessionResumption: {}
  };
}

/* ---------- günlük sayaç ---------- */
interface Kayit { oturum: number; sn: number }
const sKey = (gun: string) => `s:canli:${gun}`;
export const canliDakikaSiniri = (env: Env) => Math.max(1, Number(env.CANLI_GUNLUK_DAKIKA || CANLI.gunluk_dakika));
async function sayacOku(env: Env, gun: string): Promise<Kayit> {
  try {
    const j = JSON.parse((await env.QUOTA.get(sKey(gun))) || "null") as Kayit | null;
    if (j && typeof j.oturum === "number" && typeof j.sn === "number") return j;
  } catch { /* okunamazsa sıfır */ }
  return { oturum: 0, sn: 0 };
}
async function sayacYaz(env: Env, gun: string, k: Kayit) {
  try { await env.QUOTA.put(sKey(gun), JSON.stringify(k), { expirationTtl: 3 * 86400 }); } catch { /* sayaç isteği düşürmez */ }
}
function payOf(env: Env, gun: string, k: Kayit): CanliPay {
  const sinir = canliDakikaSiniri(env);
  const dakika = Math.round((k.sn / 60) * 10) / 10;
  return { gun, oturum: k.oturum, dakika, sinir_dk: sinir, kalan_dk: Math.max(0, Math.round((sinir - dakika) * 10) / 10) };
}
export const canliPayDoldu = (env: Env, k: Kayit) => k.sn >= canliDakikaSiniri(env) * 60 || k.oturum >= CANLI.gunluk_oturum;

/* ---------- uçlar ---------- */
async function govde(req: Request): Promise<unknown> {
  if (Number(req.headers.get("Content-Length") || 0) > 4 * 1024) throw new HttpError("invalid_request", "too large");
  try { return await req.json(); } catch { throw new HttpError("invalid_request", "json"); }
}

export async function canliUc(req: Request, env: Env, cors: Record<string, string>): Promise<Response> {
  await authenticate(req, env);
  const p = CanliIstek.safeParse(await govde(req));
  if (!p.success) throw new HttpError("invalid_request");
  if ((env.AI_PROVIDER || "").trim() !== "gemini" || !env.GEMINI_KEY) throw new HttpError("not_configured", "live_disabled");
  const gun = dayKey();
  const sayac = await sayacOku(env, gun);
  if (canliPayDoldu(env, sayac)) return json({ yedek: true, neden: "pay_doldu", pay: payOf(env, gun, sayac) }, 200, cors);
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), CANLI.zaman_asimi_ms);
  try {
    const model = await canliModel(env, ac.signal);
    const kart = p.data.kart as CanliRolKarti;
    // K-83: önce A (başvuru sayfası), yalnız 400'de B (bugünkü gövde aynen); süre sınırı ikisinin toplamı (aynı sinyal)
    const denemeler = [["A", canliAnahtarGovdesiA(model, kart)], ["B", canliAnahtarGovdesi(model, kart)]] as const;
    const satirlar: string[] = [];
    let r: Response | null = null;
    let bicim: "A" | "B" = "A";
    for (const [b, g] of denemeler) {
      const x = await fetch(`${BASE}/auth_tokens`, {
        method: "POST", signal: ac.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_KEY },
        body: JSON.stringify(g)
      });
      if (x.ok) { r = x; bicim = b; break; }
      const satir = await hataSatiri(`anahtar-${b}`, x, env);
      satirlar.push(satir);
      if (x.status !== 400) throw new AyrintiliHata(mapStatus(x.status).code, ayrintiBirlestir(satirlar));
      console.warn("canli", satir);
    }
    if (!r) throw new AyrintiliHata("invalid_request", ayrintiBirlestir(satirlar));
    const j = (await r.json().catch(() => null)) as { name?: string; expireTime?: string } | null;
    if (!j?.name) throw new HttpError("bad_output", "no token");
    const yeni = { oturum: sayac.oturum + 1, sn: sayac.sn };
    await sayacYaz(env, gun, yeni);
    const body: CanliAnahtar = {
      anahtar: j.name, model, ws: CANLI_WS, setup: canliSetup(model, kart),
      acilis: `Beginne jetzt das Gespräch als deine Figur mit genau diesem Satz: "${kart.acilis_de}"`,
      bitis: j.expireTime || new Date(Date.now() + 15 * 60_000).toISOString(), sinir_sn: CANLI_SINIR_SN, pay: payOf(env, gun, yeni), bicim
    };
    return json(body, 200, cors);
  } catch (e) {
    if (e instanceof AyrintiliHata) {
      // K-83: sağlayıcının nedeni yalnız bu ucun cevabına (öteki uçların cevabı aynı kalır)
      if (e.code === "invalid_request" && /^modeller:400/.test(e.ayrinti)) console.warn("canli", e.ayrinti);
      const t = ERROR_TR[e.code];
      return json({ error: { code: e.code, message_tr: t.message_tr, retryable: t.retryable, ayrinti: e.ayrinti } }, t.status, cors);
    }
    if (e instanceof HttpError) throw e;
    if ((e as Error).name === "AbortError") throw new HttpError("timeout");
    throw new HttpError("upstream_busy", (e as Error).message);
  } finally {
    clearTimeout(t);
  }
}

export async function canliBittiUc(req: Request, env: Env, cors: Record<string, string>): Promise<Response> {
  await authenticate(req, env);
  const p = CanliBittiIstek.safeParse(await govde(req));
  if (!p.success) throw new HttpError("invalid_request");
  const gun = dayKey();
  const k = await sayacOku(env, gun);
  // bildirilen süre konuşma sınırının bir dakika fazlasıyla kırpılır (bozuk istemci sayacı şişiremez)
  const yeni = { oturum: k.oturum, sn: k.sn + Math.min(p.data.sure_sn, CANLI_SINIR_SN + 60) };
  await sayacYaz(env, gun, yeni);
  return json({ pay: payOf(env, gun, yeni) }, 200, cors);
}
