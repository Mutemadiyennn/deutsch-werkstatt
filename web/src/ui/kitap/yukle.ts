/**
 * Sahte ünitenin yükleyicisi (K-4, K-4b): yalnız `ornek` seviyesi. Gerçek paketler tek kapıdan, `services/kitap.ts`
 * (`kitapPaketi`) ile gelir; sayfa görüntüsünün yolu da orada (`adimSayfaYolu`). Sahte ünitede raf yoktur (kırpım
 * çizimle gösterilir, ses cihaz sesine düşer).
 */
import type { Paket } from "../../core/kitapTur.ts";
import { rafDosya } from "../../services/raf.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";

export const ORNEK = "ornek";
export type Yukleme = { durum: "hazir"; paket: Paket; ornek: boolean } | { durum: "yok"; ileti: string };

/** Sahte ünite (seviye `ornek`); başka seviye bu kapıdan gelmez */
export async function paketYukle(seviye: string, _unite: number): Promise<Yukleme> {
  if (seviye === ORNEK) return { durum: "hazir", paket: ORNEK_UNITE, ornek: true };
  return { durum: "yok", ileti: "Bu ünite bu kapıdan açılmaz." };
}
/** Raftaki dosyanın yerel adresi; sahte ünitede hiçbir zaman (null → çağıran yedeği gösterir) */
export async function rafAdresi(yol: string | null | undefined, ornek: boolean): Promise<string | null> {
  if (!yol || ornek) return null;
  return rafDosya(yol);
}
