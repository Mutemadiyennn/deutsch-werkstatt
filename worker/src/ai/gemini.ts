/**
 * Gemini generateContent çağrısı. Anahtar URL'de değil başlıkta (x-goog-api-key) gider.
 * Model seçimi v1'deki gemModels mantığının sunucu sürümü: listeden en yeni "flash" / "flash-lite".
 */
import { HttpError } from "../http.ts";
import type { Env } from "../env.ts";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

/** v1 (legacy.html gemModels) ile aynı kural: gemini + flash, görüntü/ses/canlı/gömme modelleri hariç; en yüksek sürüm, önizleme sona */
export function pickModels(names: string[]): { quick: string[]; full: string[] } {
  const ok = names.filter((n) => /gemini/i.test(n) && /flash/i.test(n) && !/image|tts|audio|live|embed|vision|8b|thinking/i.test(n));
  const ver = (n: string) => { const m = /gemini-(\d+(?:\.\d+)?)/.exec(n); return m ? parseFloat(m[1]!) : 0; };
  const sort = (a: string[]) =>
    a.slice().sort((x, y) => ver(y) - ver(x) || Number(/preview|exp/i.test(x)) - Number(/preview|exp/i.test(y)) || x.length - y.length);
  const lite = sort(ok.filter((n) => /lite/i.test(n)));
  const full = sort(ok.filter((n) => !/lite/i.test(n)));
  return { quick: [...lite.slice(0, 1), ...full.slice(0, 1)], full: [...full.slice(0, 1), ...lite.slice(0, 1)] };
}

let cache: { at: number; models: { quick: string[]; full: string[] } } | null = null;
export function resetModelCacheForTests() { cache = null; }

export async function models(env: Env): Promise<{ quick: string[]; full: string[] }> {
  if (env.GEMINI_MODELS) {
    const list = env.GEMINI_MODELS.split(",").map((s) => s.trim()).filter(Boolean);
    return { quick: list, full: list };
  }
  if (cache && Date.now() - cache.at < 6 * 3600 * 1000) return cache.models;
  const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": env.GEMINI_KEY! } });
  if (!r.ok) throw mapStatus(r.status);
  const j = (await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  const names = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => m.name.replace(/^models\//, ""));
  const picked = pickModels(names);
  if (!picked.quick.length) throw new HttpError("not_configured", "no flash model");
  cache = { at: Date.now(), models: picked };
  return picked;
}

export function mapStatus(status: number): HttpError {
  if (status === 429) return new HttpError("quota_upstream");
  if (status === 401 || status === 403) return new HttpError("not_configured", "gemini key rejected");
  if (status === 400) return new HttpError("invalid_request", "gemini 400");
  return new HttpError("upstream_busy", `gemini ${status}`);
}

/** K-6a: sağlayıcı çağrısının kullanım değerleri (sayaç); `istek` her başarılı üretim isteği için 1 */
export interface CagriKullanimi { istek: number; girdi: number; cikti: number; dusunme: number }
/** K-6a ek seçenekler: `dusunme` düşünmeyi en düşüğe indirir (kural 3), `olc` kullanım değerlerini alır (kural 8) */
export interface UretSecenek { dusunme?: boolean; olc?: (k: CagriKullanimi) => void }

/**
 * Kural 3: düşünme en düşükte. Gemini 2.5 ailesi: `thinkingBudget: 0`; 3 ve sonrası: `thinkingLevel: "minimal"`.
 * Ad tanınmazsa ayar gönderilmez (model varsayılanı). Model adı listeden gelir, sabit yazılmaz.
 */
export function dusunmeAyari(model: string): Record<string, unknown> | undefined {
  const m = /gemini-(\d+)(?:\.(\d+))?/.exec(model);
  if (!m) return undefined;
  const ana = Number(m[1]);
  if (ana === 2 && m[2] === "5") return { thinkingBudget: 0 };
  if (ana >= 3) return { thinkingLevel: "minimal" };
  return undefined;
}

/** Tek çağrı: JSON çıktı ister; metni döndürür */
export async function generateJSON(env: Env, model: string, system: string, user: string, timeoutMs: number, schema?: object, sec: UretSecenek = {}): Promise<string> {
  const dus = sec.dusunme ? dusunmeAyari(model) : undefined;
  try {
    return await generateOnce(env, model, system, user, timeoutMs, schema, dus, sec.olc);
  } catch (e) {
    // Yapılandırılmış çıktı şeması ya da düşünme ayarı bu modelde desteklenmiyorsa (400) bir kez ikisi olmadan dene
    if ((schema || dus) && e instanceof HttpError && e.code === "invalid_request") return generateOnce(env, model, system, user, timeoutMs, undefined, undefined, sec.olc);
    throw e;
  }
}

async function generateOnce(env: Env, model: string, system: string, user: string, timeoutMs: number, schema?: object, dusunme?: Record<string, unknown>, olc?: (k: CagriKullanimi) => void): Promise<string> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      signal: ac.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_KEY! },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { responseMimeType: "application/json", ...(schema ? { responseJsonSchema: schema } : {}), temperature: 0.4, maxOutputTokens: 900, ...(dusunme ? { thinkingConfig: dusunme } : {}) }
      })
    });
    if (!r.ok) throw mapStatus(r.status);
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } };
    const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    // kural 8: usageMetadata yoksa karakterden tahmin (4 karakter ≈ 1 belirteç)
    const u = j.usageMetadata;
    olc?.({ istek: 1, girdi: u?.promptTokenCount ?? Math.ceil((system.length + user.length) / 4), cikti: u?.candidatesTokenCount ?? Math.ceil(text.length / 4), dusunme: u?.thoughtsTokenCount ?? 0 });
    if (!text) throw new HttpError("bad_output", "empty");
    return text;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if ((e as Error).name === "AbortError") throw new HttpError("timeout");
    throw new HttpError("upstream_busy", (e as Error).message);
  } finally {
    clearTimeout(t);
  }
}
