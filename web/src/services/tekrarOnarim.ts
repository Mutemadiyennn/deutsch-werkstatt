/**
 * D-1 P0-1 onarımının tek seferlik uygulanması (çekirdek: `core/tekrarOnarim.ts`). Açılışta bir kez, açılışı engellemeden.
 *  - İşaret (`ONARIM_ANAHTARI`) varsa hiçbir şey yapmaz; yoksa akış kayıtlarını (`akis:<gün>`) okur, etkilenen kartların tanıma
 *    vadesini "şimdi"ye çeker ve işareti yazar. Okuma, yazma ve işaret tek IndexedDB işleminde: iki sekme aynı anda açsa da bir kez.
 *  - Akış kaydı yoksa, bozuksa ya da eski biçimliyse yalnız işaret yazılır. Hata fırlatmaz (hata olursa işaret yazılmaz,
 *    sonraki açılışta yeniden denenir; vadeyi "şimdi"ye çekmek yinelense de zararsızdır).
 *  - Bulut eşitlemesi yok: kart ve meta kayıtları yalnız bu cihazdaki IndexedDB'de (Firebase yalnız giriş; Worker'da kart uç noktası
 *    yok; `exportAll` yalnız indirilebilir yedek). Onarım geri yazılmaz; her cihaz kendi akış kayıtlarını kendisi onarır.
 */
import { db } from "../data/db.ts";
import { ONARIM_ANAHTARI, etkilenenKartlar, vadeyiCek } from "../core/tekrarOnarim.ts";
import type { LearnerItem } from "@dw/shared";

export interface OnarimSonucu { uygulandi: boolean; kart: number; sahte: number }

export async function tekrarOnarimiUygula(simdi = new Date()): Promise<OnarimSonucu> {
  try {
    return await db.transaction("rw", db.meta, db.items, async () => {
      if (await db.meta.get(ONARIM_ANAHTARI)) return { uygulandi: false, kart: 0, sahte: 0 };
      const kayitlar = (await db.meta.where("key").startsWith("akis:").toArray()).filter((m) => /^akis:\d+$/.test(m.key)).map((m) => m.value);
      const etkilenen = etkilenenKartlar(kayitlar);
      const degisen: LearnerItem[] = [];
      for (const kart of etkilenen.keys()) { const yeni = vadeyiCek(await db.items.get(kart), simdi); if (yeni) degisen.push(yeni); }
      if (degisen.length) await db.items.bulkPut(degisen);
      const sahte = [...etkilenen.values()].reduce((a, b) => a + b, 0);
      await db.meta.put({ key: ONARIM_ANAHTARI, value: { at: simdi.toISOString(), kart: degisen.length, etkilenen: etkilenen.size, sahte } });
      return { uygulandi: true, kart: degisen.length, sahte };
    });
  } catch {
    return { uygulandi: false, kart: 0, sahte: 0 };
  }
}
