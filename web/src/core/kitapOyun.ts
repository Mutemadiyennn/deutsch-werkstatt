/**
 * K-8b: kitabın oyunları. Adımın oyunu (alan → yönerge notu) ve oyun tahtasının verisi; şema değişmez, oyun adımın var olan
 * gövdesinden kurulur. Ekran, depo ve saat bilmez. Veri kurulamıyorsa oyun yok (null) ve adım K-8a görünümüyle çizilir.
 */
import type { Govde } from "./kitapTur.ts";
import { OYUNLAR, type OyunTur } from "./kitapYonerge.ts";
import { karistir, konusanAyir } from "./kitapOyna.ts";

export type BulmacaAlt = "harf" | "hece" | "izgara";
export type OyunSecim = { oyun: OyunTur; alt?: BulmacaAlt };

/** "kelime avı" → "kelime avi" (karşılaştırma için; Türkçe harfler sadeleşir) */
const sade = (s: string) => s.trim().toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g")
  .replace(/ü/g, "u").replace(/ö/g, "o").replace(/[_\s]+/g, " ");

/** Yönerge notu → şemadaki ad (+ bulmacanın alt türü). Eşlenemeyen not null. */
const NOT_ESLE: readonly [RegExp, OyunSecim][] = [
  [/^kelime avi$/, { oyun: "kelime_avi", alt: "izgara" }],
  [/^(kelime yilani|harf yilani|capraz bulmaca)$/, { oyun: "bulmaca", alt: "izgara" }],
  [/^hece( bulmacasi)?$/, { oyun: "bulmaca", alt: "hece" }],
  [/^(anagram|harf karisik|harfler karisik|eksik harf)$/, { oyun: "bulmaca", alt: "harf" }],
  [/^kart( oyunu)?$/, { oyun: "kart" }],
  [/^resimde bul$/, { oyun: "resimde_bul" }],
  [/^hafiza( oyunu)?$/, { oyun: "hafiza" }],
  [/^sarki$/, { oyun: "sarki" }],
  // çark zarın kardeşidir (gelen dilim sıradaki görevi seçer)
  [/^(cark|zar)( oyunu)?$/, { oyun: "zar" }],
];
export function notEsle(not: string): OyunSecim | null {
  const s = sade(not);
  for (const [re, o] of NOT_ESLE) if (re.test(s)) return o;
  const ad = s.replace(/ oyunu$/, "").replace(/ /g, "_");
  return (OYUNLAR as readonly string[]).includes(ad) ? { oyun: ad as OyunTur } : null;
}

/** Yönergenin başındaki `[oyun: …]` notunun ham değeri (yoksa null) */
export function oyunNotu(yonerge_tr: string): string | null {
  const NOT = /^\s*\[\s*([^\]:]+?)\s*:\s*([^\]]*?)\s*\]\s*/u;
  let metin = yonerge_tr;
  for (let m = NOT.exec(metin); m; m = NOT.exec(metin)) {
    if (sade(m[1]!) === "oyun") return m[2]!;
    metin = metin.slice(m[0].length);
  }
  return null;
}

/** Eşlenemeyen notlar (geliştirici sayacı; konsola yazılmaz) */
export const eslenemeyen = new Map<string, number>();

/**
 * Adımın oyunu: `oyun` alanı varsa o, yoksa yönergedeki `[oyun: …]` notu. Bulmacanın alt türü nottan, yoksa yönerge metninden
 * ("hece", "yılan", "çapraz", "kelime avı"). Eşlenemeyen not oyunu açmaz: null döner ve sayaca yazılır.
 */
export function oyunSec(a: { yonerge_tr: string; oyun?: string }): OyunSecim | null {
  const not = oyunNotu(a.yonerge_tr);
  const notSecim = not !== null ? notEsle(not) : null;
  if (not !== null && !notSecim && !a.oyun) eslenemeyen.set(not, (eslenemeyen.get(not) ?? 0) + 1);
  const alan = a.oyun && (OYUNLAR as readonly string[]).includes(a.oyun) ? (a.oyun as OyunTur) : null;
  const s: OyunSecim | null = alan ? { oyun: alan, ...(notSecim?.oyun === alan && notSecim.alt ? { alt: notSecim.alt } : {}) } : notSecim;
  if (!s || s.oyun !== "bulmaca" || s.alt) return s;
  const y = sade(a.yonerge_tr);
  return { oyun: "bulmaca", alt: /hece/.test(y) ? "hece" : /(yilan|capraz|kelime avi|harf tablosu)/.test(y) ? "izgara" : "harf" };
}

/* ---------- Bulmaca: harf ve hece karoları ---------- */
export type Bulmaca = {
  /** öğrencinin dizeceği birimler sırasıyla (harf, hece ya da kelime); boşluk birim değildir */
  hedef: string[];
  /** her birimden sonra boşluk var mı (kelime sınırı) */
  ara: boolean[];
  /** karoların ekrandaki karışık sırası (hedef dizinleri) */
  karo: number[];
  /** gönderilecek tam cevap (sondaki noktalama eklenir) */
  cevap: string;
  birim: "harf" | "hece" | "kelime";
  /** ipucu satırı (Almanca bağlam; karışık harf dizisi ve harf etiketi atılmış) */
  ipucu: { once: string; sonra: string } | null;
};

/** Bulmacada bir sözcükte en çok bu kadar harf karosu (fazlası kelime karosu olur) */
export const HARF_SINIR = 14;
const HARF = /\p{L}/u;
const SESLI = /[aeiouäöüy]/iu;
/** Almanca kaba heceleme: sesli öbeklerinin arasındaki ünsüzlerin sonuncusu yeni heceye geçer (ch, sch, ck, ph, th bölünmez). */
export function hecele(kelime: string): string[] {
  const k = kelime;
  const out: string[] = [];
  let bas = 0;
  const sesliMi = (i: number) => i >= 0 && i < k.length && SESLI.test(k[i]!);
  let i = 0;
  while (i < k.length && !sesliMi(i)) i++;
  while (i < k.length) {
    while (i < k.length && sesliMi(i)) i++;
    let j = i;
    while (j < k.length && !sesliMi(j)) j++;
    if (j >= k.length) break;
    // i..j ünsüz öbeği; sonuncusu (ya da bölünmez öbek) yeni heceye
    let kes = j - 1;
    const ob = k.slice(i, j).toLowerCase();
    for (const b of ["sch", "ch", "ck", "ph", "th", "qu"]) if (ob.endsWith(b) && j - b.length >= i) { kes = j - b.length; break; }
    if (kes <= bas) { i = j; continue; }
    out.push(k.slice(bas, kes)); bas = kes; i = j;
  }
  out.push(k.slice(bas));
  return out.filter(Boolean);
}

/** Karışık sıra: hedefle aynı sırada kalmaz (iki ayrı birim varsa) */
function karisik(n: number, birimler: readonly string[], tohum: string): number[] {
  const idx = birimler.map((_, i) => i);
  for (let d = 0; d < 6; d++) {
    const s = karistir(idx, `${tohum}#${d}`);
    if (s.map((i) => birimler[i]).join("|") !== birimler.join("|")) return s;
  }
  return idx.slice().reverse();
}

/** Bulmaca cevabı: harf taşıyan ilk kabul (sayı bulmacasında yazılı biçim), yoksa ilki */
export const bulmacaCevabi = (kabul: readonly string[]): string => kabul.find((k) => /\p{L}{2,}/u.test(k)) ?? kabul[0]!;

/**
 * Bulmaca tahtası: cevabın birimleri ve karışık karoları. Kurulamazsa null: cevapta harf yok (yalnız sayı), tek birim, ya da
 * 40 birimden uzun. Uzun sözcük (14 harften çok) ya da çok sözcüklü uzun cevap (harf yılanındaki cümle) kelime karosuyla kurulur.
 */
export function bulmacaKur(o: { once?: string; sonra?: string; kabul: readonly string[] }, alt: BulmacaAlt, tohum: string): Bulmaca | null {
  const ham = bulmacaCevabi(o.kabul).trim();
  const son = /[.!?]$/u.exec(ham)?.[0] ?? "";
  const govde = son ? ham.slice(0, -1).trim() : ham;
  if (!HARF.test(govde)) return null;
  const sozler = govde.split(/\s+/u).filter(Boolean);
  const harfSay = sozler.reduce((t, s) => t + [...s].length, 0);
  const birim: Bulmaca["birim"] = sozler.length > 1 && (harfSay > HARF_SINIR || sozler.some((s) => [...s].length > HARF_SINIR)) ? "kelime"
    : sozler.some((s) => [...s].length > HARF_SINIR) ? "kelime" : alt === "hece" ? "hece" : "harf";
  const hedef: string[] = [], ara: boolean[] = [];
  sozler.forEach((s, si) => {
    const parca = birim === "kelime" ? [s] : birim === "hece" ? hecele(s) : [...s];
    parca.forEach((p, pi) => { hedef.push(p); ara.push(pi === parca.length - 1 && si < sozler.length - 1); });
  });
  if (hedef.length < 2 || hedef.length > 40) return null;
  return { hedef, ara, karo: karisik(hedef.length, hedef, tohum), cevap: ham, birim, ipucu: bulmacaIpucu(o, govde) };
}

/** Karışık harf dizisi mi: cevabın harfleriyle aynı küme (büyük-küçük harf ayrımsız), sırası farklı */
function anagramMi(s: string, cevap: string): boolean {
  const h = (x: string) => x.toLocaleLowerCase("de").replace(/[^\p{L}]/gu, "");
  const n = (x: string) => [...h(x)].sort().join("");
  // harfleri aynı sırada duran dizi (harf yılanı) karışık değildir: oyunun malzemesidir, ipucunda kalır
  return n(s).length >= 3 && n(s) === n(cevap) && h(s) !== h(cevap);
}

/** İpucu satırı: `once`'den harf etiketi ("b –", "2 ·", "3. Zeile:" gibi), konuşan adı, ok ve karışık harf dizisi atılır */
export function bulmacaIpucu(o: { once?: string; sonra?: string }, cevap: string): { once: string; sonra: string } | null {
  let t = konusanAyir(o.once ?? "").metin.replace(/\s*→\s*$/u, "").trim();
  t = t.replace(/^(\p{L}|\d{1,2})\s*[–—·.)-]\s*/u, "").trim();
  t = t.replace(/\(([^)]*)\)/gu, (m, ic: string) => (anagramMi(ic, cevap) ? "" : m)).trim();
  t = t.split(/\s+/u).filter((w) => !anagramMi(w, cevap)).join(" ").trim();
  // yalnız sayı, harf etiketi ya da satır adı kaldıysa ("3. Zeile:", "A") ipucu yok
  if (!/\p{L}{3,}/u.test(t) || /^(\d+\.\s*)?Zeile:?$/u.test(t)) t = "";
  const sonra = (o.sonra ?? "").trim();
  return t || sonra ? { once: t, sonra } : null;
}

/** Paketin sözlüğünden cevabın Türkçesi (artikelli ya da artikelsiz yazımla; büyük-küçük harf ayrımsız); yoksa null */
export function kelimeAnlami(kelimeler: readonly { de: string; artikel?: string; tr: string }[], cevap: string): string | null {
  const n = (x: string) => x.toLocaleLowerCase("de").replace(/[.!?]$/u, "").trim();
  const c = n(cevap);
  return kelimeler.find((k) => n(k.de) === c || (k.artikel && n(`${k.artikel} ${k.de}`) === c))?.tr ?? null;
}

/** Bulmaca adımının bütün öğeleri kurulabiliyor mu (biri bile kurulamazsa adım K-8a görünümünde kalır) */
export const bulmacaKurulur = (g: Govde, alt: BulmacaAlt): boolean =>
  g.tur === "bosluk" && g.ogeler.every((o, i) => bulmacaKur(o, alt, `t:${i}`) !== null);

/** Tahtanın sıradaki doğru birimi `karo` ile eşleşiyor mu (aynı harften iki karo varsa ikisi de doğrudur) */
export const karoDogru = (b: Bulmaca, dizilen: number, karoIdx: number): boolean => b.hedef[karoIdx] === b.hedef[dizilen];

/* ---------- Kelime ızgarası (kelime avı, harf yılanı, çapraz bulmaca) ---------- */
export type Yerlesim = { kelime: string; satir: number; sutun: number; yon: "yatay" | "dikey" };
export type Izgara = { boy: number; hucre: string[][]; kelimeler: Yerlesim[] };
const ABC = "ABCDEFGHIJKLMNOPRSTUWZ";

function rastgele(tohum: string) {
  let h = 2166136261;
  for (const ch of tohum) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
}

/**
 * Tohumlu sabit kelime ızgarası: aynı kelimeler ve aynı tohum her açılışta aynı ızgara. Kelimeler büyük harfle, yatay ya da
 * dikey; ortak harfte kesişebilir. Boyut en uzun kelime (en az 6, en çok 12). Sığmayan kelime varsa null.
 */
export function izgaraUret(kelimeler: readonly string[], tohum: string, sayfa?: number): Izgara | null {
  const ks = kelimeler.map((k) => k.toLocaleUpperCase("de").replace(/ß/g, "ß").replace(/[^\p{L}]/gu, "")).filter((k) => k.length >= 2);
  if (!ks.length) return null;
  const boy = Math.min(12, Math.max(6, ...ks.map((k) => k.length)));
  if (ks.some((k) => k.length > boy)) return null;
  const r = rastgele(tohum);
  const h: string[][] = Array.from({ length: boy }, () => Array<string>(boy).fill(""));
  const yer: Yerlesim[] = [];
  const sirali = [...ks].sort((a, b) => b.length - a.length);
  for (const k of sirali) {
    let konuldu = false;
    for (let d = 0; d < 400 && !konuldu; d++) {
      let yon: Yerlesim["yon"] = r() < 0.5 ? "yatay" : "dikey";
      // K-8c1: sayfalı ızgarada yatay kelime tek sayfanın sütunlarında kalır (sayfadan taşan kelime dikey yazılır)
      if (sayfa && yon === "yatay" && k.length > sayfa) yon = "dikey";
      const satir = Math.floor(r() * (yon === "dikey" ? boy - k.length + 1 : boy));
      let sutun: number;
      if (sayfa && yon === "yatay") {
        const b = Math.floor(r() * Math.ceil(boy / sayfa)), en = Math.min(sayfa, boy - b * sayfa);
        if (k.length > en) continue;
        sutun = b * sayfa + Math.floor(r() * (en - k.length + 1));
      } else sutun = Math.floor(r() * (yon === "yatay" ? boy - k.length + 1 : boy));
      let olur = true;
      for (let i = 0; i < k.length && olur; i++) {
        const [s, t] = yon === "yatay" ? [satir, sutun + i] : [satir + i, sutun];
        const v = h[s]![t]!;
        if (v && v !== k[i]) olur = false;
      }
      if (!olur) continue;
      for (let i = 0; i < k.length; i++) { const [s, t] = yon === "yatay" ? [satir, sutun + i] : [satir + i, sutun]; h[s]![t] = k[i]!; }
      yer.push({ kelime: k, satir, sutun, yon });
      konuldu = true;
    }
    if (!konuldu) return null;
  }
  for (const s of h) for (let t = 0; t < boy; t++) if (!s[t]) s[t] = ABC[Math.floor(r() * ABC.length)]!;
  return { boy, hucre: h, kelimeler: kelimeler.map((k) => yer.find((y) => y.kelime === k.toLocaleUpperCase("de").replace(/[^\p{L}]/gu, ""))!).filter(Boolean) };
}

/**
 * K-8c1: ızgara sayfası. Bir sayfada en çok 7 sütun (375 px genişlikte hücre ≥ 44 px); daha geniş ızgara iki sayfaya bölünür
 * (12 sütun → 6 + 6). Yatay kelime iki sayfaya yayılmaz (`izgaraUret(…, sayfa)`); sayfalar arası kaydırma yok.
 */
export const IZGARA_SAYFA_SUTUN = 7;
export const izgaraSayfa = (boy: number): number => (boy <= IZGARA_SAYFA_SUTUN ? boy : Math.ceil(boy / 2));
/** Sayfalı ızgara: sütun sayısı sayfa eşiğini aşarsa yatay kelimeler sayfa içinde kalır */
export function izgaraKur(kelimeler: readonly string[], tohum: string): (Izgara & { sayfa: number }) | null {
  const enUzun = Math.max(0, ...kelimeler.map((k) => k.length));
  const boy = Math.min(12, Math.max(6, enUzun));
  const sayfa = izgaraSayfa(boy);
  const iz = izgaraUret(kelimeler, tohum, sayfa < boy ? sayfa : undefined);
  return iz && iz.kelimeler.length === kelimeler.length ? { ...iz, sayfa } : null;
}

/**
 * Izgaraya giden biçim: artikel atılır, büyük harf, yalnız harf (kısa çizgi düşer: "U-Bahn" → UBAHN). Tek sözcük değilse,
 * 3 harften kısa ya da 12 harften uzunsa null (o adım karolarla oynanır).
 */
export function izgaraKelimesi(cevap: string): string | null {
  const t = cevap.trim().replace(/[.!?]$/u, "").replace(/^(der|die|das|den|dem|ein|eine)\s+/iu, "").trim();
  if (!t || /\s/u.test(t) || /[^\p{L}-]/u.test(t)) return null;
  const k = t.replace(/-/g, "").toLocaleUpperCase("de");
  return k.length >= 3 && k.length <= 12 ? k : null;
}

/** Bosluk adımının ızgara kelimeleri (öğe sırasıyla): hepsi ızgaraya uygun ve tekil değilse null */
export function izgaraBosluk(ogeler: readonly { kabul: readonly string[] }[]): string[] | null {
  const ks = ogeler.map((o) => izgaraKelimesi(bulmacaCevabi(o.kabul)));
  if (ks.length < 2 || ks.some((k) => k === null) || new Set(ks).size !== ks.length) return null;
  return ks as string[];
}

/** Kelime avı ön ısınması (yaz gövdesi): örnek metindeki tek sözcüklü kelimeler, en çok 8, yazılış sırasıyla, tekil */
export const KELIME_AVI_EN_COK = 8;
export function izgaraModel(model_de: string | undefined): { kelime: string; yazim: string }[] | null {
  if (!model_de) return null;
  const out: { kelime: string; yazim: string }[] = [];
  for (const p of model_de.split(/[,;:\n]+/u)) {
    const yazim = p.trim().replace(/[.!?]$/u, "");
    const k = izgaraKelimesi(yazim);
    if (k && !out.some((x) => x.kelime === k)) out.push({ kelime: k, yazim });
    if (out.length >= KELIME_AVI_EN_COK) break;
  }
  return out.length >= 3 ? out : null;
}

/** İki hücre arasındaki düz seçim (yatay ya da dikey; ters yön de olur) ızgarada hangi kelimeyi verir (yoksa null) */
export function izgaraSecim(iz: Izgara, a: [number, number], b: [number, number]): Yerlesim | null {
  const [s1, t1] = a, [s2, t2] = b;
  if (s1 !== s2 && t1 !== t2) return null;
  for (const y of iz.kelimeler) {
    const bas: [number, number] = [y.satir, y.sutun];
    const son: [number, number] = y.yon === "yatay" ? [y.satir, y.sutun + y.kelime.length - 1] : [y.satir + y.kelime.length - 1, y.sutun];
    const es = (p: [number, number], q: [number, number]) => p[0] === q[0] && p[1] === q[1];
    if ((es(a, bas) && es(b, son)) || (es(a, son) && es(b, bas))) return y;
  }
  return null;
}

/* ---------- Hafıza ve kart eşleştirme ---------- */
export type HafizaKart = { id: string; cift: number; yuz: string; taraf: "sol" | "sag" };
/** Tur başına en çok bu kadar çift (fazlası turlara bölünür) */
export const HAFIZA_TUR_CIFT = 6;
/**
 * `esle` gövdesinden hafıza turları: her tur en çok 6 çift, kartlar tohumlu karışık (aynı adım her açılışta aynı). Çift yoksa
 * ya da bir çiftin iki yüzü aynı yazıysa (kartlar ayırt edilemez) null.
 */
export function hafizaTurlari(g: { sol: readonly string[]; sag: readonly string[]; ciftler: readonly (readonly [number, number])[] }, tohum: string): HafizaKart[][] | null {
  const c = g.ciftler.filter(([l, r]) => g.sol[l] !== undefined && g.sag[r] !== undefined);
  if (!c.length || c.some(([l, r]) => g.sol[l]!.trim() === g.sag[r]!.trim())) return null;
  const turSay = Math.ceil(c.length / HAFIZA_TUR_CIFT);
  const boy = Math.ceil(c.length / turSay);
  const turlar: HafizaKart[][] = [];
  for (let t = 0; t < turSay; t++) {
    const kartlar = c.slice(t * boy, (t + 1) * boy).flatMap(([l, r], k) => {
      const i = t * boy + k;
      return [{ id: `${i}s`, cift: i, yuz: g.sol[l]!, taraf: "sol" as const }, { id: `${i}g`, cift: i, yuz: g.sag[r]!, taraf: "sag" as const }];
    });
    turlar.push(karistir(kartlar, `${tohum}:hafiza:${t}`));
  }
  return turlar;
}

/* ---------- Quiz ---------- */
/** Quizde soru başına süre (sn) */
export const QUIZ_SURE_SN = 20;
/** Üst üste doğru çarpanı: 0–1 doğru ×1, 2–3 ×2, 4 ve üstü ×3 */
export const quizCarpan = (ustUste: number): 1 | 2 | 3 => (ustUste >= 4 ? 3 : ustUste >= 2 ? 2 : 1);

/* ---------- Zar ---------- */
export type ZarGorev = { cift: number; sol: number; dogru: number; secenek: number[] };
/** Zar oyununda en çok bu kadar görev (tur sayısı = görev sayısı) */
export const ZAR_EN_COK = 8;
/**
 * `esle` gövdesinden zar görev havuzu: her görev bir çift (sol öğe soru, sağdaki doğru karşılık ve en çok üç çeldirici),
 * en çok 8 görev, tohumlu (aynı adım her açılışta aynı). İki çiftten azsa ya da sağ öğeler ayırt edilemiyorsa null.
 */
export function zarHavuzu(g: { sol: readonly string[]; sag: readonly string[]; ciftler: readonly (readonly [number, number])[] }, tohum: string): ZarGorev[] | null {
  const c = g.ciftler.filter(([l, r]) => g.sol[l] !== undefined && g.sag[r] !== undefined);
  if (c.length < 2 || new Set(g.sag.map((s) => s.trim())).size < 2) return null;
  const secilen = karistir(c.map((_, i) => i), `${tohum}:zar`).slice(0, ZAR_EN_COK);
  return secilen.map((i) => {
    const [l, r] = c[i]!;
    const yanlis = karistir(g.sag.map((_, j) => j).filter((j) => j !== r && g.sag[j]!.trim() !== g.sag[r]!.trim()), `${tohum}:zar:${i}`).slice(0, 3);
    return { cift: i, sol: l, dogru: r, secenek: karistir([r, ...yanlis], `${tohum}:zar:s:${i}`) };
  });
}
/** Zar sayısı (1–6) kalan görevlerden hangisini seçer: kalanların (n−1) mod uzunluk sıradaki */
export const zarGorevSec = (kalan: readonly number[], zar: number): number => kalan[(zar - 1) % kalan.length]!;
/** Tohumlu zar dizisi (tur başına bir atış; aynı adım her açılışta aynı) */
export function zarAtis(tohum: string, tur: number): number {
  let h = 2166136261;
  for (const ch of `${tohum}#${tur}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 6) + 1;
}
