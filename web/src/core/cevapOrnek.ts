/**
 * #353 inceleme 2. tur P1-2 (H4 §4 döngüsüzlük) + takip 1–3: cevap kartında (ve cümlesiz tanıtımda) gösterilen örnek cümlenin TEK
 * kaynağı. Ekran (`screens/Akis.tsx`), planlayıcının "gösterilmiş" kümesi (`planCumleleri`) ve kart kaydı (`exShown`) bunu kullanır.
 *
 *  - Hangi adım Bahçe'nin soru bileşenine düşer (`soruYedegi`): cümlesi olmayan halka adımları (dinle-anlam, artikel, eşdizim; görseli
 *    yüklenmezse resimden seç; cümlesiz tanıtım; cümlesiz TR→DE/boşluk/yapboz/söyle/dikte). Bu adımlar cevap kartında kartın bir
 *    örneğini gösterir.
 *  - Gösterilecek örnekler planlayıcıdan gelir (`Adim.ornekler`; tekrar adımında `Adim.tekrar.ornekler`): gösterim bilgi kapısından
 *    geçen ve daha önce gösterilmemiş örnekler; boşsa örnek gösterilmez. Kapı bilgisi olmayan eski planda da örnek gösterilmez.
 *  - Eski plan (alan yok) için `planCumleleri` eski ekranın gösterdiği örneği (`examples[max(0, cümlenin dizini)]`) gösterilmiş sayar.
 */
import type { LearnerItem, Lexeme } from "@dw/shared";
import type { Adim } from "./akis.ts";
import { boslukDoldur } from "./ikiParca.ts";

/** Bahçe soru bileşeninin karşıladığı tek kartlı adım türleri (cümleden bağımsız) */
export const SORU_TURLERI: ReadonlySet<string> = new Set(["listen_meaning", "article", "colloc"]);
/** cümlesi varsa kendi bileşeniyle, yoksa Bahçe sorusuyla çalışan türler */
const CUMLELI: ReadonlySet<string> = new Set(["tr_de", "gap", "order", "soyle", "dikte"]);

/**
 * Ekran modeli: adım (tekrar adımı dışında) Bahçe'nin soru bileşenine düşebilir mi; düşerse cevap kartında ya da tanıtımda kartın
 * bir örneği görünür. Resimden seç görsel yüklenmezse düşer: gösterilmiş sayılır (döngüsüzlükte güvenli yön).
 * Dersin alıştırma maddesi (DrillView) ve kendi bileşeni olan cümleli adımlar düşmez.
 */
export function soruYedegi(a: Pick<Adim, "tur" | "kartlar" | "cumle" | "ders">): boolean {
  if (a.tur === "tekrar" || !a.kartlar[0]) return false;
  if (a.ders && a.tur !== "kalip" && a.tur !== "tanit") return false;
  if (a.tur === "tanit") return !a.cumle;
  if (SORU_TURLERI.has(a.tur) || a.tur === "resimden_sec") return true;
  return CUMLELI.has(a.tur) && !a.cumle;
}

/** adımın cevap kartında gösterilebilecek örnekler (`examples` dizinleri; ilki gösterilir, "Başka cümle" sıradakine geçer) */
export function cevapOrnekleri(a: Pick<Adim, "tekrar" | "ornekler">): number[] {
  return a.tekrar ? a.tekrar.ornekler : a.ornekler ?? [];
}

/**
 * Adımın ekranda kesin gösterdiği cümleler (öğrenci "Başka cümle"ye dokunmadan): cümle ve satırlar, tekrarın boşluk cümlesi,
 * cevap kartının (ya da cümlesiz tanıtımın) örneği. Eski planda (alan yok) eski ekranın örneği.
 */
export function adimCumleleri(a: Adim, l: Lexeme | undefined): string[] {
  const out: string[] = [];
  if (a.cumle) out.push(a.cumle);
  out.push(...(a.satirlar ?? []));
  if (!l) return out;
  if (a.tekrar) {
    const fi = a.tekrar.bicimler?.[0]; const f = fi !== undefined ? l.forms[fi] : undefined;
    const de = f && boslukDoldur(f.de, f.answer); if (de) out.push(de);
  }
  const yeniPlan = a.tekrar || a.ornekler !== undefined;
  const ex = yeniPlan ? cevapOrnekleri(a)[0] : soruYedegi(a) ? Math.max(0, l.examples.findIndex((e) => e.de === a.cumle)) : undefined;
  if (ex !== undefined && l.examples[ex]) out.push(l.examples[ex]!.de);
  return out;
}

/**
 * Kartın gösterilmiş örnekleri: `exShown` ∪ `{0..exSeen-1}` (#353 takip 2). `exSeen` Bahçe'nin sıra sayacıdır (Bahçe örnekleri sırayla
 * gösterir; eski sürüm de yalnız onu ilerletir): sayacın altındakiler gösterilmiştir. Akış sayacı yalnız kesintisiz gösterilmiş öneke
 * kadar ilerletir (`ornekGosterildi`), yani bilgi kapısı yüzünden atlanan örnek birleşimde de tüketilmiş görünmez.
 */
export function gosterilenOrnekler(it: LearnerItem | undefined): Set<number> {
  if (!it) return new Set();
  const out = new Set((Array.isArray(it.exShown) ? it.exShown : []).filter((i) => Number.isInteger(i) && i >= 0));
  for (let i = 0; i < Math.max(0, Math.floor(it.exSeen ?? 0)); i++) out.add(i);
  return out;
}

/** yerel gün ("YYYY-MM-DD") */
export const yerelGunu = (t: Date) => t.toLocaleDateString("sv-SE");
/** iki yerel gün arasındaki takvim günü (b − a) */
export const gunFarki = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);

/**
 * Gösterilen örnekler kaydedilir (göç: eski sayaç önce kümeye çevrilir). Bahçe'nin sıra sayacı `exSeen` yalnız kümenin kesintisiz
 * önekine kadar ilerler (Bahçe sıradaki cümleyi ondan kurar); akışın seçimi kümeye bakar, kapı yüzünden atlanan örnek sonra seçilebilir.
 * PM-204: `simdi` verilirse gösterilen örneğin günü (`exShownAt`) bugün olur; günü bilinmeyen eski gösterimlerin günü de bugünden
 * başlar ("yeterince eski" sayılmaz; yeniden gösterim için `ornek_yeniden_gun` bugünden sayılır).
 */
export function ornekGosterildi<T extends LearnerItem>(it: T, dizinler: readonly number[], simdi?: Date): T {
  const d = dizinler.filter((i) => Number.isInteger(i) && i >= 0);
  const kume = gosterilenOrnekler(it);
  for (const i of d) kume.add(i);
  const gun = simdi ? yerelGunu(simdi) : null;
  const eski = it.exShownAt ?? {};
  const eksik = gun ? [...kume].filter((i) => !eski[String(i)]) : [];
  if (!d.length && !eksik.length) return it;
  let onek = 0; while (kume.has(onek)) onek++;
  const out: T = { ...it, exShown: [...kume].sort((a, b) => a - b), exSeen: Math.max(it.exSeen ?? 0, onek) };
  if (gun) {
    const at: Record<string, string> = { ...eski };
    for (const i of eksik) at[String(i)] = gun;
    for (const i of d) at[String(i)] = gun;
    out.exShownAt = at;
  }
  return out;
}
