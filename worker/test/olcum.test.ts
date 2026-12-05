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

// Kod-1c: telefondan tek düğme — { bas, adet } gövdesi, sunucu kendi 200 maddelik verisi, birikim KV'de tek anahtarda
describe("/v1/ai/olcum { bas, adet } ve /v1/ai/olcum/son", () => {
  const parca = (tok: string, bas: number, adet = 10) => olcum(tok, { bas, adet, aralik_ms: 0 });
  const son = () => new Request("https://api.test/v1/ai/olcum/son", { headers: { Origin: "https://app.test" } });
  /** yazımları sayan bellek KV'si */
  const sayanKV = () => { const kv = memKV(); const yaz: string[] = []; const put = kv.put.bind(kv); kv.put = async (k, v, o) => { yaz.push(k); return put(k, v, o); }; return Object.assign(kv, { yaz }); };
  /** her generateContent isteğine aynı karar; 200+ istek için yeter */
  const hepsi = (ok: boolean) => mockGemini(Array.from({ length: 400 }, () => ({ text: JSON.stringify({ ok, reason_tr: "GIZLI-METIN" }) })));
  const kullanim = async (e: Env) => (await (await handle(new Request("https://api.test/v1/usage", { headers: { Authorization: `Bearer ${await token()}` } }), e)).json()).ai.used;

  it("200 madde 20 istekte biter; yer her parçada 10 ilerler; pay 20 düşer; ölçüm KV yazımı ≤ 21", async () => {
    hepsi(true);
    const kv = sayanKV(); const e = env({ QUOTA: kv });
    const tok = await token(); const yerler: number[] = [];
    let j: any = { sonraki: 0, durum: "yok" };
    let istek = 0;
    while (j.durum !== "bitti") { const r = await handle(parca(tok, j.sonraki), e); expect(r.status).toBe(200); j = await r.json(); istek++; yerler.push(j.sonraki); }
    expect(istek).toBe(20);
    expect(yerler).toEqual(Array.from({ length: 20 }, (_, i) => (i + 1) * 10));
    expect(await kullanim(e)).toBe(20);
    expect(kv.yaz.filter((k) => !k.startsWith("q:ai:")).length).toBeLessThanOrEqual(21);
    expect(j.ozet.dogruya_yanlis_oran).toBe(0);
    expect(j.ozet.yanlisa_dogru_oran).toBe(100);
    expect(j.ozet.zorunlu).toEqual([true, true]);
    expect(j.ozet.turler.fiil_sonda).toEqual({ yakalanan: 0, toplam: 25 });
    expect(j.ozet.ort_cagri).toBe(1);
    expect(j.ozet.cevapsiz).toBe(0);
  });

  it("70. maddede kesilip yeniden açılınca 71'den sürer; tekrar ya da atlama reddedilir, hiçbir madde iki kez sayılmaz", async () => {
    const f = hepsi(false);
    const e = env(); const tok = await token();
    for (let b = 0; b < 70; b += 10) expect((await handle(parca(tok, b), e)).status).toBe(200);
    // "uygulama kapandı": yer sunucudan okunur
    const yer = await (await handle(son(), e)).json();
    expect([yer.durum, yer.sonraki]).toEqual(["suruyor", 70]);
    const once = f.mock.calls.length, payOnce = await kullanim(e);
    expect((await handle(parca(tok, 60), e)).status).toBe(400); // aynı parça yeniden: sayılmaz
    expect((await handle(parca(tok, 80), e)).status).toBe(400); // atlama yok
    expect(f.mock.calls.length).toBe(once); // reddedilen istekte sağlayıcıya gidilmez
    expect(await kullanim(e)).toBe(payOnce); // ve pay düşmez
    let j: any = yer;
    while (j.durum !== "bitti") j = await (await handle(parca(tok, j.sonraki), e)).json();
    const bk = JSON.parse((await e.QUOTA.get("olcum:son"))!);
    expect(bk.r.length).toBe(200);
    expect(bk.r.every((x: number) => x === 0)).toBe(true);
    expect(f.mock.calls.filter((c) => String(c[0]).includes(":generateContent")).length).toBe(200); // her madde tam bir kez
    expect(j.ozet.dogruya_yanlis_oran).toBe(100);
    expect(j.ozet.yanlisa_dogru_oran).toBe(0);
  });

  it("/son kimliksiz; yalnız izinli alanlar (alan adları tek tek), anahtar, istem, model metni, kimlik yok", async () => {
    hepsi(true);
    const e = env(); const tok = await token();
    expect(await (await handle(son(), e)).json()).toEqual({ durum: "yok", sonraki: 0, toplam: 200 });
    let j: any = { sonraki: 0 };
    for (let i = 0; i < 20; i++) j = await (await handle(parca(tok, j.sonraki), e)).json();
    const r = await handle(son(), e);
    expect(r.status).toBe(200);
    const t = await r.text(); const s = JSON.parse(t);
    expect(Object.keys(s).sort()).toEqual(["durum", "ozet", "saglayici", "sonraki", "tarih", "toplam"]);
    expect(Object.keys(s.ozet).sort()).toEqual(["cevapsiz", "dogruya_yanlis_oran", "ort_cagri", "p50_ms", "p95_ms", "turler", "yanlisa_dogru_oran", "zorunlu"]);
    expect(Object.keys(s.ozet.turler).sort()).toEqual(["artikel_hal", "fiil_sonda", "olumsuzluk", "sein_haben"]);
    expect([s.durum, s.sonraki, s.saglayici]).toEqual(["bitti", 200, "gemini"]);
    expect(Number.isNaN(Date.parse(s.tarih))).toBe(false);
    for (const yasak of ["key", "test-gemini-key", "GIZLI-METIN", "prompt", "Randevu", "Arzt", "uid-ok", "model"]) expect(t).not.toContain(yasak);
  });

  it("sağlayıcı kapalı ya da kullanıcı payı bitmişse hata; pay düşmez, birikim yazılmaz", async () => {
    const f = hepsi(true);
    const k = env({ AI_PROVIDER: "none" });
    expect((await (await handle(parca(await token(), 0), k)).json()).error.code).toBe("not_configured");
    expect([...(k.QUOTA as unknown as { data: Map<string, string> }).data.keys()]).toEqual([]);
    const d = env({ AI_DAILY_LIMIT: "1" }); const tok = await token();
    expect((await handle(parca(tok, 0), d)).status).toBe(200);
    const r = await handle(parca(tok, 10), d);
    expect((await r.json()).error.code).toBe("quota_user");
    expect(await kullanim(d)).toBe(1);
    expect(JSON.parse((await d.QUOTA.get("olcum:son"))!).sonraki).toBe(10);
    expect(f.mock.calls.filter((c) => String(c[0]).includes(":generateContent")).length).toBe(10);
  });

  it("parçanın bütün maddeleri cevapsızsa yer ilerlemez; geçersiz bas/adet 400", async () => {
    mockGemini([{ status: 429 }, { status: 429 }]);
    const e = env(); const tok = await token();
    const r = await handle(olcum(tok, { bas: 0, adet: 1, aralik_ms: 0 }), e);
    expect((await r.json()).error.code).toBe("quota_upstream");
    expect(await e.QUOTA.get("olcum:son")).toBeNull();
    for (const g of [{ bas: 0, adet: 0 }, { bas: 0, adet: 11 }, { bas: -1, adet: 5 }, { bas: 200, adet: 5 }, { bas: 1.5, adet: 5 }])
      expect((await handle(olcum(tok, g), e)).status).toBe(400);
  });

  it("özet: cevapsız orana girmez, p50/p95 cevaplılardan", async () => {
    const { ozetle } = await import("../src/ai/olcum.ts");
    const r = Array.from({ length: 200 }, (_, i) => (i === 0 ? -1 : 1));
    const ms = Array.from({ length: 200 }, (_, i) => (i === 0 ? 99_999 : i * 10));
    const o = ozetle({ r, ms, c: Array(200).fill(2) });
    expect(o.cevapsiz).toBe(1);
    expect(o.p95_ms).toBe(1900); // 199 cevaplı: ceil(0,95·199)=190. değer
    expect(o.p50_ms).toBe(1000);
    expect(o.ort_cagri).toBe(2);
  });
});
