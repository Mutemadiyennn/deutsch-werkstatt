/**
 * K-106 md. 7: konuşması tek satıra inmiş madde („a – Wie geht's? – Gut, danke. – Und dir?“). Cümle sonu işaretinden (. ! ? …, ardından
 * kapanan tırnak olabilir) sonra gelen „ – “ konuşma sırasıdır; sıralar iki konuşan arasında dönüşümlüdür (0, 1, 0 …). Baştaki tek harf
 * ya da sayı + „ – “ maddenin etiketidir: küçük etiket olarak görünür, sesli okunmaz. Cümle sonu işareti olmadan gelen „ – “ (sayı dizisi,
 * „Guten Tag – Hallo“) sıra değildir. Saf işlev; veri değişmez.
 */
import type { Adim } from "./kitapTur.ts";

export type KonusmaSirasi = { kim: 0 | 1; metin: string };

const ETIKET = /^(\p{L}|\d{1,2})\s+[–—]\s+/u;
/** Boşluğun yeri (gövde boşluklu maddeyi sıralara bölerken kutunun yerine koyar); sıra sınırında cümle sonu gibi sayılır */
export const BOSLUK_IMI = "\uE000";
// „…“ yalnız bir sözcüğe yapışıksa cümle sonudur („Das war …“ değil, „Na ja…“ evet): tek başına „…“ kitabın boşluğudur (2. oturum)
const SIRA = /(?<=(?:[.!?\uE000]|(?<=[^\s–—])…)[“”"»]?)\s+[–—]\s+/u;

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

/**
 * Boşluklu madde („a – Wer sind Sie? – Ich bin … – ___, Frau …? – Aus …“): boşluğun yeri `BOSLUK_IMI` ile sıralara bölünür. Önce kısmı
 * cümle sonuyla bitiyor ve sonra kısmı „–“ ile başlıyorsa boşluk kendi başına bir sıradır (cevap bütün bir söz).
 */
export function boslukSiralari(once: string | undefined, sonra: string | undefined): { etiket: string | null; siralar: KonusmaSirasi[] } {
  const o = (once ?? "").trimEnd(), s = (sonra ?? "").trimStart();
  const ayri = /[.!?][“”"»]?$/u.test(o) && /^[–—]\s/u.test(s);
  return konusmaSiralari(`${o}${ayri ? " –" : ""} ${BOSLUK_IMI} ${s}`);
}

/** Konuşan iki ses: kaydı olmayan satırda biri kadın biri erkek cihaz sesi (`konusanBul` hitaptan cinsiyet çıkarır) */
export const KONUSMA_SESLERI = ["eine Frau", "ein Mann"] as const;
export type OkumaSatiri = { de: string; kim: string };
const satirlar = (metinler: string[]): OkumaSatiri[] | null =>
  metinler.length > 1 ? metinler.map((de, i) => ({ de, kim: KONUSMA_SESLERI[i % 2]! })) : null;
const temiz = (t: string) => t.replace(/\s+/g, " ").replace(/\s+([.,!?;:])/g, "$1").trim();

/**
 * Cümle sıralama adımı konuşma mı (#424 „konuşmayı sıraya koy“): her parça cümle sonuyla biter ve yönerge konuşma der. Anlatı sıralaması
 * („Lara steht früh auf.“ …) tek sesle kalır.
 */
export function konusmaSiralamaMi(parcalar: readonly string[], yonerge: string): boolean {
  return parcalar.length > 1 && parcalar.every((p) => /[.!?…][“”"»]?$/u.test(p.trim())) && /gespr[äa]ch|dialog|chat|konuşma|diyalog|sohbet/iu.test(yonerge);
}

/**
 * Biten maddeyi ve sonuç çekmecesindeki hoparlörü okuyan çağrının satırları: konuşmaysa sıra sıra, dönüşümlü iki sesle (etiket okunmaz);
 * konuşma değilse null (tek ses, bugünkü gibi). `dogrusu`: boşluğa gelen cevap.
 */
export function okumaSatirlari(adim: Pick<Adim, "govde" | "yonerge_de" | "yonerge_tr">, oge: number, cumle: string | undefined, dogrusu?: string): OkumaSatiri[] | null {
  const g = adim.govde;
  if (g.tur === "sirala") {
    const sira = g.dogru.map((i) => g.parcalar[i]!);
    if (!konusmaSiralamaMi(sira, `${adim.yonerge_de ?? ""} ${adim.yonerge_tr}`)) return null;
    return satirlar(sira.flatMap((p) => konusmaSiralari(p).siralar.map((s) => s.metin)));
  }
  if (g.tur === "bosluk" && dogrusu) {
    const o = g.ogeler[oge];
    if (o && !o.bitisik) {
      const r = boslukSiralari(o.once, o.sonra);
      if (r.siralar.length > 1) return satirlar(r.siralar.map((s) => temiz(s.metin.replace(BOSLUK_IMI, dogrusu))));
    }
  }
  return cumle ? satirlar(konusmaSiralari(cumle).siralar.map((s) => s.metin)) : null;
}
