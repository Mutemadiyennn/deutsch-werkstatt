/**
 * K-6c4: Ben'deki kelime ölçüsü ve Bugün kartının çipleri. Saf mantık (ekran, depo bilmez; saat dışarıdan).
 * - `benOlcusu`: merdiven kaydından üç sayı (kalıcı · pekişiyor · unutuluyor) ve yedi günlük kalıcı çizgisi; kayıt yoksa null
 *   (Ben'de sıfırlarla dolu kutu çizilmez).
 * - `dersCipleri`: günün adımlarından "bugünkü derste ne var" çipleri (en çok üç; sıra: oyun, dinleme, konuşma, yazma, okuma, alıştırma).
 */
import { haftalikCizgi, olcu, type Gecmis, type Merdiven, type Olcu } from "./merdiven.ts";
import { oyunSec, type OyunSecim } from "./kitapOyun.ts";
import type { Adim } from "./kitapTur.ts";

/* ---------- Ben: kelime ölçüsü ---------- */
const GUN_HARF = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
export interface CizgiGunu { harf: string; kalici: number; bugun: boolean }
export interface BenOlcusu { olcu: Olcu; cizgi: CizgiGunu[]; artis: number }

/** Kayıt yoksa null. Çizginin son günü (bugün) canlı kalıcı sayısıdır (geçmiş yalnız ısınmada yazılır; ekran dürüst sayıyı gösterir). */
export function benOlcusu(m: Merdiven, g: Gecmis, simdi: Date): BenOlcusu | null {
  if (!Object.keys(m).length) return null;
  const o = olcu(m, simdi);
  const degerler = haftalikCizgi(g, simdi);
  degerler[6] = o.kalici;
  const cizgi = degerler.map((kalici, i) => {
    const d = new Date(simdi); d.setDate(d.getDate() - (6 - i));
    return { harf: GUN_HARF[d.getDay()]!, kalici, bugun: i === 6 };
  });
  return { olcu: o, cizgi, artis: Math.max(0, o.kalici - degerler[0]!) };
}

/* ---------- Bugün: dersin çipleri ---------- */
export type CipTuru = "oyun" | "dinleme" | "konusma" | "yazma" | "okuma" | "alistirma";
export interface DersCipi { tur: CipTuru; metin: string; sayi: number }
export const CIP_EN_COK = 3;

const OYUN_ADI: Record<string, string> = {
  "bulmaca:harf": "Harf oyunu", "bulmaca:hece": "Hece oyunu", "bulmaca:izgara": "Bulmaca", bulmaca: "Bulmaca",
  kelime_avi: "Kelime avı", tahmin: "Tahmin oyunu", zincir: "Kelime zinciri", anket: "Anket", resimde_bul: "Resimde bul",
  kart: "Kart oyunu", hafiza: "Hafıza oyunu", sarki: "Şarkı", zar: "Zar oyunu", bingo: "Bingo", domino: "Domino", quiz: "Quiz"
};
export const oyunAdi = (s: OyunSecim) => OYUN_ADI[s.alt ? `${s.oyun}:${s.alt}` : s.oyun] ?? OYUN_ADI[s.oyun] ?? "Oyun";

const dinlemeMi = (a: Adim) => !!(a.medya?.ses || a.medya?.video) || a.govde.tur === "dikte";
const konusmaMi = (a: Adim) => a.govde.tur === "partner" || a.govde.tur === "konus" || a.govde.tur === "tekrarla";
const ALISTIRMA = new Set(["sec", "bosluk", "esle", "sirala"]);

/** Günün adımlarından en çok üç çip. Oyun tek türse adıyla ("Harf oyunu"), çoksa sayıyla ("2 oyun"); dinleme sayıyla. */
export function dersCipleri(adimlar: readonly Adim[]): DersCipi[] {
  const oyunlar = adimlar.map((a) => oyunSec(a)).filter((x): x is OyunSecim => !!x);
  const adlar = new Set(oyunlar.map(oyunAdi));
  const dinleme = adimlar.filter((a) => !oyunSec(a) && dinlemeMi(a)).length;
  const konusma = adimlar.filter(konusmaMi).length;
  const yazma = adimlar.filter((a) => a.govde.tur === "yaz").length;
  const okuma = adimlar.filter((a) => a.govde.tur === "metinde_isaretle").length;
  // oyun ya da dinleme sayılmayan kapalı alıştırmalar (seç, boşluk, eşle, sırala): başka çip yoksa günün ne olduğunu bunlar söyler
  const alistirma = adimlar.filter((a) => ALISTIRMA.has(a.govde.tur) && !oyunSec(a) && !dinlemeMi(a)).length;
  const c: DersCipi[] = [];
  if (oyunlar.length) c.push({ tur: "oyun", sayi: oyunlar.length, metin: adlar.size === 1 ? [...adlar][0]! : `${oyunlar.length} oyun` });
  if (dinleme) c.push({ tur: "dinleme", sayi: dinleme, metin: `${dinleme} dinleme` });
  if (konusma) c.push({ tur: "konusma", sayi: konusma, metin: "Konuşma" });
  if (yazma) c.push({ tur: "yazma", sayi: yazma, metin: "Yazma" });
  if (okuma) c.push({ tur: "okuma", sayi: okuma, metin: "Okuma" });
  if (alistirma) c.push({ tur: "alistirma", sayi: alistirma, metin: `${alistirma} alıştırma` });
  return c.slice(0, CIP_EN_COK);
}
