/**
 * Sahte ünitenin yükleyicisi (K-4, K-4b): yalnız `ornek` seviyesi. Gerçek paketler tek kapıdan, `services/kitap.ts`
 * (`kitapPaketi`) ile gelir; sayfa görüntüsünün yolu da orada (`adimSayfaYolu`). Sahte ünitede raf yoktur (kırpım
 * çizimle gösterilir, ses cihaz sesine düşer).
 */
import type { Paket } from "../../core/kitapTur.ts";
import { rafDosya } from "../../services/raf.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";
import { ORNEK_KILIK_A1, ORNEK_KILIK_A2 } from "./ornekKilik.ts";
import { ORNEK_OYUN, ORNEK_OYUN_A1 } from "./oyun/ornekOyun.ts";
import { ORNEK_YAZI } from "./ornekYazi.ts";
import { ORNEK_DIL } from "./ornekDil.ts";
import { ORNEK_SECIM } from "./ornekSecim.ts";
import { ORNEK_ESLE } from "./ornekEsle.ts";
import { ORNEK_K108 } from "./ornekK108.ts";
import { ORNEK_K114 } from "./ornekK114.ts";

export const ORNEK = "ornek";
export type Yukleme = { durum: "hazir"; paket: Paket; ornek: boolean } | { durum: "yok"; ileti: string };

/** Sahte ünite (seviye `ornek`); başka seviye bu kapıdan gelmez */
export async function paketYukle(seviye: string, unite: number): Promise<Yukleme> {
  // K-8a: 2 ve 3 kitap kılığının sahte üniteleri (A1 ve A2 teması); K-8b: 4 oyunların; K-98: 8 on seçenekli seçim; K-128: 9 uzun cevaplı eşleştirme; K-108: 10 oynatıcı kusurları 4; öbürü K-4'ün sahte ünitesi
  if (seviye === ORNEK) return { durum: "hazir", paket: unite === 2 ? ORNEK_KILIK_A1 : unite === 3 ? ORNEK_KILIK_A2 : unite === 4 ? ORNEK_OYUN : unite === 5 ? ORNEK_OYUN_A1 : unite === 6 ? ORNEK_YAZI : unite === 7 ? ORNEK_DIL : unite === 8 ? ORNEK_SECIM : unite === 9 ? ORNEK_ESLE : unite === 10 ? ORNEK_K108 : unite === 11 ? ORNEK_K114 : ORNEK_UNITE, ornek: true };
  return { durum: "yok", ileti: "Bu ünite bu kapıdan açılmaz." };
}
/** Raftaki dosyanın yerel adresi; sahte ünitede hiçbir zaman (null → çağıran yedeği gösterir) */
export async function rafAdresi(yol: string | null | undefined, ornek: boolean): Promise<string | null> {
  if (!yol || ornek) return null;
  return rafDosya(yol);
}
