/**
 * Akışın `tekrar` adımı (AK-2.6; D-1 P0-1): planlayıcı (`core/akis.ts` `vadeHazirla`) kartı iki yolundan (tanıma, üretim) EN ERKEN
 * vadesi geldiği için seçer. Soru, vadesi gelen yolun sorusudur ve Bahçe'nin tür seçimiyle aynı kuralla seçilir (`pickType`):
 *  - üretim yolu vadeliyse ve kartın üretim sorusu varsa: üretim (TR→DE, boşluk, ayrılan fiil); "kendi cümlen" ve fotoğraf sorusu
 *    akışta sorulmaz (kendi cümlesinin koşulları ve fotoğraf kümesi Bahçe'de)
 *  - yoksa tanıma (dinle-anlam, artikel, eşdizim); `anlamYok` (akışta 3 şıklık anlam sorusu kurulamıyor) ise dinle-anlam dışı tanıma
 * Sonuç bu yola yazılır (`yol`); kart hiç sorulamıyorsa `null` (çağıran kanıt yazmaz).
 * PM-201: ertesi gün tekrarında yol planlayıcıdan gelir (`tercih`); tür yine dünkünden (`lastQ`) başka seçilir.
 * #353 P0-1 (PM 7269990410 md. 1): soru türünü planlayıcı seçer ve cümleli türler planlayıcının bilgi kapısından geçer (`kapi`):
 * kapıdan geçen boşluk cümlesi yoksa boşluk türü hiç aday olmaz (üretim cümlesiz TR→DE'ye düşer); eşdizim kökü kapıdan geçmiyorsa
 * eşdizim sorusu aday olmaz. Kapısız çağrı (eski kayıttaki plan) `KAPI_YOK` ile: hiçbir cümleli tür sorulmaz.
 */
import type { Lexeme } from "@dw/shared";
import type { LearnerItem } from "@dw/shared";
import { availableTypes, collocOf, pathOf, pickType, type QType } from "./garden.ts";
import { isDue } from "./srs.ts";

export interface TekrarSorusu {
  tip: QType; yol: "passive" | "active";
  /** boşluk / ayrılan fiil sorusunda kapıdan geçen biçimlerin sırası (`forms` dizini); ilki sorulur */
  bicimler?: number[];
}

/** Planlayıcının bilgi kapısı (K(t)): cümleli soru türlerinin cümlesi soruya uygun mu */
export interface TekrarKapisi {
  /** `forms[fi]` boşluk cümlesi: görev kapısından geçer (bilinmeyen ≤ `gorev_bilinmeyen_max`), cevabı gösterilmiş, daha önce gösterilmemiş */
  bicim: (l: Lexeme, t: "gap" | "sep_perfekt", fi: number) => boolean;
  /** eşdizim sorusunun eşdizimi gösterim kapısından geçer mi */
  esdizim: (de: string) => boolean;
}
/** Kapı bilinmiyorsa (eski kayıttaki plan): hiçbir cümleli tür sorulmaz */
export const KAPI_YOK: TekrarKapisi = { bicim: () => false, esdizim: () => false };

export function tekrarSorusu(l: Lexeme, it: LearnerItem | undefined, simdi: Date, rng: () => number,
  o: { anlamYok?: boolean; tercih?: "passive" | "active"; kapi?: TekrarKapisi } = {}): TekrarSorusu | null {
  const kapi = o.kapi ?? KAPI_YOK;
  // PM-201 ertesi gün tekrarı: planlayıcının seçtiği yol (vadeden bağımsız; kart ikinci gün kanıtını o yolda alır)
  const uretimVar = availableTypes(l, "active").length > 0;
  const uretim = o.tercih ? o.tercih === "active" && !!it && uretimVar : !!it && isDue(it, "active", simdi) && uretimVar;
  if (uretim) {
    const bicimler = new Map<QType, number[]>();
    const disla: QType[] = ["own_sentence", "photo_say"];
    for (const t of ["gap", "sep_perfekt"] as const) {
      if (!availableTypes(l, "active").includes(t)) continue;
      const n = l.forms.length;
      const ok = Array.from({ length: n }, (_, i) => i).filter((i) => kapi.bicim(l, t, i));
      if (ok.length) bicimler.set(t, ok); else disla.push(t);
    }
    const t = pickType(l, "active", it?.lastQ, rng, disla);
    if (t && !disla.includes(t)) return { tip: t, yol: "active", ...(bicimler.has(t) ? { bicimler: bicimler.get(t)! } : {}) };
    return { tip: "tr_de", yol: "active" };
  }
  const c = collocOf(l);
  const disla: QType[] = [...(o.anlamYok ? ["listen_meaning" as const] : []), ...(c && !kapi.esdizim(c.de) ? ["colloc" as const] : [])];
  const tanima = availableTypes(l, "passive").filter((t) => !disla.includes(t));
  if (!tanima.length) return null;
  const t = pickType(l, "passive", it?.lastQ, rng, disla);
  const tip = t && tanima.includes(t) ? t : tanima[0]!;
  return { tip, yol: pathOf(tip) };
}
