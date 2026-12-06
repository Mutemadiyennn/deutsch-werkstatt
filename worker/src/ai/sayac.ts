/**
 * K-6a sağlayıcı sayacı (Gemini verimlilik kuralları 2, 3, 8). Hesap geneli, UTC günü başına TEK KV kaydı:
 *   s:ai:<gün> → { yazma, gorev: { <görev>: { istek, girdi, cikti, dusunme } } }
 * - `runTask` bir görev çağrısının bütün sağlayıcı isteklerini (yeniden deneme, onarım, dil sorusu dahil) toplar ve sonda
 *   `sayacYaz`'ı BİR kez çağırır: çağrı başına en çok bir yazma.
 * - Günde `yazma_tavani` yazmadan sonra değerler yalıtımın belleğinde birikir, `seyrek_her` çağrıda bir yazılır (ücretsiz KV: günde
 *   1.000 yazma; kullanıcı kotası da yazar). Yalıtım kapanırsa biriken kısım kaybolabilir: sayaç yaklaşıktır, üst sınır değildir.
 * - Okuma ya da yazma hatası isteği düşürmez (sayaç yutulur).
 */
import { PARTNER_GOREVLERI, YEDEK_ESIGI, type AiTaskName, type YzPay } from "@dw/shared";
import type { Env } from "../env.ts";
import { dayKey } from "../quota.ts";
import policy from "../../policy.json";

export const SAYAC = policy.sayac;
export interface Kullanim { istek: number; girdi: number; cikti: number; dusunme: number }
interface Kayit { yazma: number; gorev: Record<string, Kullanim> }

const kKey = (gun: string) => `s:ai:${gun}`;
export const istekSiniri = (env: Env) => Math.max(1, Number(env.AI_GUNLUK_ISTEK || SAYAC.gunluk_istek));
const bos = (): Kullanim => ({ istek: 0, girdi: 0, cikti: 0, dusunme: 0 });
const ekle = (a: Kullanim, b: Kullanim): Kullanim => ({ istek: a.istek + b.istek, girdi: a.girdi + b.girdi, cikti: a.cikti + b.cikti, dusunme: a.dusunme + b.dusunme });

/** Yalıtım belleği: henüz yazılmamış değerler (gün değişince sıfırlanır) */
let bellek: { gun: string; bekleyen: Record<string, Kullanim>; cagri: number } = { gun: "", bekleyen: {}, cagri: 0 };
export function sayacSifirlaTestIcin() { bellek = { gun: "", bekleyen: {}, cagri: 0 }; }

async function oku(env: Env, gun: string): Promise<Kayit> {
  const ham = await env.QUOTA.get(kKey(gun));
  const k = ham ? (JSON.parse(ham) as Kayit) : null;
  return k && typeof k === "object" && k.gorev ? k : { yazma: 0, gorev: {} };
}

/** Bir görev çağrısının toplam kullanımını kaydeder. Döner: KV'ye yazıldı mı */
export async function sayacYaz(env: Env, gorev: AiTaskName, k: Kullanim, gun = dayKey()): Promise<boolean> {
  if (bellek.gun !== gun) bellek = { gun, bekleyen: {}, cagri: 0 };
  bellek.bekleyen[gorev] = ekle(bellek.bekleyen[gorev] ?? bos(), k);
  bellek.cagri++;
  try {
    const kayit = await oku(env, gun);
    if (kayit.yazma >= SAYAC.yazma_tavani && bellek.cagri < SAYAC.seyrek_her) return false;
    for (const [g, v] of Object.entries(bellek.bekleyen)) kayit.gorev[g] = ekle(kayit.gorev[g] ?? bos(), v);
    kayit.yazma++;
    await env.QUOTA.put(kKey(gun), JSON.stringify(kayit), { expirationTtl: 3 * 86400 });
    bellek.bekleyen = {}; bellek.cagri = 0;
    return true;
  } catch {
    return false; // yazma hatası isteği düşürmez; değerler bellekte kalır, sonraki yazmada gider
  }
}

/** Bugünkü sağlayıcı payı: KV kaydı + yalıtımda bekleyen istekler */
export async function payDurumu(env: Env, gun = dayKey()): Promise<YzPay & { gorev: Record<string, Kullanim> }> {
  let kayit: Kayit = { yazma: 0, gorev: {} };
  try { kayit = await oku(env, gun); } catch { /* okunamazsa sıfır sayılır */ }
  const gorev = { ...kayit.gorev };
  if (bellek.gun === gun) for (const [g, v] of Object.entries(bellek.bekleyen)) gorev[g] = ekle(gorev[g] ?? bos(), v);
  const istek = Object.values(gorev).reduce((t, v) => t + v.istek, 0);
  const sinir = istekSiniri(env);
  return { gun, istek, sinir, kalan: Math.max(0, sinir - istek), gorev };
}

export const partnerMi = (gorev: string) => (PARTNER_GOREVLERI as readonly string[]).includes(gorev);
/** Partner görevi ve pay eşiği aşıldı: sağlayıcı çağrılmaz, hazır diyalog */
export const yedekGerekir = (gorev: string, p: YzPay) => partnerMi(gorev) && p.istek >= p.sinir * YEDEK_ESIGI;
