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
import { yapbozSozcukleri } from "./yapbozYuva.ts";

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

/** yapboz taşları (`yapbozSozcukleri` ile aynı bölme) ve her taşın cümle başı olup olmadığı: ilk taş ya da . ? ! : sonrası */
/** kısaltma noktası cümle sonu değildir ("Dr. Weber", "z. B.") */
const kisaltmaSil = (x: string) => x.replace(/\b(Dr|Nr|Str|St|Hr|Fr|Prof|ca|bzw|usw|vgl|z\. ?B|Tel)\./g, (m) => m.replace(/\./g, ""));
export function tasCumleBaslari(de: string): boolean[] {
  const r: boolean[] = []; let son = true, tas = false;
  for (const ch of kisaltmaSil(de)) {
    if (/[.!?:]/.test(ch)) { son = true; tas = false; continue; }
    if (/[\s,;„“"»«…]/.test(ch)) { tas = false; continue; }
    if (!tas) { r.push(son); son = false; tas = true; }
  }
  return r;
}
/** Türkçe sözcükler; JS `\b` Türkçe harfte yanıldığı için sınırlar Unicode harfe göre (#342 inceleme P1-1) */
const trHarfSozcukleri = (tr: string) => tr.toLocaleLowerCase("tr").split(/[^\p{L}]+/u).filter(Boolean);
// 3. tekil çekim: -t (ist, hat, arbeitet), Präteritum -te (hatte, kannte), kip fiilleri, sık güçlü geçmiş biçimleri
const TEKIL = /^(ist|hat|war|hatte|wird|wurde|kann|konnte|muss|musste|will|wollte|soll|sollte|darf|durfte|mag|mochte|möchte|weiß|wusste|ging|kam|sah|gab|fuhr|las|aß|trank|schlief|lief|blieb|fand|nahm|sprach|stand|saß|lag|hieß|schrieb|rief|half|traf|bekam|verlor|vergaß|begann|zog|flog|wusch|trug|bat)$/;
// "Sie nicht." gibi fiilsiz kısa cevaplar: -t ile biten ama fiil olmayan sözcükler
const FIIL_DEGIL = new Set(["nicht", "nichts", "jetzt", "selbst", "erst", "fast", "sonst", "oft", "bitte", "heute", "gut", "recht", "gestern", "dort", "mit"]);
// 2. çoğul kibar kanıtı: siz ve çekimleri; -sınız/-siniz (çekim); -nız/-niz (iyelik, ad-fiil: randevunuz, doldurmanız)
const SIZ = new Set(["siz", "size", "sizi", "sizin", "sizde", "sizden", "sizinle", "sizce"]);
const SIZ_DEGIL = new Set(["yalnız", "deniz", "beniz", "öküz", "semiz", "kemiz", "ikiz", "domuz", "tuz"]);
const sizKaniti = (w: readonly string[]) => w.some((x) => SIZ.has(x) || (!SIZ_DEGIL.has(x) && x.length > 4 && /n[ıiuü]z(ı|i|u|ü|a|e|da|de|ta|te|dan|den|tan|ten|la|le|ın|in|un|ün|dır|dir|dur|dür|mı|mi|mu|mü)?$/.test(x)));
const onlarKaniti = (w: readonly string[]) => w.some((x) => /^onlar/.test(x) || /l[ae]r(d[ıi]|m[ıi]ş)?$/.test(x) || /(d[ıiuü]|t[ıiuü]|m[ıiuü]ş|yor|[ae]c[ae]k)l[ae]r$/.test(x));
const oKaniti = (w: readonly string[]) => w.some((x) => ["o", "onun", "ona", "onu", "onda", "ondan", "onunla", "kadın", "kadının", "kadına", "kız", "kızın"].includes(x));
/**
 * Cümle başındaki "Sie" için zamir kararı. `konum`: taşın sırası (yoksa ilk "Sie"). Fiil 3. tekilse "o"; değilse ya da fiil boşluktaysa
 * o cümlenin Türkçesi: siz → onlar → o. Kanıt yoksa null.
 */
export function sieKarari(cumle: { de: string; tr: string }, konum?: number): "o" | "siz" | "onlar" | null {
  const t = yapbozSozcukleri(cumle.de); const i = konum ?? t.findIndex((x) => x.toLowerCase() === "sie");
  if (i < 0) return null;
  const f = (t[i + 1] ?? "").toLowerCase();
  if (TEKIL.test(f) || (!FIIL_DEGIL.has(f) && /\p{L}(t|te)$/u.test(f))) return "o";
  // o cümlenin Türkçesi: Almanca ve Türkçe aynı sayıda cümleyse karşılık gelen cümle, değilse tamamı
  const bas = tasCumleBaslari(cumle.de); const sira = bas.slice(0, i + 1).filter(Boolean).length - 1;
  const trC = kisaltmaSil(cumle.tr).split(/[.!?:]+/).map((x) => x.trim()).filter(Boolean);
  const karar = (tr: string) => { const w = trHarfSozcukleri(tr); return sizKaniti(w) ? "siz" : onlarKaniti(w) ? "onlar" : oKaniti(w) ? "o" : null; };
  // Almanca ve Türkçe aynı sayıda cümleyse yalnız karşılık gelen cümle (öbür cümlenin "Havlular"ı kanıt sayılmaz); değilse bütün çeviri
  return trC.length === bas.filter(Boolean).length && trC[sira] ? karar(trC[sira]!) : karar(cumle.tr);
}

/** `basta`: sözcük cümlenin ilk sözcüğü (büyük harf yazım gereği olabilir); `konum`: taşın cümledeki sırası */
export function cerceveIpucu(s: CerceveSozluk, sozcuk: string, cumle?: { de: string; tr: string }, basta = false, konum?: number): string | undefined {
  // kayıt yazılışı noktalama taşıyabilir (z. B.); önce taşın kendisi, sonra noktalamasız
  const w = s.tam.has(sozcuk) || s.kucuk.has(sozcuk.toLowerCase()) ? sozcuk : sozcuk.replace(/[.,!?;:„“"»«]/g, "");
  let adaylar = s.tam.get(w) ?? [];
  if (basta || !adaylar.length) {
    // cümle başı: yazım büyük harfi; küçük harfli kayıt da aday (küçük harfli sözcük cümle ortasında büyük harfli kayda düşmez)
    const k = s.kucuk.get(w.toLowerCase()) ?? [];
    adaylar = basta ? [...new Set([...adaylar, ...k])] : w === w.toLowerCase() ? k.filter((l) => l.de === l.de.toLowerCase()) : k;
  }
  if (!adaylar.length) return undefined;
  // cümle başındaki "Sie" (dizginin ilk taşı ya da . ? ! : sonrası; #342 inceleme P1-2): önce fiil çekimi, sonra o cümlenin Türkçesi.
  // Kanıt yoksa ipucu verilmez: yanlış zamir göstermekten iyidir (#342 inceleme P2-4).
  if (basta && cumle && w.toLowerCase() === "sie" && adaylar.length > 1) {
    const kucuk = adaylar.find((l) => l.de === "sie"), buyuk = adaylar.find((l) => l.de === "Sie");
    if (kucuk && buyuk) {
      const k = sieKarari(cumle, konum);
      if (k === "o") return anlamlar(kucuk.tr).find((a) => a === "o") ?? ilkAnlam(kucuk.tr);
      if (k === "onlar") return anlamlar(kucuk.tr).find((a) => a === "onlar") ?? ilkAnlam(kucuk.tr);
      if (k === "siz") return ilkAnlam(buyuk.tr);
      return undefined;
    }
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
