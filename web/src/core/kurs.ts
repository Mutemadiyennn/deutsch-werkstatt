/**
 * Kurs kipi (K-02; PM-144 md. 2 "kurs günü kuralı", PM-145 md. 2, PM-139 md. 2 "iki hat"). Saf kurallar; kayıt `services/kurs.ts`,
 * ekranlar `screens/Kursum.tsx` (Ben → Kursum) ve Bugün.
 *  - Ben → Kursum'da "kurstaki ünite" ve "kurs günlerim" (haftanın günleri) seçilir. Kurum ya da kitap adı tutulmaz.
 *  - Seçilen ünitenin günleri A1 sırasından (gün kilidi, seviye tespiti beklemesi) bağımsız açıktır; ünitenin içinde günler sırayla önerilir.
 *  - Kurs gününde Bugün o ünitenin sıradaki gününü, öbür günlerde temel hattı (A1 yolu) verir; öbür hat bir dokunuş uzakta.
 */
import type { ContentIndex } from "@dw/shared";

export type KursUnite = ContentIndex["kurs"][number];
/** `gunler`: ISO hafta günü (1 = pazartesi … 7 = pazar) */
export interface KursAyar { unite: number | null; gunler: number[] }
export type Hat = "kurs" | "temel";

export const BOS_AYAR: KursAyar = { unite: null, gunler: [] };
export const HAFTA_GUNLERI_TR = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"] as const;
export const HAFTA_GUNLERI_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"] as const;

/** Bozuk ya da eski kayıt boş ayara döner; günler 1–7, tekrarsız, sıralı */
export function ayarOku(x: unknown): KursAyar {
  const o = (x ?? {}) as { unite?: unknown; gunler?: unknown };
  const unite = Number.isInteger(o.unite) && (o.unite as number) >= 1 ? (o.unite as number) : null;
  const gunler = Array.isArray(o.gunler) ? [...new Set(o.gunler.filter((g): g is number => Number.isInteger(g) && g >= 1 && g <= 7))].sort((a, b) => a - b) : [];
  return { unite, gunler };
}
/** Yerel takvimde ISO hafta günü */
export const isoGun = (t: Date) => ((t.getDay() + 6) % 7) + 1;
/** Seçilen ünite pakette varsa onun kaydı (paketten kalkan ünite seçili sayılmaz) */
export const seciliUnite = (a: KursAyar, kurs: readonly KursUnite[]): KursUnite | null => (a.unite === null ? null : kurs.find((u) => u.unite === a.unite) ?? null);
export const uniteGunleri = (u: KursUnite) => Array.from({ length: u.son - u.ilk + 1 }, (_, i) => u.ilk + i);
/**
 * PM-211 Kod-2b: tek günlük bağımsız ünite (izlencede ilk gün = son gün, ör. deneme günü) hafta sayılmaz. Günü haftalık yola ve
 * hafta listesine girmez (yoksa tek başına bir "hafta" açar ve kısa yolla geçilen paketin sonunu tıkar); Ben → Kursum'dan açılır.
 */
export const tekGunlukGunler = (kurs: readonly Pick<KursUnite, "ilk" | "son">[] = []) => new Set(kurs.filter((u) => u.ilk === u.son).map((u) => u.ilk));
export const haftaYoluGunleri = (days: readonly number[], kurs: readonly Pick<KursUnite, "ilk" | "son">[] = []): number[] => {
  const t = tekGunlukGunler(kurs);
  return days.filter((d) => !t.has(d));
};
/** Gün, seçili ünitenin günü mü (gün kapısı bu günleri A1 sırasına bakmadan açar) */
export function kursGunuAcik(day: number, a: KursAyar, kurs: readonly KursUnite[]): boolean {
  const u = seciliUnite(a, kurs);
  return !!u && day >= u.ilk && day <= u.son;
}
export const kursGunuMu = (a: KursAyar, t: Date) => a.gunler.includes(isoGun(t));
/**
 * Bugün hangi hat: öğrencinin bugün için elle seçtiği hat önce gelir; yoksa kurs gününde kurs, öbür günlerde temel.
 * Ünite seçili değilse (ya da pakette yoksa) ya da ünitenin bütün günleri bittiyse her zaman temel: Bugün'de BAŞLA'sız,
 * bitmiş bir gün gösterilmez (inceleme #298 P1-1).
 */
export function bugunHat(a: KursAyar, kurs: readonly KursUnite[], t: Date, secim?: Hat | null, uniteBitti = false): Hat {
  if (!seciliUnite(a, kurs) || uniteBitti) return "temel";
  if (secim === "kurs" || secim === "temel") return secim;
  return kursGunuMu(a, t) ? "kurs" : "temel";
}
/** "Pazartesi ve Çarşamba" / "Pzt, Çar, Cum" */
export function gunlerMetni(gunler: readonly number[], kisa = false): string {
  const ad = gunler.map((g) => (kisa ? HAFTA_GUNLERI_KISA : HAFTA_GUNLERI_TR)[g - 1]!);
  if (kisa || ad.length < 2) return ad.join(", ");
  return `${ad.slice(0, -1).join(", ")} ve ${ad[ad.length - 1]}`;
}
/** Ünitenin kısa adı: "Ünite 2 · Çalışmak ve öğrenmek" */
export const uniteAdi = (u: KursUnite) => `Ünite ${u.unite} · ${u.konu_tr}`;
