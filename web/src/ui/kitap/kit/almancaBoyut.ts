/**
 * Duruma göre Almanca yazı boyutu (K-13 md. 2; HEDEF.md kural 9). Saf işlev: DOM ölçmez, yuvarlak kalın yazının harf
 * genişliklerini yaklaşık tablodan alır (SF Pro Rounded / Nunito 800–900 için ölçülmüş oranlar; ±%6). Böylece hem
 * birim testinde hem cihazda aynı kararı verir; cihazdaki gerçek kırılımı `text-wrap: balance` ve `hyphens: auto` tamamlar.
 *
 * Kural: bağlamın basamaklarından (30 / 26 / 22 / 19 px) **en büyüğü** seçilir ki
 *  - satır sayısı bağlamın sınırını geçmesin (kahraman 3, balon 3, liste 2, okuma sınırsız),
 *  - hiçbir kelime kabı taşmasın (uzun bileşik kelime),
 *  - yetim satır olmasın: dengeli kırılımda tek başına kalan kısa kelime ("am", "du", "ja") ya da tek kelimelik son satır.
 * Hiçbir basamak tutmazsa en küçük basamak döner ve `uyari` kusuru söyler (çağıran kabı genişletir ya da kaydırır).
 */
export type AlmancaBaglam = "kahraman" | "balon" | "liste" | "okuma" | "not";
export const BASAMAKLAR = [30, 26, 22, 19] as const;
export type Basamak = (typeof BASAMAKLAR)[number];

/** bağlamın başlayabileceği en büyük basamak ve satır sınırı */
export const BAGLAM: Record<AlmancaBaglam, { ilk: Basamak; enCokSatir: number; satirYuk: number }> = {
  kahraman: { ilk: 30, enCokSatir: 3, satirYuk: 1.2 },
  balon: { ilk: 26, enCokSatir: 3, satirYuk: 1.25 },
  liste: { ilk: 22, enCokSatir: 2, satirYuk: 1.25 },
  okuma: { ilk: 22, enCokSatir: Infinity, satirYuk: 1.45 },
  /** K-23: başvuru metni (önceki yazı kartı): yazma alanının Almancasından küçük kalır; satır sınırını kart çizer */
  not: { ilk: 19, enCokSatir: Infinity, satirYuk: 1.4 },
};

export type BoyutSonuc = {
  px: Basamak; satirYuk: number; satirlar: string[];
  /** çizilecek metin: son iki kelime bölünmez boşlukla bağlandıysa (yetim denetimi) bağlı hâli; yoksa yok (çağıranın metni) */
  metin?: string;
  /** hiçbir basamak bütün kuralları tutmadıysa ilk bozulan kural */
  uyari: null | "satir" | "tasma" | "yetim";
};

/** bölünmez boşluk: son iki kelimeyi aynı satırda tutar (dizgide yetim denetiminin klasik yolu) */
export const BAG = "\u00A0";
/** kelimelere ayırır; bölünmez boşlukla bağlı kelimeler tek parça kalır (`\s` NBSP'yi de böldüğü için kullanılmaz) */
const kelimele = (metin: string) => metin.trim().split(/[ \t\n\r]+/).filter(Boolean);
/* em cinsinden harf genişlikleri (kalın yuvarlak yazı). Ölçülmeyen harf ortalama 0.6 em sayılır. */
const DAR = new Set([..."iljtfrI.,;:!'’|"]);
const GENIS = new Set([..."mwMWÄÖÜOQGDCH"]);
const ORTA_BUYUK = new Set([..."ABEFKLNPRSTUVXYZß"]);
export function harfGenisligi(c: string): number {
  if (c === " " || c === BAG) return 0.26;
  if (DAR.has(c)) return 0.3;
  if (GENIS.has(c)) return c === c.toLowerCase() ? 0.9 : 0.82;
  if (ORTA_BUYUK.has(c)) return 0.68;
  if (c === "…" ) return 0.9;
  if (c === "?" || c === "-" || c === "–") return 0.5;
  return 0.6;
}
export const metinGenisligi = (s: string, px: number) => [...s].reduce((t, c) => t + harfGenisligi(c), 0) * px;
/** ölçer: metnin px boyutunda genişliği. Cihazda gerçek yazı tipiyle (`tuvalOlcer`), testte tablo. */
export type Olcer = (s: string, px: number) => number;
let olc: Olcer = metinGenisligi;

/** açgözlü kırılım (tarayıcının normal davranışı) */
function kir(kelimeler: string[], px: number, genislik: number): string[] {
  const satir: string[] = [];
  let cur = "";
  for (const k0 of kelimeler) {
    let k = k0;
    /* kabdan geniş kelime: `hyphens: auto` gibi tirelenir (parça sığana kadar) */
    while (olc(k, px) > genislik && k.length > 4) {
      const bas = cur ? `${cur} ` : "";
      let n = k.length - 2;
      while (n > 2 && olc(`${bas}${k.slice(0, n)}-`, px) > genislik) n--;
      if (n <= 2 && cur) { satir.push(cur); cur = ""; continue; }
      satir.push(`${bas}${k.slice(0, n)}-`); cur = ""; k = k.slice(n);
    }
    const aday = cur ? `${cur} ${k}` : k;
    if (!cur || olc(aday, px) <= genislik) cur = aday;
    else { satir.push(cur); cur = k; }
  }
  if (cur) satir.push(cur);
  return satir;
}
/** `text-wrap: balance` yaklaşımı: satır sayısını artırmayan en dar genişlikte kır */
export function dengeliKir(metin: string, px: number, genislik: number, olcer?: Olcer): string[] {
  if (olcer) { const o = olc; olc = olcer; try { return dengeliKir(metin, px, genislik); } finally { olc = o; } }
  const kelimeler = kelimele(metin);
  const ilk = kir(kelimeler, px, genislik);
  if (ilk.length < 2) return ilk;
  const enUzun = Math.max(...kelimeler.map((k) => olc(k, px)));
  let alt = Math.max(genislik / ilk.length, Math.min(enUzun, genislik)), ust = genislik;
  for (let i = 0; i < 14; i++) {
    const orta = (alt + ust) / 2;
    if (kir(kelimeler, px, orta).length <= ilk.length) ust = orta; else alt = orta;
  }
  return kir(kelimeler, px, ust);
}
const KISA = /^[\p{L}]{1,3}[.,!?…]?$/u;
/** yetim: birden çok satır varken tek kelimelik son satır ya da tek başına kalan kısa kelime */
export function yetimVar(satirlar0: string[]): boolean {
  if (satirlar0.length < 2) return false;
  const satirlar = satirlar0.map((x) => x.replaceAll(BAG, " "));
  /* kısa kelimenin ardından uzun bileşik kelime geliyorsa tarayıcı onu tireleyip satırı doldurur: yetim sayılmaz */
  const tirelenir = (i: number) => (satirlar[i + 1]?.split(" ")[0]?.length ?? 0) >= 12;
  if (satirlar.some((s, i) => !s.includes(" ") && KISA.test(s) && !tirelenir(i))) return true;
  const son = satirlar[satirlar.length - 1]!;
  const toplam = satirlar.join(" ").split(" ").length;
  return !son.includes(" ") && toplam > satirlar.length;
}

/** son iki kelimeyi bölünmez boşlukla bağlar (en az üç kelime varsa); bağlanacak bir şey yoksa null */
export function yetimBagla(metin: string): string | null {
  const t = metin.trim();
  const i = t.lastIndexOf(" ");
  if (i <= 0 || kelimele(t).length < 3) return null;
  return `${t.slice(0, i)}${BAG}${t.slice(i + 1)}`;
}

/** `enBuyuk`: üst sınır (aynı kartta yan yana duran örnekler aynı boyda olsun diye grubun en küçüğü; `AyniBoy`) */
export function almancaBoyut(metin: string, genislik: number, baglam: AlmancaBaglam, olcer: Olcer = metinGenisligi, enBuyuk?: number): BoyutSonuc {
  const onceki = olc; olc = olcer;
  try { return boyutSec(metin, genislik, baglam, enBuyuk); } finally { olc = onceki; }
}
function boyutSec(metin: string, genislik: number, baglam: AlmancaBaglam, enBuyuk = Infinity): BoyutSonuc {
  const b = BAGLAM[baglam];
  const sinir = BASAMAKLAR.filter((p) => p <= b.ilk);
  const adaylar = sinir.filter((p) => p <= enBuyuk).length ? sinir.filter((p) => p <= enBuyuk) : sinir.slice(-1);
  let ilkUyari: BoyutSonuc["uyari"] = null;
  const dene = (m: string, px: number) => {
    const satirlar = dengeliKir(m, px, genislik);
    const uyari: BoyutSonuc["uyari"] =
      kelimele(m).some((k) => olc(k, px) > genislik) ? "tasma"
      : satirlar.length > b.enCokSatir ? "satir"
      : yetimVar(satirlar) ? "yetim" : null;
    return { satirlar, uyari };
  };
  const bagli = yetimBagla(metin);
  for (const px of adaylar) {
    const { satirlar, uyari } = dene(metin, px);
    if (!uyari) return { px, satirYuk: b.satirYuk, satirlar, uyari: null };
    /* yetim: önce aynı basamakta son iki kelimeyi bağla (sığıyorsa); punto ancak bu da tutmazsa küçülür */
    if (uyari === "yetim" && bagli) {
      const y = dene(bagli, px);
      if (!y.uyari) return { px, satirYuk: b.satirYuk, satirlar: y.satirlar, uyari: null, metin: bagli };
    }
    ilkUyari ??= uyari;
  }
  const kelimeler = kelimele(metin);
  const px = adaylar[adaylar.length - 1]!;
  const satirlar = dengeliKir(metin, px, genislik);
  const son: BoyutSonuc["uyari"] = kelimeler.some((k) => olc(k, px) > genislik) ? "tasma"
    : satirlar.length > b.enCokSatir ? "satir" : yetimVar(satirlar) ? "yetim" : ilkUyari;
  return { px, satirYuk: b.satirYuk, satirlar, uyari: son };
}

/** düğme yazısı tek satır: 17 px sığmazsa 15 px (asla iki satır; 15'te de sığmazsa kısaltma çağıranın işi) */
export function dugmeBoyut(metin: string, genislik: number): 17 | 15 {
  return metinGenisligi(metin, 17) <= genislik ? 17 : 15;
}

/** tarayıcıda gerçek yazı tipiyle ölçer (canvas `measureText`); önbellekli. Canvas yoksa tablo. */
export function tuvalOlcer(aile: string, kalinlik = 900, harfAraligi = 0): Olcer {
  if (typeof document === "undefined") return metinGenisligi;
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return metinGenisligi;
  const bellek = new Map<string, number>();
  return (s, px) => {
    const k = `${px}|${s}`;
    let w = bellek.get(k);
    if (w === undefined) { ctx.font = `${kalinlik} ${px}px ${aile}`; w = ctx.measureText(s).width + harfAraligi * Math.max(0, [...s].length - 1); bellek.set(k, w); }
    return w;
  };
}
