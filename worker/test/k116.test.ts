import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PARTNER_YARIS, runTask } from "../src/ai/tasks.ts";
import type { Env } from "../src/env.ts";

/**
 * K-116: partner turunda güçlü model gecikirse hızlı model de yola çıkar; ilk geçerli cevap alınır.
 * Sahte sağlayıcı: model başına gecikme (ms), durum ya da "asılı" (zaman aşımına kadar cevap yok).
 */
type Davranis = { ms?: number; status?: number; asili?: boolean; text?: string };
const GUCLU = "gemini-3.5-flash", HIZLI = "gemini-3.5-flash-lite";
const CEVAP = { reply_de: "Gern. Haben Sie Allergien?", end: false };
const VARS = { partner_de: "Verkäuferin", scene_tr: "Fırın", goals_de: ["Brot kaufen"], level: 1, history: [{ r: "learner", de: "Hallo" }], stuck: 0 };
const SOR = { yonerge_tr: "Boşluğa uygun fiili yaz.", cumle_de: "Ich ___ jeden Tag mit dem Bus.", dogru: "fahre", ogrenci_cevap: "fahrt", soru_tr: "Neden fahrt değil de fahre?" };
const SOR_CEVAP = { cevap_tr: "Özne ich olduğu için fiil -e ile biter: ich fahre. fahrt ise ihr ile kullanılır.", ornek_de: "Ich fahre heute nach Hause.", ornek_tr: "Bugün eve gidiyorum." };
const env = { GEMINI_KEY: "test-gemini-key", AI_PROVIDER: "gemini" } as unknown as Env;

function sahte(d: Record<string, Davranis>) {
  const cagri: { model: string; at: number }[] = [];
  const t0 = Date.now();
  vi.stubGlobal("fetch", vi.fn((url: string, init: RequestInit = {}) => {
    if (url.includes("/models?")) return Promise.resolve(new Response(JSON.stringify({ models: [GUCLU, HIZLI].map((n) => ({ name: "models/" + n, supportedGenerationMethods: ["generateContent"] })) })));
    const model = decodeURIComponent(/models\/([^:]+):/.exec(url)![1]!);
    cagri.push({ model, at: Date.now() - t0 });
    const b = d[model] ?? {};
    return new Promise<Response>((res, rej) => {
      init.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })));
      if (b.asili) return;
      setTimeout(() => res(b.status && b.status !== 200 ? new Response("{}", { status: b.status }) : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: b.text ?? JSON.stringify(CEVAP) }] } }] }))), b.ms ?? 0);
    });
  }));
  return cagri;
}
/** Görevi başlatır, sahte saati `ms` ilerletir; sonucu ve o ana kadar bitip bitmediğini döner */
async function kos(gorev: string, vars: unknown, ms: number) {
  let bitti = false;
  const p = runTask(env, gorev, vars).then((r) => { bitti = true; return { r }; }, (e) => { bitti = true; return { e }; });
  await vi.advanceTimersByTimeAsync(ms);
  return { bitti, p };
}

describe("K-116: partner cevabında iki model yarışır", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it("güçlü model çabuk cevap verirse hızlı model hiç çağrılmaz", async () => {
    const c = sahte({ [GUCLU]: { ms: 1200 } });
    const { bitti, p } = await kos("roleplay_turn", VARS, 1300);
    expect(bitti).toBe(true);
    expect(((await p) as { r: { output: unknown } }).r.output).toMatchObject(CEVAP);
    await vi.advanceTimersByTimeAsync(5000);
    expect(c.map((x) => x.model)).toEqual([GUCLU]);
  });
  it("güçlü model asılı kalırsa hızlı model 3 saniyede yola çıkar ve cevabı o verir (eskiden 20 saniye beklenirdi)", async () => {
    const c = sahte({ [GUCLU]: { asili: true }, [HIZLI]: { ms: 900 } });
    const once = await kos("roleplay_turn", VARS, PARTNER_YARIS.gecikme - 100);
    expect(once.bitti).toBe(false);
    expect(c.map((x) => x.model)).toEqual([GUCLU]);
    await vi.advanceTimersByTimeAsync(1100);
    expect(c.map((x) => x.model)).toEqual([GUCLU, HIZLI]);
    expect(((await once.p) as { r: { output: unknown } }).r.output).toMatchObject(CEVAP);
  });
  it("güçlü model geç de olsa hızlıdan önce cevap verirse onun cevabı alınır", async () => {
    const c = sahte({ [GUCLU]: { ms: 3400, text: JSON.stringify({ reply_de: "Guten Tag! Was darf es sein?", end: false }) }, [HIZLI]: { ms: 2000 } });
    const { p } = await kos("roleplay_turn", VARS, 3500);
    expect(((await p) as { r: { output: { reply_de: string } } }).r.output.reply_de).toBe("Guten Tag! Was darf es sein?");
    expect(c.length).toBe(2);
  });
  it("güçlü model çabuk hata verirse hızlı model beklemeden başlar", async () => {
    const c = sahte({ [GUCLU]: { ms: 200, status: 503 }, [HIZLI]: { ms: 500 } });
    const { bitti, p } = await kos("roleplay_turn", VARS, 800);
    expect(bitti).toBe(true);
    expect(c[1]!.at).toBeLessThan(400);
    expect(((await p) as { r: { output: unknown } }).r.output).toMatchObject(CEVAP);
  });
  it("ikisi de cevap veremezse en geç 10 saniyede hata döner (yazılı yedeğe düşülür)", async () => {
    sahte({ [GUCLU]: { asili: true }, [HIZLI]: { asili: true } });
    const erken = await kos("roleplay_turn", VARS, PARTNER_YARIS.gecikme + PARTNER_YARIS.butce[1] - 200);
    expect(erken.bitti).toBe(false);
    await vi.advanceTimersByTimeAsync(400);
    expect(((await erken.p) as { e: { code: string } }).e.code).toBe("timeout");
    expect(PARTNER_YARIS.gecikme + PARTNER_YARIS.butce[1]).toBeLessThanOrEqual(10_000);
    expect(PARTNER_YARIS.butce[0]).toBeLessThanOrEqual(10_000);
  });
  it("partner olmayan görevde sıra eskisi gibi: yedek model ancak ilki bitince", async () => {
    const c = sahte({ [GUCLU]: { asili: true }, [HIZLI]: { ms: 100, text: JSON.stringify(SOR_CEVAP) } });
    await kos("ogretmene_sor", SOR, 5000);
    expect(c.length).toBe(1);
  });
});
