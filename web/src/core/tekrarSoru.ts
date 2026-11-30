/**
 * Akışın `tekrar` adımı (AK-2.6; D-1 P0-1): planlayıcı (`core/akis.ts` `vadeHazirla`) kartı iki yolundan (tanıma, üretim) EN ERKEN
 * vadesi geldiği için seçer. Soru, vadesi gelen yolun sorusudur ve Bahçe'nin tür seçimiyle aynı kuralla seçilir (`pickType`):
 *  - üretim yolu vadeliyse ve kartın üretim sorusu varsa: üretim (TR→DE, boşluk, ayrılan fiil); "kendi cümlen" ve fotoğraf sorusu
 *    akışta sorulmaz (kendi cümlesinin koşulları ve fotoğraf kümesi Bahçe'de)
 *  - yoksa tanıma (dinle-anlam, artikel, eşdizim); `anlamYok` (akışta 3 şıklık anlam sorusu kurulamıyor) ise dinle-anlam dışı tanıma
 * Sonuç bu yola yazılır (`yol`); kart hiç sorulamıyorsa `null` (çağıran kanıt yazmaz).
 * PM-201: ertesi gün tekrarında (`Adim.tekrar`) yol planlayıcıdan gelir (`tercih`); tür yine dünkünden (`lastQ`) başka seçilir.
 */
import type { LearnerItem, Lexeme } from "@dw/shared";
import { availableTypes, pathOf, pickType, type QType } from "./garden.ts";
import { isDue } from "./srs.ts";

export interface TekrarSorusu { tip: QType; yol: "passive" | "active" }

export function tekrarSorusu(l: Lexeme, it: LearnerItem | undefined, simdi: Date, rng: () => number, o: { anlamYok?: boolean; tercih?: "passive" | "active" } = {}): TekrarSorusu | null {
  // PM-201 ertesi gün tekrarı: planlayıcının seçtiği yol (vadeden bağımsız; kart ikinci gün kanıtını o yolda alır)
  const uretimVar = availableTypes(l, "active").length > 0;
  const uretim = o.tercih ? o.tercih === "active" && !!it && uretimVar : !!it && isDue(it, "active", simdi) && uretimVar;
  if (uretim) {
    const t = pickType(l, "active", it?.lastQ, rng, ["own_sentence", "photo_say"]);
    if (t && t !== "own_sentence" && t !== "photo_say") return { tip: t, yol: "active" };
    return { tip: "tr_de", yol: "active" };
  }
  const tanima = availableTypes(l, "passive").filter((t) => !(o.anlamYok && t === "listen_meaning"));
  if (!tanima.length) return null;
  const t = pickType(l, "passive", it?.lastQ, rng, o.anlamYok ? ["listen_meaning"] : []);
  const tip = t && tanima.includes(t) ? t : tanima[0]!;
  return { tip, yol: pathOf(tip) };
}
