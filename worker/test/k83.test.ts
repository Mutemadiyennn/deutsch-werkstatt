/** K-83 canlı anahtar: iki resmî gövde biçimi sırayla (A → yalnız 400'de B) ve sağlayıcının nedeni ayrıntıda, anahtarı kazınmış */
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet } from "jose";
import { handle } from "../src/index.ts";
import { setJwksForTests } from "../src/auth.ts";
import { canliOnbellekSifirlaTestIcin } from "../src/ai/canli.ts";
import type { Env, KV } from "../src/env.ts";

const PROJECT = "deutsch-sync";
const ANAHTAR = "test-gemini-key-k83";
let priv: CryptoKey;
function memKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, async get(k) { return data.get(k) ?? null; }, async put(k, v) { data.set(k, v); } };
}
const env = (over: Partial<Env> = {}): Env => ({ GEMINI_KEY: ANAHTAR, AI_PROVIDER: "gemini", ALLOWED_UIDS: "uid-ok", FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: "https://app.test", QUOTA: memKV(), ...over });
async function token() {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ auth_time: now - 10 }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject("uid-ok").setAudience(PROJECT)
    .setIssuer(`https://securetoken.google.com/${PROJECT}`).setIssuedAt(now - 10).setExpirationTime(now + 3600).sign(priv);
}
const KART = { durum_tr: "Fırında ekmek alıyorsun.", rol_de: "Verkäuferin in einer Bäckerei", duzey: "A2" as const, acilis_de: "Guten Tag! Was darf es sein?", kim: "ch:brandl" };
const istek = async () => new Request("https://api.test/v1/ai/canli", {
  method: "POST", body: JSON.stringify({ kart: KART }),
  headers: { "Content-Type": "application/json", Origin: "https://app.test", Authorization: `Bearer ${await token()}` }
});
const hataGovdesi = (code: number, status: string, message: string) => JSON.stringify({ error: { code, status, message } });
const TAMAM = JSON.stringify({ name: "auth_tokens/kisa", expireTime: "2026-12-12T18:00:00Z" });

type Yanit = { status: number; body: string };
/** Sahte sağlayıcı: model listesi ve A, B cevapları ayrı ayrı; her çağrı kaydedilir */
function saglayici(o: { modeller?: Yanit; A?: Yanit; B?: Yanit }) {
  const cagri: { url: string; body?: any }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    cagri.push({ url, body });
    if (url.includes("/models?")) {
      const m = o.modeller;
      if (m) return new Response(m.body, { status: m.status });
      return new Response(JSON.stringify({ models: [{ name: "models/gemini-3.8-live", supportedGenerationMethods: ["bidiGenerateContent"] }] }));
    }
    const y = body?.bidiGenerateContentSetup ? o.A : o.B;
    return new Response(y?.body ?? TAMAM, { status: y?.status ?? 200 });
  }));
  return { cagri, anahtarCagrilari: () => cagri.filter((c) => c.url.endsWith("/v1beta/auth_tokens")) };
}

beforeAll(async () => {
  const kp = await generateKeyPair("RS256", { extractable: true });
  priv = kp.privateKey as CryptoKey;
  setJwksForTests(createLocalJWKSet({ keys: [{ ...(await exportJWK(kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] }));
});
beforeEach(() => canliOnbellekSifirlaTestIcin());
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("K-83 canlı anahtar: iki biçim ve neden", () => {
  it("A gövdesinin tam biçimi: başvuru sayfasının alanları, kilit bidiGenerateContentSetup içinde, triggerTokens dizgi", async () => {
    const s = saglayici({});
    const t0 = Date.now();
    await handle(await istek(), env());
    const g = s.anahtarCagrilari()[0]!.body;
    expect(Object.keys(g).sort()).toEqual(["bidiGenerateContentSetup", "expireTime", "newSessionExpireTime", "uses"]);
    expect(g.uses).toBe(1);
    expect(Date.parse(g.newSessionExpireTime) - t0).toBeGreaterThanOrEqual(59_000);
    expect(Date.parse(g.expireTime) - t0).toBeGreaterThanOrEqual(15 * 60_000 - 1000);
    const k = g.bidiGenerateContentSetup;
    expect(Object.keys(k).sort()).toEqual(["contextWindowCompression", "generationConfig", "inputAudioTranscription", "model", "outputAudioTranscription", "realtimeInputConfig", "sessionResumption", "systemInstruction"]);
    expect(k.model).toBe("models/gemini-3.8-live");
    expect(Object.keys(k.generationConfig).sort()).toEqual(["responseModalities", "speechConfig"]);
    expect(k.generationConfig.responseModalities).toEqual(["AUDIO"]);
    expect(typeof k.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe("string");
    expect(k.systemInstruction.parts[0].text).toContain("Verkäuferin in einer Bäckerei");
    expect(k.realtimeInputConfig).toEqual({ automaticActivityDetection: { disabled: true } });
    expect(k.contextWindowCompression).toEqual({ triggerTokens: "25000", slidingWindow: {} });
    expect(typeof k.contextWindowCompression.triggerTokens).toBe("string");
    expect(k.inputAudioTranscription).toEqual({});
    expect(k.outputAudioTranscription).toEqual({});
    expect(k.sessionResumption).toEqual({});
    expect(JSON.stringify(g)).not.toContain("liveConnectConstraints");
    expect(JSON.stringify(g)).not.toContain("thinking");
  });

  it("A 200 → bicim A; B hiç çağrılmaz", async () => {
    const s = saglayici({});
    const r = await handle(await istek(), env());
    expect(r.status).toBe(200);
    const j = (await r.json()) as any;
    expect(j.bicim).toBe("A");
    expect(j.anahtar).toBe("auth_tokens/kisa");
    expect(s.anahtarCagrilari().length).toBe(1);
  });

  it("A 400, B 200 → bicim B; ikinci gövde bugünkü biçim (liveConnectConstraints)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const s = saglayici({ A: { status: 400, body: hataGovdesi(400, "INVALID_ARGUMENT", "Unknown name \"bidiGenerateContentSetup\"") } });
    const r = await handle(await istek(), env());
    expect(r.status).toBe(200);
    expect(((await r.json()) as any).bicim).toBe("B");
    const a = s.anahtarCagrilari();
    expect(a.length).toBe(2);
    expect(a[0]!.body.bidiGenerateContentSetup).toBeDefined();
    expect(Object.keys(a[1]!.body).sort()).toEqual(["expireTime", "liveConnectConstraints", "newSessionExpireTime", "uses"]);
    expect(a[1]!.body.liveConnectConstraints.config.contextWindowCompression.triggerTokens).toBe(25000);
  });

  it("ikisi 400 → invalid_request; ayrıntıda anahtar-A ve anahtar-B satırı, en çok 400 karakter; her 400 günlüğe", async () => {
    const uyari = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    saglayici({
      A: { status: 400, body: hataGovdesi(400, "INVALID_ARGUMENT", "Invalid JSON payload received. Unknown name \"bidiGenerateContentSetup\": Cannot find field. " + "x".repeat(300)) },
      B: { status: 400, body: hataGovdesi(400, "INVALID_ARGUMENT", "Invalid value at 'live_connect_constraints.config.speech_config'") }
    });
    const e = env();
    const r = await handle(await istek(), e);
    expect(r.status).toBe(400);
    const j = (await r.json()) as any;
    expect(j.error.code).toBe("invalid_request");
    expect(j.error.message_tr).toBe("Bu soru şu an gönderilemedi.");
    expect(j.error.ayrinti).toMatch(/^anahtar-A:400 INVALID_ARGUMENT Invalid JSON payload received\./);
    expect(j.error.ayrinti).toContain(" | anahtar-B:400 INVALID_ARGUMENT Invalid value at 'live_connect_constraints.config.speech_config'");
    expect(j.error.ayrinti.length).toBeLessThanOrEqual(400);
    expect(j.error.ayrinti).not.toContain("x".repeat(201));
    expect(uyari.mock.calls.filter((c) => c[0] === "canli").map((c) => String(c[1]).slice(0, 13))).toEqual(["anahtar-A:400", "anahtar-B:400"]);
    expect((e.QUOTA as ReturnType<typeof memKV>).data.size).toBe(0);
  });

  it("model listesi 400 → ayrıntı 'modeller:' ile başlar; anahtar istenmez", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const s = saglayici({ modeller: { status: 400, body: hataGovdesi(400, "INVALID_ARGUMENT", "API key not valid. Please pass a valid API key.") } });
    const r = await handle(await istek(), env());
    expect(r.status).toBe(400);
    const j = (await r.json()) as any;
    expect(j.error.code).toBe("invalid_request");
    expect(j.error.ayrinti).toMatch(/^modeller:400 INVALID_ARGUMENT API key not valid/);
    expect(s.anahtarCagrilari().length).toBe(0);
  });

  it("anahtar kazıma: sağlayıcının gövdesinde asıl anahtar ya da AIza deseni geçse de ayrıntıda yok", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const desen = "AIzaSyD" + "a1B2c3D4e5F6g7H8i9J0k_L-mN";
    saglayici({
      A: { status: 400, body: hataGovdesi(400, "INVALID_ARGUMENT", `key=${ANAHTAR} rejected; also ${desen}`) },
      B: { status: 400, body: `<html>bad request for ${desen} and ${ANAHTAR}</html>` }
    });
    const r = await handle(await istek(), env());
    const metin = await r.text();
    expect(metin).not.toContain(ANAHTAR);
    expect(metin).not.toContain("AIza");
    const j = JSON.parse(metin);
    expect(j.error.ayrinti).toContain("key=*** rejected; also ***");
    expect(j.error.ayrinti).toContain("anahtar-B:400 <html>bad request for *** and ***</html>");
  });

  it("A 429 → B denenmez; quota_upstream ve ayrıntıda yalnız anahtar-A", async () => {
    const s = saglayici({ A: { status: 429, body: hataGovdesi(429, "RESOURCE_EXHAUSTED", "Quota exceeded") } });
    const e = env();
    const r = await handle(await istek(), e);
    expect(r.status).toBe(429);
    const j = (await r.json()) as any;
    expect(j.error.code).toBe("quota_upstream");
    expect(j.error.retryable).toBe(true);
    expect(j.error.ayrinti).toBe("anahtar-A:429 RESOURCE_EXHAUSTED Quota exceeded");
    expect(s.anahtarCagrilari().length).toBe(1);
    expect((e.QUOTA as ReturnType<typeof memKV>).data.size).toBe(0);
  });
});
