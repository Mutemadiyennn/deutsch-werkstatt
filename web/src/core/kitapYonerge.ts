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
/**
 * K-13 Ek md. 4d: uzun yönerge (ünite yönlendirmesi gibi paragraf) başlıkta kalın durmaz. 80 karakteri aşan ve birden çok cümleli
 * yönergede ilk cümle başlık, gerisi başlığın altında düz yazı. Kısa ya da tek cümleli yönerge olduğu gibi başlıktır.
 */
export function yonergeBol(metin: string): { baslik: string; devam: string | null } {
  const t = metin.trim();
  if (t.length <= 80) return { baslik: t, devam: null };
  const m = /^(.{8,}?[.!?])\s+(?=\p{Lu}|\d)/u.exec(t);
  if (!m) return { baslik: t, devam: null };
  return { baslik: m[1]!, devam: t.slice(m[0].length).trim() || null };
}
/** Adımın öğrenciye görünen yönergesi */
export const yonergeMetni = (a: { yonerge_tr: string; gorunum?: string; oyun?: string }): string => yonergeAyir(a.yonerge_tr, a).metin;

/**
 * K-5 md. 0c: "bugünün üç cümlesi" adayı olabilir mi. Bulmaca öğesi aday olmaz: ok (`→`), alt çizgi (`_`) ya da tek harf
 * dizisi ("H a u s", "a-b-c") içeren metin. Boş metin de aday değildir.
 */
export function ucAdayMi(c: string): boolean {
  const t = c.trim();
  if (!t || /[→_]/u.test(t)) return false;
  const parca = t.split(/[\s,;/·\-–]+/u).filter(Boolean);
  const tek = parca.filter((p) => /^\p{L}\.?$/u.test(p)).length;
  return !(tek >= 3 && tek * 2 >= parca.length);
}
