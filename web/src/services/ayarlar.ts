/**
 * K-14c: kitap yolundaki Ayarlar ekranının saf kuralları ve iki yeni kalıcı ayar.
 *  - Günlük hedef 30/60/90/120 dk → profil (`focus.dailyGoalMin`, haftalık dakika da) → odak motoru → Bugün halkası.
 *  - Partnerin sesi (kadın/erkek): partner gövdesinin seslendirmesi bu cinsten Almanca cihaz sesiyle (sağlayıcı sesi yok: K-24).
 *  - Yedek tarihinin öğrenciye dönük cümlesi; indirilenlerin boyutu.
 * Saat dışarıdan verilir (testler sahte saatle). Depolama yoksa bellekte sürer.
 */
import type { Profile } from "@dw/shared";
import { almancaMi, sesAta, type Atama, type Cins, type Ses } from "../core/sesSec.ts";

export const HEDEF_SECENEK = [30, 60, 90, 120] as const;
/** K-74 md. 8: listede olmayan kayıtlı hedef (eski 100 dk gibi) en yakın seçeneğe taşınır; eşitlikte büyük olan */
export function enYakinHedef(dk: number): number {
  if (!Number.isFinite(dk)) return HEDEF_SECENEK[1];
  return HEDEF_SECENEK.reduce<number>((en, x) => (Math.abs(x - dk) < Math.abs(en - dk) || (Math.abs(x - dk) === Math.abs(en - dk) && x > en) ? x : en), HEDEF_SECENEK[0]);
}

/** Günlük hedefi yazar; haftalık plan da aynı dakikaya çekilir (Bugün halkası ve hafta özeti aynı sayıyı görür) */
export function hedefYaz(p: Profile, dk: number): Profile {
  const n = structuredClone(p);
  n.focus.dailyGoalMin = dk;
  n.focus.weekly.minPerDay = dk;
  return n;
}

/* ---------- Partnerin sesi ---------- */
export const PARTNER_SES_ANAHTAR = "dw:partner-ses";
export type PartnerSes = Cins;
export const PARTNER_SES_VARSAYILAN: PartnerSes = "kadin";
export const PARTNER_SES_AD: Record<PartnerSes, string> = { kadin: "Kadın sesi", erkek: "Erkek sesi" };
let bellek: PartnerSes | null = null;
export function partnerSesi(): PartnerSes {
  try { const v = globalThis.localStorage?.getItem(PARTNER_SES_ANAHTAR); if (v === "kadin" || v === "erkek") return v; } catch { /* bellekte */ }
  return bellek ?? PARTNER_SES_VARSAYILAN;
}
export function partnerSesiYaz(c: PartnerSes) {
  bellek = c;
  try { globalThis.localStorage?.setItem(PARTNER_SES_ANAHTAR, c); } catch { /* bellekte sürer */ }
}
/** Partner için ses ataması: seçilen cinsten Almanca ses (yoksa en iyi Almanca ses, perde cinse göre) */
export function partnerAtamasi(sesler: Ses[], c: PartnerSes = partnerSesi()): Atama {
  return sesAta({ id: "partner", cinsiyet: c, sira: 0 }, sesler.filter(almancaMi));
}

/* ---------- Yedek ---------- */
const GUN_MS = 86_400_000;
const gunBasi = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** "Son yedek bugün / dün / N gün önce"; yoksa "Henüz yedek almadın". 7 günden eskiyse ya da hiç yoksa `eski` */
export function yedekCumlesi(sonIso: string | undefined, simdi = Date.now()): { metin: string; eski: boolean } {
  const t = sonIso ? Date.parse(sonIso) : NaN;
  if (!Number.isFinite(t)) return { metin: "Henüz yedek almadın", eski: true };
  const gun = Math.max(0, Math.round((gunBasi(simdi) - gunBasi(t)) / GUN_MS));
  return { metin: gun === 0 ? "Son yedek bugün" : gun === 1 ? "Son yedek dün" : `Son yedek ${gun} gün önce`, eski: gun > 7 };
}

/** Bayt → "312 MB" (1 MB altı "1 MB'tan az") */
export function boyutYazi(bayt: number | undefined): string | null {
  if (bayt === undefined || !Number.isFinite(bayt) || bayt < 0) return null;
  const mb = bayt / 1_048_576;
  if (mb < 1) return "1 MB'tan az";
  return mb >= 1024 ? `${(mb / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} GB` : `${Math.round(mb)} MB`;
}
/** Bu cihazda uygulamanın kullandığı yer (indirilen dersler, ses ve görseller dahil); tarayıcı söylemezse undefined */
export async function kullanilanYer(): Promise<number | undefined> {
  try { return (await navigator.storage?.estimate?.())?.usage; } catch { return undefined; }
}

/* ---------- Yapay zekâ payı ---------- */
/** Pay satırının metni ve çubuğu: bilgi yoksa (bugün çağrı yok) pay dolu sayılır */
export function payGorunumu(yuzde: number | null, acik: boolean): { metin: string; yuzde: number; az: boolean } {
  if (!acik) return { metin: "Kapalı", yuzde: 0, az: true };
  if (yuzde === null) return { metin: "Bugün hepsi duruyor", yuzde: 100, az: false };
  return { metin: `%${yuzde} kaldı`, yuzde, az: yuzde < 20 };
}
