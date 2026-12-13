/**
 * "Bu adımda hata var" bildirimi (K-13 md. 5): öğrenci adım menüsünden tek dokunuşla bir adımı işaretler (isteğe bağlı kısa not).
 * Kayıt yalnız cihazda (`meta`, `kitap-hata:<adım>`), ilerleme yedeğine girer (`YEDEK_ONEKLER`), Ben'de sayısı görünür.
 * Saf işlevler: anahtar, kayıt kurma, sayma. Kişisel bilgi yok (adım kimliği, not, tarih).
 */
export const HATA_ONEK = "kitap-hata:";
export const NOT_EN_COK = 200;
export interface HataKaydi { adim: string; not: string; tarih: string; /** K-43: adımın seviyesi (seviyeli kayıtta) */ seviye?: Sv }
/** Eski (seviyesiz) anahtar: yalnız geçiş ve seviyesi bilinmeyen (sahte) paket için */
export const hataAnahtari = (adim: string) => `${HATA_ONEK}${adim}`;
export const hataAnahtariMi = (k: string) => k.startsWith(HATA_ONEK) && k.length > HATA_ONEK.length;

/* ---------- K-43: A1 ve A2'de aynı kimlikli adımlar var (ör. `kb-02-C-1d`); kayıt anahtarı seviyeyi taşır ---------- */
export type Sv = "A1" | "A2";
/** "A1", "a2" → "A1", "A2"; başka değer (sahte ünite, boş) → null */
export const svNormal = (s: string | null | undefined): Sv | null => (s && /^a[12]$/i.test(s) ? (s.toUpperCase() as Sv) : null);
/** seviyeli anahtar: `kitap-hata:A2:kb-02-C-1d` */
export const hataAnahtariSv = (sv: Sv, adim: string) => `${HATA_ONEK}${sv}:${adim}`;
const SEVIYELI = /^A[12]:/;
/** seviyesiz (K-43 öncesi) hata anahtarı mı */
export const eskiHataAnahtariMi = (k: string) => hataAnahtariMi(k) && !SEVIYELI.test(k.slice(HATA_ONEK.length));
/** hafıza oyununun en iyi hamle sayısı (cihazın yerel deposu) */
export const OYUN_ENIYI_ONEK = "kitap-oyun-eniyi:";
export const oyunEniyiAnahtari = (sv: Sv | null, tohum: string) => (sv ? `${OYUN_ENIYI_ONEK}${sv}:${tohum}` : `${OYUN_ENIYI_ONEK}${tohum}`);
export const eskiOyunAnahtariMi = (k: string) => k.startsWith(OYUN_ENIYI_ONEK) && k.length > OYUN_ENIYI_ONEK.length && !SEVIYELI.test(k.slice(OYUN_ENIYI_ONEK.length));
/** yönerge gün kaydına yazılan adım: seviyeli (`A1:kb-02-C-1d`); seviyesiz pakette kimliğin kendisi */
export const seviyeliAdim = (seviye: string | null | undefined, adim: string) => { const sv = svNormal(seviye); return sv ? `${sv}:${adim}` : adim; };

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
