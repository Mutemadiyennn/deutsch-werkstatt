/**
 * Kaldığı yerden devam kayıtlarının doğrulaması (inceleme #341, PM kararı: bozuk ya da içerikle uyuşmayan kayıt sessizce silinir,
 * durak baştan başlar, kısa bildirim; hata ekranında kalma ya da boş ekran yok). Saf işlevler; ekranlar kullanır.
 */
export type OkumaAsama = { a: "metin" } | { a: "soru"; i: number } | { a: "yaz" } | { a: "ornek" } | { a: "kontrol" } | { a: "bitti" };
/** Okuma devam kaydı: adım, doğru cevaplanan soruların kimlikleri (aynı soru bir kez sayılır, son cevap geçerli), yazılan metin */
export interface OkumaKonum { as: OkumaAsama; dogruIds: string[]; yazi: string }
/** İçeriğe göre geçerli kayıt ya da null (bozuk, eski biçim, soru sayısını aşan konum, yazma bölümü kalkmış) */
export function okumaKonumGecerli(k: unknown, icerik: { soruIdleri: readonly string[]; yazmaVar: boolean }): OkumaKonum | null {
  if (!k || typeof k !== "object") return null;
  const x = k as Partial<OkumaKonum>;
  const as = x.as as OkumaAsama | undefined;
  if (!as || typeof as !== "object" || typeof (as as { a?: unknown }).a !== "string") return null;
  if (!Array.isArray(x.dogruIds) || !x.dogruIds.every((d) => typeof d === "string") || typeof x.yazi !== "string") return null;
  switch (as.a) {
    case "metin": break;
    case "soru": if (!Number.isInteger(as.i) || as.i < 0 || as.i >= icerik.soruIdleri.length) return null; break;
    case "yaz": case "ornek": case "kontrol": if (!icerik.yazmaVar) return null; break;
    default: return null;   // "bitti" ve bilinmeyen: kayıt kullanılmaz
  }
  return { as, dogruIds: x.dogruIds.filter((d) => icerik.soruIdleri.includes(d)), yazi: x.yazi };
}
/** Soru cevabını sayıma işler: doğruysa eklenir, yanlışsa çıkarılır (son cevap geçerli; tekrar cevap iki kez saymaz) */
export const dogruIsle = (ids: readonly string[], id: string, dogru: boolean): string[] => (dogru ? [...new Set([...ids, id])] : ids.filter((x) => x !== id));
