/**
 * Worker istemcisi. Her istekte Firebase ID token gönderilir; anahtar ve prompt istemcide YOK.
 * Sunucu adresi derleme ayarıdır (VITE_API_BASE). Tanımlı değilse yapay zekâ özellikleri "sunucu bağlı değil" der
 * ve uygulama yapay zekâsız akışla devam eder.
 */
import { payBildir, yedekBildir } from "./yzPay.ts";
import { ApiError as ApiErrorSchema, ERROR_TR, type AiInput, type AiOutput, type AiTaskName, type ErrorCode, type HealthResponse, type PhotoResult, type UsageResponse } from "@dw/shared";
import type { CanliPay, CanliRolKarti, CanliYanit } from "@dw/shared";

export class ApiError extends Error {
  /** K-83: `ayrinti` yalnız canlı anahtar ucundan gelir (sağlayıcının nedeni); öğrenciye değil, deneme ekranının ham hatasına */
  constructor(public code: ErrorCode, public message_tr: string, public retryable: boolean, public ayrinti?: string) { super(code); }
}
/** K-6b: sunucu partner görevini çağırmadı (`yedek: true`); istemci hazır konuşmaya geçer. Devre kesiciyi tetiklemez. */
export class YedekHatasi extends ApiError {
  readonly yedek = true;
  constructor() { super("quota_upstream", "Bugünkü pay doldu; hazır konuşmayla devam ediyoruz.", false); }
}
const err = (code: ErrorCode) => new ApiError(code, ERROR_TR[code].message_tr, ERROR_TR[code].retryable);

export interface ApiDeps { base: string; token: (force?: boolean) => Promise<string | null>; fetch?: typeof fetch }

export function createApi(d: ApiDeps) {
  const f = d.fetch || ((...a: Parameters<typeof fetch>) => fetch(...a));
  async function call<T>(path: string, init: RequestInit & { auth?: boolean; timeoutMs?: number } = {}): Promise<T> {
    if (!d.base) throw err("not_configured");
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), init.timeoutMs ?? 20_000);
    try {
      const go = async (force: boolean) => {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (init.auth !== false) {
          const tok = await d.token(force);
          if (!tok) throw err("unauthenticated");
          headers.Authorization = `Bearer ${tok}`;
        }
        return f(d.base.replace(/\/$/, "") + path, { ...init, headers, signal: ac.signal });
      };
      let r = await go(false);
      if (r.status === 401 && init.auth !== false) r = await go(true); // süresi dolmuş token: bir kez yenile
      const body = await r.json().catch(() => null);
      if (!r.ok) {
        const p = ApiErrorSchema.safeParse(body);
        // metin istemcinin öğrenci dilindeki karşılığından (sunucunun eski sürümü teknik metin gönderebilir; PM finali #218)
        if (p.success) throw new ApiError(p.data.error.code, ERROR_TR[p.data.error.code]?.message_tr ?? p.data.error.message_tr, p.data.error.retryable, p.data.error.ayrinti);
        throw err(r.status === 503 ? "upstream_busy" : r.status === 429 ? "quota_upstream" : r.status === 502 ? "bad_output" : r.status === 504 ? "timeout" : "internal");
      }
      // 200 ama gövde JSON değil (yarım kalan ya da bozuk yanıt): öğrenciye bozuk çıktı gösterilmez (PM-087 A.4)
      if (body === null || typeof body !== "object") throw err("bad_output");
      return body as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if ((e as Error).name === "AbortError") throw err("timeout");
      throw new ApiError("upstream_busy", "Bağlantı kurulamadı. İnternetini kontrol et.", true);
    } finally {
      clearTimeout(t);
    }
  }
  return {
    configured: !!d.base,
    health: () => call<HealthResponse>("/v1/health", { auth: false, timeoutMs: 8000 }),
    usage: () => call<UsageResponse>("/v1/usage"),
    /** K-25a: rol kartı → kısa ömürlü canlı ses anahtarı (ya da pay doldu); süre bildirimi konuşma bitince */
    canli: (kart: CanliRolKarti) => call<CanliYanit>("/v1/ai/canli", { method: "POST", body: JSON.stringify({ kart }), timeoutMs: 10_000 }),
    canliBitti: (sure_sn: number) => call<{ pay: CanliPay }>("/v1/ai/canli/bitti", { method: "POST", body: JSON.stringify({ sure_sn }), timeoutMs: 8000 }),
    photos: async (q: string) => (await call<{ photos: PhotoResult[] }>(`/v1/photos?q=${encodeURIComponent(q)}&n=6`, { timeoutMs: 9000 })).photos,
    ai: async <T extends AiTaskName>(task: T, vars: AiInput<T>, timeoutMs = 15_000) => {
      const r = await call<{ output: AiOutput<T>; pay?: unknown; yedek?: boolean }>("/v1/ai/run", { method: "POST", body: JSON.stringify({ task, vars }), timeoutMs });
      // K-6b md. 3: kalan pay her yanıtla güncellenir; partner görevi hazır diyaloğa düştüyse (yedek) çıktı yoktur
      payBildir(r.pay);
      if (r.yedek === true) { yedekBildir((r.pay as { gun?: string } | undefined)?.gun); throw new YedekHatasi(); }
      return r.output;
    }
  };
}
export type Api = ReturnType<typeof createApi>;
