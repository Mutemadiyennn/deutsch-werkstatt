/**
 * K-5 md. 0a: paketlerin `yonerge_tr`'si başında yapım notu taşır (`[biçim: tablo] …`, `[oyun: zincir] …`). Öğrenci yalnız
 * metni görür; işaret atılmaz, kitap kılığı (K-8) kullanır. Adımda şema alanı (`gorunum`, `oyun`) varsa o önce gelir.
 * Ekran, depo ve saat bilmez.
 */

export const GORUNUMLER = ["liste", "kart", "sohbet", "metin", "resimli", "tablo"] as const;
export const OYUNLAR = ["bulmaca", "kelime_avi", "tahmin", "zincir", "anket", "resimde_bul", "kart", "hafiza", "sarki", "zar", "bingo", "domino", "quiz"] as const;
export type Gorunum = (typeof GORUNUMLER)[number];
export type OyunTur = (typeof OYUNLAR)[number];
export interface YonergeParca { metin: string; bicim?: Gorunum; oyun?: OyunTur }

/** "kelime avı" → kelime_avi, "hafıza" → hafiza, "kart oyunu" → kart */
function anahtar(s: string): string {
  return s.trim().toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o")
    .replace(/\s+oyunu$/, "").replace(/\s+/g, "_");
}
const gorunumMu = (s: string): s is Gorunum => (GORUNUMLER as readonly string[]).includes(s);
const oyunMu = (s: string): s is OyunTur => (OYUNLAR as readonly string[]).includes(s);
/** baştaki `[ad: değer]` notları (biri ya da birkaçı, aralarında boşluk) */
const NOT = /^\s*\[\s*([^\]:]+?)\s*:\s*([^\]]*?)\s*\]\s*/u;

/**
 * Yönergeyi öğrenciye görünen metin ve kitap işaretlerine ayırır. Yalnız baştaki notlar okunur (metnin içindeki köşeli
 * parantez — "[kv] diye okunur" gibi ses yazımı — metinde kalır). Bilinmeyen notun adı `biçim`/`oyun` değilse de metinden
 * atılır (öğrenciye yapım notu görünmez).
 */
export function yonergeAyir(yonerge_tr: string, alan: { gorunum?: string; oyun?: string } = {}): YonergeParca {
  let metin = yonerge_tr;
  let bicim: Gorunum | undefined, oyun: OyunTur | undefined;
  for (let m = NOT.exec(metin); m; m = NOT.exec(metin)) {
    const ad = anahtar(m[1]!), deger = anahtar(m[2]!);
    if ((ad === "bicim" || ad === "gorunum") && gorunumMu(deger)) bicim ??= deger;
    else if (ad === "oyun" && oyunMu(deger)) oyun ??= deger;
    metin = metin.slice(m[0].length);
  }
  if (alan.gorunum && gorunumMu(alan.gorunum)) bicim = alan.gorunum;
  if (alan.oyun && oyunMu(alan.oyun)) oyun = alan.oyun;
  metin = metin.trim();
  return { metin, ...(bicim ? { bicim } : {}), ...(oyun ? { oyun } : {}) };
}
/** Adımın öğrenciye görünen yönergesi */
export const yonergeMetni = (a: { yonerge_tr: string; gorunum?: string; oyun?: string }): string => yonergeAyir(a.yonerge_tr, a).metin;

/** Başlığın içinde kalabilen küçük harfli işlev sözcükleri (fiil değil) */
const ISLEV = new Set(["und", "oder", "mit", "im", "in", "am", "an", "auf", "aus", "bei", "von", "vom", "zum", "zur", "zu", "für", "der", "die", "das",
  "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "nach", "über", "unter", "vor", "hinter", "neben", "ohne", "um", "bis", "&"]);
/**
 * K-12 md. 2: etiket ve başlık satırı ("A – Im Café und im Restaurant", "B: Wohnen", "Familie und Freunde"). Harf ya da sayı +
 * tire/iki nokta ile başlayan satır her zaman etikettir; noktalamasız ve işlev sözcüğü dışında küçük harfli sözcük taşımayan
 * (fiilsiz) satır, üç sözcük ya da bir işlev sözcüğü taşıyorsa başlıktır. Cümle sonu işareti (. ! ? …) taşıyan satır başlık sayılmaz.
 */
export function etiketSatiriMi(c: string): boolean {
  const t = c.trim();
  if (/^(\p{L}|\d{1,2})\s*[-–—:)]\s+/u.test(t)) return true;
  if (/[.!?…]["“”»]?$/u.test(t)) return false;
  const s = t.split(/\s+/u).filter(Boolean);
  const islev = (w: string) => ISLEV.has(w.toLocaleLowerCase("de"));
  // iki büyük harfli sözcük ("Guten Morgen", "Frau Weber") selamlama ya da hitap olabilir: başlık sayılmak için üç sözcük ya da işlev sözcüğü gerekir
  return (s.length >= 3 || s.some(islev)) && s.every((w) => /^[\p{Lu}\d&]/u.test(w) || islev(w));
}
/**
 * K-5 md. 0c: "bugünün üç cümlesi" adayı olabilir mi. Bulmaca öğesi aday olmaz: ok (`→`), alt çizgi (`_`) ya da tek harf
 * dizisi ("H a u s", "a-b-c") içeren metin. Boş metin de aday değildir.
 */
export function ucAdayMi(c: string): boolean {
  const t = c.trim();
  if (!t || /[→_]/u.test(t)) return false;
  if (etiketSatiriMi(t)) return false;
  const parca = t.split(/[\s,;/·\-–]+/u).filter(Boolean);
  const tek = parca.filter((p) => /^\p{L}\.?$/u.test(p)).length;
  return !(tek >= 3 && tek * 2 >= parca.length);
}

/** K-12 md. 1 (HEDEF kural 6): ünite sonunun tek cümlelik "artık yapabiliyorsun"u: ilk hedef, parantez içi dil bilgisi notu atılır */
export function tekHedef(hedefler: readonly string[]): string {
  const h = hedefler.map((x) => x.replace(/\s*\([^)]*\)/gu, "").replace(/\s+/gu, " ").trim()).filter(Boolean)[0] ?? "";
  return h.replace(/[.;:,]+$/u, "");
}
