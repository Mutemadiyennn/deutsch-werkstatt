/**
 * "Ders: …" kartı (K-13 Ek md. 5, hedef 16; K-18 madde 3): bilgi adımının yönergesi "Ders:" ile başlıyorsa açıklama sayfa sayfa
 * açılır, her satır bir fikir. Saf işlevler: ders mi, sayfalar ve satır içi Almanca parçalar.
 */
import { alintilar } from "./kitapOyna.ts";

export type DersSayfaTur = "ornek" | "kural" | "karsilastir" | "hata" | "zaman" | "not";
export type DersSayfa = {
  tur: DersSayfaTur;
  /** "Sırada: …" satırında ve sayfa etiketinde */ baslik: string;
  /** Türkçe metin (etiketsiz; satır içi Almanca „…“ içinde kalır) */ metin: string;
  /** büyük, dinlenir Almanca örnekler (örnek sayfası) */ ornekler: string[];
  /** dokunulur ve dinlenir biçim karoları (kural sayfası) */ bicimler: string[];
};

export const DERS_BASLIK: Record<DersSayfaTur, string> = {
  ornek: "Örnekler", kural: "Kural", karsilastir: "Türkçeyle farkı", hata: "Sık yapılan hata", zaman: "Ne zaman kullanılır", not: "Bir not daha",
};

/** yönerge "Ders:" ile başlıyor mu (biçim notundan sonra); başlığın "Ders:"ten sonraki kısmını verir */
export function dersBasligi(yonerge: string): string | null {
  const m = /^(?:\[[^\]]*\]\s*)*Ders\s*:\s*(.+)$/u.exec(yonerge.trim());
  return m ? m[1]!.trim() : null;
}

const ETIKET: [RegExp, DersSayfaTur | "bicim"][] = [
  [/^kural\s*:\s*/iu, "kural"],
  [/^biçimler\s*:\s*/iu, "bicim"],
  [/^(sık hata|dikkat)\s*:\s*/iu, "hata"],
  [/^ne zaman\s*:\s*/iu, "zaman"],
];

/**
 * biçim satırı („ich heiße … · mein Name ist …“) → karolar. Satırda alıntı varsa yalnız alıntıların içi karo olur (yarım 9: „…“; özel
 * olanlar: „…“ satırında Türkçe "özel olanlar:" Almanca karoya düşüyordu); alıntısız satır (adres, harf adları) eski düzende bölünür.
 */
function bicimler(satir: string): string[] {
  const alinti = [...satir.matchAll(/[„"“]([^„"“”]{1,200})[“”"]/gu)].map((m) => m[1]!);
  // alıntı dışı yalnız Türkçe etiketse ("özel olanlar:", "samimi") karolar alıntıların içi; harf adı satırında (J „yot“) dışarısı Almancadır
  const etiket = satir.split(/[„"“][^„"“”]{1,200}[“”"]/u).every((d) => /^[\s;·•|,.:]*(?:\p{Ll}\p{L}+[\s;·•|,.:]*)*$/u.test(d));
  const ic = alinti.length && etiket ? alinti.join(" · ") : satir.replace(/[„“”"]/gu, "");
  return ic.split(/\s*[·•|]\s*|\s*;\s*/u).map((s) => s.trim()).filter(Boolean);
}

/** etiketi atılan satır büyük harfle başlar ("kural: yakınına …" → "Yakınına …"); Almanca alıntıyla başlıyorsa dokunulmaz */
function buyukBasla(t: string): string {
  return /^\p{Ll}/u.test(t) ? t[0]!.toLocaleUpperCase("tr") + t.slice(1) : t;
}

/** açıklama metnini sayfalara böler: her satır bir sayfa; "Biçimler:" satırı önceki kural sayfasına karo olarak eklenir */
export function dersSayfalari(metin: string): DersSayfa[] {
  const out: DersSayfa[] = [];
  for (const ham of metin.split(/\n+/u)) {
    let satir = ham.trim(); if (!satir) continue;
    let tur: DersSayfaTur | "bicim" | null = null;
    for (const [re, t] of ETIKET) if (re.test(satir)) { tur = t; satir = satir.replace(re, ""); break; }
    if (tur === "bicim") {
      const k = out[out.length - 1];
      if (k && k.tur === "kural" && k.bicimler.length === 0) { k.bicimler = bicimler(satir); continue; }
      out.push({ tur: "kural", baslik: "Biçimler", metin: "", ornekler: [], bicimler: bicimler(satir) }); continue;
    }
    if (!tur) {
      if (/^türkçe(de|deki|yle)/iu.test(satir)) tur = "karsilastir";
      else if (alintilar(satir).length >= 2 || (out.length === 0 && alintilar(satir).length >= 1)) tur = "ornek";
      else tur = "not";
    }
    if (tur === "ornek") {
      const ornekler = alintilar(satir);
      const kalan = satir.replace(/[„"“][^„"“”]{2,80}[“”"]/gu, " ").replace(/(^|\s)[–—-](?=\s|$)/gu, " ").replace(/^[\s,;:]+/u, "").replace(/\s{2,}/g, " ").trim();
      out.push({ tur, baslik: DERS_BASLIK.ornek, metin: kalan, ornekler, bicimler: [] });
      continue;
    }
    out.push({ tur, baslik: DERS_BASLIK[tur], metin: buyukBasla(satir), ornekler: [], bicimler: [] });
  }
  return out;
}

/** satır içi Almanca: „…“ parçaları ayrı (kalın, `lang="de"`, dinlenir); kalan Türkçe */
export function satirParcalari(metin: string): { de: boolean; t: string }[] {
  const out: { de: boolean; t: string }[] = [];
  let son = 0;
  for (const m of metin.matchAll(/[„"“]([^„"“”]{1,80})[“”"]/gu)) {
    if (m.index! > son) out.push({ de: false, t: metin.slice(son, m.index) });
    out.push({ de: true, t: m[1]! });
    son = m.index! + m[0].length;
  }
  if (son < metin.length) out.push({ de: false, t: metin.slice(son) });
  return out;
}

/* ---------- Hedef 16 vurguları (yarım 9): biçim karolarında ek, örnek cümlelerde ek ve zamir ---------- */
export type VurguParca = { t: string; tur?: "ek" | "zamir" };
const ZAMIRLER = new Set(["ich", "du", "er", "sie", "es", "wir", "ihr", "Sie"]);

/** "<zamir> <fiil>" biçimi mi; öyleyse zamir ve fiil */
function zamirFiil(b: string): { zamir: string; fiil: string } | null {
  const m = /^(\S+)\s+(\p{L}+)$/u.exec(b.trim());
  return m && ZAMIRLER.has(m[1]!) ? { zamir: m[1]!, fiil: m[2]! } : null;
}

/**
 * Bir dersin biçimlerinden fiil ekleri: aynı fiilin iki biçimi en az üç harflik ortak kökü paylaşıyor ve kalan ek bir–üç harfse
 * (kommst · kommen → komm + st / en; heißt · heißen → heiß + t / en). Kökü değişen fiil (sprichst · sprechen) ve tek biçim vurgulanmaz.
 */
export function fiilEkleri(bicimListesi: readonly string[]): Map<string, { kok: string; ek: string }> {
  const fiiller = [...new Set(bicimListesi.map(zamirFiil).filter((x): x is { zamir: string; fiil: string } => !!x).map((x) => x.fiil))];
  const out = new Map<string, { kok: string; ek: string }>();
  for (const f of fiiller) {
    let enIyi = 0;
    for (const g of fiiller) {
      if (g === f) continue;
      let n = 0; while (n < f.length && n < g.length && f[n] === g[n]) n++;
      if (n >= 3 && n < f.length && n < g.length && f.length - n <= 3 && g.length - n <= 3 && n > enIyi) enIyi = n;
    }
    if (enIyi) out.set(f.toLocaleLowerCase("de"), { kok: f.slice(0, enIyi), ek: f.slice(enIyi) });
  }
  return out;
}

/** dersin biçimlerindeki zamirler (örnek cümlede küçük çip olur) */
export function dersZamirleri(bicimListesi: readonly string[]): Set<string> {
  return new Set(bicimListesi.map(zamirFiil).filter((x): x is { zamir: string; fiil: string } => !!x).map((x) => x.zamir));
}

/** zamirin dersteki ekleri (du → st, Sie → en): örnekte zamirin yanındaki başka fiil de bu ekle vurgulanır (Wie heißt du?) */
export function zamirEkleri(bicimListesi: readonly string[]): Map<string, Set<string>> {
  const ekler = fiilEkleri(bicimListesi); const out = new Map<string, Set<string>>();
  for (const b of bicimListesi) {
    const zf = zamirFiil(b); const e = zf && ekler.get(zf.fiil.toLocaleLowerCase("de"));
    if (zf && e) out.set(zf.zamir, (out.get(zf.zamir) ?? new Set()).add(e.ek));
  }
  return out;
}

/** kelime zamirin ekiyle mi bitiyor; "st" ek s/ß/z/x ile biten kökte "t" olur (heißt, sitzt; kelime en az beş harf); kök en az üç harf */
function zamirEkiyle(k: string, ekler?: ReadonlySet<string>): string | null {
  for (const e of ekler ?? []) {
    if (k.length - e.length >= 3 && k.endsWith(e)) return e;
    if (e === "st" && k.length >= 5 && /[sßzx]t$/u.test(k)) return "t"; // "bist" düzensiz: kök "bis" değil
  }
  return null;
}

/**
 * cümleyi vurgu parçalarına böler: bilinen fiil biçiminin eki, dersin zamiri ve (zamirEk verilirse) zamirin hemen yanındaki fiilin eki
 * işaretli; parçalar birleşince cümlenin kendisi
 */
export function vurguParcalari(cumle: string, ekler: ReadonlyMap<string, { kok: string; ek: string }>, zamirler: ReadonlySet<string> = new Set(),
  zamirEk: ReadonlyMap<string, ReadonlySet<string>> = new Map()): VurguParca[] {
  const kelimeler = [...cumle.matchAll(/\p{L}+/gu)].map((m) => m[0]);
  let ki = -1;
  const out: VurguParca[] = [];
  const ekle = (t: string, tur?: VurguParca["tur"]) => {
    if (!t) return;
    const son = out[out.length - 1];
    if (!tur && son && !son.tur) son.t += t; else out.push(tur ? { t, tur } : { t });
  };
  for (const m of cumle.matchAll(/(\p{L}+)|([^\p{L}]+)/gu)) {
    const k = m[1];
    if (!k) { ekle(m[0]); continue; }
    ki++;
    const e = ekler.get(k.toLocaleLowerCase("de"));
    if (e && k.length === e.kok.length + e.ek.length) { ekle(k.slice(0, e.kok.length)); ekle(k.slice(e.kok.length), "ek"); continue; }
    const komsu = [kelimeler[ki - 1], kelimeler[ki + 1]].find((w) => w && zamirEk.has(w));
    const ze = !zamirler.has(k) && komsu ? zamirEkiyle(k, zamirEk.get(komsu)) : null;
    if (ze) { ekle(k.slice(0, k.length - ze.length)); ekle(k.slice(k.length - ze.length), "ek"); continue; }
    if (zamirler.has(k)) { ekle(k, "zamir"); continue; }
    ekle(k);
  }
  return out;
}
