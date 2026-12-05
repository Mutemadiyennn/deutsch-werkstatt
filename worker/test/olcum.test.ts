import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet } from "jose";
import { handle } from "../src/index.ts";
import { setJwksForTests } from "../src/auth.ts";
import { resetModelCacheForTests } from "../src/ai/gemini.ts";
import type { Env, KV } from "../src/env.ts";

// PM-208 Kod-1: /v1/ai/olcum — izinli hesap, ≤10 madde, yalnız karar/süre/çağrı sayısı döner
const PROJECT = "deutsch-sync";
let priv: CryptoKey;
const memKV = (): KV & { data: Map<string, string> } => { const data = new Map<string, string>(); return { data, async get(k) { return data.get(k) ?? null; }, async put(k, v) { data.set(k, v); } }; };
const env = (over: Partial<Env> = {}): Env => ({ GEMINI_KEY: "test-gemini-key", AI_PROVIDER: "gemini", ALLOWED_UIDS: "uid-ok", FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: "https://app.test", AI_DAILY_LIMIT: "300", QUOTA: memKV(), ...over });
async function token(sub = "uid-ok") {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ auth_time: now - 10 }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject(sub).setAudience(PROJECT)
    .setIssuer(`https://securetoken.google.com/${PROJECT}`).setIssuedAt(now - 10).setExpirationTime(now + 3600).sign(priv);
}
const olcum = (tok: string | null, body: unknown) =>
  new Request("https://api.test/v1/ai/olcum", { method: "POST", headers: { ...(tok ? { Authorization: `Bearer ${tok}` } : {}), "Content-Type": "application/json", Origin: "https://app.test" }, body: JSON.stringify(body) });
const M = (id: string, answer = "Ich möchte einen Termin machen.") => ({ id, prompt_tr: "Randevu almak istiyorum de.", expected: ["Ich möchte einen Termin machen."], answer });

function mockGemini(responses: Array<{ status?: number; text?: string }>) {
  let i = 0;
  const f = vi.fn(async (url: string) => {
    if (url.includes("/models?")) return new Response(JSON.stringify({ models: ["gemini-3.5-flash", "gemini-3.5-flash-lite"].map((n) => ({ name: "models/" + n, supportedGenerationMethods: ["generateContent"] })) }));
    const r = responses[i++] ?? { status: 500 };
    if (r.status && r.status !== 200) return new Response("{}", { status: r.status });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: r.text }] } }] }));
  });
  vi.stubGlobal("fetch", f);
  return f;
}

beforeAll(async () => {
  const kp = await generateKeyPair("RS256", { extractable: true });
  priv = kp.privateKey as CryptoKey;
  setJwksForTests(createLocalJWKSet({ keys: [{ ...(await exportJWK(kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] }));
});
beforeEach(() => resetModelCacheForTests());
afterEach(() => vi.unstubAllGlobals());

describe("/v1/ai/olcum", () => {
  it("kimliksiz 401, izinsiz uid 403; sağlayıcıya istek gitmez", async () => {
    const f = mockGemini([]);
    expect((await handle(olcum(null, { maddeler: [M("a")] }), env())).status).toBe(401);
    expect((await handle(olcum(await token("uid-x"), { maddeler: [M("a")] }), env())).status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });
  it("boş ya da 10'dan çok madde → 400; sağlayıcı kapalıysa not_configured ve pay düşülmez", async () => {
    mockGemini([]);
    const e = env();
    expect((await handle(olcum(await token(), { maddeler: [] }), e)).status).toBe(400);
    expect((await handle(olcum(await token(), { maddeler: Array.from({ length: 11 }, (_, i) => M("m" + i)) }), e)).status).toBe(400);
    const k = env({ AI_PROVIDER: "none" });
    expect((await (await handle(olcum(await token(), { maddeler: [M("a")] }), k)).json()).error.code).toBe("not_configured");
    expect([...(k.QUOTA as unknown as { data: Map<string, string> }).data.keys()]).toEqual([]);
  });
  it("maddeleri sırayla değerlendirir: karar, süre, model, çağrı sayısı; hata ayrı; anahtar ve model metni dönmez; parça başına 1 pay", async () => {
    const asil = mockGemini([
      { text: '{"ok": true, "reason_tr": "GIZLI-METIN"}' },
      { status: 503 }, { text: '{"ok": false, "reason_tr": "Fiil ikinci sırada olmalı."}' },
      { status: 429 }, { status: 429 }
    ]);
    const e = env();
    const r = await handle(olcum(await token(), { maddeler: [M("a"), M("b", "Ich einen Termin machen möchte."), M("c")], aralik_ms: 0 }), e);
    expect(r.status).toBe(200);
    const t = await r.text();
    expect(t).not.toContain("test-gemini-key");
    expect(t).not.toContain("GIZLI-METIN");
    const j = JSON.parse(t);
    expect(j.saglayici).toBe("gemini");
    expect(j.sonuclar.map((x: any) => [x.id, x.ok, x.cagri, x.hata ?? null])).toEqual([["a", true, 1, null], ["b", false, 2, null], ["c", null, 2, "quota_upstream"]]);
    expect(j.sonuclar[0].model).toBe("gemini-3.5-flash-lite");
    expect(j.sonuclar.every((x: any) => typeof x.ms === "number")).toBe(true);
    expect((await (await handle(new Request("https://api.test/v1/usage", { headers: { Authorization: `Bearer ${await token()}` } }), e)).json()).ai.used).toBe(1);
    expect(globalThis.fetch).toBe(asil); // sayaç sarmalayıcısı geri alındı
  });
});
