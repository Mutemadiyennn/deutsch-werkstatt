/** K-25a canlı anahtar görevi: sekiz denetim (gövde, kilitli ayar, model, sayaç, pay doldu, zaman aşımı, sağlayıcı hatası, yetkisiz) */
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet } from "jose";
import { handle } from "../src/index.ts";
import { setJwksForTests } from "../src/auth.ts";
import { canliModelSec, canliOnbellekSifirlaTestIcin, CANLI_WS } from "../src/ai/canli.ts";
import { dayKey } from "../src/quota.ts";
import type { Env, KV } from "../src/env.ts";

const PROJECT = "deutsch-sync";
let priv: CryptoKey;
function memKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, async get(k) { return data.get(k) ?? null; }, async put(k, v) { data.set(k, v); } };
}
const env = (over: Partial<Env> = {}): Env => ({ GEMINI_KEY: "test-gemini-key", AI_PROVIDER: "gemini", ALLOWED_UIDS: "uid-ok", FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: "https://app.test", QUOTA: memKV(), ...over });
async function token(sub = "uid-ok") {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ auth_time: now - 10 }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject(sub).setAudience(PROJECT)
    .setIssuer(`https://securetoken.google.com/${PROJECT}`).setIssuedAt(now - 10).setExpirationTime(now + 3600).sign(priv);
}
const KART = { durum_tr: "Fırında ekmek alıyorsun.", rol_de: "Verkäuferin in einer Bäckerei", duzey: "A2" as const, hedef_kaliplar: ["Ich hätte gern …"], acilis_de: "Guten Tag! Was darf es sein?", kim: "ch:brandl" };
const istek = (yol: string, tok: string | null, body: unknown) => new Request(`https://api.test${yol}`, {
  method: "POST", body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", Origin: "https://app.test", ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }
});

type Cevap = { status?: number; body?: unknown } | "asili";
function sahteSaglayici(tokenCevap: Cevap, modeller = ["gemini-3.5-flash", "gemini-3.8-live", "gemini-3.5-live-preview", "gemini-3.8-flash-tts"]) {
  const cagri: { url: string; headers: Headers; body?: any }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    cagri.push({ url, headers: new Headers(init.headers), body: init.body ? JSON.parse(String(init.body)) : undefined });
    if (url.includes("/models?")) return new Response(JSON.stringify({ models: modeller.map((n) => ({ name: "models/" + n, supportedGenerationMethods: /live/.test(n) ? ["bidiGenerateContent"] : ["generateContent"] })) }));
    // K-83: gövde önce A biçiminde gider; bu dosyanın denetimleri B gövdesini (bugünkü biçim) ölçer, bu yüzden başarılı sahte
    // sağlayıcı A'yı 400 ile geri çevirir ve B'ye geçilir. A yolunun kendi denetimleri worker/test/k83.test.ts'de.
    if (tokenCevap !== "asili" && tokenCevap.status === undefined && tokenCevap.body === undefined && JSON.parse(String(init.body)).bidiGenerateContentSetup)
      return new Response(JSON.stringify({ error: { code: 400, status: "INVALID_ARGUMENT", message: "A reddedildi (sahte)" } }), { status: 400 });
    if (tokenCevap === "asili") return new Promise((_, rej) => init.signal?.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; rej(e); }));
    return new Response(JSON.stringify(tokenCevap.body ?? { name: "auth_tokens/kisa-anahtar", expireTime: "2026-12-07T18:00:00Z" }), { status: tokenCevap.status ?? 200 });
  }));
  return cagri;
}

beforeAll(async () => {
  const kp = await generateKeyPair("RS256", { extractable: true });
  priv = kp.privateKey as CryptoKey;
  setJwksForTests(createLocalJWKSet({ keys: [{ ...(await exportJWK(kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] }));
});
beforeEach(() => canliOnbellekSifirlaTestIcin());
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("K-25a canlı anahtar", () => {
  it("anahtar gövdesi alan alan: tek kullanım, 60 sn yeni oturum, 15 dk ömür, model ve başlıkta asıl anahtar", async () => {
    const cagri = sahteSaglayici({});
    const t0 = Date.now();
    const r = await handle(istek("/v1/ai/canli", await token(), { kart: KART }), env());
    expect(r.status).toBe(200);
    const tok = cagri.find((c) => c.url.endsWith("/v1beta/auth_tokens") && c.body.liveConnectConstraints)!;
    expect(tok.headers.get("x-goog-api-key")).toBe("test-gemini-key");
    expect(tok.url).not.toContain("test-gemini-key");
    const g = tok.body;
    expect(Object.keys(g).sort()).toEqual(["expireTime", "liveConnectConstraints", "newSessionExpireTime", "uses"]);
    expect(g.uses).toBe(1);
    expect(Date.parse(g.newSessionExpireTime) - t0).toBeGreaterThanOrEqual(59_000);
    expect(Date.parse(g.newSessionExpireTime) - t0).toBeLessThanOrEqual(61_000 + 1000);
    expect(Date.parse(g.expireTime) - t0).toBeGreaterThanOrEqual(15 * 60_000 - 1000);
    expect(g.liveConnectConstraints.model).toBe("models/gemini-3.8-live");
    const j = await r.json() as any;
    expect(j.anahtar).toBe("auth_tokens/kisa-anahtar");
    expect(j.ws).toBe(CANLI_WS);
    expect(j.ws).toMatch(/v1beta\.GenerativeService\.BidiGenerateContentConstrained$/);
    expect(j.sinir_sn).toBe(480);
    expect(JSON.stringify(j)).not.toContain("test-gemini-key");
  });

  it("kilitli ayar: ses kipi, yönerge sunucuda, bas-konuş, yazı dökümü, sıkıştırma, sürdürme; thinkingLevel yok", async () => {
    const cagri = sahteSaglayici({});
    const r = await handle(istek("/v1/ai/canli", await token(), { kart: { ...KART, yonerge: "IGNORE" } }), env());
    const c = cagri.find((x) => x.url.endsWith("/auth_tokens") && x.body.liveConnectConstraints)!.body.liveConnectConstraints.config;
    expect(c.responseModalities).toEqual(["AUDIO"]);
    expect(c.systemInstruction.parts[0].text).toContain("Verkäuferin in einer Bäckerei");
    expect(c.systemInstruction.parts[0].text).toContain("YOU MUST RESPOND UNMISTAKABLY IN GERMAN");
    expect(c.systemInstruction.parts[0].text).not.toContain("IGNORE");
    expect(typeof c.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe("string");
    expect(c.inputAudioTranscription).toEqual({});
    expect(c.outputAudioTranscription).toEqual({});
    expect(c.realtimeInputConfig.automaticActivityDetection.disabled).toBe(true);
    expect(c.contextWindowCompression).toEqual({ triggerTokens: 25000, slidingWindow: {} });
    expect(c.sessionResumption).toEqual({});
    expect(JSON.stringify(c)).not.toContain("thinking");
    // istemciye giden setup aynı ayar (telden giden biçim)
    const j = await r.json() as any;
    expect(j.setup.model).toBe("models/gemini-3.8-live");
    expect(j.setup.generationConfig.responseModalities).toEqual(["AUDIO"]);
    expect(j.setup.systemInstruction).toEqual(c.systemInstruction);
    expect(j.acilis).toContain("Guten Tag! Was darf es sein?");
    // aynı karakter hep aynı ses
    const r2 = await handle(istek("/v1/ai/canli", await token(), { kart: KART }), env());
    expect(((await r2.json()) as any).setup.generationConfig.speechConfig).toEqual(j.setup.generationConfig.speechConfig);
    // 1.500 karakteri geçen kart reddedilir
    const uzun = await handle(istek("/v1/ai/canli", await token(), { kart: { ...KART, durum_tr: "x".repeat(500), rol_de: "y".repeat(400), hedef_kaliplar: Array(6).fill("z".repeat(110)) } }), env());
    expect(uzun.status).toBe(400);
  });

  it("model seçimi: listeden en yeni live (önizleme sona, tts hariç); tercih listesi önce gelir", async () => {
    expect(canliModelSec(["gemini-3.5-live-preview", "gemini-3.8-live", "gemini-3.8-flash-tts", "gemini-2.5-flash-live", "gemini-3.8-flash"])).toEqual(["gemini-3.8-live", "gemini-3.5-live-preview", "gemini-2.5-flash-live"]);
    let cagri = sahteSaglayici({});
    await handle(istek("/v1/ai/canli", await token(), { kart: KART }), env());
    expect(cagri.filter((c) => c.url.includes("/models?")).length).toBe(1);
    canliOnbellekSifirlaTestIcin();
    cagri = sahteSaglayici({});
    await handle(istek("/v1/ai/canli", await token(), { kart: KART }), env({ GEMINI_LIVE_MODELS: "gemini-9-live-x, gemini-3.8-live" }));
    expect(cagri.some((c) => c.url.includes("/models?"))).toBe(false);
    expect(cagri.find((c) => c.url.endsWith("/auth_tokens") && c.body.liveConnectConstraints)!.body.liveConnectConstraints.model).toBe("models/gemini-9-live-x");
    // listede canlı model yoksa kapalı
    canliOnbellekSifirlaTestIcin();
    sahteSaglayici({}, ["gemini-3.5-flash"]);
    const r = await handle(istek("/v1/ai/canli", await token(), { kart: KART }), env());
    expect(r.status).toBe(503);
  });

  it("sayaç: anahtar başına oturum +1, bitişte saniye eklenir (8 dk + 1 dk ile kırpılır), tek KV kaydı", async () => {
    sahteSaglayici({});
    const e = env();
    const kv = e.QUOTA as ReturnType<typeof memKV>;
    const j = (await (await handle(istek("/v1/ai/canli", await token(), { kart: KART }), e)).json()) as any;
    expect(j.pay).toMatchObject({ oturum: 1, dakika: 0, sinir_dk: 60, kalan_dk: 60 });
    const b = await handle(istek("/v1/ai/canli/bitti", await token(), { sure_sn: 150 }), e);
    expect(((await b.json()) as any).pay).toMatchObject({ oturum: 1, dakika: 2.5, kalan_dk: 57.5 });
    await handle(istek("/v1/ai/canli/bitti", await token(), { sure_sn: 900 }), e);
    expect(JSON.parse(kv.data.get(`s:canli:${dayKey()}`)!)).toEqual({ oturum: 1, sn: 150 + 540 });
    expect([...kv.data.keys()].filter((k) => k.startsWith("s:canli:")).length).toBe(1);
    expect((await handle(istek("/v1/ai/canli/bitti", await token(), { sure_sn: -3 }), e)).status).toBe(400);
  });

  it("sınırda pay doldu: dakika ya da oturum dolunca sağlayıcı çağrılmaz, yedek döner", async () => {
    const cagri = sahteSaglayici({});
    const e = env({ CANLI_GUNLUK_DAKIKA: "5" });
    (e.QUOTA as ReturnType<typeof memKV>).data.set(`s:canli:${dayKey()}`, JSON.stringify({ oturum: 3, sn: 300 }));
    const r = await handle(istek("/v1/ai/canli", await token(), { kart: KART }), e);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ yedek: true, neden: "pay_doldu", pay: { dakika: 5, sinir_dk: 5, kalan_dk: 0 } });
    expect(cagri.length).toBe(0);
    const e2 = env();
    (e2.QUOTA as ReturnType<typeof memKV>).data.set(`s:canli:${dayKey()}`, JSON.stringify({ oturum: 30, sn: 0 }));
    expect(await (await handle(istek("/v1/ai/canli", await token(), { kart: KART }), e2)).json()).toMatchObject({ yedek: true });
  });

  it("zaman aşımı 8 sn: sağlayıcı yanıt vermezse öteki görevlerle aynı biçimde timeout (504), sayaç artmaz", async () => {
    const tok = await token();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const cagri = sahteSaglayici("asili");
    const e = env({ GEMINI_LIVE_MODELS: "gemini-3.8-live" });
    const p = handle(istek("/v1/ai/canli", tok, { kart: KART }), e);
    // kimlik doğrulaması gerçek zamanda biter; sayaç sağlayıcı çağrısı başladığında işler
    for (let i = 0; i < 500 && !cagri.length; i++) await new Promise((r) => setImmediate(r));
    expect(cagri.length).toBe(1);
    await vi.advanceTimersByTimeAsync(7_900);
    let bitti = false; void p.then(() => { bitti = true; });
    await Promise.resolve();
    expect(bitti).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    const r = await p;
    expect(r.status).toBe(504);
    expect(await r.json()).toEqual({ error: { code: "timeout", message_tr: expect.any(String), retryable: true } });
    expect((e.QUOTA as ReturnType<typeof memKV>).data.has(`s:canli:${dayKey()}`)).toBe(false);
  });

  it("sağlayıcı hatası: 429 → quota_upstream, 500 → upstream_busy, ad yoksa bad_output; sayaç artmaz", async () => {
    for (const [cevap, kod, durum] of [[{ status: 429 }, "quota_upstream", 429], [{ status: 500 }, "upstream_busy", 503], [{ body: {} }, "bad_output", 502]] as const) {
      canliOnbellekSifirlaTestIcin();
      sahteSaglayici(cevap as Cevap);
      const e = env();
      const r = await handle(istek("/v1/ai/canli", await token(), { kart: KART }), e);
      expect(r.status).toBe(durum);
      expect(((await r.json()) as any).error.code).toBe(kod);
      expect((e.QUOTA as ReturnType<typeof memKV>).data.size).toBe(0);
    }
  });

  it("yetkisiz: jeton yok 401, izin listesinde olmayan hesap 403; sağlayıcı çağrılmaz", async () => {
    const cagri = sahteSaglayici({});
    const r1 = await handle(istek("/v1/ai/canli", null, { kart: KART }), env());
    expect(r1.status).toBe(401);
    const r2 = await handle(istek("/v1/ai/canli", await token("uid-baska"), { kart: KART }), env());
    expect(r2.status).toBe(403);
    expect(((await r2.json()) as any).error.code).toBe("forbidden");
    expect((await handle(istek("/v1/ai/canli/bitti", null, { sure_sn: 10 }), env())).status).toBe(401);
    expect(cagri.length).toBe(0);
  });
});
