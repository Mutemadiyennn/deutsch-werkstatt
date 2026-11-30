/**
 * PM-201 md. 4 (PR #352 P1-1 kökü): eski akış kodu üretim oturumunu `akis@<gün no>` diye yazıyordu; eski `oturumAni` "@"ten sonrasını
 * ms sayınca bu girdiler 1 Ocak 1970'e düşüyor, yanına gelen tek gerçek oturum (ör. Bahçe `garden@<ms>`) ile "≥ 3 sa ara" kuralı
 * yanlışlıkla sağlanıyor ve kart `durable` (kalıcı) işaretleniyordu. #352'den sonra yeni işaret doğru kuruluyor; eskiden kalan işaret
 * burada bir kez yeniden hesaplanır.
 *
 * Kural `srs.ts` ile aynı: aktif yolun doğru oturumlarından yalnız gerçek ms damgalılar (`oturumAni`), en az iki ve ilk–son arası
 * ≥ `DURABLE_GAP_MS`. Yetmeyen kartın `durable` işareti kalkar ve kart bankaya döner (`inBank: true`). Başka hiçbir alan (sayaçlar,
 * FSRS, oturum listesi, `u`) değişmez; puan, seri ve tamamlanan duraklar kart kaydında değildir, dokunulmaz. Saf; asla hata fırlatmaz.
 */
import type { LearnerItem } from "@dw/shared";
import { DURABLE_GAP_MS, oturumAni } from "./srs.ts";

/** göçün meta anahtarı ve sürümü (sürüm artarsa göç bir kez daha çalışır) */
export const KALICI_GOC_ANAHTARI = "goc:kalici";
export const KALICI_GOC_SURUM = 1;

/** Gerçek tarihli üretim kanıtı kalıcılığa yetiyor mu (`srs.review` ile aynı kural) */
export function kaliciKanitli(it: LearnerItem): boolean {
  const t = (Array.isArray(it.active?.sessions) ? it.active.sessions : []).filter((s): s is string => typeof s === "string")
    .map(oturumAni).filter((x): x is number => x !== null).sort((a, b) => a - b);
  return t.length >= 2 && t[t.length - 1]! - t[0]! >= DURABLE_GAP_MS;
}

/** Yanlış `durable` işaretli kartın düzeltilmiş kopyası; değişmeyen (ya da bozuk) kart için `null` */
export function kaliciDuzelt(it: unknown): LearnerItem | null {
  try {
    if (typeof it !== "object" || it === null) return null;
    const x = it as LearnerItem;
    if (x.durable !== true || kaliciKanitli(x)) return null;
    return { ...x, durable: false, inBank: true };
  } catch { return null; }
}
