/**
 * K-106 md. 7: konuşması tek satıra inmiş madde („a – Wie geht's? – Gut, danke. – Und dir?“). Cümle sonu işaretinden (. ! ? …, ardından
 * kapanan tırnak olabilir) sonra gelen „ – “ konuşma sırasıdır; sıralar iki konuşan arasında dönüşümlüdür (0, 1, 0 …). Baştaki tek harf
 * ya da sayı + „ – “ maddenin etiketidir: küçük etiket olarak görünür, sesli okunmaz. Cümle sonu işareti olmadan gelen „ – “ (sayı dizisi,
 * „Guten Tag – Hallo“) sıra değildir. Saf işlev; veri değişmez.
 */
export type KonusmaSirasi = { kim: 0 | 1; metin: string };

const ETIKET = /^(\p{L}|\d{1,2})\s+[–—]\s+/u;
const SIRA = /(?<=[.!?…][“”"»]?)\s+[–—]\s+/u;

export function konusmaSiralari(metin: string): { etiket: string | null; siralar: KonusmaSirasi[] } {
  const t = metin.trim();
  const e = ETIKET.exec(t);
  // tek harfli etiket yalnız küçük harf ya da sayıysa etikettir („a – …“, „3 – …“); büyük harfli tek sözcük cümlenin başıdır
  const etiket = e && (/^\p{Ll}$|^\d/u.test(e[1]!)) ? e[1]! : null;
  const govde = etiket ? t.slice(e![0].length) : t;
  const parcalar = govde.split(new RegExp(SIRA.source, "gu")).map((x) => x.trim()).filter(Boolean);
  return { etiket, siralar: parcalar.map((p, i) => ({ kim: (i % 2) as 0 | 1, metin: p })) };
}

/** Maddede birden çok konuşma sırası var mı (balonlara bölünür, iki sesle okunur) */
export const konusmaMi = (metin: string): boolean => konusmaSiralari(metin).siralar.length > 1;
