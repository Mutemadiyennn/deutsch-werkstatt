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

/** kartın gösterilmiş örnekleri: `exShown`; eski kayıt (yalnız sayaç) → `exSeen`'den önceki örnekler (geriye uyum) */
export function gosterilenOrnekler(it: LearnerItem | undefined): Set<number> {
  if (!it) return new Set();
  if (it.exShown) return new Set(it.exShown);
  return new Set(Array.from({ length: Math.max(0, it.exSeen ?? 0) }, (_, i) => i));
}

/**
 * Gösterilen örnekler kaydedilir (göç: eski sayaç önce kümeye çevrilir). Bahçe'nin sıra sayacı `exSeen` de ilerler (Bahçe sıradaki
 * cümleyi ondan kurar); akışın seçimi yalnız kümeye bakar, yani kapı yüzünden atlanan örnek sonra yine seçilebilir.
 */
export function ornekGosterildi<T extends LearnerItem>(it: T, dizinler: readonly number[]): T {
  const d = dizinler.filter((i) => Number.isInteger(i) && i >= 0);
  if (!d.length) return it;
  const kume = gosterilenOrnekler(it);
  for (const i of d) kume.add(i);
  return { ...it, exShown: [...kume].sort((a, b) => a - b), exSeen: Math.max(it.exSeen ?? 0, Math.max(...d) + 1) };
}
