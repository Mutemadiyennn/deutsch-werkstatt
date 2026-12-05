/**
 * PM-208 Kod-1 kabul 4–6: equiv_check doğruluk ölçümü sunucunun içinde (dış ağa çıkamayan ortamlar için).
 *   POST /v1/ai/olcum  { maddeler: [{ id, prompt_tr, expected, answer }] (1–10), aralik_ms? (0–6000, varsayılan 4500) }
 *   → { saglayici, sonuclar: [{ id, ok | null, ms, model, cagri, hata? }] }
 * Yalnız izinli hesap (authenticate). Maddeler sırayla, aralıklı işlenir (ücretsiz katman dakikada ~15 istek).
 * Yanıtta yalnız karar (doğru/yanlış), süre, model adı ve çağrı sayısı vardır: model metni, istem ve anahtar dönmez.
 * Kullanıcı payından parça başına 1 birim düşülür (200 madde = 20 birim). `cagri`: o madde için sağlayıcıya giden
 * generateContent isteği (yeniden deneme / yedek model dahil) — günlük ücretsiz payın kaç değerlendirmeye yettiğini hesaplamak için.
 *
 * Kod-1c (telefondan tek düğme): POST /v1/ai/olcum { bas, adet (1–10), aralik_ms? } — maddeler sunucu paketindeki
 * 200 maddelik veriden (scripts/dogruluk-veri.json) alınır. `bas` 0 ise yeni ölçüm başlar; değilse kalınan yere eşit olmalı
 * (aynı madde iki kez sayılmaz). Parça sonucu KV'de tek anahtarda birikir (parça başına 1 yazım; 200. maddede özet aynı yazımda).
 * Parçanın bütün maddeleri cevapsız kalırsa (sağlayıcı yanıt vermedi) yer ilerlemez, hata döner.
 *   GET /v1/ai/olcum/son — kimliksiz: yalnız durum, kalınan yer, sağlayıcı adı, tarih ve özet sayıları.
 */
import type { ErrorCode } from "@dw/shared";
import { authenticate } from "../auth.ts";
import { HttpError, json } from "../http.ts";
import { takeAi } from "../quota.ts";
import { runTask } from "./tasks.ts";
import type { Env } from "../env.ts";
import veri from "../../scripts/dogruluk-veri.json";

export const OLCUM_PARCA = 10;
export const OLCUM_ANAHTAR = "olcum:son";

interface VeriMadde { id: string; prompt_tr: string; expected: string[]; answer: string; dogru: boolean; tur: string; zorunlu?: boolean }
const VERI = (veri as { maddeler: VeriMadde[] }).maddeler;
export const OLCUM_TOPLAM = VERI.length;
const TURLER = ["fiil_sonda", "artikel_hal", "sein_haben", "olumsuzluk"] as const;

/** KV'deki birikim: r[i] = 1 (yapay zekâ "doğru" dedi), 0 ("yanlış"), -1 (cevapsız); ms ve çağrı sayısı aynı sırada */
interface Birikim { saglayici: string; basladi: string; tarih?: string; sonraki: number; r: number[]; ms: number[]; c: number[]; ozet?: Ozet }
export interface Ozet {
  dogruya_yanlis_oran: number; yanlisa_dogru_oran: number;
  turler: Record<(typeof TURLER)[number], { yakalanan: number; toplam: number }>;
  p50_ms: number; p95_ms: number; zorunlu: boolean[]; ort_cagri: number; cevapsiz: number;
}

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

type Sonuc = { id: string; ok: boolean | null; ms: number; model?: string; cagri: number; hata?: string };

const tamsayi = (v: unknown, alt: number, ust: number) => typeof v === "number" && Number.isInteger(v) && v >= alt && v <= ust;
const aralikOku = (v: unknown) => { const a = Number(v ?? 4500); return Number.isFinite(a) ? Math.min(6000, Math.max(0, a)) : 4500; };

export async function olcumUc(req: Request, env: Env, cors: Record<string, string>): Promise<Response> {
  const u = await authenticate(req, env);
  if (Number(req.headers.get("Content-Length") || 0) > 32 * 1024) throw new HttpError("invalid_request", "too large");
  let body: unknown;
  try { body = await req.json(); } catch { throw new HttpError("invalid_request", "json"); }
  const b = body as { maddeler?: unknown; bas?: unknown; adet?: unknown; aralik_ms?: unknown } | null;
  if (b && b.maddeler === undefined && b.bas !== undefined) return parcaUc(env, u.uid, b, cors);
  const { liste, aralik } = maddeler(body);
  const saglayici = saglayiciAcik(env);
  await takeAi(env, u.uid);
  return json({ saglayici, sonuclar: await degerlendir(env, liste, aralik) }, 200, cors);
}

function saglayiciAcik(env: Env): string {
  const s = (env.AI_PROVIDER || "none").trim();
  if (!(s === "gemini" || (s === "workers-ai" && env.AI))) throw new HttpError("not_configured", "ai_disabled");
  return s;
}

async function birikimOku(env: Env): Promise<Birikim | null> {
  try { const v = await env.QUOTA.get(OLCUM_ANAHTAR); return v ? (JSON.parse(v) as Birikim) : null; } catch { return null; }
}

/** Kod-1c: { bas, adet } — sunucu kendi verisinden 10'arlı parça; kalınan yer KV'de */
async function parcaUc(env: Env, uid: string, b: { bas?: unknown; adet?: unknown; aralik_ms?: unknown }, cors: Record<string, string>): Promise<Response> {
  if (!tamsayi(b.bas, 0, OLCUM_TOPLAM - 1) || !tamsayi(b.adet, 1, OLCUM_PARCA)) throw new HttpError("invalid_request", "bas/adet");
  const bas = b.bas as number, adet = Math.min(b.adet as number, OLCUM_TOPLAM - bas);
  const saglayici = saglayiciAcik(env);
  const once = await birikimOku(env);
  // yeni ölçüm yalnız bas=0 ile; sürdürmede bas kalınan yere eşit olmalı (aynı madde iki kez sayılmaz)
  if (bas !== 0 && (!once || once.ozet || once.sonraki !== bas)) throw new HttpError("invalid_request", "konum");
  await takeAi(env, uid);
  const liste = VERI.slice(bas, bas + adet);
  const s = await degerlendir(env, liste, aralikOku(b.aralik_ms));
  if (s.every((x) => x.ok === null)) throw new HttpError((s[0]?.hata as ErrorCode | undefined) || "upstream_busy", "parca_cevapsiz");
  const bk: Birikim = bas === 0 || !once ? { saglayici, basladi: new Date().toISOString(), sonraki: 0, r: [], ms: [], c: [] } : once;
  s.forEach((x, k) => { const i = bas + k; bk.r[i] = x.ok === null ? -1 : x.ok ? 1 : 0; bk.ms[i] = x.ms; bk.c[i] = x.cagri; });
  bk.sonraki = bas + adet;
  bk.saglayici = saglayici;
  if (bk.sonraki >= OLCUM_TOPLAM) { bk.ozet = ozetle(bk); bk.tarih = new Date().toISOString(); }
  await env.QUOTA.put(OLCUM_ANAHTAR, JSON.stringify(bk));
  return json(disari(bk), 200, cors);
}

/** 200 maddenin birikiminden özet (betikteki hesapla aynı: cevapsız orana girmez) */
export function ozetle(bk: Pick<Birikim, "r" | "ms" | "c">): Ozet {
  const cevapli = VERI.map((m, i) => ({ m, r: bk.r[i] ?? -1, ms: bk.ms[i] ?? 0, c: bk.c[i] ?? 0 })).filter((x) => x.r >= 0);
  const dogrular = cevapli.filter((x) => x.m.dogru), yanlislar = cevapli.filter((x) => !x.m.dogru);
  const oran = (a: number, t: number) => (t ? Math.round((1000 * a) / t) / 10 : 0);
  const ms = cevapli.map((x) => x.ms).sort((a, b) => a - b);
  const yuzdelik = (p: number) => (ms.length ? ms[Math.min(ms.length - 1, Math.ceil((p / 100) * ms.length) - 1)]! : 0);
  const cagrili = VERI.map((_, i) => bk.c[i]).filter((c): c is number => typeof c === "number");
  return {
    dogruya_yanlis_oran: oran(dogrular.filter((x) => x.r === 0).length, dogrular.length),
    yanlisa_dogru_oran: oran(yanlislar.filter((x) => x.r === 1).length, yanlislar.length),
    turler: Object.fromEntries(TURLER.map((t) => { const g = yanlislar.filter((x) => x.m.tur === t); return [t, { yakalanan: g.filter((x) => x.r === 0).length, toplam: g.length }]; })) as Ozet["turler"],
    p50_ms: yuzdelik(50), p95_ms: yuzdelik(95),
    zorunlu: VERI.flatMap((m, i) => (m.zorunlu ? [bk.r[i] === 1] : [])),
    ort_cagri: cagrili.length ? Math.round((100 * cagrili.reduce((a, c) => a + c, 0)) / cagrili.length) / 100 : 0,
    cevapsiz: VERI.length - cevapli.length
  };
}

/** Dışarı yalnız bu alanlar çıkar: model metni, istem, anahtar, kullanıcı kimliği yok */
function disari(bk: Birikim | null) {
  if (!bk) return { durum: "yok", sonraki: 0, toplam: OLCUM_TOPLAM };
  return { durum: bk.ozet ? "bitti" : "suruyor", sonraki: bk.sonraki, toplam: OLCUM_TOPLAM, saglayici: bk.saglayici, tarih: bk.tarih ?? bk.basladi, ...(bk.ozet ? { ozet: bk.ozet } : {}) };
}

export async function olcumSonUc(env: Env, cors: Record<string, string>): Promise<Response> {
  return json(disari(await birikimOku(env)), 200, cors);
}

async function degerlendir(env: Env, liste: Madde[], aralik: number): Promise<Sonuc[]> {
  const sonuclar: Sonuc[] = [];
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
  return sonuclar;
}
