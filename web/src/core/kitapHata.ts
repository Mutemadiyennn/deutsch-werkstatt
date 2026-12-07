/**
 * "Bu adımda hata var" bildirimi (K-13 md. 5): öğrenci adım menüsünden tek dokunuşla bir adımı işaretler (isteğe bağlı kısa not).
 * Kayıt yalnız cihazda (`meta`, `kitap-hata:<adım>`), ilerleme yedeğine girer (`YEDEK_ONEKLER`), Ben'de sayısı görünür.
 * Saf işlevler: anahtar, kayıt kurma, sayma. Kişisel bilgi yok (adım kimliği, not, tarih).
 */
export const HATA_ONEK = "kitap-hata:";
export const NOT_EN_COK = 200;
export interface HataKaydi { adim: string; not: string; tarih: string }
export const hataAnahtari = (adim: string) => `${HATA_ONEK}${adim}`;
export const hataAnahtariMi = (k: string) => k.startsWith(HATA_ONEK) && k.length > HATA_ONEK.length;

/** not kırpılır (boşluklar sadeleşir, en çok 200 harf); aynı adım yeniden işaretlenirse kayıt güncellenir (tek kayıt) */
export function hataKaydiKur(adim: string, not: string | null | undefined, simdi: Date): HataKaydi {
  const temiz = (not ?? "").replace(/\s+/g, " ").trim();
  return { adim, not: [...temiz].slice(0, NOT_EN_COK).join(""), tarih: simdi.toISOString() };
}
/** yedekten ya da depodan gelen değer geçerli bir kayıt mı */
export function hataKaydiMi(v: unknown): v is HataKaydi {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return typeof o.adim === "string" && o.adim.length > 0 && typeof o.not === "string" && typeof o.tarih === "string";
}
export const hataSayisi = (anahtarlar: readonly string[]) => new Set(anahtarlar.filter(hataAnahtariMi)).size;
