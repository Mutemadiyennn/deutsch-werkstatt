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
  // K-13 md. 4: başlık tek satır; iki cümleli yönerge 48 karakteri geçince ilk cümle başlık olur (393 px'te üç satıra düşüyordu)
  if (t.length <= 48) return { baslik: t, devam: null };
  const m = /^(.{8,}?[.!?])\s+(?=\p{Lu}|\d)/u.exec(t);
  if (!m) return { baslik: t, devam: null };
  return { baslik: m[1]!, devam: t.slice(m[0].length).trim() || null };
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
/** K-125: bir adayın en çok cümle ve sözcük sayısı; gün sonunda gösterilen en çok aday */
export const UC_EN_CUMLE = 2, UC_EN_SOZCUK = 12, UC_EN_ADAY = 6;
/** Selamlama, vedalaşma ve kalıp teşekkürün ilk sözcüğü ("Guten Morgen", "Bis bald", "Danke schön") */
const SELAM = new Set(["guten", "gute", "hallo", "hi", "tschüss", "tschüs", "servus", "grüß", "moin", "auf", "bis", "danke", "bitte", "vielen",
  "herzlich", "herzlichen", "schönen", "schönes", "frohe", "frohes", "alles", "willkommen"]);
/** Hitabın ilk sözcüğü; ardından büyük harfli ad gelir ("Frau Wendlinger", "Herr Ostrowski") */
const HITAP = new Set(["frau", "herr", "liebe", "lieber", "hallo"]);
function selamMi(s: readonly string[]): boolean {
  const [a, b] = s.map((w) => w.replace(/[,;:„“"»«]+/gu, "")) as [string, string];
  const k = a.toLocaleLowerCase("de");
  return SELAM.has(k) || (HITAP.has(k) && /^\p{Lu}/u.test(b));
}
/**
 * K-5 md. 0c: "bugünün üç cümlesi" adayı olabilir mi. Bulmaca öğesi aday olmaz: ok (`→`), alt çizgi (`_`) ya da tek harf
 * dizisi ("H a u s", "a-b-c") içeren metin. Boş metin de aday değildir.
 */
export function ucAdayMi(c: string): boolean {
  const t = c.trim();
  if (!t || /[→_]/u.test(t)) return false;
  if (etiketSatiriMi(t)) return false;
  // Tek sözcük cümle değildir ("Hallo.", "sieben"): yarın tekrar edilecek üç cümlenin yerini tutmasın
  if (t.split(/\s+/u).length < 2) return false;
  // Yankı satırı ("Tee! Schwarzer Tee!": ilk parça sonrakinin sonunda yineleniyor) söyleme alıştırmasının satırıdır, cümle değil
  const parcalar = t.split(/(?<=[.!?…])\s+/u).map((x) => x.replace(/[.!?…,;„“"«»]+/gu, "").trim().toLowerCase()).filter(Boolean);
  if (parcalar.length >= 2 && parcalar.slice(1).some((x) => x !== parcalar[0] && x.endsWith(" " + parcalar[0]!))) return false;
  // K-97: ölçü, fiyat ve kısaltma cümle değildir ("3 Zi.", "75 qm", "130 €" gün sonunda "bugünün üç cümlesi" diye çıkıyordu):
  // rakam taşıyan en çok üç sözcüklük parça ve en az üç harfli sözcüğü olmayan parça aday olmaz
  if ((/\d/u.test(t) && t.split(/\s+/u).length <= 3) || !/\p{L}{3,}/u.test(t)) return false;
  // K-6c2 Ek 1: yalnız tam cümle — büyük harfle (ya da tırnak/rakamla) başlar, cümle sonu işaretiyle biter; koşan metnin satır parçası
  // aday olmaz. İki kelimelik selamlama ve hitap ("Guten Morgen", "Frau Weber") işaretsiz de aday kalır (K-12 md. 2).
  if (!/^[„"»(]?[\p{Lu}\d]/u.test(t)) return false;
  const sozcuk = t.split(/\s+/u);
  // K-125: tam konuşma ve uzun paragraf aday olmaz: en çok iki cümle ve on iki sözcük (yarın tekrar edilecek kısa cümle)
  if (sozcuk.length > UC_EN_SOZCUK || t.split(/(?<=[.!?…][“"«)]?)\s+/u).filter(Boolean).length > UC_EN_CUMLE) return false;
  const isaretli = /[.!?…][“"«)]?$/u.test(t);
  if (!isaretli && sozcuk.length > 2) return false;
  // K-125: işaretsiz iki sözcük yalnız selamlama ya da hitapsa aday kalır; tablo satırı (zamir + fiil: „Sie sind“) aday değildir
  if (!isaretli && sozcuk.length === 2 && !selamMi(sozcuk)) return false;
  const parca = t.split(/[\s,;/·\-–]+/u).filter(Boolean);
  const tek = parca.filter((p) => /^\p{L}\.?$/u.test(p)).length;
  return !(tek >= 3 && tek * 2 >= parca.length);
}
/**
 * K-125: gün sonunda gösterilen "bugünün üç cümlesi" adayları: yalnız aday olabilenler, her biri bir kez; önce o gün ilk denemede
 * yanlış yapılan maddelerin cümleleri, sonra kalanlar gün sırasıyla; en çok altı (on beşe yakın aday arasında seçim yapılmıyordu).
 */
export function ucAdaylari(cumleler: readonly string[], yanlis: readonly string[] = [], en = UC_EN_ADAY): string[] {
  const aday = cumleler.filter((c, i) => ucAdayMi(c) && cumleler.indexOf(c) === i);
  const y = new Set(yanlis);
  return [...aday.filter((c) => y.has(c)), ...aday.filter((c) => !y.has(c))].slice(0, en);
}

/** K-12 md. 1 (HEDEF kural 6): ünite sonunun tek cümlelik "artık yapabiliyorsun"u: ilk hedef, parantez içi dil bilgisi notu atılır */
export function tekHedef(hedefler: readonly string[]): string {
  const h = hedefler.map((x) => x.replace(/\s*\([^)]*\)/gu, "").replace(/\s+/gu, " ").trim()).filter(Boolean)[0] ?? "";
  return h.replace(/[.;:,]+$/u, "");
}

/* ---------- Hedef cümlesi (BASLAT "Öğrenciyle konuşma üslubu"; PM 6 Ara 12:45): ekranda mastarla biten hedef yok ---------- */
/** Paketin hedefleri mastar öbeğidir ("kendini tanıtmak"). Ekranda tam cümleye çevrilir: her yan cümlenin son fiili kişi ekini,
 *  "ve", virgül ile bağlı önceki fiiller kişisiz biçimi alır ("selamlaşacak ve vedalaşacaksın"). Ad olan "-mak/-mek"li sözcükler
 *  (yemek, ekmek …) fiil sayılmaz; Almanca parantez notları olduğu gibi kalır. */
export type HedefKipi = "gelecek" | "yeterlilik" | "yeterlilikGelecek";
const KIP_EK: Record<HedefKipi, { ara: [string, string]; son: [string, string] }> = {
  gelecek: { ara: ["acak", "ecek"], son: ["acaksın", "eceksin"] },
  yeterlilik: { ara: ["abilir", "ebilir"], son: ["abilirsin", "ebilirsin"] },
  yeterlilikGelecek: { ara: ["abilecek", "ebilecek"], son: ["abileceksin", "ebileceksin"] },
};
const AD_OLAN = new Set(["yemek", "ekmek", "parmak", "kaymak", "ırmak", "çakmak", "kıymak", "tokmak", "kaşmak", "damak", "yumurtamak"]);
const YUMUSAYAN = new Set(["et", "git", "tat", "güt", "dit"]);
const UNLU = /[aeıioöuüâîû]$/u;
function fiilCek(sozcuk: string, ek: string): string {
  const m = /^(\p{Ll}*?)(mak|mek)$/u.exec(sozcuk);
  if (!m) return sozcuk;
  let kok = m[1]!;
  if (kok === "de") return `diy${ek}`;
  const son = /(et|git|tat|güt|dit)$/u.exec(kok);
  if (YUMUSAYAN.has(kok) || (son && son[1] === "et" && /(kaybet|affet|hisset|reddet|seyret|terket|hallet)$/u.test(kok))) kok = kok.slice(0, -1) + "d";
  return UNLU.test(kok) ? `${kok}y${ek}` : `${kok}${ek}`;
}
const BAGLAC = new Set(["ve", "ya", "veya"]);
export function hedefCumlesi(hedef: string, kip: HedefKipi = "gelecek", buyukHarf = true): string {
  const ham = hedef.replace(/\s+/gu, " ").trim().replace(/[.;:,]+$/u, "");
  if (!ham) return "";
  const e = KIP_EK[kip];
  // parantez içi (Almanca not) yer tutucuya alınır: fiil aramasına ve yan cümle bölmesine girmez
  const notlar: string[] = [];
  const t = ham.replace(/\([^)]*\)/gu, (m) => `\u0000${notlar.push(m) - 1}\u0000`);
  const cikti = t.split(/([;:])/u).map((p) => {
    if (p === ";" || p === ":") return p;
    const sozler = p.split(/(\u0000\d+\u0000|[\s,]+)/u);
    const sonraki = (i: number) => { for (let j = i + 1; j < sozler.length; j++) { const x = sozler[j]!.trim(); if (x) return x; } return ""; };
    const fiiller: number[] = [];
    sozler.forEach((s, i) => {
      if (!/^\p{Ll}{2,}(mak|mek)$/u.test(s) || AD_OLAN.has(s)) return;
      const n = sonraki(i);
      // yüklem: ardından bağlaç, virgül, not ya da yan cümle sonu gelir ("yapmak istediğini" yüklem değildir)
      if (n && !(n === "," || n.startsWith(",") || n.startsWith("\u0000") || BAGLAC.has(n))) return;
      fiiller.push(i);
    });
    const sonFiil = fiiller[fiiller.length - 1];
    for (const i of fiiller) sozler[i] = fiilCek(sozler[i]!, (i === sonFiil ? e.son : e.ara)[sozler[i]!.endsWith("mak") ? 0 : 1]!);
    return sozler.join("");
  }).join("").replace(/\u0000(\d+)\u0000/gu, (_, n: string) => notlar[Number(n)]!);
  // ilk sözcük Almanca olabilir ("dass ile", "welch- ve dies-", "wissen fiilini"): o zaman büyük harfe çevrilmez
  const ilk = /^(\S+)\s*(\S*)/u.exec(cikti)!;
  const almanca = /[-/]/u.test(ilk[1]!) || ["ile", "fiilini", "fiillerini"].includes(ilk[2]!) || (ilk[2] === "ve" && ilk[1]!.length <= 4);
  // cümle içinde ("Artık …") ilk harf küçülür; özel ad ("Almanca", "Türkçe") ve Almanca sözcük korunur
  const ozel = /^(Alman|Türk|Avrupa|Sie$|Du$|Ihr$)/u.test(ilk[1]!);
  const c = almanca || ozel ? cikti : buyukHarf ? cikti.charAt(0).toLocaleUpperCase("tr") + cikti.slice(1) : cikti.charAt(0).toLocaleLowerCase("tr") + cikti.slice(1);
  return /[.!?…]$/u.test(c) ? c : `${c}.`;
}
