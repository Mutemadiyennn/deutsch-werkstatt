/**
 * #352 inceleme takip notu (7267606202), PM-201 PR'ında: yanlış `durable` işaretlerinin tek seferlik, sürümlü göçü (çekirdek
 * `core/kaliciGoc.ts`). Açılışta, profil ekrana verilmeden önce beklenir (#353 P2-4: ekranlar kartı göçten sonra okur; yarış yok).
 *  - Meta işaretindeki sürüm `KALICI_GOC_SURUM`dan küçük değilse hiçbir şey yapmaz; yoksa bütün kartları yeniden hesaplar, değişenleri
 *    yazar ve işareti yazar. Okuma, yazma ve işaret tek IndexedDB işleminde (iki sekme aynı anda açsa da bir kez).
 *  - Hata fırlatmaz (hata olursa işaret yazılmaz, sonraki açılışta yeniden denenir; göç tekrarında sonuç aynıdır).
 */
import { db } from "../data/db.ts";
import { KALICI_GOC_ANAHTARI, KALICI_GOC_SURUM, kaliciDuzelt } from "../core/kaliciGoc.ts";
import type { LearnerItem } from "@dw/shared";

export interface KaliciGocSonucu { uygulandi: boolean; kart: number }

export async function kaliciGocUygula(simdi = new Date()): Promise<KaliciGocSonucu> {
  try {
    return await db.transaction("rw", db.meta, db.items, async () => {
      const m = (await db.meta.get(KALICI_GOC_ANAHTARI))?.value as { surum?: unknown } | undefined;
      if (m && typeof m.surum === "number" && m.surum >= KALICI_GOC_SURUM) return { uygulandi: false, kart: 0 };
      const degisen: LearnerItem[] = [];
      await db.items.each((it) => { const y = kaliciDuzelt(it); if (y) degisen.push(y); });
      if (degisen.length) await db.items.bulkPut(degisen);
      await db.meta.put({ key: KALICI_GOC_ANAHTARI, value: { surum: KALICI_GOC_SURUM, at: simdi.toISOString(), kart: degisen.length } });
      return { uygulandi: true, kart: degisen.length };
    });
  } catch {
    return { uygulandi: false, kart: 0 };
  }
}
