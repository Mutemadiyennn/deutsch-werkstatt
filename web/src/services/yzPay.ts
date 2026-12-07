/**
 * K-6b md. 3: sunucunun döndürdüğü günlük yapay zekâ payı (hesap geneli) ve "hazır konuşma" kararı.
 *  - Her `/v1/ai/run` yanıtındaki `pay` burada saklanır (bu cihazda; gün değişince eski kayıt geçersiz sayılır).
 *  - Partner görevinde sunucu `yedek: true` döndürdüyse ya da kalan pay %20'nin altındaysa partner adımı hazır konuşmayla oynar
 *    (yapay zekâ çağrısı 0). Pay ertesi gün (sunucunun `gun`ü ile bugün ayrışınca) kendiliğinden yapay zekâya döner.
 * Saat dışarıdan verilebilir (testler sahte saatle). Depolama yoksa ya da hata verirse bellekte sürer.
 */
import type { YzPay } from "@dw/shared";

const ANAHTAR = "dw:yzpay";
/** Kalan pay bu oranın altına inince hazır konuşma (sunucunun eşiği istek ≥ %80 ile aynı yer) */
export const HAZIR_ESIGI = 0.2;
type Kayit = { pay?: YzPay; yedekGun?: string };

function oku(): Kayit {
  try { const h = globalThis.localStorage?.getItem(ANAHTAR); return h ? (JSON.parse(h) as Kayit) : {}; } catch { return {}; }
}
let kayit: Kayit = oku();
const abone = new Set<() => void>();
function yaz(k: Kayit) {
  kayit = k;
  try { globalThis.localStorage?.setItem(ANAHTAR, JSON.stringify(k)); } catch { /* bellekte sürer */ }
  abone.forEach((f) => f());
}
export const payDegisti = (f: () => void) => { abone.add(f); return () => { abone.delete(f); }; };

/** Sunucunun gün biçimi (UTC, YYYY-MM-DD) */
export const bugun = (simdi = Date.now()) => new Date(simdi).toISOString().slice(0, 10);

const gecerli = (p: unknown): p is YzPay => !!p && typeof p === "object" && typeof (p as YzPay).gun === "string"
  && Number.isFinite((p as YzPay).sinir) && (p as YzPay).sinir > 0 && Number.isFinite((p as YzPay).kalan);

/** Yanıttaki pay (bozuksa yok sayılır) */
export function payBildir(p: unknown) { if (gecerli(p)) yaz({ ...kayit, pay: { gun: p.gun, istek: p.istek, sinir: p.sinir, kalan: p.kalan } }); }
/** Sunucu partner görevini hazır diyaloğa düşürdü (`yedek: true`) */
export function yedekBildir(gun?: string, simdi = Date.now()) { yaz({ ...kayit, yedekGun: gun || bugun(simdi) }); }

/** Bugünkü kalan pay yüzdesi (0–100); bilgi yoksa ya da eski güne aitse null */
export function kalanYuzde(simdi = Date.now()): number | null {
  const p = kayit.pay;
  if (!p || p.gun !== bugun(simdi)) return null;
  return Math.max(0, Math.min(100, Math.round((p.kalan / p.sinir) * 100)));
}
/** Partner adımı bugün hazır konuşmayla mı oynar */
export function hazirKonusmaMi(simdi = Date.now()): boolean {
  if (kayit.yedekGun === bugun(simdi)) return true;
  const p = kayit.pay;
  return !!p && p.gun === bugun(simdi) && p.kalan / p.sinir < HAZIR_ESIGI;
}
export function paySifirlaTestIcin() { yaz({}); }
