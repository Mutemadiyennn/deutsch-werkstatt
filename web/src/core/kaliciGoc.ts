/**
 * #352 inceleme takip notu (7267606202; P1-1 kökü), PM-201 PR'ında: eski akış kodu üretim oturumunu `akis@<gün no>` diye yazıyordu; eski `oturumAni` "@"ten sonrasını
 * ms sayınca bu girdiler 1 Ocak 1970'e düşüyor, yanına gelen tek gerçek oturum (ör. Bahçe `garden@<ms>`) ile "≥ 3 sa ara" kuralı
 * yanlışlıkla sağlanıyor ve kart `durable` (kalıcı) işaretleniyordu. #352'den sonra yeni işaret doğru kuruluyor; eskiden kalan işaret
 * burada bir kez yeniden hesaplanır.
 *
 * Kural `srs.ts`'teki `kaliciKanitli` (tek yer): aktif yolun doğru oturumlarından yalnız gerçek ms damgalılar (`oturumAni`), en az iki ve ilk–son arası
 * ≥ `DURABLE_GAP_MS`. Yetmeyen kartın `durable` işareti kalkar; yanlışı olan (`gaps`) ya da zaten bankadaki kart bankada kalır/döner. Başka hiçbir alan (sayaçlar,
 * FSRS, oturum listesi, `u`) değişmez; puan, seri ve tamamlanan duraklar kart kaydında değildir, dokunulmaz. Saf; asla hata fırlatmaz.
 */
import type { LearnerItem } from "@dw/shared";
import { kaliciKanitli } from "./srs.ts";

/** göçün meta anahtarı ve sürümü (sürüm artarsa göç bir kez daha çalışır) */
export const KALICI_GOC_ANAHTARI = "goc:kalici";
export const KALICI_GOC_SURUM = 1;

/** Gerçek tarihli üretim kanıtı kalıcılığa yetiyor mu (kural `srs.ts`'te tek yerde: `kaliciKanitli`) */
export const kaliciKanitliKart = (it: LearnerItem): boolean => kaliciKanitli(it.active?.sessions);

/** Yanlış `durable` işaretli kartın düzeltilmiş kopyası; değişmeyen (ya da bozuk) kart için `null` */
export function kaliciDuzelt(it: unknown): LearnerItem | null {
  try {
    if (typeof it !== "object" || it === null) return null;
    const x = it as LearnerItem;
    if (x.durable !== true || kaliciKanitliKart(x)) return null;
    // #353 P2-1: bankaya yalnız yanlışı olan kart döner (`srs.review` inBank'ı yalnız yanlışta açar); hiç yanlışı olmayan kart bankaya girmez
    return { ...x, durable: false, inBank: x.inBank === true || (Array.isArray(x.gaps) && x.gaps.length > 0) };
  } catch { return null; }
}
