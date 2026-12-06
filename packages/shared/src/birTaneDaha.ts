/**
 * K-6a: "Bir tane daha" maddesinin sunucu doğrulayıcısı (saf; istemci de kullanabilir).
 * Kurallar: (1) cümledeki her sözcük ünitenin kelime listesinde ya da işlev sözcüklerinde (`ISLEV_KELIMELERI`); listedeki
 * kökün çekimli biçimi (fiil kişi ekleri, çoğul, sıfat ekleri, ayrılabilen fiilin kökü) kabul edilir; (2) cevap tek ve belirsiz
 * değil; (3) girdi maddesinin aynısı değil; (4) biçim girdiyle aynı (`bosluk` → `bosluk`, `sec` → `sec`).
 * Döner: ret nedeni (kısa, Almanca; yeniden denemede modele gider) ya da null (geçti).
 */
import { ISLEV_KELIMELERI } from "./islevKelime.ts";

export interface BoslukMadde { tur: "bosluk"; once?: string; sonra?: string; kabul: string[] }
export interface SecMadde { tur: "sec"; soru_de?: string; secenekler: string[]; dogru: number[] }
export type KapaliMadde = BoslukMadde | SecMadde;

const kucuk = (s: string) => s.normalize("NFC").toLowerCase();
const umlautsuz = (s: string) => s.replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss");
/** Karşılaştırma biçimi: küçük harf, noktalama ve fazla boşluk yok, ß = ss */
export const sadeMetin = (s: string) => kucuk(s).replace(/ß/g, "ss").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Sözcükler (sayılar ve noktalama hariç; tireli birleşik tek sözcük) */
export const sozcukler = (s: string) => kucuk(s).match(/\p{L}+(?:-\p{L}+)*/gu) ?? [];

const ARTIKEL = /^(der|die|das|ein|eine|einen|den|dem)\s+/;
const ON_EK = ["zurück", "fern", "weg", "los", "nach", "auf", "aus", "ein", "mit", "vor", "ab", "an", "zu", "um", "her", "hin"];
const FIIL_EK = ["", "e", "st", "t", "et", "est", "en", "n", "te", "test", "ten", "tet", "end"];
const AD_EK = ["", "e", "en", "n", "er", "s", "es", "ern", "nen", "em", "ere", "eren", "ste", "sten", "ster"];

/** Liste girdisinden kökler: artikel ve virgülden sonrası (çoğul notu) atılır, çok sözcüklü girdi parçalanır */
export function listeKokleri(liste: readonly string[]): Set<string> {
  const kok = new Set<string>();
  for (const g of liste) {
    const ana = kucuk(g.split(/[,(/]/)[0] ?? "").trim().replace(ARTIKEL, "");
    for (const w of sozcukler(ana)) {
      kok.add(w);
      // ayrılabilen fiil: "anrufen" → "rufen" de kök ("Ich rufe ... an"; "an" işlev sözcüğü)
      const on = ON_EK.find((p) => w.startsWith(p) && w.length - p.length >= 4 && /e?n$/.test(w));
      if (on) kok.add(w.slice(on.length));
    }
  }
  return kok;
}

function kokuTutar(w: string, k: string): boolean {
  if (w === k) return true;
  const wu = umlautsuz(w), ku = umlautsuz(k);
  // ad ve sıfat: kök + ek (çoğulda ünlü değişimi umlautsuz karşılaştırmayla)
  if (AD_EK.some((e) => wu === ku + e)) return true;
  // fiil: "machen" → mach-; "wandern"/"lächeln" → wander-/lächel-
  const govde = /[^e](el|er)n$/.test(ku) ? ku.slice(0, -1) : /en$/.test(ku) ? ku.slice(0, -2) : /n$/.test(ku) ? ku.slice(0, -1) : null;
  if (govde && govde.length >= 2) {
    if (FIIL_EK.some((e) => wu === govde + e)) return true;
    if (wu === `ge${govde}t` || wu === `ge${govde}en` || wu === `zu${govde}en`) return true;
  }
  return false;
}

/** Liste ve işlev sözcükleri dışında kalan sözcükler (boş = temiz) */
export function listeDisi(metin: string, kokler: Set<string>): string[] {
  const disari: string[] = [];
  for (const w of sozcukler(metin)) {
    if (ISLEV_KELIMELERI.has(w) || kokler.has(w)) continue;
    if ([...kokler].some((k) => kokuTutar(w, k))) continue;
    // birleşik ad: iki liste kökünün birleşimi ("Zugticket" = Zug + Ticket)
    if ([...kokler].some((k) => w.startsWith(k) && w.length > k.length + 2 && [...kokler].some((k2) => kokuTutar(w.slice(k.length).replace(/^s/, ""), k2) || kokuTutar(w.slice(k.length), k2)))) continue;
    disari.push(w);
  }
  return [...new Set(disari)];
}

const tamCumle = (m: KapaliMadde): string =>
  m.tur === "bosluk" ? [m.once ?? "", m.kabul[0] ?? "", m.sonra ?? ""].join(" ") : [m.soru_de ?? "", m.secenekler[m.dogru[0] ?? 0] ?? ""].join(" ");

/** Bir maddenin bütün Almanca metni (sözcük denetimi için) */
const tumMetin = (m: KapaliMadde): string =>
  m.tur === "bosluk" ? [m.once ?? "", ...m.kabul, m.sonra ?? ""].join(" ") : [m.soru_de ?? "", ...m.secenekler].join(" ");

export function birTaneDahaDenetle(girdi: KapaliMadde, cikti: KapaliMadde, liste: readonly string[]): string | null {
  if (cikti.tur !== girdi.tur) return `Format muss "${girdi.tur}" sein.`;
  if (cikti.tur === "bosluk") {
    if (!sadeMetin(`${cikti.once ?? ""} ${cikti.sonra ?? ""}`)) return "Satz ohne Text um die Lücke.";
    const cevaplar = new Set(cikti.kabul.map(sadeMetin).filter(Boolean));
    if (cevaplar.size !== 1) return "Genau EINE richtige Lösung für die Lücke (kabul: nur Schreibvarianten derselben Lösung).";
  } else {
    const s = cikti.secenekler.map(sadeMetin);
    if (s.length < 2 || s.length > 4 || s.some((x) => !x) || new Set(s).size !== s.length) return "2–4 verschiedene Optionen.";
    if (cikti.dogru.length !== 1 || !(cikti.dogru[0]! >= 0 && cikti.dogru[0]! < s.length)) return "Genau EINE richtige Option (dogru: ein Index).";
  }
  if (sadeMetin(tamCumle(cikti)) === sadeMetin(tamCumle(girdi))) return "Nicht derselbe Satz wie die Vorlage.";
  const disari = listeDisi(tumMetin(cikti), listeKokleri(liste));
  if (disari.length) return `Wörter nicht in der Liste: ${disari.slice(0, 6).join(", ")}.`;
  return null;
}
