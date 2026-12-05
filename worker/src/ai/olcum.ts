/**
 * PM-208 Kod-1 kabul 4–6: equiv_check doğruluk ölçümü sunucunun içinde (dış ağa çıkamayan ortamlar için).
 *   POST /v1/ai/olcum  { maddeler: [{ id, prompt_tr, expected, answer }] (1–10), aralik_ms? (0–6000, varsayılan 4500) }
 *   → { saglayici, sonuclar: [{ id, ok | null, ms, model, cagri, hata? }] }
 * Yalnız izinli hesap (authenticate). Maddeler sırayla, aralıklı işlenir (ücretsiz katman dakikada ~15 istek).
 * Yanıtta yalnız karar (doğru/yanlış), süre, model adı ve çağrı sayısı vardır: model metni, istem ve anahtar dönmez.
 * Kullanıcı payından parça başına 1 birim düşülür (200 madde = 20 birim). `cagri`: o madde için sağlayıcıya giden
 * generateContent isteği (yeniden deneme / yedek model dahil) — günlük ücretsiz payın kaç değerlendirmeye yettiğini hesaplamak için.
 */
import { authenticate } from "../auth.ts";
import { HttpError, json } from "../http.ts";
import { takeAi } from "../quota.ts";
import { runTask } from "./tasks.ts";
import type { Env } from "../env.ts";

export const OLCUM_PARCA = 10;

interface Madde { id: string; prompt_tr: string; expected: string[]; answer: string }

function maddeler(body: unknown): { liste: Madde[]; aralik: number } {
  const b = body as { maddeler?: unknown; aralik_ms?: unknown } | null;
  const l = b?.maddeler;
  if (!Array.isArray(l) || !l.length || l.length > OLCUM_PARCA) throw new HttpError("invalid_request", "maddeler");
  const liste = l.map((m: any) => {
    if (!m || typeof m.id !== "string" || m.id.length > 40) throw new HttpError("invalid_request", "id");
    return { id: m.id, prompt_tr: m.prompt_tr, expected: m.expected, answer: m.answer };
  });
  const a = Number(b?.aralik_ms ?? 4500);
  return { liste, aralik: Number.isFinite(a) ? Math.min(6000, Math.max(0, a)) : 4500 };
}

export async function olcumUc(req: Request, env: Env, cors: Record<string, string>): Promise<Response> {
  const u = await authenticate(req, env);
  if (Number(req.headers.get("Content-Length") || 0) > 32 * 1024) throw new HttpError("invalid_request", "too large");
  let body: unknown;
  try { body = await req.json(); } catch { throw new HttpError("invalid_request", "json"); }
  const { liste, aralik } = maddeler(body);
  const saglayici = (env.AI_PROVIDER || "none").trim();
  if (!(saglayici === "gemini" || (saglayici === "workers-ai" && env.AI))) throw new HttpError("not_configured", "ai_disabled");
  await takeAi(env, u.uid);

  const sonuclar: { id: string; ok: boolean | null; ms: number; model?: string; cagri: number; hata?: string }[] = [];
  const asil = globalThis.fetch;
  let cagri = 0;
  // sağlayıcıya giden üretim isteklerini say (model listesi sayılmaz); aynı yalıtımdaki eşzamanlı başka istek de sayılabilir
  globalThis.fetch = ((g: RequestInfo | URL, i?: RequestInit) => {
    if (/:generateContent/.test(typeof g === "string" ? g : g instanceof URL ? g.href : g.url)) cagri++;
    return asil(g, i);
  }) as typeof fetch;
  try {
    for (const [n, m] of liste.entries()) {
      if (n && aralik) await new Promise((r) => setTimeout(r, aralik));
      cagri = 0;
      const t0 = Date.now();
      try {
        const r = await runTask(env, "equiv_check", { prompt_tr: m.prompt_tr, expected: m.expected, answer: m.answer });
        sonuclar.push({ id: m.id, ok: !!(r.output as { ok?: unknown })?.ok, ms: Date.now() - t0, model: r.model, cagri });
      } catch (e) {
        if (!(e instanceof HttpError)) throw e;
        sonuclar.push({ id: m.id, ok: null, ms: Date.now() - t0, cagri, hata: e.code });
      }
    }
  } finally {
    globalThis.fetch = asil;
  }
  return json({ saglayici, sonuclar }, 200, cors);
}
