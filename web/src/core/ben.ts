/**
 * Ben (Hedef 3, PM-084 md. 5; hedef design/TARGET3 "Ben"): "Ne kazandım". Saf hesaplar; ekran `screens/Ben.tsx`.
 * Yapabildiklerim: içinde bulunulan haftanın günlerinin `can_do` cümleleri; her birinde üç nokta (OGRETIM_DONGUSU OD-8):
 *   1. anlıyorum (K1–K2): günün kartlarının en az `nokta_oran`'ı iki ayrı günde, doğruluğu ≥ `tanima_dogruluk` tanınmış (doğruluk
 *      kartın son `ben.pencere` değerlendirmesinden, PM-202);
 *   2. söyleyebiliyorum (K3): aynı oran iki ayrı günde ipucusuz doğru üretilmiş (aktif yolun doğru oturumları);
 *   3. kendiliğimden kullanıyorum (K4–K5): serbest üretim kanıtı (karakter sohbeti, sesli günlük) cihazda henüz
 *      tutulmuyor; kanıt olmadan nokta dolmaz (elle doldurma yok).
 * Bu hafta: yolun bu haftasının gerçek sayıları; hepsi sıfırsa tek dürüst cümle.
 */
import type { LearnerItem } from "@dw/shared";
import POLICY from "../policy.json" with { type: "json" };
import { oturumAni } from "./srs.ts";

export const HAFTA_GUN = 7;
export const haftaNo = (gun: number) => Math.max(1, Math.ceil(gun / HAFTA_GUN));
/** Kullanıcıya görünen hafta adı: her hafta "<n>. hafta" ("İlk Hafta" yok; PM-204 takibi D) */
export const haftaAdi = (hafta: number) => `${hafta}. hafta`;
/** Haftanın gün aralığı (1. hafta: 1–7) */
export const haftaGunleri = (hafta: number) => Array.from({ length: HAFTA_GUN }, (_, i) => (hafta - 1) * HAFTA_GUN + i + 1);

const yerelGun = (t?: string | number) => (t ? new Date(t).toLocaleDateString("sv-SE") : null);
/**
 * K3: ipucusuz doğru üretim en az iki ayrı yerel günde (inceleme #208 P1-1). Aktif yolun doğru oturumları
 * `sessions` içinde "<ad>@<ms>" biçiminde tutulur; yalnız `oturumAni`nın okuduğu gerçek damga sayılır (eski `akis@<gün>` sayılmaz, G-12); `durable` yalnız 3 sa ara istediği için kullanılmaz.
 */
export const soyledi = (it: LearnerItem | undefined) =>
  !!it && new Set(it.active.sessions.map(oturumAni).filter((t): t is number => t !== null).map((t) => yerelGun(t))).size >= 2;
/**
 * K1–K2: tanıma iki ayrı günde ve doğruluk ≥ `tanima_dogruluk` (OD-4: ≥ %90, en az 2 ayrı gün). İlk değerlendirme günü
 * (`firstAt.passive`) ile son değerlendirme günü farklı olmalı. Üretimde iki günde doğru olan kart tanınmış sayılır.
 * PM-202 (D-133 önerisi): doğruluk kartın SON `ben.pencere` tanıma değerlendirmesinden ölçülür (`tanimaDogrulugu`): "şimdi biliyor mu".
 */
export const tanidi = (it: LearnerItem | undefined, dogruluk = POLICY.ben.tanima_dogruluk, pencere = POLICY.ben.pencere) => {
  if (!it) return false;
  if (soyledi(it)) return true;
  const ilk = yerelGun(it.firstAt?.passive);
  if (!ilk || ilk === yerelGun(it.passive.last)) return false;
  const d = tanimaDogrulugu(it, pencere);
  return d !== null && d > 0 && d >= dogruluk;
};
/**
 * PM-202: kartın tanıma doğruluğu. Kayıtta değerlendirme penceresi (`passive.son`) varsa son `pencere` değerlendirme (dolmadıysa
 * eldekiler): en az 2 değerlendirme, son değerlendirme doğru (yanlışla biten kart dolmaz). Pencere alanı sonradan geldiyse ve eldeki
 * değerlendirmeler pencereyi doldurmuyorsa ömür boyu `ok / n`'ye düşer (yine son kayıtlı değerlendirme yanlışsa dolmaz).
 * Hiç doğru bilinmemiş kart her durumda 0 (dolmaz). Değerlendirilebilir değilse `null`.
 */
export function tanimaDogrulugu(it: LearnerItem, pencere = POLICY.ben.pencere): number | null {
  const p = it.passive;
  if (!(p.n >= 2) || !(p.ok > 0)) return p.n >= 2 ? 0 : null;
  const son = Array.isArray(p.son) ? p.son : [];
  const w = Math.max(1, pencere);
  if (son.length && !son[son.length - 1]!.ok) return 0;
  if (son.length >= Math.min(w, p.n)) {
    const pen = son.slice(-w);
    return pen.length >= 2 ? pen.filter((x) => x.ok).length / pen.length : null;
  }
  return p.ok / p.n;
}

export type Noktalar = [boolean, boolean, boolean];
/** Günün kartlarından üç nokta; kart yoksa (öğretilecek kart tanımsız) hepsi boş */
export function noktalar(kartlar: readonly string[], items: ReadonlyMap<string, LearnerItem>, oran = POLICY.ben.nokta_oran): Noktalar {
  if (!kartlar.length) return [false, false, false];
  const pay = (f: (it: LearnerItem | undefined) => boolean) => kartlar.filter((k) => f(items.get(k))).length / kartlar.length >= oran;
  const s = pay(soyledi);
  return [s || pay(tanidi), s, false];
}

export interface HaftaSayi { kalici: number; gun: number; kayit: number }
/** "Bu hafta" kartı: yolun bu haftasındaki kalıcı kart, biten gün, dinlenen/izlenen kayıt */
export function haftaSayilari(v: { kartlar: readonly string[]; items: ReadonlyMap<string, LearnerItem>; bitenGun: number; medya: readonly string[]; medyaBitti: ReadonlySet<string> }): HaftaSayi {
  return { kalici: new Set(v.kartlar.filter((k) => soyledi(v.items.get(k)))).size, gun: v.bitenGun, kayit: v.medya.filter((m) => v.medyaBitti.has(m)).length };
}
/** Bu hafta cümlesi: yalnız sıfır olmayanlar; hiçbiri yoksa dürüst tek cümle (uydurma sayı, "0" yığını yok) */
export function haftaCumlesi(s: HaftaSayi, hafta = 1): string {
  const p: string[] = [];
  if (s.kalici) p.push(`${s.kalici} kelime kalıcı oldu.`);
  if (s.gun) p.push(`${s.gun} günü bitirdin.`);
  if (s.kayit) p.push(`${s.kayit} kaydı dinledin.`);
  return p.length ? p.join(" ") : hafta > 1 ? "Bu haftanın ilk günü bitince burada göreceksin." : "İlk günün bitince burada göreceksin.";
}
/** Başlığın alt satırı: "A1 yolunun 1. haftasındasın." */
export const haftaSatiri = (seviye: string | null, hafta: number) => `${seviye ? `${seviye} yolunun` : "Yolun"} ${hafta}. haftasındasın.`;
/** Kelime haritam: tanınan kelime sayısı (en az bir doğru tanıma) */
export const taninanKelime = (items: Iterable<LearnerItem>) => [...items].filter((i) => i.kind === "lexeme" && i.passive.ok > 0).length;
