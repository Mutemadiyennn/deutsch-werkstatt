/**
 * K-4 kitap dersi oynatıcısının saf motoru: bölümün ekran dizisi, 11 gövde türünün değerlendirmesi, `bosluk` destek
 * basamağı kuralı, kaldığı yer kaydı ve bölüm özeti. Ekran, depo ve saat bilmez; ekran (`screens/Kitap.tsx`) ve testler
 * aynı işlevleri kullanır.
 */
import type { Adim, Govde, KitapBolumT, Paket } from "./kitapTur.ts";
import { esEsit, harfler, umlautEksik, yazimNotu } from "./esdeger.ts";
import { lev, norm, scoreHeard } from "./grading.ts";
import { eksikZorunlu } from "./medya.ts";
import { ucAdayMi, yonergeMetni } from "./kitapYonerge.ts";
import { okunurMetin } from "./okunur.ts";

export type Tur = Govde["tur"];
export const TURLER: readonly Tur[] = ["bilgi", "bosluk", "sec", "esle", "sirala", "metinde_isaretle", "dikte", "tekrarla", "yaz", "konus", "partner"];
/** Açık uçlu türler: doğru/yanlış yok, tamamlanınca geçilir (puan payı küçük) */
export const ACIK_TURLER: readonly Tur[] = ["bilgi", "yaz", "konus", "partner"];

/* ---------- Ekran dizisi ---------- */
/** Kapalı türlerde bir öğe bir ekran (bosluk, sec, dikte, tekrarla öğe öğe); diğerleri tek ekran */
export function ogeSayisi(g: Govde): number {
  switch (g.tur) {
    case "bosluk": case "sec": return g.ogeler.length;
    case "dikte": return g.cumleler.length;
    case "tekrarla": return g.satirlar.length;
    default: return 1;
  }
}
export type Ekran = { adim: number; oge: number; anahtar: string };
export function ekranlar(b: Pick<KitapBolumT, "adimlar">): Ekran[] {
  const out: Ekran[] = [];
  b.adimlar.forEach((a, i) => { for (let o = 0; o < ogeSayisi(a.govde); o++) out.push({ adim: i, oge: o, anahtar: `${a.id}#${o}` }); });
  return out;
}

/* ---------- Cevap ve hüküm ---------- */
export type Cevap =
  | { tur: "bilgi" }
  | { tur: "bosluk"; metin: string }
  | { tur: "sec"; secilen: number[] }
  | { tur: "esle"; ciftler: [number, number][] }
  | { tur: "sirala"; sira: number[] }
  | { tur: "metinde_isaretle"; secilen: string[] }
  | { tur: "dikte"; metin: string }
  /** `duyulan` boş: tanıma yok, öğrenci "Söyledim" dedi (puansız) */
  | { tur: "tekrarla"; duyulan: string }
  | { tur: "yaz"; metin: string }
  | { tur: "konus"; kaydedildi: boolean }
  | { tur: "partner"; ogrenciTur: number; /** K-14b: kullanılan hedef kalıplar (Köy yıldızı ve merdiven) */ kullanilan?: string[] };

export type Hukum = {
  /** true doğru · false yanlış · null puansız (açık uçlu ya da tanımasız) */
  dogru: boolean | null;
  /** gösterilecek doğrusu (Almanca) */
  dogrusu?: string;
  /** tamamlanan Almanca cümle: doğruda seslenir, bölüm sonunda "bugünün üç cümlesi" adayı */
  cumle?: string;
  /** yazım notu ya da eksik zorunlu kelimeler (Türkçe) */
  not?: string;
  /** tekrarla: tanıma puanı 0..1 */
  oran?: number;
  /** K-46a: neyin yanlış olduğu (sonuç çekmecesi bütün anahtarı dökmez, yalnız bunu gösterir) */
  ayrinti?: Ayrinti;
  /** K-46a md. 6: yanlış aynı adımda düzeltildi, hepsi doğru bitti (doğru sayılır; puan ilk deneme oranıyla) */
  duzeltildi?: boolean;
  /** düzeltilen adımda ilk denemede doğru olanların oranı (0..1) */
  ilkOran?: number;
  /** K-94: öğrenci "Bir daha dene" ile yeniden cevapladı; ilk deneme yanlıştı, kayda yanlış geçer (puan ve oran dürüst kalır) */
  ilkYanlis?: boolean;
  /** tekrar kuyruğuna (Hatalarım) girecek maddeler: yalnız ilk denemede yanlış yapılanlar (`ek` ekran anahtarına eklenir) */
  tekrar?: { ek: string; cevap: string }[];
  /** K-74 md. 10: kitabın "Was meinen Sie?" tahmin adımı: puansız, doğrusu sonraki (dinleme/okuma) adımında */
  tahmin?: true;
};

/** K-46a: sonuç çekmecesinin "neyin yanlış olduğu" bilgisi (öğrencinin cevabı üstü çizili, yanında doğrusu) */
export type Ayrinti =
  | { tur: "esle"; yanlis: { sol: string; senin: string; dogru: string }[]; dogruSayi: number; toplam: number }
  | { tur: "bosluk"; once: string; senin: string; dogrular: string[]; fazla: boolean; sonra: string }
  | { tur: "sec"; yanlis: string[]; kacan: string[] };
/** Sonuç çekmecesinde en çok kaç yanlış çift satırı (fazlası "ve N çift daha") */
export const AYRINTI_SATIR = 4;
/** Birden çok kabulde gösterilen en çok biçim (fazlası "…") */
export const KABUL_GOSTER = 3;

const bosluklu = (s: string) => s.replace(/\s+/g, " ").replace(/\s+([.,!?;:])/g, "$1").trim();
/** Bitişik yazım (K-13 Ek 8): boşluk kelimenin parçasıysa cevap `once`'nin son sözcüğüne, `sonra`'nın ilk sözcüğüne ya da ikisine yapışır */
export type Bitisik = "once" | "sonra" | "iki";
export const solaYapisir = (b?: Bitisik) => b === "once" || b === "iki";
export const sagaYapisir = (b?: Bitisik) => b === "sonra" || b === "iki";
/**
 * K-119 B1: "ek maddesi" (kitabın fiil tablosu): `kabul` listesinde hem bir ek (X) hem de `once`'nin son sözcüğü + X (tam kelime)
 * varsa ("du wohn" + ["st", "wohnst"]) boşluk kökün parçasıdır. Dönen değer kök ("wohn"); ek maddesi değilse null. Şemaya alan eklenmez.
 */
export function ekKoku(o: { once?: string; kabul?: readonly string[] }): string | null {
  const kok = /(\p{L}+)$/u.exec((o.once ?? "").trim())?.[1];
  if (!kok || !o.kabul?.length) return null;
  const k = kok.toLocaleLowerCase("de"), kucuk = o.kabul.map((x) => x.trim().toLocaleLowerCase("de"));
  return kucuk.some((x) => x && !/\s/u.test(x) && kucuk.includes(k + x)) ? kok : null;
}
/** K-119 B1: ek maddesinde boşluk köke boşluksuz yapışır (paketin `bitisik` alanı varsa onunla birleşir) */
export function ekBitisik(o: { once?: string; kabul?: readonly string[]; bitisik?: Bitisik }): Bitisik | undefined {
  if (!ekKoku(o)) return o.bitisik;
  return sagaYapisir(o.bitisik) ? "iki" : "once";
}
/** K-119 B2: ek maddesinde öğrenci tam kelimeyi yazdıysa ("wohnst") kök yinelenmez: kutuya yalnız kökten sonrası gelir ("st") */
export function ekCevabi(o: { once?: string; kabul?: readonly string[] }, cevap: string): string {
  const kok = ekKoku(o); const c = cevap.trim();
  if (!kok || c.length <= kok.length) return cevap;
  return c.toLocaleLowerCase("de").startsWith(kok.toLocaleLowerCase("de")) ? c.slice(kok.length) : cevap;
}
/** Boşluğun cümlesi: önce + cevap + sonra (alan yoksa araya boşluk; `bitisik` varsa o yanda boşluksuz; `kabul` verilirse ek maddesi bitişik) */
export const boslukCumlesi = (o: { once?: string; sonra?: string; bitisik?: Bitisik; kabul?: readonly string[] }, cevap: string) => {
  const bitisik = ekBitisik(o); cevap = ekCevabi(o, cevap);
  const sol = solaYapisir(bitisik), sag = sagaYapisir(bitisik);
  const once = sol ? (o.once ?? "").replace(/\s+$/, "") : o.once ?? "", sonra = sag ? (o.sonra ?? "").replace(/^\s+/, "") : o.sonra ?? "";
  return bosluklu(`${once}${sol ? "" : " "}${cevap.trim()}${sag ? "" : " "}${sonra}`);
};
/**
 * K-125 ek: boşluk hükmünün cümlesi (seslenen, çekmecede görünen, üç cümle adayı ve Hatalarım cümlesi) okunur süzgecinden geçer:
 * "ipucu → cevap" maddesinde ipucu, madde numarası, harf yılanı ve boşluk izi düşer. Balondaki görünüm `boslukCumlesi`'dir, değişmez.
 */
export const boslukHukumCumlesi = (o: Parameters<typeof boslukCumlesi>[0], cevap: string): string | undefined => okunurMetin(boslukCumlesi(o, cevap)) || undefined;
/** Diyalog satırı mı: "Ad: …" ile başlayan öğeler sohbet balonu olarak açılır */
export const KONUSAN = /^([\p{Lu}][\p{L}.]*(?: [\p{Lu}][\p{L}.]*)?):\s*/u;
export function diyalogMu(g: Extract<Govde, { tur: "bosluk" }>): boolean { return g.ogeler.length > 1 && g.ogeler.every((o) => KONUSAN.test(o.once ?? "")); }
/**
 * K-101 md. 2: "Ad:" yalnız sohbette konuşandır. Sohbet dışında (tablo, liste, metin, tek cümle; `sohbet` false) baştaki
 * "Etiket:" form alanı, kısaltma, nesne ya da kişi adıdır („Nachname:“, „MM:“, „Regal:“, „Grafik A:“): metinde kalır, boşluğun
 * önünde görünür.
 */
export function konusanAyir(once = "", sohbet = true): { kim: string | null; metin: string } {
  if (!sohbet) return { kim: null, metin: once };
  const m = KONUSAN.exec(once);
  return m ? { kim: m[1]!, metin: once.slice(m[0].length) } : { kim: null, metin: once };
}

/**
 * K-114 md. 4: aynı cümlenin birden çok boşluğu ayrı maddedir: sonraki maddenin metni aynı etiketle („a – “) başlar ve öncekinin
 * metnini sürdürür („a – Das ist …“ → „a – Das ist meine Tochter …“). `cumleDevami`: her madde öncekinin devamı mı. Aynı etiketli
 * ama ayrı cümle olan satırlar (bir küçük konuşmanın satırları) devam sayılmaz, hepsi çizilir.
 */
// kitabın madde etiketi küçük harf ya da sayıdır; büyük harf („A – “) konuşandır
const SATIR_ETIKETI = /^\s*([a-z]|\d{1,2})\s*[–-](?:\s|$)/u;
export function cumleDevami(onceler: readonly (string | undefined)[]): boolean[] {
  return onceler.map((m, i) => {
    if (i === 0) return false;
    const a = (onceler[i - 1] ?? "").trim(), b = (m ?? "").trim(), et = SATIR_ETIKETI.exec(a)?.[1];
    return !!et && SATIR_ETIKETI.exec(b)?.[1] === et && b.startsWith(a);
  });
}
/**
 * K-114 md. 5: boşluk cümlesinin en uzun bölünmez parçasının harf sayısı (bitişik noktalama dahil: „Vorstellungsgespräch.“ 21).
 * Bu ortamın tarayıcısında Almanca heceleme yok; uzun sözcük satıra sığmayınca harf ortasından bölünüyordu: punto bu sayıya göre küçülür.
 */
export function enUzunParca(...metinler: readonly (string | undefined)[]): number {
  let n = 0;
  for (const m of metinler) for (const p of (m ?? "").split(/\s+/u)) n = Math.max(n, [...p].length);
  return n;
}
/** Bu harf sayısından itibaren boşluk cümlesi uzun sözcük kuralına girer (kısa sözcüklü cümlede punto değişmez) */
export const UZUN_PARCA = 14;

/**
 * K-114 md. 8: metinde işaretle adımının uzun metni (120 harften uzun) satırlara ayrılır: her „soru – cevap“ çifti kendi satırında.
 * Cevap („– …“ ile başlayan cümle) geldikten sonra tire ile başlamayan yeni cümle yeni satır açar. Döndürülen: her parçanın satır sırası
 * (`metin.split(/(\s+)/)` parçalarıyla aynı uzunlukta). Kısa metin ya da konuşmasız metin tek satırdır.
 */
export const UZUN_ISARET_METNI = 120;
export function isaretSatirlari(parcalar: readonly string[]): number[] {
  const out: number[] = []; let satir = 0, cevapVar = false, cumleBasi = true;
  for (const p of parcalar) {
    if (!p || /^\s+$/u.test(p)) { out.push(satir); continue; }
    if (cumleBasi) {
      if (/^[–—-]$/u.test(p) || /^[–—]/u.test(p)) cevapVar = true;
      else if (cevapVar) { satir++; cevapVar = false; }
    }
    out.push(satir);
    cumleBasi = /[.!?…]["“”»«)]*$/u.test(p) || /^[–—-]$/u.test(p) ? !/^[–—-]$/u.test(p) : false;
  }
  return out;
}
/** Liste ve sohbet görünümünde çizilecek satırlar: aynı cümlenin satırlarından yalnız biri (o anki madde o cümledeyse o, cümle bittiyse sonuncusu, sonradaysa ilki) */
export function tekilSatirlar(devam: readonly boolean[], simdiki: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < devam.length;) {
    let j = i; while (j + 1 < devam.length && devam[j + 1]) j++;
    out.push(simdiki >= i && simdiki <= j ? simdiki : j < simdiki ? j : i);
    i = j + 1;
  }
  return out;
}

/**
 * Kabul listesindeki bir biçimle eşdeğer mi (saat/sayı eşdeğerliği; ümlautu unutulmuş biçim doğru sayılmaz).
 * `yazimAyir`: adım iki yazımı ayırıyorsa (K-114 md. 1: günlük ve resmî saat) eşdeğerlik değil yalnız `norm` eşitliği ölçülür.
 */
export function kabulEder(kabul: readonly string[], cevap: string, yazimAyir = false): { ok: boolean; best: string } {
  const c = cevap.trim();
  if (!c) return { ok: false, best: kabul[0]! };
  for (const k of kabul) if ((yazimAyir ? norm(k) === norm(c) : esEsit(k, c)) && !umlautEksik(k, c)) return { ok: true, best: k };
  return { ok: false, best: kabul[0]! };
}
/**
 * İki AYRI maddenin kabul biçimleri birbirine eşdeğer (`esEsit`) ama yazımı (`norm`) farklı mı: adım o iki yazımı ayırıyor demektir
 * („halb fünf“ bir satırda, „vier Uhr dreißig“ öbüründe). Aynı maddenin seçenekleri („30 €“, „30 Euro“) yazarın eşdeğer saydığı
 * biçimlerdir; adımı ayıran yapmaz (rafta 27 adım böyle; ayıran 2 adım, K-114 ölçümü).
 */
export function yazimAyiranAdim(kabuller: readonly (readonly string[])[]): boolean {
  for (let i = 0; i < kabuller.length; i++) for (let j = i + 1; j < kabuller.length; j++)
    for (const k of kabuller[i]!) for (const l of kabuller[j]!) if (norm(k) !== norm(l) && esEsit(k, l)) return true;
  return false;
}

/**
 * Kişi adının yazımı cümleyi yanlış yapmaz (sahibi, 14 Aralık: "ismi doğru yazıp yazmamamın bana ne katkısı olacak"; 13 Aralık'ta
 * yalnız tek harflik fark affediliyordu). Ad yuvasındaki sözcük nasıl yazılırsa yazılsın (en az iki harf) cevap doğru sayılır ve not
 * adın yazımını söyler. Ad yuvası: "heiße / heißt / heißen", "Name ist", "Herr", "Frau"dan hemen sonra gelen büyük harfli sözcükler;
 * "bin / ist"ten sonra yalnız ad ve soyad birlikteyse (tek sözcük meslek ya da nesne olabilir: "Ich bin Lehrer"). Fiil ve artikel
 * sonu, ümlaut, sözcük sayısı ve öteki her sözcük bu kuralın dışındadır: onlar `kabulEder` ile ölçülür. Zamir, iyelik, artikel ve
 * hitap (Sie, Ihr, Ihre, Herr, Frau …) büyük harfle yazılsa da ad değildir: yuvayı kurmaz, yuvaya yazılınca da ad sayılmaz.
 */
const YAZI_AD_ONCESI = new Set(["heiße", "heisse", "heißt", "heisst", "heißen", "heissen", "herr", "frau"]);
const AD_SOZCUGU = /^\p{Lu}[\p{Ll}-]+$/u;
const YAZILAN_AD = /^[\p{L}-]{2,}$/u;
/** Büyük harfle yazılsa da ad olmayan sözcükler: zamir, iyelik, artikel ve hitap (sen/siz ayrımı, iyelik eki ve Herr/Frau ölçülür) */
const ADDA_YOK = new Set([
  "ich", "du", "er", "sie", "es", "wir", "ihr", "mich", "dich", "sich", "uns", "euch", "ihnen", "ihm", "ihn", "mir", "dir",
  ...["mein", "dein", "sein", "ihr", "unser", "euer", "eur", "ein", "kein", "dies", "jen"].flatMap((w) => ["e", "en", "em", "er", "es", ""].map((e) => w + e)),
  "der", "die", "das", "den", "dem", "des", "herr", "herrn", "frau",
]);
const adOlabilir = (w: string) => !ADDA_YOK.has(adSade(w).toLowerCase());
const adSade = (w: string) => w.replace(/^[„"«(]+|[.,!?;:…“"»)]+$/gu, "");
export function adYazimi(kabul: readonly string[], cevap: string): { best: string; not: string } | null {
  const c = cevap.trim().split(/\s+/u);
  for (const k of kabul) {
    const s = k.trim().split(/\s+/u);
    if (s.length !== c.length) continue;
    const yuva = new Set<number>();
    for (let i = 1; i < s.length; i++) {
      const once = adSade(s[i - 1]!).toLowerCase();
      const kesin = YAZI_AD_ONCESI.has(once) || (once === "ist" && i >= 2 && adSade(s[i - 2]!).toLowerCase() === "name");
      if (!kesin && once !== "bin" && once !== "ist") continue;
      let j = i;
      while (j < s.length && AD_SOZCUGU.test(adSade(s[j]!)) && adOlabilir(s[j]!)) { j++; if (/[.!?…]$/u.test(s[j - 1]!)) break; }
      if (kesin ? j > i : j - i >= 2) for (let n = i; n < j; n++) yuva.add(n);
    }
    const fark = s.map((_, i) => i).filter((i) => adSade(s[i]!).toLowerCase() !== adSade(c[i]!).toLowerCase());
    if (!fark.length || !fark.every((i) => yuva.has(i) && YAZILAN_AD.test(adSade(c[i]!)) && adOlabilir(c[i]!))) continue;
    if (!kabulEder([k], c.map((w, i) => (fark.includes(i) ? s[i]! : w)).join(" ")).ok) continue;
    return { best: k, not: `Bu ad şöyle yazılır: ${fark.map((i) => adSade(s[i]!)).join(", ")}` };
  }
  return null;
}
/**
 * K-94: ilk harf ipucu ekrandayken ("E _ _ _ _") öğrenci ipucundaki harfi yazmadan yalnız kalanını yazabilir ("nno Quast").
 * Yazdığı kabul edilmiyor ama ipucu harfi başa eklenince ediliyorsa tamamlanmış biçim döner; değilse yazdığı aynen döner.
 */
export function ipucuylaTamamla(kabul: readonly string[], metin: string): string {
  const c = metin.trim();
  if (!c || kabulEder(kabul, c).ok) return metin;
  for (const k of kabul) { const t = (k[0] ?? "") + c; if (kabulEder([k], t).ok) return t; }
  return metin;
}
/** Kabul biçimlerinden gösterilecekler: yazımca aynı olanlar (büyük/küçük harf, noktalama) bir kez */
export function kabulBicimleri(kabul: readonly string[]): string[] {
  const out: string[] = [];
  for (const k of kabul) if (!out.some((x) => norm(x) === norm(k))) out.push(k);
  return out;
}
/**
 * K-46a md. 3, sıra bağımsız küme: aynı adımda kabul listesi aynı kümeyi taşıyan (en az iki) boşluk öğesi bir havuzdur; kümenin
 * her cevabı bir kez geçerlidir, sıra önemsizdir. Küme en az öğe sayısı kadar farklı cevap taşımalı (yoksa aynı cevap her öğede
 * gerekir ve bu küme değildir). Öğe kümede değilse null; kümedeyse üyelerin sıraları.
 */
export function boslukKumesi(g: Extract<Govde, { tur: "bosluk" }>, oge: number): number[] | null {
  const anahtar = (k: readonly string[]) => [...new Set(k.map(norm))].sort().join("\u0001");
  const a = anahtar(g.ogeler[oge]?.kabul ?? []);
  const uye = g.ogeler.map((o, i) => (anahtar(o.kabul) === a ? i : -1)).filter((i) => i >= 0);
  return uye.length >= 2 && a.split("\u0001").length >= uye.length ? uye : null;
}
/** Kümenin öteki öğelerinde doğru verilmiş cevaplar (`cevaplar`: öğe sırası → doğru sayılan biçim) */
export function kumeKullanilan(g: Extract<Govde, { tur: "bosluk" }>, oge: number, cevaplar: Readonly<Record<number, string>>): string[] {
  const k = boslukKumesi(g, oge);
  return k ? k.filter((i) => i !== oge && cevaplar[i] !== undefined).map((i) => cevaplar[i]!) : [];
}
/** Kümede bu cevap başka bir öğede zaten verildi mi ("Bunu yazdın; bir başkası.": yanlış sayılmaz, öğe açık kalır) */
export function kumeTekrar(g: Extract<Govde, { tur: "bosluk" }>, oge: number, metin: string, kullanilan: readonly string[]): boolean {
  if (!kullanilan.length || !boslukKumesi(g, oge)) return false;
  return kabulEder(kullanilan, metin).ok;
}
export const KUME_TEKRAR_NOT = "Bunu yazdın; bir başkası.";
/** Bağlam satırında (tablo, sohbet) öğenin gösterilen cevabı: kümede öğrencinin verdiği biçim, verilmediyse kümede kimsenin kullanmadığı ilk biçim */
export function ogeCevabi(g: Extract<Govde, { tur: "bosluk" }>, oge: number, cevaplar: Readonly<Record<number, string>>): string {
  const o = g.ogeler[oge]!;
  if (!boslukKumesi(g, oge)) return o.kabul[0]!;
  if (cevaplar[oge] !== undefined) return cevaplar[oge]!;
  const kume = boslukKumesi(g, oge)!;
  // henüz cevaplanmamış üyeler sırayla kalan biçimleri alır (aynı biçim iki satırda görünmez)
  const kalan = kalanKabul(o.kabul, kume.filter((i) => cevaplar[i] !== undefined).map((i) => cevaplar[i]!));
  const sira = kume.filter((i) => cevaplar[i] === undefined).indexOf(oge);
  return kalan[Math.min(Math.max(0, sira), kalan.length - 1)]!;
}
/** Kümede henüz kullanılmamış kabul biçimleri (hepsi kullanıldıysa bütün liste) */
function kalanKabul(kabul: readonly string[], kullanilan: readonly string[]): string[] {
  const k = kabul.filter((x) => !kullanilan.some((u) => esEsit(u, x)));
  return k.length ? k : [...kabul];
}
/** Uzun bağlam satırı sonuç çekmecesinde kırpılır: cümlenin boşluğa yakın kısmı kalır */
const kirpSol = (s: string, n = 44) => (s.length > n ? `…${s.slice(s.length - n).replace(/^\S*\s/, " ").trimStart()}` : s);
const kirpSag = (s: string, n = 36) => (s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, "")} …` : s);
const ayniKume = (a: readonly (string | number)[], b: readonly (string | number)[]) => { const x = new Set(a.map(String)), y = new Set(b.map(String)); return x.size === y.size && [...x].every((v) => y.has(v)); };
/** metinde_isaretle: metnin kelimeleri (noktalamasız) */
export const kelimeler = (metin: string): string[] => metin.split(/\s+/).map((w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "")).filter(Boolean);
const hedefKelimeleri = (h: readonly string[]) => [...new Set(h.flatMap((x) => kelimeler(x).map(norm)))];
export const TEKRAR_ESIK = 0.8;
/**
 * K-94: "dinle ve tekrar et"te ad ve soyadları cihazın tanıması çoğu kez başka yazar (Quast → Kwast, Brinkhoff → Brinkmann); kısa
 * cümlede tek ad cümleyi yanlış saydırıyordu. Öğrenci cümleyi söylediyse (duyulan sözcük sayısı en çok bir eksik), başka yazılan ad
 * puanı düşürmez. Ad sayılan: cümle başında olmayan büyük harfli sözcük; öncesinde Herr/Frau/heiße/bin/ist/Name ya da yine cümle
 * başında olmayan büyük harfli bir sözcük (ad + soyad) varsa. Sie/Ihr/Ihnen ad değildir (du/Sie yanlışı geçmez).
 * Almancada her ad (isim) büyük harfle yazıldığı için bu tanım "Kaffee"yi, "Lehrer"i de kapsar; o yüzden tanınmayan sözcük ancak
 * duyulanda aynı sesle başlayan, hedefte karşılığı olmayan bir sözcük varsa bağışlanır: tanıma adı benzer yazar, başka sözcükle
 * değiştirmez ("Kaffee" yerine "Tee" yanlıştır; hiç söylenmeyen ad da yanlıştır).
 */
const AD_ONCESI = new Set(["herr", "frau", "heisse", "heisst", "heissen", "bin", "ist", "sind", "name"]);
const AD_DEGIL = new Set(["sie", "ihr", "ihre", "ihren", "ihrem", "ihrer", "ihres", "ihnen"]);
const tekrarSade = (s: string) => s.toLowerCase().replace(/ß/g, "ss").replace(/[^a-zäöü]/g, "");
/** İlk ses: tanımanın sık karıştırdığı yazımlar aynı sayılır (c/q → k, v → f, y → j, ph → f; iki noktasız) */
const ilkSes = (s: string) => {
  const t = tekrarSade(s).replace(/^ph/, "f").replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u");
  const h = t[0] ?? "";
  return h === "c" || h === "q" ? "k" : h === "v" ? "f" : h === "y" ? "j" : h;
};
/** Almanca harf adları (K-101 md. 6: alfabe satırı "a be ce de e ef ge") */
const HARF_ADLARI = new Set(["a", "be", "ce", "de", "e", "ef", "ge", "ha", "i", "jot", "ka", "el", "em", "en", "o", "pe", "ku", "er", "es", "te", "u", "vau", "we", "ix", "ypsilon", "zett", "ä", "ö", "ü", "eszett"]);
const sozcukler = (s: string) => s.toLowerCase().replace(/[^\p{L}]+/gu, " ").split(" ").filter(Boolean);
/** Hedef yalnız harf adlarıysa harf dizisi ("a be ce" → a, b, c); değilse null */
export function harfAdiDizisi(hedef: string): string[] | null {
  const w = sozcukler(hedef);
  return w.length && w.every((x) => HARF_ADLARI.has(x)) ? harfler(w.join(" ")) : null;
}
/**
 * K-101 md. 6: tanıma harf adlarını harf olarak yazar („ABCDEFG“, „A B C“); hedef harf adlarıysa karşılaştırma harf harf yapılır.
 * Harf dizisi aynıysa 1; değilse null (bugünkü sözcük karşılaştırması ve eşik sürer).
 */
export function harfOrani(hedef: string, duyulan: string): 1 | null {
  const h = harfAdiDizisi(hedef);
  if (!h) return null;
  const d = harfler(duyulan) ?? harfler([...sozcukler(duyulan).join("")].join(" "));
  return d && d.join("") === h.join("") ? 1 : null;
}
export function tekrarOrani(hedef: string, duyulan: string): number {
  if (harfOrani(hedef, duyulan) === 1) return 1;
  const { words, score } = scoreHeard(hedef, duyulan);
  if (score >= TEKRAR_ESIK || !words.length) return score;
  const duy = duyulan.trim().split(/\s+/).map(tekrarSade).filter(Boolean);
  if (duy.length < words.length - 1) return score;
  const buyuk = (i: number) => /^[A-ZÄÖÜ]/.test(words[i]!.w);
  const basta = (i: number) => i === 0 || /[.!?…]$/.test(words[i - 1]!.w);
  const sade = (i: number) => tekrarSade(words[i]!.w);
  const adOlur = (i: number) => !basta(i) && buyuk(i) && !AD_DEGIL.has(sade(i));
  const ad = (i: number) => adOlur(i) && (AD_ONCESI.has(sade(i - 1)) || adOlur(i - 1));
  // duyulanda hedefte karşılığı olmayan sözcükler (her biri en çok bir adı bağışlatır)
  const kalan = [...duy];
  const cikar = (uy: (d: string) => boolean) => { const k = kalan.findIndex(uy); if (k >= 0) kalan.splice(k, 1); return k >= 0; };
  words.forEach((x, i) => {
    if (x.st === "ok") cikar((d) => d === sade(i));
    else if (x.st === "near") cikar((d) => lev(d, sade(i)) <= 2);
  });
  const puan = words.map((x, i): number => {
    if (x.st === "ok") return 1;
    if (x.st === "near") return ad(i) ? 1 : 0.5;
    return ad(i) && cikar((d) => ilkSes(d) === ilkSes(words[i]!.w)) ? 1 : 0;
  });
  return puan.reduce((t, x) => t + x, 0) / words.length;
}

/** Etiketli seçenek ("A:", "B)", "1.", "a –"): kitap seçenekleri harf ya da numarayla sıralamış; sıra karışmaz (md. 4) */
export const ETIKET = /^\s*(?:[A-Za-z]|\d{1,2})\s*[:.)–-]\s/u;
export const etiketliMi = (xs: readonly string[]) => xs.length > 1 && xs.every((x) => ETIKET.test(x));

/**
 * Eşleştirme hükmü (md. 1, 6). `s` öğrencinin bütün dokunuşlarıdır: oynatıcıda yanlış dokunuş da listeye girer, öğrenci doğrusunu
 * bulunca sıradakine geçer. Bütün doğru çiftler varsa doğrudur; yanında yanlış dokunuş da varsa "düzeltildi" (puan ilk deneme
 * oranıyla; tekrar kuyruğuna yalnız ilk denemede yanlış eşlenen çiftler). Yanlışta çekmece yalnız yanlış eşlenen çiftleri gösterir.
 */
export function esleHukmu(g: Extract<Govde, { tur: "esle" }>, s: readonly (readonly [number, number])[]): Hukum {
  const k = (p: readonly [number, number]) => `${p[0]}-${p[1]}`;
  const dogruK = new Set(g.ciftler.map(k));
  const sk = new Set(s.map(k));
  const tamam = g.ciftler.every((p) => sk.has(k(p)));
  const solDogru = (l: number) => g.ciftler.find(([a]) => a === l)?.[1];
  // ilk denemede yanlış eşlenen sol öğeler (ilk yanlış dokunuşuyla; kitap sırasıyla)
  const ilkYanlis = new Map<number, number>();
  for (const [l, r] of s) if (!dogruK.has(k([l, r])) && !ilkYanlis.has(l) && solDogru(l) !== undefined) ilkYanlis.set(l, r);
  const sollar = [...new Set(g.ciftler.map(([l]) => l))];
  const yanlisSol = sollar.filter((l) => ilkYanlis.has(l)).sort((a, b) => a - b);
  const satir = (l: number) => ({ sol: g.sol[l]!, senin: g.sag[ilkYanlis.get(l)!]!, dogru: g.sag[solDogru(l)!]! });
  const tekrar = yanlisSol.map((l) => ({ ek: `s${l}`, cevap: `${g.sol[l]} – ${g.sag[solDogru(l)!]}` }));
  const dogrusu = (yanlisSol.length ? yanlisSol : sollar).map((l) => `${g.sol[l]} – ${g.sag[solDogru(l)!]}`).join(" · ");
  if (tamam && !yanlisSol.length) return { dogru: true, dogrusu };
  const ilkOran = sollar.length ? (sollar.length - yanlisSol.length) / sollar.length : 0;
  // düzeltildi: doğru sayılır; çekmece ilk denemede karıştırılan çiftleri gösterir (neyin yanlış olduğu okunur)
  if (tamam) return { dogru: true, dogrusu, duzeltildi: true, ilkOran, tekrar, ayrinti: { tur: "esle", yanlis: yanlisSol.map(satir), dogruSayi: sollar.length - yanlisSol.length, toplam: sollar.length } };
  // eksik bırakılan (hiç eşlenmemiş) çift de yanlıştır: öğrencinin eşlemesi "—"
  const eksik = sollar.filter((l) => !ilkYanlis.has(l) && !sk.has(k([l, solDogru(l)!])));
  const yanlis = [...yanlisSol.map(satir), ...eksik.map((l) => ({ sol: g.sol[l]!, senin: "—", dogru: g.sag[solDogru(l)!]! }))];
  return {
    dogru: false, dogrusu: yanlis.map((x) => `${x.sol} – ${x.dogru}`).join(" · "), tekrar: [...tekrar, ...eksik.map((l) => ({ ek: `s${l}`, cevap: `${g.sol[l]} – ${g.sag[solDogru(l)!]}` }))],
    ayrinti: { tur: "esle", yanlis, dogruSayi: sollar.length - yanlis.length, toplam: sollar.length }
  };
}

/**
 * K-74 md. 10: kitabın tahmin adımı ("Was meinen Sie? / Was denken Sie?" ya da "dinlemeden") paketi değiştirmeden tanınır:
 * kapalı türde (seç, sırala, eşle, metinde işaretle) görünen yönerge "tahmin et" der ve Almanca yönerge kitabın tahmin
 * sorusunu taşır ya da Türkçe yönerge "dinlemeden" der. Bilmece ("Raten Sie") tahmin değildir: doğru cevabı vardır, puanlanır.
 */
const TAHMIN_TUR: ReadonlySet<string> = new Set(["sec", "sirala", "esle", "metinde_isaretle"]);
export function tahminAdimi(a: Pick<Adim, "yonerge_tr" | "govde"> & { yonerge_de?: string; gorunum?: string; oyun?: string }): boolean {
  if (!TAHMIN_TUR.has(a.govde.tur)) return false;
  const tr = yonergeMetni(a).toLocaleLowerCase("tr");
  if (!/tahmin et\b/u.test(tr)) return false;
  return /\bwas (meinen|denken) sie\b/iu.test(a.yonerge_de ?? "") || /dinlemeden/u.test(tr);
}
export const TAHMIN_NOT = "Doğrusunu sonraki adımda birlikte bulacağız.";

/** `kullanilan` (yalnız boşluk kümesi): kümenin öteki öğelerinde doğru verilmiş cevaplar */
export function degerlendir(a: Adim, oge: number, c: Cevap, kullanilan: readonly string[] = []): Hukum {
  // tahmin puanlanmaz ve doğrusu şimdi söylenmez (sonraki adım karşılaştırır)
  if (tahminAdimi(a)) { hukmEt(a, oge, c, kullanilan); return { dogru: null, tahmin: true, not: TAHMIN_NOT }; }
  return hukmEt(a, oge, c, kullanilan);
}
function hukmEt(a: Adim, oge: number, c: Cevap, kullanilan: readonly string[] = []): Hukum {
  const g = a.govde;
  if (g.tur !== c.tur) throw new Error(`tür uyuşmuyor: ${g.tur} ≠ ${c.tur}`);
  switch (g.tur) {
    case "bilgi": return { dogru: null };
    case "bosluk": {
      const o = g.ogeler[oge]!; const metin = (c as { metin: string }).metin;
      // küme öğesinde kümenin bütün cevapları geçerlidir; gösterilen doğrusu henüz kullanılmamış olanlardır (md. 2, 3)
      const kume = boslukKumesi(g, oge);
      const kabul = kume ? kabulBicimleri(kume.flatMap((i) => g.ogeler[i]!.kabul)) : o.kabul;
      // K-114 md. 1: adım günlük ve resmî saati (ya da başka iki eşdeğer yazımı) ayırıyorsa cevap yalnız aynı yazımla doğrudur
      const r = kabulEder(kabul, metin, yazimAyiranAdim(g.ogeler.map((x) => x.kabul)));
      const once = konusanAyir(o.once).metin;
      if (r.ok) return { dogru: true, dogrusu: r.best, cumle: boslukHukumCumlesi({ once, sonra: o.sonra, bitisik: o.bitisik, kabul: o.kabul }, r.best), not: yazimNotu(r.best, metin.trim()) };
      // kişi adında tek harflik yazım farkı: doğru, adın yazımı notta
      const ad = adYazimi(kabul, metin);
      if (ad) return { dogru: true, dogrusu: ad.best, cumle: boslukHukumCumlesi({ once, sonra: o.sonra, bitisik: o.bitisik, kabul: o.kabul }, ad.best), not: [yazimNotu(ad.best, metin.trim()), ad.not].filter(Boolean).join(" · ") };
      const goster = kabulBicimleri(kalanKabul(kabul, kullanilan));
      // ümlautu unutulmuş biçim doğru sayılmaz; notu tam bu yanlışı söyler (genel açıklama değil)
      const umlaut = goster.map((k) => umlautEksik(k, metin.trim())).find(Boolean);
      return {
        dogru: false, dogrusu: goster[0]!, cumle: boslukHukumCumlesi({ once, sonra: o.sonra, bitisik: o.bitisik, kabul: o.kabul }, goster[0]!), ...(umlaut ? { not: umlaut } : {}),
        ayrinti: { tur: "bosluk", once: kirpSol(once.trim()), senin: metin.trim(), dogrular: goster.slice(0, KABUL_GOSTER), fazla: goster.length > KABUL_GOSTER, sonra: kirpSag((o.sonra ?? "").trim()) }
      };
    }
    case "sec": {
      const o = g.ogeler[oge]!; const s = (c as { secilen: number[] }).secilen;
      const d = o.dogru.map((i) => o.secenekler[i]!).join(", ");
      const cumle = o.soru_de && /_{2,}/.test(o.soru_de) && o.dogru.length === 1 ? bosluklu(o.soru_de.replace(/_{2,}/, o.secenekler[o.dogru[0]!]!)) : undefined;
      const dogru = ayniKume(s, o.dogru);
      // çoklu seçimde yanlış: "işaretledin ama yanlış" ve "kaçırdın" ayrı (md. 1); doğrusu yalnız kaçırılanlar
      if (!dogru && (o.dogru.length > 1 || s.length > 1)) {
        const yanlis = [...new Set(s)].filter((i) => !o.dogru.includes(i)).map((i) => o.secenekler[i]!), kacan = o.dogru.filter((i) => !s.includes(i)).map((i) => o.secenekler[i]!);
        return { dogru, dogrusu: (kacan.length ? kacan : o.dogru.map((i) => o.secenekler[i]!)).join(", "), cumle, ayrinti: { tur: "sec", yanlis, kacan } };
      }
      return { dogru, dogrusu: d, cumle };
    }
    case "esle": {
      return esleHukmu(g, (c as { ciftler: [number, number][] }).ciftler);
    }
    case "sirala": {
      const s = (c as { sira: number[] }).sira; const d = g.dogru.map((i) => g.parcalar[i]!).join(" ");
      return { dogru: s.length === g.dogru.length && s.every((x, i) => x === g.dogru[i] || g.parcalar[x] === g.parcalar[g.dogru[i]!]), dogrusu: d, cumle: bosluklu(d) };
    }
    case "metinde_isaretle": {
      const s = (c as { secilen: string[] }).secilen;
      return { dogru: ayniKume(s.map(norm), hedefKelimeleri(g.hedefler)), dogrusu: g.hedefler.join(", ") };
    }
    case "dikte": {
      const k = g.cumleler[oge]!; const metin = (c as { metin: string }).metin;
      const r = kabulEder([k], metin);
      // diktede de kişi adının yazımı cümleyi yanlış yapmaz (not adın yazımını söyler)
      const ad = r.ok ? null : adYazimi([k], metin);
      if (ad) return { dogru: true, dogrusu: k, cumle: k, not: ad.not };
      return { dogru: r.ok, dogrusu: k, cumle: k, not: r.ok ? yazimNotu(k, metin.trim()) : undefined };
    }
    case "tekrarla": {
      const k = g.satirlar[oge]!; const d = (c as { duyulan: string }).duyulan.trim();
      // K-74 md. 7: tanımasız "Söyledim": satır ekranda zaten yazılı; sonuçta "Örnek cevap" diye yinelenmez (aynı şey ekranda bir kez)
      if (!d) return { dogru: null, cumle: k };
      const oran = tekrarOrani(k, d);
      return { dogru: oran >= TEKRAR_ESIK, dogrusu: k, cumle: k, oran };
    }
    case "yaz": {
      const metin = (c as { metin: string }).metin; const eksik = eksikZorunlu(metin, g.zorunlu ?? []);
      return { dogru: null, dogrusu: g.model_de, not: eksik.length ? `Şunları da kullanmayı dene: ${eksik.join(", ")}` : undefined };
    }
    case "konus": return { dogru: null, dogrusu: g.model_de };
    case "partner": return { dogru: null };
  }
}

/** Testlerin ve e2e'nin doğru cevabı: ekranın kendisi bunu bilmez, yalnız `data-cevap` (e2e derlemesi) taşır */
export function dogruCevap(a: Adim, oge: number, kullanilan: readonly string[] = []): Cevap {
  const g = a.govde;
  switch (g.tur) {
    case "bilgi": return { tur: "bilgi" };
    case "bosluk": return { tur: "bosluk", metin: kalanKabul(g.ogeler[oge]!.kabul, kullanilan)[0]! };
    case "sec": return { tur: "sec", secilen: [...g.ogeler[oge]!.dogru] };
    case "esle": return { tur: "esle", ciftler: g.ciftler.map(([l, r]) => [l, r] as [number, number]) };
    case "sirala": return { tur: "sirala", sira: [...g.dogru] };
    case "metinde_isaretle": return { tur: "metinde_isaretle", secilen: hedefKelimeleri(g.hedefler) };
    case "dikte": return { tur: "dikte", metin: g.cumleler[oge]! };
    case "tekrarla": return { tur: "tekrarla", duyulan: g.satirlar[oge]! };
    case "yaz": return { tur: "yaz", metin: g.model_de };
    case "konus": return { tur: "konus", kaydedildi: true };
    case "partner": return { tur: "partner", ogrenciTur: g.en_az_tur };
  }
}

/* ---------- Partner ---------- */
/** Konuşma `en_az_tur` öğrenci cevabına ulaşınca bitirilebilir */
export const partnerBitebilir = (g: Extract<Govde, { tur: "partner" }>, ogrenciTur: number) => ogrenciTur >= g.en_az_tur;
/** Hedef kalıplardan konuşmada kullanılanlar (çevrimdışı raporun yerel ölçümü) */
export function kullanilanKaliplar(kaliplar: readonly string[], ogrenciSatirlari: readonly string[]): { kalip: string; kullandi: boolean }[] {
  const t = ` ${norm(ogrenciSatirlari.join(" "))} `;
  return kaliplar.map((k) => {
    // kalıptaki "…" ve köşeli yer tutucular atılır: "Ich hätte gern …" → "ich haette gern"
    const ozu = norm(k.replace(/…|\.\.\.|\[[^\]]*\]/g, " "));
    return { kalip: k, kullandi: !!ozu && t.includes(` ${ozu} `) };
  });
}

/* ---------- Destek basamağı (bosluk) ---------- */
/** 0 şıktan seç (en çok destek) · 1 havuzdan yerleştir · 2 ilk harf ipucu · 3 serbest yaz */
export type Basamak = 0 | 1 | 2 | 3;
export const BASAMAK_AD = ["sec", "yerlestir", "ipucu", "serbest"] as const;
export const DESTEK_ALT = 0.8;
export const DESTEK_UST = 0.9;
/**
 * Bir `bosluk` adımı bitince: o adımdaki ilk deneme doğru oranı %80'in altındaysa bir basamak destek artar (basamak bir
 * azalır), %90'ın üstündeyse destek azalır (basamak bir artar); arada aynı kalır. Sınırlar 0 ve 3.
 */
export function destekGuncelle(b: Basamak, ilkDeneme: readonly boolean[]): Basamak {
  if (!ilkDeneme.length) return b;
  const oran = ilkDeneme.filter(Boolean).length / ilkDeneme.length;
  if (oran < DESTEK_ALT) return Math.max(0, b - 1) as Basamak;
  if (oran > DESTEK_UST) return Math.min(3, b + 1) as Basamak;
  return b;
}
export const basamakGecerli = (n: unknown): n is Basamak => n === 0 || n === 1 || n === 2 || n === 3;

/** Tohumlu karıştırma (aynı tohum aynı sıra: öğrenci ekrana dönünce şıklar yer değiştirmez) */
export function karistir<T>(x: readonly T[], tohum: string): T[] {
  let h = 2166136261;
  for (const ch of tohum) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const r = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  const o = [...x];
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j]!, o[i]!]; }
  return o;
}
/** Seçim şıklarının ekran sırası (K-13): iki şıklı soru da tohumlu karışır (paket doğruyu çoğu kez ilk sıraya yazar);
 *  yalnız richtig/falsch ve ja/nein çiftleri kitaptaki olağan sırada durur (richtig, ja önce): sıra cevabı ele vermez */
const SABIT_SIK: Record<string, number> = { richtig: 0, ja: 0, falsch: 1, nein: 1 };
export function secimSirasi(secenekler: readonly string[], tohum: string): number[] {
  const n = secenekler.map((_, i) => i);
  const sabit = secenekler.map((s) => SABIT_SIK[s.trim().toLowerCase()]);
  if (sabit.every((x) => x !== undefined)) return n.sort((a, b) => sabit[a]! - sabit[b]! || a - b);
  if (etiketliMi(secenekler)) return n;
  return secenekler.length > 1 ? karistir(n, tohum) : n;
}
/** Şık basamağı: doğru biçim + havuzdan ya da öteki öğelerin cevaplarından en çok iki çeldirici; çeldirici yoksa null */
export function boslukSecenekleri(g: Extract<Govde, { tur: "bosluk" }>, oge: number, tohum: string, kullanilan: readonly string[] = []): string[] | null {
  // kümede doğru şık henüz kullanılmamış cevaptır; kümenin öteki cevapları da doğru sayılacağından çeldirici olmaz
  const dogru = kalanKabul(g.ogeler[oge]!.kabul, kullanilan)[0]!;
  const aday = [...(g.havuz ?? []), ...g.ogeler.map((o) => o.kabul[0]!)];
  const gorulen = new Set([norm(dogru), ...(boslukKumesi(g, oge) ? g.ogeler[oge]!.kabul.map(norm) : [])]);
  const celdirici: string[] = [];
  for (const a of karistir(aday, `${tohum}:c`)) { const n = norm(a); if (!n || gorulen.has(n)) continue; gorulen.add(n); celdirici.push(a); if (celdirici.length === 2) break; }
  return celdirici.length ? karistir([dogru, ...celdirici], `${tohum}:s`) : null;
}
/** Yerleştirme havuzu: paketin havuzu ya da bütün öğelerin cevapları (en az iki farklı taş yoksa null) */
export function boslukHavuzu(g: Extract<Govde, { tur: "bosluk" }>, tohum: string, kullanilan: readonly string[] = []): string[] | null {
  // küme öğeleri aynı kabulü taşır: havuzda kümenin bütün cevapları yer alır (yoksa ikinci öğenin cevabı havuzda olmazdı)
  const h = g.havuz?.length ? g.havuz : g.ogeler.flatMap((o, i) => (boslukKumesi(g, i) ? kabulBicimleri(o.kabul) : [o.kabul[0]!]));
  // büyük/küçük harf farkı ayrı taş: cümle başındaki "Möchten" ile ortadaki "möchten" ikisi de yerleştirilebilsin
  // K-74 md. 2: kümede her kart bir kez: kümenin öteki öğelerinde yerleştirilmiş kart havuzdan kalkar
  const tekil = [...new Set(h)].filter((x) => !kullanilan.some((u) => esEsit(u, x)));
  return tekil.length >= 2 ? karistir(tekil, `${tohum}:h`) : null;
}
/**
 * K-74 md. 3: dikte ipucu o anki cümleden hesaplanır (önceden her öğede ilk cümlenin sayısı kalıyordu); birden çok cümlede
 * hangi cümlenin istendiği "2 / 3. cümle" diye söylenir.
 */
export function dikteIpucu(g: Extract<Govde, { tur: "dikte" }>, oge: number): { kelime: number; sira: string | null } {
  const i = Math.min(Math.max(0, oge), Math.max(0, g.cumleler.length - 1));
  return { kelime: kelimeler(g.cumleler[i] ?? "").length, sira: g.cumleler.length > 1 ? `${i + 1} / ${g.cumleler.length}. cümle` : null };
}
/** İlk harf ipucu: "m _ _ _ _" (kelime aralarındaki boşluk korunur) */
export const ilkHarf = (k: string) => k.split(" ").map((w, i) => (i === 0 ? w[0] + " _".repeat(Math.max(0, w.length - 1)) : "_ ".repeat(w.length).trim())).join("   ");
/** Öğenin gerçekten kullanılabilecek basamağı: şık ya da havuz kurulamıyorsa ipucuna iner */
export function etkinBasamak(b: Basamak, g: Extract<Govde, { tur: "bosluk" }>, oge: number, tohum: string, kullanilan: readonly string[] = []): Basamak {
  if (b === 0 && !boslukSecenekleri(g, oge, tohum, kullanilan)) return 2;
  if (b === 1 && !boslukHavuzu(g, tohum, kullanilan)) return 2;
  return b;
}

/* ---------- Kaldığı yer ---------- */
export type Konum = {
  surum: 1;
  /** sıradaki ekranın sırası (ekranlar() dizisinde) */
  ekran: number;
  /** ekran anahtarı → ilk (ve tek) denemenin sonucu; null puansız */
  sonuc: Record<string, boolean | null>;
  puan: number;
  basamak: Basamak;
  /** doğru tamamlanan Almanca cümleler (sırasıyla, tekil) */
  cumleler: string[];
  /** K-125: ilk denemesi yanlış olup sonra doğru tamamlanan cümleler (gün sonunda adayların başına gelir; eski kayıtta yok) */
  yanlis?: string[];
  bitti: boolean;
  /** bölüm sonunda seçilen "bugünün üç cümlesi" */
  uc?: string[];
};
export const konumAnahtari = (seviye: string, unite: number, harf: string) => `kitap-oyna:${seviye}:u${String(unite).padStart(2, "0")}:${harf}`;
export const yeniKonum = (basamak: Basamak = 1): Konum => ({ surum: 1, ekran: 0, sonuc: {}, puan: 0, basamak, cumleler: [], bitti: false });
export function konumGecerli(x: unknown): x is Konum {
  const k = x as Konum;
  return !!k && typeof k === "object" && k.surum === 1 && Number.isInteger(k.ekran) && k.ekran >= 0 && typeof k.sonuc === "object" && k.sonuc !== null
    && typeof k.puan === "number" && basamakGecerli(k.basamak) && Array.isArray(k.cumleler) && (k.yanlis === undefined || Array.isArray(k.yanlis)) && typeof k.bitti === "boolean";
}
/** Kayıtlı konum bu bölüme uyar mı: ekran sırası dizinin içinde (paket değiştiyse baştan) */
export function konumUyar(k: Konum | undefined, toplam: number): Konum | undefined {
  if (!k || !konumGecerli(k)) return undefined;
  if (k.ekran > toplam) return undefined;
  return k.ekran === toplam ? { ...k, bitti: true } : k;
}
/** İlk oynanmamış ekranın sırası (`bas`tan başlayarak; anahtarı sonuçlarda olmayan); kalmadıysa dizinin boyu */
export function siradakiEkran(dizi: readonly Ekran[], sonuc: Konum["sonuc"], bas = 0): number {
  for (let i = Math.max(0, bas); i < dizi.length; i++) if (!(dizi[i]!.anahtar in sonuc)) return i;
  return dizi.length;
}
/**
 * K-94: kayıtlı konumu paketin bugünkü ekran dizisine oturtur. Paket güncellenince (araya adım eklenir ya da çıkar) sıra numarası
 * kayar; bu yüzden kayıt "bitti" diyorsa, sıra dizinin dışındaysa ya da gösterdiği ekran zaten oynanmışsa oturum ilk oynanmamış
 * ekrandan sürer. "Bitti" yalnız dizinin bütün ekranları oynandıysa kalır (bitmiş güne sonradan eklenen adım kaybolmaz).
 */
export function konumEsle(k: Konum | undefined, dizi: readonly Ekran[]): Konum | undefined {
  if (!k || !konumGecerli(k)) return undefined;
  const yerinde = !k.bitti && k.ekran < dizi.length && !(dizi[k.ekran]!.anahtar in k.sonuc);
  const ekran = yerinde ? k.ekran : siradakiEkran(dizi, k.sonuc);
  return { ...k, ekran, bitti: ekran >= dizi.length };
}
export const DOGRU_PUAN = 10;
export const ACIK_PUAN = 5;
/** Düzeltilen adım doğru sayılır, puanı ilk deneme oranıyla azalır (en az 1) */
export const hukumPuani = (h: Hukum) => (h.dogru === true ? (h.duzeltildi ? Math.max(1, Math.round(DOGRU_PUAN * (h.ilkOran ?? 0))) : DOGRU_PUAN) : h.dogru === null ? ACIK_PUAN : 0);

/**
 * Ekranın sonucu yazılır ve sıradaki ekrana geçilir. Aynı ekrana ikinci kez sonuç yazılmaz (ilk deneme sayılır).
 * `bosluk` adımının son öğesinde destek basamağı o adımın ilk deneme oranına göre güncellenir.
 */
export function ilerle(k: Konum, dizi: readonly Ekran[], adimlar: readonly Adim[], h: Hukum): Konum {
  const e = dizi[k.ekran];
  if (!e || k.bitti) return k;
  const ilk = !(e.anahtar in k.sonuc);
  const sonuc = ilk ? { ...k.sonuc, [e.anahtar]: h.ilkYanlis ? false : h.dogru } : k.sonuc;
  const puan = k.puan + (ilk ? hukumPuani(h) : 0);
  const a = adimlar[e.adim]!;
  // K-125: sıralama adımının birleşik cevabı ("Ich – gehe – nach – Hause" dizilişi) aday olmaz; seslenmesi değişmez
  const aday = h.dogru !== false && !!h.cumle && a.govde.tur !== "sirala" && ucAdayMi(h.cumle);
  const cumleler = aday && !k.cumleler.includes(h.cumle!) ? [...k.cumleler, h.cumle!] : k.cumleler;
  const yanlis = aday && ilk && h.ilkYanlis && !(k.yanlis ?? []).includes(h.cumle!) ? [...(k.yanlis ?? []), h.cumle!] : k.yanlis;
  let basamak = k.basamak;
  const sonOge = e.oge === ogeSayisi(a.govde) - 1;
  if (a.govde.tur === "bosluk" && sonOge) {
    const ilkler = dizi.filter((x) => x.adim === e.adim).map((x) => sonuc[x.anahtar]).filter((v): v is boolean => typeof v === "boolean");
    basamak = destekGuncelle(k.basamak, ilkler);
  }
  // K-94: ilk kez oynanan ekrandan sonra sıradaki, oynanmamış ilk ekrandır (önce ileride, yoksa geride kalan); olağan akışta bu
  // bir sonraki ekrandır. Yeniden oynanan ekranda (quiz "Yeniden oyna") sıra düz ilerler; dizinin sonunda yine oynanmamışa bakılır.
  const ileri = ilk ? siradakiEkran(dizi, sonuc, k.ekran + 1) : k.ekran + 1;
  const ekran = ileri < dizi.length ? ileri : siradakiEkran(dizi, sonuc);
  return { ...k, ekran, sonuc, puan, cumleler, ...(yanlis ? { yanlis } : {}), basamak, bitti: ekran >= dizi.length };
}

/* ---------- Özet ---------- */
export type Ozet = { dogru: number; toplam: number; oran: number; puan: number; gecti?: boolean };
export function ozet(k: Konum, b?: Pick<KitapBolumT, "test">): Ozet {
  const v = Object.values(k.sonuc).filter((x): x is boolean => typeof x === "boolean");
  const dogru = v.filter(Boolean).length, toplam = v.length;
  const oran = toplam ? dogru / toplam : 1;
  // TEST bölümü: kitabın geçme eşiği (toplamın oranı olarak) doğru oranına uygulanır
  return { dogru, toplam, oran, puan: k.puan, ...(b?.test ? { gecti: oran >= b.test.gecme_esigi / b.test.toplam } : {}) };
}
/**
 * Bugünün üç cümlesi: en çok üç, seçim sırası korunur. Seçili cümleye dokunmak onu bırakır; üçü doluyken başka bir cümleye
 * dokunmak en eski seçimin yerine onu alır (öğrenci önce birini bırakmak zorunda kalmaz: liste hazır seçili açılıyor).
 */
export function ucSec(secili: readonly string[], cumle: string): string[] {
  if (secili.includes(cumle)) return secili.filter((c) => c !== cumle);
  return secili.length >= 3 ? [...secili.slice(secili.length - 2), cumle] : [...secili, cumle];
}
/** Ünite bitti mi: paketin bütün bölümleri bitmiş */
export const uniteBitti = (p: Pick<Paket, "bolumler">, konumlar: Record<string, Konum | undefined>) => p.bolumler.every((b) => konumlar[b.harf]?.bitti === true);
/** Bölümden sonraki bölüm (yoksa null) */
export function sonrakiBolum(p: Pick<Paket, "bolumler">, harf: string): string | null {
  const i = p.bolumler.findIndex((b) => b.harf === harf);
  return i >= 0 && i + 1 < p.bolumler.length ? p.bolumler[i + 1]!.harf : null;
}
/** Kitap sayfası etiketi: "kitapta: s. 10" */
export function sayfaEtiketi(a: Pick<Adim, "kaynak" | "sayfa">, seviye?: string): string | null {
  if (a.kaynak === "ek" || !a.sayfa) return null;
  // A1'de `sayfa` PDF sırasıdır, basılı sayfa değil: sayı gösterilmez (K-4b md. 2)
  if (seviye === "A1") return a.kaynak === "kb" ? "kitapta" : "alıştırma kitabında";
  return a.kaynak === "kb" ? `kitapta: s. ${a.sayfa}` : `alıştırma kitabında: s. ${a.sayfa}`;
}

/* ---------- K-4 düzeltme turu: sunum yardımcıları (saf) ---------- */
/** Türkçe açıklamadaki Almanca alıntılar („…“ ya da "…"): bilgi ekranında büyük Almanca satır olarak gösterilir */
export function alintilar(metin = ""): string[] {
  const out: string[] = [];
  for (const m of metin.matchAll(/[„"“]([^„"“”]{2,80})[“”"]/gu)) { const s = m[1]!.trim(); if (s && !out.includes(s)) out.push(s); }
  return out;
}
/** K-106 md. 3: adımın dökümü (`dokum_de`) varsa yalnız dökümde geçen alıntı Almanca satırdır; dökümde geçmeyen tırnaklı söz
 *  (Türkçe özetteki Türkçe söz) özet metninde düz yazı kalır. Karşılaştırma küçük harfle, noktalama atılarak. Dökümsüz adım değişmez */
export function dokumAlintilari(al: readonly string[], dokum?: string | null): string[] {
  const sade = (s: string) => ` ${s.toLocaleLowerCase("de").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  if (!dokum?.trim()) return [...al];
  const d = sade(dokum);
  return al.filter((a) => sade(a).trim() !== "" && d.includes(sade(a)));
}
/** Partner ve konuşma sahnesinin mekânı: durum metnindeki kelimelerden (bilinmiyorsa yok; sahne çizimsiz kalır) */
export type SahneMekan = "kafe" | "praxis" | "baeckerei" | "buero" | "haus";
// K-114 md. 2: sözcük sınırı harf sınıfıyla (`\b` Türkçe harfi sözcük harfi saymaz: „şirkette“ hiç eşleşmiyordu; „şirket kurmak“ yer değildir). Ev
// yalnız yer bildiren biçimle („evde“, „evine“, „komşu“) ve yalnız ilk metinden (durum ya da yönerge) çıkar: „ev ayırtmak“, „ev
// arkadaşı“, „tatil evi“, „oda“ (otel odası) yer değildir; partnerin rol metni onun hayatını anlatır („yağmur yağarsa evde kalır“).
const MEKAN_KURAL: [SahneMekan, RegExp, boolean][] = [
  ["praxis", /(?<!\p{L})(doktor|muayene|eczane|hastane|hekim|praxis)/iu, false],
  ["baeckerei", /(?<!\p{L})(fırın|ekmek|pastane|bäckerei)/iu, false],
  ["kafe", /(?<!\p{L})(kafe|café|kahve|restoran|lokanta|garson|bistro)/iu, false],
  ["buero", /(?<!\p{L})(iş yeri|işyeri|ofis|büro|şirket(?:te|inde)|patron|toplantı|iş arkadaş)/iu, false],
  ["haus", /(?<!\p{L})(evde|evinde|evine|ev arkadaş|daire|komşu|wohnung)/iu, true]
];
/** Durum sahneyi kursa koyuyorsa („Kursta …“) başka yer etiketi çıkmaz: kursun çizimi yok, sözü geçen şirket ya da ev sahne değildir */
const KURSTA = /(?<!\p{L})kursta(?!\p{L})/iu;
export function mekanBul(...metinler: (string | undefined)[]): SahneMekan | undefined {
  const t = metinler.filter(Boolean).join(" "), ilk = metinler.find(Boolean) ?? "";
  if (KURSTA.test(ilk)) return undefined;
  return MEKAN_KURAL.find(([, r, yalnizIlk]) => r.test(yalnizIlk ? ilk : t))?.[0];
}
/** Eşleştirmede sıradaki sol öğe: istenen (`tercih`) hâlâ eşleşmemişse o, değilse kitap sırasıyla ilk eşleşmemiş */
export function esleSiradaki(solSayisi: number, biten: readonly number[], tercih: number | null = null): number | null {
  if (tercih !== null && tercih >= 0 && tercih < solSayisi && !biten.includes(tercih)) return tercih;
  for (let i = 0; i < solSayisi; i++) if (!biten.includes(i)) return i;
  return null;
}
/**
 * Eşleştirmede sağdaki öğe kapandı mı (yeşil ve dokunulmaz): o öğeye giden bütün çiftler bitince. Eşi olmayan sağ öğe (kitabın
 * fazladan verdiği seçenek) hiçbir zaman kapanmaz: boş listede `every` doğru döndüğü için baştan yeşil ve işaretli görünüyordu (K-91).
 */
export function esleSagKapali(ciftler: readonly (readonly [number, number])[], biten: readonly (readonly [number, number])[], r: number): boolean {
  const gelen = ciftler.filter(([, b]) => b === r);
  return gelen.length > 0 && gelen.every(([a]) => biten.some(([x, y]) => x === a && y === r));
}
/**
 * Kırpımın ölçeği (saf): kutuyu W×H alana sığdıran sayfa genişliği (px) ve sayfanın kayması; kutu ortada, çevresi görünür.
 * `oran` sayfanın boy/en oranı. Dönen `kutu` kutunun ekrandaki yeri (spot ışığı).
 */
export function kirpimSigdir(k: readonly [number, number, number, number], W: number, H: number, oran: number) {
  const [x, y, w, h] = k;
  const P = Math.max(1, Math.min(W / Math.max(w, 0.01), H / Math.max(h * oran, 0.01)));
  const kw = w * P, kh = h * P * oran;
  const sol = W / 2 - (x + w / 2) * P, ust = H / 2 - (y + h / 2) * P * oran;
  return { sayfaEn: P, sayfaBoy: P * oran, sol, ust, kutu: { sol: (W - kw) / 2, ust: (H - kh) / 2, en: kw, boy: kh } };
}

/* ---------- K-4b: gün oturumu, ilerleme kaydı, test puanı ---------- */
/** Gün oturumunun kaldığı yeri: gün başına ayrı anahtar (bölüm konumlarından bağımsız) */
export const gunKonumAnahtari = (seviye: string, unite: number, gun: number) => `kitap-oyna:${seviye}:u${String(unite).padStart(2, "0")}:gun${gun}`;
/** Bir adımın ekranlarındaki ilk deneme sonuçları (puansız ekranlar sayılmaz) */
function adimIlkleri(dizi: readonly Ekran[], sonuc: Konum["sonuc"], adimSira: number): boolean[] {
  return dizi.filter((x) => x.adim === adimSira).map((x) => sonuc[x.anahtar]).filter((v): v is boolean => typeof v === "boolean");
}
/** Adımın doğru oranı (0..1): puanlı ekranı yoksa undefined */
export function adimOrani(dizi: readonly Ekran[], sonuc: Konum["sonuc"], adimSira: number): number | undefined {
  const v = adimIlkleri(dizi, sonuc, adimSira);
  return v.length ? v.filter(Boolean).length / v.length : undefined;
}
/** Kitap puanı: adımın `puan`ı × doğru oranı (puanı ya da oranı yoksa 0) */
export const adimPuani = (a: Pick<Adim, "puan">, oran: number | undefined) => (a.puan && oran !== undefined ? Math.round(a.puan * oran * 100) / 100 : 0);
/**
 * Ekran geçilince: adımın son ekranıysa ilerleme kaydına yazılacak sonuç (tamam, oran, puan); değilse null.
 * `k` geçişten SONRAKİ konum (sonuç yazılmış).
 */
export function adimBitisi(k: Konum, dizi: readonly Ekran[], adimlar: readonly Adim[], gecilen: number): { id: string; tamam: true; oran?: number; puan?: number } | null {
  const e = dizi[gecilen];
  if (!e) return null;
  const a = adimlar[e.adim]!;
  if (e.oge !== ogeSayisi(a.govde) - 1) return null;
  const oran = adimOrani(dizi, k.sonuc, e.adim);
  return { id: a.id, tamam: true, ...(oran !== undefined ? { oran } : {}), ...(a.puan ? { puan: adimPuani(a, oran) } : {}) };
}

export type TestAlani = NonNullable<Adim["test_alani"]>;
export const TEST_ALANLARI: readonly TestAlani[] = ["kelime", "dilbilgisi", "iletisim"];
export const TEST_ALANI_TR: Record<TestAlani, string> = { kelime: "Kelime", dilbilgisi: "Dil bilgisi", iletisim: "İletişim" };
/** Alan rengi: toplamın %80'i ve üstü yeşil, %50'si ve üstü sarı, altı kırmızı (kitabın kendini değerlendirme ışıkları) */
export type Isik = "yesil" | "sari" | "kirmizi";
export const isik = (puan: number, toplam: number): Isik => (!toplam ? "yesil" : puan / toplam >= 0.8 ? "yesil" : puan / toplam >= 0.5 ? "sari" : "kirmizi");
export type TestPuani = { puan: number; toplam: number; esik: number; gecti: boolean; alanlar: { alan: TestAlani; puan: number; toplam: number; isik: Isik }[] };
/**
 * TEST bölümünün kitap puanı: her adım `puan × doğru oranı`; eşik `gecme_esigi` puan üstünden. `test_alani` taşıyan adım
 * varsa (A1) alanlar ayrı toplanır (kelime, dil bilgisi, iletişim). Bölümde `test` yoksa null.
 */
export function testPuani(b: Pick<KitapBolumT, "adimlar" | "test">, sonuc: Konum["sonuc"], dizi: readonly Ekran[] = ekranlar(b)): TestPuani | null {
  if (!b.test) return null;
  let puan = 0;
  const alan = new Map<TestAlani, { puan: number; toplam: number }>();
  b.adimlar.forEach((a, i) => {
    const p = adimPuani(a, adimOrani(dizi, sonuc, i));
    puan += p;
    if (a.test_alani && a.puan) { const x = alan.get(a.test_alani) ?? { puan: 0, toplam: 0 }; x.puan += p; x.toplam += a.puan; alan.set(a.test_alani, x); }
  });
  puan = Math.round(puan * 100) / 100;
  const alanlar = TEST_ALANLARI.filter((x) => alan.has(x)).map((x) => { const v = alan.get(x)!; const p = Math.round(v.puan * 100) / 100; return { alan: x, puan: p, toplam: v.toplam, isik: isik(p, v.toplam) }; });
  return { puan, toplam: b.test.toplam, esik: b.test.gecme_esigi, gecti: puan >= b.test.gecme_esigi, alanlar };
}
/** Döküm (`medya.dokum_de`) ne zaman açılabilir: kapalı türde yalnız cevaptan sonra; `bilgi` ve açık türlerde baştan */
export const dokumAcilabilir = (a: Pick<Adim, "govde" | "medya">, cevaplandi: boolean): boolean =>
  !!a.medya?.dokum_de && (!(["bosluk", "sec", "esle", "sirala", "metinde_isaretle", "dikte"] as const).some((t) => t === a.govde.tur) || cevaplandi);
/** Uzun oturum: 10'dan çok adımda Raute dizisi yerine ince çubuk ve "n / N" (12 Raute 430 px satıra sığmıyordu) */
export const UZUN_OTURUM = 10;

/* ---------- K-23: önceki yazı üstte (Y-kuralları y4) ---------- */
/** Öğrencinin bir `yaz` adımında gönderdiği metnin kaydı: adım başına ayrı anahtar (bölüm ve gün konumundan bağımsız) */
export const yaziAnahtari = (seviye: string, unite: number, adimId: string) => `kitap-yazi:${seviye}:u${String(unite).padStart(2, "0")}:${adimId}`;
/** Yazma alanının üstünde duran kart: öğrencinin kendi metni ya da (yazmamışsa) o adımın model metni ("Örnek") */
export type OncekiYazi = { adimId: string; metin: string; ornek: boolean };
/**
 * `yaz.onceki` varsa kartın metni: kayıtlı (boş olmayan) öğrenci metni, yoksa gösterilen adımın `model_de`'si.
 * Alan yoksa, gösterilen adım pakette yoksa ya da `yaz` değilse null (bugünkü düzen).
 */
export function oncekiYazi(g: Extract<Govde, { tur: "yaz" }>, adimlar: readonly Pick<Adim, "id" | "govde">[], kayitli: string | null | undefined): OncekiYazi | null {
  if (!g.onceki) return null;
  const a = adimlar.find((x) => x.id === g.onceki);
  if (!a || a.govde.tur !== "yaz") return null;
  const k = typeof kayitli === "string" ? kayitli.trim() : "";
  return k ? { adimId: a.id, metin: k, ornek: false } : { adimId: a.id, metin: a.govde.model_de, ornek: true };
}
/** Düzeltme isteyen yönerge ("Metnini düzelt", "yeniden yaz", "gözden geçir"): yazma alanı öğrencinin önceki metniyle dolu açılır */
export const DUZELTME_YONERGE = /düzelt|yeniden yaz|baştan yaz|gözden geçir|iyileştir|geliştir/i;
export const duzeltmeAdimi = (yonergeTr: string) => DUZELTME_YONERGE.test(yonergeTr);
/** Yazma alanının ilk değeri: düzeltme adımında öğrencinin kendi önceki metni (model metin alana konmaz; o kartta okunur) */
export const yaziBaslangic = (o: OncekiYazi | null, duzeltme: boolean): string => (o && duzeltme && !o.ornek ? o.metin : "");
