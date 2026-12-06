/**
 * Küçük yerel paket yükleyici (K-4): K-3'ün `services/kitap.ts`'i birleşene kadar. `ornek` seviyesi sahte üniteyi verir;
 * öteki seviyeler gizli raftaki `<seviye>/uNN/paket.json`'u parolayla çeker (`rafDosya`) ve şemayla doğrular.
 * Sayfa görüntüsü ve medya da raftan; sahte ünitede yoktur (kırpım çizimle gösterilir, ses cihaz sesine düşer).
 */
import { Paket, type Adim } from "../../core/kitapTur.ts";
import { rafDosya } from "../../services/raf.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";

export const ORNEK = "ornek";
export type Yukleme = { durum: "hazir"; paket: Paket; ornek: boolean } | { durum: "yok"; ileti: string };

const iki = (n: number) => String(n).padStart(2, "0");
export const paketYolu = (seviye: string, unite: number) => `${seviye.toLowerCase()}/u${iki(unite)}/paket.json`;

export async function paketYukle(seviye: string, unite: number): Promise<Yukleme> {
  if (seviye === ORNEK) return { durum: "hazir", paket: ORNEK_UNITE, ornek: true };
  const adres = await rafDosya(paketYolu(seviye, unite));
  if (!adres) return { durum: "yok", ileti: "Bu ünitenin paketi bu cihazda yok. Ayarlar'da raf bağlantını kontrol et." };
  try {
    const p = Paket.safeParse(await (await fetch(adres)).json());
    return p.success ? { durum: "hazir", paket: p.data, ornek: false } : { durum: "yok", ileti: "Ünite paketi bozuk; yeniden indirilmesi gerekiyor." };
  } catch { return { durum: "yok", ileti: "Ünite paketi okunamadı." }; }
}

/** Sayfa görüntüsünün raftaki yolu (A2: `a2/sayfa/kb/008.webp`); A1 kitabının sayfa adları ayrı (PDF sırası), burada yok */
export function sayfaYolu(seviye: string, a: Pick<Adim, "kaynak" | "sayfa">): string | null {
  if (seviye !== "A2" || a.kaynak === "ek" || !a.sayfa) return null;
  return `a2/sayfa/${a.kaynak}/${String(a.sayfa).padStart(3, "0")}.webp`;
}
/** Raftaki dosyanın yerel adresi; sahte ünitede hiçbir zaman (null → çağıran yedeği gösterir) */
export async function rafAdresi(yol: string | null | undefined, ornek: boolean): Promise<string | null> {
  if (!yol || ornek) return null;
  return rafDosya(yol);
}
