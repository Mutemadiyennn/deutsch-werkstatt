/**
 * Kitap oynatıcısının yan etkileri tek kapıda: cevabın efekti ve titreşimi, puan uçuşu, üst üste sayacı; kaldığı yerin
 * `meta`ya yazılıp okunması. Ekran bunları doğrudan çağırmaz (testler aynı kapıyı sınar).
 */
import { efekt, ustUsteSay, xpUcur } from "../../services/efekt.ts";
import { haptic } from "../../services/haptics.ts";
import { getMeta, setMeta } from "../../data/db.ts";
import { hukumPuani, konumGecerli, type Hukum, type Konum } from "../../core/kitapOyna.ts";

/**
 * Cevabın bildirimi: doğru → "dogru" efekti, başarı titreşimi, puan uçuşu; yanlış → "yanlis" efekti, hata titreşimi.
 * Puansız (açık uçlu) sonuç yalnız seçim titreşimi verir. Dönen değer: üst üste doğru sayısı.
 */
export function sonucBildir(h: Pick<Hukum, "dogru">): number {
  if (h.dogru === true) { efekt("dogru"); haptic("success"); xpUcur(hukumPuani({ dogru: true })); return ustUsteSay(true); }
  if (h.dogru === false) { efekt("yanlis"); haptic("error"); return ustUsteSay(false); }
  haptic("selection");
  return 0;
}

export async function konumOku(anahtar: string): Promise<Konum | undefined> {
  try { const k = await getMeta<unknown>(anahtar); return konumGecerli(k) ? k : undefined; } catch { return undefined; }
}
export async function konumYaz(anahtar: string, k: Konum): Promise<void> {
  try { await setMeta(anahtar, structuredClone(k)); } catch { /* depolama yoksa ilerleme yalnız bu oturumda */ }
}
