/**
 * Sese gitmeden önce okunamayan parçalar ayıklanır (K-126). Cihaz sesi ekrandaki ipucunu da okuyordu: harf yılanının harf dizisini,
 * "ipucu → cevap" maddesinde karışık kelimeleri, madde numarasını. Kural sırası:
 *  1. tek satırda tek ok varsa yalnız okun sağındaki cümle okunur (sol taraf öğrenciye verilen ipucudur, cümlenin parçası değil);
 *     birden çok ok ya da çok satırlı metinde ok yalnız duraklamadır;
 *  2. baştaki madde numarası ("2 · ") okunmaz;
 *  3. boşluksuz büyük harf dizisi (harf yılanı; en kısa parçası 19 harf, en uzun gerçek sözcük 18) okunmaz;
 *  4. boşluk izi ("_ _", "___") okunmaz;
 *  5. Türkçe parça Almanca sesle okunmaz: Türkçe ayraç içi ("Bild C (sandık)"), " – " ya da " = " ile ayrılmış Türkçe yarı
 *     ("essen – yemek yemek"), bütünüyle Türkçe metin (açıklamadaki tırnaklı Türkçe söz). Almanca cümlenin içindeki tırnaklı
 *     Türkçe söz („Merhaba“) cümleyle birlikte okunur.
 * Okunacak harf kalmazsa boş metin döner: çağıran hiçbir şey okumaz.
 */
const OK = /\s*[→⇒➜➔]\s*/gu;
const MADDE_NO = /^\s*\d{1,2}\s*·\s+/u;
/** Harf yılanının en kısa parçası (içinde iki nokta olabilir: "…BUCHSTABIERE:…") */
export const YILAN_EN_AZ = 19;
const HARF_YILANI = new RegExp(`(?<![\\p{L}])[\\p{Lu}:]{${YILAN_EN_AZ},}(?![\\p{L}])`, "gu");
const BOSLUK_IZI = /(^|\s)_+(?=\s|$|[.,!?;:])/g;

const SOZCUK = "(?<![\\p{L}\\p{N}])", SON = "(?![\\p{L}\\p{N}])";
/** Almancada bulunmayan harfler */
const TR_HARF = /[çğışİĞŞÇ]/u;
/** Almancada sözcük olmayan sık Türkçe sözcükler (ad ve Almanca sözcük olabilenler bilerek yok: ben, kim, ne, de, da, her, o) */
const TR_SOZCUK = new RegExp(`${SOZCUK}(?:ve|bir|bu|için|değil|evet|hayır|ile|gibi|ama|çok|yok|olan|olarak|kadar|sonra|önce|nasıl|neden|hangi|veya|şey|daha|hiç|biraz|lütfen|merhaba|nerede|nereye|kaç|benim|senin|onun|bizim|sizin|bana|sana|beni|seni)${SON}`, "iu");
/** Türkçe mastar ("gitmek", "yemek yapmak") */
const TR_MASTAR = new RegExp(`${SOZCUK}[a-zçğıöşü]{2,}m[ae]k${SON}`, "u");
const DE_SOZCUK = new RegExp(`${SOZCUK}(?:ich|du|er|es|wir|ihr|sie|ist|bin|bist|sind|hat|habe|der|die|das|den|dem|ein|eine|einen|nicht|kein|keine|und|oder|mit|zu|auf|im|am|um|mein|meine|dein|wie|wo|was|woher|heute|morgen|man|für|von|aus|bei|nach|in|an|sich|haben|sein|auch|sehr|gut|bitte|danke)${SON}`, "giu");
/**
 * Metin Türkçe mi (Almanca sesle okunmamalı mı): Türkçe işareti (harf, sözcük ya da mastar) var ve Almanca işareti yok;
 * Türkçe harf varken tek Almanca sözcük ("in", "an" Türkçe eklerle karışır) kararı değiştirmez. Tırnaklı metin Almanca cümle sayılır.
 */
export function turkceMi(s: string): boolean {
  const harf = TR_HARF.test(s), soz = TR_SOZCUK.test(s) || TR_MASTAR.test(s);
  if (!harf && !soz) return false;
  const de = (s.match(DE_SOZCUK)?.length ?? 0) + (/[äß]/u.test(s) ? 1 : 0);
  if (de === 0) return true;
  return harf && soz && de === 1 && !/[„“”"«»]/u.test(s);
}
const AYRAC_ICI = /\s*\(([^()]{1,80})\)/gu;
const YARI = /\s+[–—=]\s+/u;

/** `almanca`: metin Almanca sesle okunacak (5. kural yalnız o zaman işler; Türkçe sesle okunan Türkçe metin değişmez) */
export function okunurMetin(t: string, almanca = true): string {
  let s = t;
  const oklar = s.match(OK)?.length ?? 0;
  if (oklar === 1 && !s.trim().includes("\n")) {
    const sag = s.slice(s.search(OK)).replace(OK, "");
    if (/\p{L}/u.test(sag)) s = sag;
  }
  s = s.replace(OK, ", ").replace(MADDE_NO, "").replace(HARF_YILANI, " ").replace(BOSLUK_IZI, "$1");
  if (almanca) s = s.replace(AYRAC_ICI, (hepsi, ic: string) => (turkceMi(ic) ? "" : hepsi));
  if (almanca && !s.includes("\n")) {
    const yari = s.split(YARI);
    if (yari.length === 2 && turkceMi(yari[1]!) !== turkceMi(yari[0]!)) s = turkceMi(yari[0]!) ? yari[1]! : yari[0]!;
    if (turkceMi(s)) return "";
  }
  s = s.replace(/[^\S\n]+([,.!?;:])/g, "$1").replace(/^[\s,;:·–—-]+/, "").replace(/[^\S\n]{2,}/g, " ").trim();
  return /[\p{L}\d]/u.test(s) ? s : "";
}
