/**
 * Yapboz taşının altındaki Türkçe ipucu (K10): kartsız çerçeve sözcükleri (als, denn, sie…).
 * PM kararı (#332 inceleme 7257037614; PM 7055715440 md. 8 geçerli): ipucu TEK ve kısa anlam. Kaynak sırası:
 *  1. o cümlenin kendi açıklaması: cümle bir anlamın örneğiyse o anlam; değilse cümlenin Türkçesinde geçen anlam ("Luka garson
 *     OLARAK çalıştı" → als = "olarak"; "Onlar…" → sie = "onlar"),
 *  2. yoksa sözcüğün asıl anlamı (içerikteki ilk kayıt, ilk karşılık).
 * Harita büyük/küçük harfe duyarlı: cümle ortasında "Sie" ≠ "sie"; küçük "sie" hiçbir zaman "siz" değildir. Küçük harfli eşleme
 * yalnız cümle başında (büyük harf yazım gereği) yedektir. Eskiden eş yazılışın son kaydı öncekini eziyordu (D-2b P1-2).
 */
import type { Lexeme } from "@dw/shared";

/** "veya, ya da, değil mi" → "veya"; parantezli açıklama atılır */
export const ilkAnlam = (tr: string) => tr.split(/[,;/]|\s\(/)[0]!.trim() || tr.trim();
/** bir kaydın kısa anlamları: "o, onlar" → ["o", "onlar"] */
const anlamlar = (tr: string) => tr.split(/[,;/]/).map((x) => x.replace(/\s*\(.*$/, "").trim()).filter(Boolean);

export interface CerceveSozluk { tam: Map<string, Lexeme[]>; kucuk: Map<string, Lexeme[]> }
export function cerceveSozluk(lexemes: readonly Lexeme[]): CerceveSozluk {
  const tam = new Map<string, Lexeme[]>(), kucuk = new Map<string, Lexeme[]>();
  const ekle = (m: Map<string, Lexeme[]>, k: string, l: Lexeme) => { const v = m.get(k); if (v) v.push(l); else m.set(k, [l]); };
  for (const l of lexemes) if (l.card === false) { ekle(tam, l.de, l); ekle(kucuk, l.de.toLowerCase(), l); }
  return { tam, kucuk };
}
const sade = (s: string) => s.replace(/[.,!?;:„“"»«]/g, " ").replace(/\{([^|}]*)\|[^}]*\}/g, "$1").replace(/\s+/g, " ").trim().toLowerCase();
const trSozcukler = (tr: string) => tr.toLocaleLowerCase("tr").replace(/[.,!?;:„“"»«()]/g, " ").split(/\s+/).filter(Boolean);
/** anlam cümlenin Türkçesinde geçiyor mu: sözcük olarak; "-dığında" gibi ekte sözcük sonu olarak */
function trdeGeciyor(anlam: string, tr: string): boolean {
  const a = anlam.toLocaleLowerCase("tr"), w = trSozcukler(tr);
  if (a.startsWith("-")) { const ek = a.slice(1); return ek.length >= 2 && w.some((x) => x.length > ek.length && x.endsWith(ek)); }
  return a.includes(" ") ? ` ${w.join(" ")} `.includes(` ${a} `) : w.includes(a);
}

/** `basta`: sözcük cümlenin ilk sözcüğü (büyük harf yazım gereği olabilir) */
export function cerceveIpucu(s: CerceveSozluk, sozcuk: string, cumle?: { de: string; tr: string }, basta = false): string | undefined {
  // kayıt yazılışı noktalama taşıyabilir (z. B.); önce taşın kendisi, sonra noktalamasız
  const w = s.tam.has(sozcuk) || s.kucuk.has(sozcuk.toLowerCase()) ? sozcuk : sozcuk.replace(/[.,!?;:„“"»«]/g, "");
  let adaylar = s.tam.get(w) ?? [];
  if (basta || !adaylar.length) {
    // cümle başı: yazım büyük harfi; küçük harfli kayıt da aday (küçük harfli sözcük cümle ortasında büyük harfli kayda düşmez)
    const k = s.kucuk.get(w.toLowerCase()) ?? [];
    adaylar = basta ? [...new Set([...adaylar, ...k])] : w === w.toLowerCase() ? k.filter((l) => l.de === l.de.toLowerCase()) : k;
  }
  if (!adaylar.length) return undefined;
  // cümle başındaki "Sie": fiil çekimi karar verir (inceleme takibi: "Sie ist Mutter…" → "o", 84 cümle "siz" gösteriyordu).
  // 3. tekil çekim (ist, hat, -t ile biten; -en değil) → küçük "sie" (o); "sind"/-en → Türkçede "-siniz/-sınız" geçiyorsa "siz", "onlar" ya da -ler/-lar geçiyorsa "onlar"
  if (basta && cumle && w.toLowerCase() === "sie" && adaylar.length > 1) {
    const ws = sade(cumle.de).split(" "), i = ws.indexOf("sie"), f = i >= 0 ? ws[i + 1] ?? "" : "";
    const kucuk = adaylar.find((l) => l.de === "sie"), buyuk = adaylar.find((l) => l.de === "Sie");
    const tr = cumle.tr.toLocaleLowerCase("tr");
    if (kucuk && /^(ist|hat|war|wird|kann|muss|will|soll|darf|mag|möchte|weiß)$|t$/.test(f)) return anlamlar(kucuk.tr).find((a) => a === "o") ?? ilkAnlam(kucuk.tr);
    if (buyuk && /(siniz|sınız|sunuz|sünüz|\bsiz\b|\bsize\b|\bsizi\b|\bsizin\b)/.test(tr)) return ilkAnlam(buyuk.tr);
    if (kucuk && /(\bonlar|ler\b|lar\b)/.test(tr)) return anlamlar(kucuk.tr).find((a) => a === "onlar") ?? ilkAnlam(kucuk.tr);
  }
  if (cumle) {
    // 1a. cümle bir anlamın kendi örneği
    const c = sade(cumle.de);
    const ornek = adaylar.find((l) => (l.examples ?? []).some((e) => sade(e.de) === c));
    if (ornek) { const tr = anlamlar(ornek.tr).find((a) => trdeGeciyor(a, cumle.tr)); return tr ?? ilkAnlam(ornek.tr); }
    // 1b. cümlenin Türkçesinde geçen anlam (kayıt sırasıyla, her kaydın anlam sırasıyla)
    for (const l of adaylar) { const tr = anlamlar(l.tr).find((a) => trdeGeciyor(a, cumle.tr)); if (tr) return tr; }
  }
  // 2. asıl anlam
  return ilkAnlam(adaylar[0]!.tr);
}
