/**
 * K-6a: "Öğretmene sor", "Bir tane daha", sağlayıcı sayacı, %80 yedeği, 429 yolu, önek sabitliği, önbellek, belirteç tahmini.
 * Gerçek sağlayıcı çağrısı yok: sahte Gemini (fetch) ve bellek KV.
 */
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet } from "jose";
import { handle } from "../src/index.ts";
import { setJwksForTests } from "../src/auth.ts";
import { resetModelCacheForTests, dusunmeAyari } from "../src/ai/gemini.ts";
import { onbellekSifirlaTestIcin, OGRETMEN_SISTEM, BIR_TANE_SISTEM, TEMPLATES, schemaOf } from "../src/ai/tasks.ts";
import { sayacSifirlaTestIcin, sayacYaz, payDurumu, SAYAC } from "../src/ai/sayac.ts";
import type { Env, KV } from "../src/env.ts";

const PROJECT = "deutsch-sync";
let priv: CryptoKey;

function memKV(): KV & { data: Map<string, string>; yazma: number; bozuk?: boolean } {
  const data = new Map<string, string>();
  const kv = {
    data, yazma: 0, bozuk: false,
    async get(k: string) { return data.get(k) ?? null; },
    async put(k: string, v: string) { if (kv.bozuk && k.startsWith("s:ai:")) throw new Error("kv yazma hatası"); kv.yazma++; data.set(k, v); }
  };
  return kv;
}
function env(over: Partial<Env> = {}): Env {
  return { GEMINI_KEY: "test-gemini-key", AI_PROVIDER: "gemini", ALLOWED_UIDS: "uid-ok", FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: "https://app.test", AI_DAILY_LIMIT: "300", QUOTA: memKV(), ...over };
}
async function token() {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ auth_time: now - 10 }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject("uid-ok").setAudience(PROJECT)
    .setIssuer(`https://securetoken.google.com/${PROJECT}`).setIssuedAt(now - 10).setExpirationTime(now + 3600).sign(priv);
}
const run = (tok: string, task: string, vars: unknown) =>
  new Request("https://api.test/v1/ai/run", { method: "POST", headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json", Origin: "https://app.test" }, body: JSON.stringify({ task, vars }) });

type Yanit = { status?: number; text?: string; usage?: { promptTokenCount: number; candidatesTokenCount: number; thoughtsTokenCount?: number } };
function mockGemini(responses: Yanit[]) {
  const calls: { url: string; body?: any }[] = [];
  let i = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    if (url.includes("/models?")) {
      return new Response(JSON.stringify({ models: ["gemini-3.5-flash", "gemini-3.5-flash-lite"].map((n) => ({ name: "models/" + n, supportedGenerationMethods: ["generateContent"] })) }));
    }
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const r = responses[i++] ?? { status: 500 };
    if (r.status && r.status !== 200) return new Response("{}", { status: r.status });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: r.text }] } }], ...(r.usage ? { usageMetadata: r.usage } : {}) }));
  }));
  return calls;
}
const tamIstem = (c: { body?: any }) => c.body.systemInstruction.parts[0].text + c.body.contents[0].parts[0].text;

const SOR = { yonerge_tr: "Boşluğa uygun fiili yaz.", cumle_de: "Ich ___ jeden Tag mit dem Bus.", dogru: "fahre", ogrenci_cevap: "fahrt", soru_tr: "Neden fahrt değil de fahre?" };
const SOR_CEVAP = { cevap_tr: "Özne ich olduğu için fiil -e ile biter: ich fahre. fahrt ise ihr ile kullanılır.", ornek_de: "Ich fahre heute nach Hause.", ornek_tr: "Bugün eve gidiyorum." };
const KELIMELER = ["der Bus", "fahren", "jeden Tag", "die Arbeit", "der Zug", "kaufen", "die Fahrkarte", "heute", "morgen", "das Brot", "gehen", "kommen"];
const BOS = { madde: { tur: "bosluk", once: "Ich", sonra: "jeden Tag mit dem Bus.", kabul: ["fahre"] }, kelimeler: KELIMELER, yapi: "Präsens, ich-Form" };
const BOS_IYI = { tur: "bosluk", once: "Morgen", sonra: "ich mit dem Zug zur Arbeit.", kabul: ["fahre"], tr: "Yarın trenle işe gidiyorum." };
const SEC = { madde: { tur: "sec", soru_de: "Wir ___ heute Brot.", secenekler: ["kaufen", "kauft"], dogru: [0] }, kelimeler: KELIMELER, yapi: "Präsens, wir-Form" };
const SEC_IYI = { tur: "sec", soru_de: "Wir ___ morgen mit dem Bus.", secenekler: ["fahren", "fährt", "fahre"], dogru: [0], tr: "Yarın otobüsle gidiyoruz." };
const J = (x: unknown) => JSON.stringify(x);

beforeAll(async () => {
  const kp = await generateKeyPair("RS256", { extractable: true });
  priv = kp.privateKey as CryptoKey;
  setJwksForTests(createLocalJWKSet({ keys: [{ ...(await exportJWK(kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" }] }));
});
beforeEach(() => { resetModelCacheForTests(); onbellekSifirlaTestIcin(); sayacSifirlaTestIcin(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("ogretmene_sor (K-6a md. 1)", () => {
  it("geçerli çıktı: Türkçe cevap, örnek; en küçük model, düşünme en düşükte, zarfta kalan pay", async () => {
    const calls = mockGemini([{ text: J(SOR_CEVAP) }]);
    const r = await handle(run(await token(), "ogretmene_sor", SOR), env());
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.output).toEqual(SOR_CEVAP);
    expect(j.model).toBe("gemini-3.5-flash-lite");
    expect(calls[0]!.body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "minimal" });
    expect(j.pay).toEqual({ gun: expect.any(String), istek: 1, sinir: SAYAC.gunluk_istek, kalan: SAYAC.gunluk_istek - 1 });
  });
  it("60 sözcükten uzun cevap 60 sözcüğe kesilir", async () => {
    mockGemini([{ text: J({ ...SOR_CEVAP, cevap_tr: Array.from({ length: 80 }, () => "fiil").join(" ") }) }]);
    const j = await (await handle(run(await token(), "ogretmene_sor", SOR), env())).json();
    expect(j.output.cevap_tr.replace(/…$/, "").split(/\s+/).length).toBe(60);
  });
  it("eksik alanlı çıktı (ornek_de yok) → onarım, yedek model; hepsi bozuksa bad_output", async () => {
    const bozuk = J({ cevap_tr: "Özne ich.", ornek_tr: "Gidiyorum." });
    const calls = mockGemini([{ text: bozuk }, { text: bozuk }, { text: bozuk }, { text: bozuk }]);
    const r = await handle(run(await token(), "ogretmene_sor", SOR), env());
    expect(r.status).toBe(502);
    expect(calls.length).toBe(4);
  });
  it("İngilizce cevap: bir kez yeniden sorulur; yine İngilizceyse yedek yok → bad_output", async () => {
    const en = J({ ...SOR_CEVAP, cevap_tr: "The verb ends with -e because the subject is I, so you say ich fahre." });
    mockGemini([{ text: en }, { text: en }]);
    const r = await handle(run(await token(), "ogretmene_sor", SOR), env());
    expect(r.status).toBe(502);
    expect((await r.json()).error.code).toBe("bad_output");
  });
  it("girdi: 200 karakteri aşan soru reddedilir; ad alanı gönderilse bile isteme girmez", async () => {
    mockGemini([]);
    const r = await handle(run(await token(), "ogretmene_sor", { ...SOR, soru_tr: "a".repeat(201) }), env());
    expect(r.status).toBe(400);
    const calls = mockGemini([{ text: J(SOR_CEVAP) }]);
    await handle(run(await token(), "ogretmene_sor", { ...SOR, ad: "Zeynepİsim", kitap: "KitapAdıDeneme" }), env());
    expect(tamIstem(calls[0]!)).not.toMatch(/Zeynepİsim|KitapAdıDeneme/);
  });
});

describe("bir_tane_daha (K-6a md. 2)", () => {
  it("geçerli bosluk maddesi döner; modele giden şema `yok` içermez", async () => {
    const calls = mockGemini([{ text: J(BOS_IYI) }]);
    const j = await (await handle(run(await token(), "bir_tane_daha", BOS), env())).json();
    expect(j.output).toEqual(BOS_IYI);
    expect(J(calls[0]!.body.generationConfig.responseJsonSchema)).not.toContain("yok");
    expect(J(schemaOf("bir_tane_daha"))).toContain("secenekler");
  });
  it("geçerli sec maddesi döner (çekimli biçimler: fährt, fahre ← fahren)", async () => {
    mockGemini([{ text: J(SEC_IYI) }]);
    const j = await (await handle(run(await token(), "bir_tane_daha", SEC), env())).json();
    expect(j.output).toEqual(SEC_IYI);
  });
  it("biçim farklı (bosluk yerine sec) → reddedilir, yeniden denemede ret nedeni iletinin SONUNDA", async () => {
    const calls = mockGemini([{ text: J(SEC_IYI) }, { text: J(BOS_IYI) }]);
    const j = await (await handle(run(await token(), "bir_tane_daha", BOS), env())).json();
    expect(j.output).toEqual(BOS_IYI);
    const u0 = calls[0]!.body.contents[0].parts[0].text as string, u1 = calls[1]!.body.contents[0].parts[0].text as string;
    expect(u1.startsWith(u0)).toBe(true);
    expect(u1.slice(u0.length)).toContain("ABGELEHNT");
  });
  it("şemaya uymayan çıktı (tr yok) → onarımdan sonra da bozuksa yeniden deneme, sonra yok", async () => {
    const bozuk = J({ tur: "bosluk", kabul: ["fahre"] });
    mockGemini(Array.from({ length: 8 }, () => ({ text: bozuk })));
    const j = await (await handle(run(await token(), "bir_tane_daha", BOS), env())).json();
    expect(j.output).toEqual({ yok: true });
  });
  it("liste dışı kelime iki kez → { yok: true }; sağlayıcıya tam 2 istek", async () => {
    const disari = J({ ...BOS_IYI, sonra: "ich mit dem Flugzeug nach Mallorca." });
    const calls = mockGemini([{ text: disari }, { text: disari }]);
    const j = await (await handle(run(await token(), "bir_tane_daha", BOS), env())).json();
    expect(j.output).toEqual({ yok: true });
    expect(calls.length).toBe(2);
    expect(calls[1]!.body.contents[0].parts[0].text).toContain("flugzeug");
  });
  it("iki doğru cevaplı madde ve girdinin aynısı → reddedilir (yok)", async () => {
    mockGemini([{ text: J({ ...SEC_IYI, dogru: [0, 1] }) }, { text: J({ ...SEC_IYI, soru_de: "Wir ___ heute Brot.", secenekler: ["kaufen", "kauft"], dogru: [0] }) }]);
    const j = await (await handle(run(await token(), "bir_tane_daha", SEC), env())).json();
    expect(j.output).toEqual({ yok: true });
  });
});

describe("sayaç, %80 yedeği, 429 (K-6a md. 3)", () => {
  it("görev türü başına günlük toplam tek kayıtta (istek, girdi, çıktı, düşünme)", async () => {
    const e = env();
    const u = { promptTokenCount: 300, candidatesTokenCount: 40, thoughtsTokenCount: 5 };
    mockGemini([{ text: J(SOR_CEVAP), usage: u }, { text: J(BOS_IYI), usage: u }, { text: J({ ...SOR_CEVAP, cevap_tr: "İkinci soru için cevap." }), usage: u }]);
    await handle(run(await token(), "ogretmene_sor", SOR), e);
    await handle(run(await token(), "bir_tane_daha", BOS), e);
    await handle(run(await token(), "ogretmene_sor", { ...SOR, soru_tr: "Başka bir soru?" }), e);
    const anahtar = [...(e.QUOTA as any).data.keys()].filter((k: string) => k.startsWith("s:ai:"));
    expect(anahtar.length).toBe(1);
    const k = JSON.parse((e.QUOTA as any).data.get(anahtar[0]));
    expect(k.gorev.ogretmene_sor).toEqual({ istek: 2, girdi: 600, cikti: 80, dusunme: 10 });
    expect(k.gorev.bir_tane_daha).toEqual({ istek: 1, girdi: 300, cikti: 40, dusunme: 5 });
    expect(k.yazma).toBe(3);
  });
  it("%80 eşiğinde partner görevi sağlayıcıya gitmez: { yedek: true }; diğer görevler sürer", async () => {
    const e = env({ AI_GUNLUK_ISTEK: "10" });
    await sayacYaz(e, "equiv_check", { istek: 8, girdi: 0, cikti: 0, dusunme: 0 });
    const calls = mockGemini([{ text: J(SOR_CEVAP) }]);
    const vars = { partner_de: "Verkäuferin", scene_tr: "Fırın", goals_de: ["Brot kaufen"], level: 1, history: [{ r: "learner", de: "Hallo" }], stuck: 0 };
    const r = await handle(run(await token(), "roleplay_turn", vars), e);
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j).toMatchObject({ task: "roleplay_turn", output: null, yedek: true, pay: { istek: 8, sinir: 10, kalan: 2 } });
    expect(calls.length).toBe(0);
    expect((await (await handle(run(await token(), "ogretmene_sor", SOR), e)).json()).output).toEqual(SOR_CEVAP);
  });
  it("429: tek yeniden deneme (yedek model), sonra partner yedeğe; partner olmayan görev quota_upstream", async () => {
    const vars = { partner_de: "Verkäuferin", scene_tr: "Fırın", goals_de: ["Brot kaufen"], level: 1, history: [{ r: "learner", de: "Hallo" }], stuck: 0 };
    const calls = mockGemini([{ status: 429 }, { status: 429 }]);
    const j = await (await handle(run(await token(), "roleplay_turn", vars), env())).json();
    expect(j).toMatchObject({ output: null, yedek: true });
    expect(calls.length).toBe(2);
    mockGemini([{ status: 429 }, { status: 429 }]);
    const r = await handle(run(await token(), "ogretmene_sor", SOR), env());
    expect(r.status).toBe(429);
  });
  it("KV yazma sınırı: 400 çağrıda yazma ≤ 320; toplam istek kaybolmaz", async () => {
    const e = env();
    for (let i = 0; i < 400; i++) await sayacYaz(e, i % 2 ? "ogretmene_sor" : "roleplay_turn", { istek: 1, girdi: 10, cikti: 2, dusunme: 0 }, "2026-12-06");
    const yazma = (e.QUOTA as any).yazma as number;
    expect(yazma).toBeLessThanOrEqual(320);
    expect((await payDurumu(e, "2026-12-06")).istek).toBe(400);
    console.log(`[K-6a ölçüm] 400 çağrı → ${yazma} KV yazması`);
  });
  it("yazma hatası isteği düşürmez; değer bellekte kalır", async () => {
    const e = env();
    (e.QUOTA as any).bozuk = true;
    mockGemini([{ text: J(SOR_CEVAP) }]);
    const r = await handle(run(await token(), "ogretmene_sor", SOR), e);
    expect(r.status).toBe(200);
    expect((await r.json()).pay.istek).toBe(1);
  });
});

describe("önek, önbellek, belirteç tahmini (K-6a md. 4, 5; kabul 4, 5)", () => {
  const ortakOnek = (a: string, b: string) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
  it("aynı görevin iki farklı isteğinde sistem yönergesi + durum kartı aynı baytlarla başta", async () => {
    const calls = mockGemini([{ text: J(SOR_CEVAP) }, { text: J(SOR_CEVAP) }, { text: J(SOR_CEVAP) }, { text: J(BOS_IYI) }, { text: J(SEC_IYI) }]);
    await handle(run(await token(), "ogretmene_sor", SOR), env());
    await handle(run(await token(), "ogretmene_sor", { ...SOR, soru_tr: "fahre ne demek?" }), env());
    await handle(run(await token(), "ogretmene_sor", { ...SOR, cumle_de: "Du ___ mit dem Zug.", dogru: "fährst", soru_tr: "Neden ä?" }), env());
    await handle(run(await token(), "bir_tane_daha", BOS), env());
    await handle(run(await token(), "bir_tane_daha", SEC), env());
    const te = new TextEncoder();
    const bayt = (s: string, n: number) => te.encode(s.slice(0, n)).length;
    // aynı adım, farklı soru: sistem + durum kartı ortak
    const a = tamIstem(calls[0]!), b = tamIstem(calls[1]!), c = tamIstem(calls[2]!);
    const nKart = ortakOnek(a, b);
    expect(nKart).toBeGreaterThanOrEqual(OGRETMEN_SISTEM.length + 80);
    expect(calls[0]!.body.systemInstruction.parts[0].text).toBe(calls[2]!.body.systemInstruction.parts[0].text);
    // farklı adım: en az sistem yönergesi ortak
    const nSis = ortakOnek(a, c);
    expect(nSis).toBeGreaterThanOrEqual(OGRETMEN_SISTEM.length);
    const d = tamIstem(calls[3]!), e2 = tamIstem(calls[4]!);
    const nBir = ortakOnek(d, e2);
    expect(nBir).toBeGreaterThanOrEqual(BIR_TANE_SISTEM.length);
    console.log(`[K-6a ölçüm] önek: ogretmene_sor aynı adım ${bayt(a, nKart)} bayt, farklı adım ${bayt(a, nSis)} bayt; bir_tane_daha ${bayt(d, nBir)} bayt (aynı kelime listesiyle)`);
  });
  it("aynı girdi ikinci kez sağlayıcıya gitmez (sunucu belleği)", async () => {
    const calls = mockGemini([{ text: J(SOR_CEVAP) }, { text: J(SOR_CEVAP) }]);
    const e = env();
    const j1 = await (await handle(run(await token(), "ogretmene_sor", SOR), e)).json();
    const j2 = await (await handle(run(await token(), "ogretmene_sor", SOR), e)).json();
    expect(j2.output).toEqual(j1.output);
    expect(calls.length).toBe(1);
  });
  it("girdi belirteci tahmini (karakter/4): ogretmene_sor ≤ 500, bir_tane_daha ≤ 700 (120 kelimelik liste)", () => {
    const sor = { yonerge_tr: "Dinle ve boşluklara doğru kelimeyi yaz. Sonra cümleyi yüksek sesle oku.", cumle_de: "Am Wochenende ___ wir mit den Kindern in den Park.", dogru: "gehen", ogrenci_cevap: "geht", soru_tr: "Burada neden geht yazınca yanlış oluyor? wir ile hangi ek gelir, ben her zaman karıştırıyorum." };
    const tSor = Math.ceil((TEMPLATES.ogretmene_sor.system(sor) + TEMPLATES.ogretmene_sor.user(sor)).length / 4);
    const taban = ["der Termin", "die Praxis", "anrufen", "der Arzt", "die Apotheke", "das Rezept", "die Versichertenkarte", "krank", "gesund", "der Schmerz", "das Fieber", "die Erkältung", "untersuchen", "verschreiben", "die Tablette", "der Husten", "der Kopf", "der Bauch", "der Rücken", "wehtun"];
    const kelimeler = Array.from({ length: 120 }, (_, i) => taban[i % taban.length]!);
    const bir = { madde: { tur: "bosluk", once: "Ich habe seit gestern", sonra: "und muss zum Arzt.", kabul: ["Fieber"] }, kelimeler, yapi: "Perfekt mit haben" };
    const tBir = Math.ceil((TEMPLATES.bir_tane_daha.system(bir) + TEMPLATES.bir_tane_daha.user(bir)).length / 4);
    console.log(`[K-6a ölçüm] girdi belirteci tahmini: ogretmene_sor ${tSor}, bir_tane_daha ${tBir}`);
    expect(tSor).toBeLessThanOrEqual(500);
    expect(tBir).toBeLessThanOrEqual(700);
  });
  it("düşünme ayarı model adından: 2.5 → bütçe 0, 3.x → minimal, tanınmayan → yok", () => {
    expect(dusunmeAyari("gemini-2.5-flash-lite")).toEqual({ thinkingBudget: 0 });
    expect(dusunmeAyari("gemini-3.5-flash")).toEqual({ thinkingLevel: "minimal" });
    expect(dusunmeAyari("bilinmeyen-model")).toBeUndefined();
  });
});
