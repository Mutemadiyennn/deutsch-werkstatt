/**
 * Cevap değerlendirme politikası (PEDAGOGY §7a):
 *  1) Yapay zekâsız: normalizasyon (v1 kuNorm/kuCore) + içerikteki accepted[] + kelime sırası esnekliği.
 *  2) Bunlar karar veremezse (cevap yakın ama eşleşmiyor) ve sunucu varsa: equiv_check.
 *  3) Yapay zekâ hata verirse: "kontrol edilemedi" — öğrenci cezalandırılmaz (yanlış sayılmaz).
 *  4) "Benim cevabım da doğru" her zaman vardır; kayıt içerik iyileştirme kuyruğuna gider.
 */
import { judge, lev, norm, scoreHeard } from "./grading.ts";
import { esEsit, heceEsit, rakamEsit, umlautEksik, v2Sira, yazimNotu } from "./esdeger.ts";

/**
 * #58 A11: yapay zekâsız eşdeğer biçimler — saat/tarih/sıra sayısı (esEsit), uzun rakam dizisi. Eşleşen kabul biçimini döner.
 */
export function esdegerBul(accepted: string[], answer: string): string | undefined {
  return accepted.find((a) => esEsit(a, answer) || rakamEsit(a, answer));
}
export const V3_NOT = "Almancada çekimli fiil cümlenin ikinci yerindedir: başa bir kelime aldıysan fiil hemen ardından gelir.";

export type Verdict =
  | { kind: "correct"; best: string; via: "exact" | "variant" | "order" | "ai" | "claim"; note?: string }
  | { kind: "wrong"; best: string; words?: { w: string; st: string }[]; note?: string }
  | { kind: "unchecked"; best: string; note: string }
  | { kind: "ask_ai"; best: string };

/**
 * PM-032 §4: senaryoda öğretilmiş eşdeğer biçimler otomatik kabul edilir.
 * Bir kabul cevabı bir ifadenin Hochdeutsch biçimini içeriyorsa Alltag biçimli hâli de eklenir (ve tersi).
 */
/** Kayıt hedefli madde: yönerge belirli bir biçimi (gündelik/resmî, Sie/du) istiyorsa eşdeğer genişletme yapılmaz (inceleme #49 P1-1) */
// İnceleme #49 P1-5: yalnızca açıkça biçim isteyen yönergeler ("kibar", "arkadaşına", "lehçe" durum anlatır, biçim istemez)
export const REGISTER_HINT = /gündelik|alltag|resm[iî]|\bsie ile\b|\bdu ile\b/i;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Kelime sınırına saygılı, büyük/küçük harf duyarsız değiştirme */
function swap(text: string, from: string, to: string): string | null {
  const re = new RegExp(`(^|[^\\p{L}])${esc(from)}(?![\\p{L}])`, "iu");
  if (!re.test(text)) return null;
  return text.replace(re, (_m, pre: string) => pre + to);
}
/**
 * PM-032 §4: senaryoda öğretilmiş eşdeğer biçimler otomatik kabul edilir.
 * Bir kabul cevabı bir ifadenin Hochdeutsch biçimini içeriyorsa Alltag biçimli hâli de eklenir (ve tersi).
 * Kayıt hedefli maddelerde (opts.register) ve dönüşüm maddelerinde çağrılmaz.
 */
export function expandTaught(accepted: string[], chunks: { layers: { hd: string; alltag?: string } }[]): string[] {
  const out = new Map(accepted.map((a) => [norm(a), a] as const));
  const strip = (s: string) => s.replace(/[.!?…]+$/, "").trim();
  for (const a of accepted) for (const c of chunks) {
    const hd = strip(c.layers.hd), al = c.layers.alltag ? strip(c.layers.alltag) : "";
    if (!al || hd.includes("…") || al.includes("…") || norm(hd) === norm(al)) continue;
    // biri öbürünü içeriyorsa (Wiederhören ⊂ Auf Wiederhören) kısa biçim yalnızca uzun biçim metinde yokken genişletilir
    const has = (t: string, f: string) => swap(t, f, f) !== null;
    const cands = [has(a, al) && al.length < hd.length && has(a, hd) ? null : swap(a, al, hd), has(a, hd) && hd.length < al.length && has(a, al) ? null : swap(a, hd, al)];
    for (const x of cands) if (x && !out.has(norm(x))) out.set(norm(x), x);
  }
  return [...out.values()];
}
/**
 * Uzun ama doğru cevap: beklenen cevap + yalnızca nezaket kelimeleri (PM-032 §4). İnceleme #49: anlamı kaydıran ekler
 * reddedilir — değerlendirme kelimeleri (gut, super…) sona eklenemez; başa "ja/also/okay…" yalnızca beklenen cevap
 * olumsuz değilse eklenebilir ("Ja, nein." ≠ "Nein.").
 */
// norm() ümlautları açar (schön → schoen): listeler normalleştirilmiş biçimde
const POLITE = new Set("bitte danke vielen dank sehr herzlichen schoen gern gerne".split(" "));
const POLITE_LEAD = new Set("entschuldigung hallo".split(" "));
const SON_DOLGU = new Set(["bitte", "danke", "danke schoen", "danke sehr", "vielen dank", "herzlichen dank", "gern", "gerne", "bitte schoen", "bitte sehr", "danke vielen dank"]);
const LEAD = new Set("ja also okay ok gut genau na dann super prima alles klar oder".split(" "));
const NEG = /\b(nein|nicht|kein\w*|nie|niemals|leider)\b/;
function containsWithFiller(variant: string, answer: string): boolean {
  const v = norm(variant).split(" ").filter(Boolean), a = norm(answer).split(" ").filter(Boolean);
  if (!v.length || a.length <= v.length || a.length - v.length > 4) return false;
  for (let i = 0; i + v.length <= a.length; i++) {
    if (!v.every((w, k) => a[i + k] === w)) continue;
    const pre = a.slice(0, i), post = a.slice(i + v.length);
    const neg = NEG.test(v.join(" "));
    // "Entschuldigen Sie" iki kelimelik nezaket başlangıcı; "sie" tek başına dolgu değildir (inceleme #49 3. tur)
    const preOk = pre.every((w, k) => POLITE.has(w) || POLITE_LEAD.has(w) || (w === "entschuldigen" && pre[k + 1] === "sie") || (w === "sie" && pre[k - 1] === "entschuldigen") || (!neg && LEAD.has(w)) || (neg && w === "nein"));
    // sondaki dolgu yalnızca nezaket ifadesi olarak: "bitte", "danke (schön|sehr)", "vielen/herzlichen Dank", "gern(e)";
    // tek başına "sehr" ya da "schön" anlamı değiştirir ("…Schmerzen sehr"; inceleme #76 permütasyon taraması)
    const postOk = !post.length || SON_DOLGU.has(post.join(" "));
    // baştaki "sehr" tek başına dolgu değil
    if (pre.includes("sehr") || pre.includes("schoen")) return false;
    return preOk && postOk;
  }
  return false;
}
/** Dönüşüm maddesi: verilen cümlenin aynen tekrarı doğru sayılmaz */
export function isSameAsGiven(given: string | undefined, answer: string): boolean {
  return !!given && norm(given) === norm(answer);
}

/** Aynı kelimeler farklı sırada: Almancada çoğu zaman yanlış ama bazen doğru; karar yapay zekâya bırakılır, kendi başına doğru sayılmaz */
const bag = (s: string) => norm(s).split(" ").filter(Boolean).sort().join(" ");

/* ───────────── PM-101 md. 6 (İÇ-6 7089902512): üç eşdeğerlik ───────────── */
const SAAT = "null|ein|zwei|zwo|drei|vier|f(?:ü|ue)nf|sechs|sieben|acht|neun|zehn|elf|zw(?:ö|oe)lf|dreizehn|vierzehn|f(?:ü|ue)nfzehn|sechzehn|siebzehn|achtzehn|neunzehn|zwanzig|(?:ein|zwei|drei|vier)undzwanzig";
const DAKIKA = "\\d{2}|f(?:ü|ue)nf|zehn|f(?:ü|ue)nfzehn|zwanzig|f(?:ü|ue)nfundzwanzig|drei(?:ß|ss)ig|f(?:ü|ue)nfunddrei(?:ß|ss)ig|vierzig|f(?:ü|ue)nfundvierzig|f(?:ü|ue)nfzig|f(?:ü|ue)nfundf(?:ü|ue)nfzig";
// "um drei Uhr" → "um drei", "um 15.30 Uhr" → "um 15.30", "um acht Uhr dreißig" → "um acht dreißig", "um ein Uhr" → "um eins".
// Dakika yalnız "Uhr"dan sonra ("um acht dreißig Uhr" yanlış Almanca, dönüşmez); "eins" yalnız Uhr'suz ("um eins Uhr" dönüşmez).
const UHR = new RegExp(`(^|[^\\p{L}\\d])(um\\s+)(\\d{1,2}(?:[:.]\\d{2})?|${SAAT})\\s+uhr(?![\\p{L}])(\\s+(?:${DAKIKA})(?![\\p{L}\\d]))?`, "giu");
/** Karşılaştırma biçimi: saatte "Uhr" atılır, "Dr." → "Doktor". Yalnız karşılaştırmada kullanılır; ekranda özgün biçim kalır. */
export function esdegerBicim(s: string): string {
  return String(s || "")
    .replace(UHR, (_m, on: string, um: string, saat: string, dk: string | undefined) => on + um + (/^ein$/i.test(saat) && !dk ? "eins" : saat) + (dk || ""))
    .replace(/(^|[^\p{L}])Dr\.?(?=\s|$)/giu, (_m, on: string) => on + "Doktor");
}
const SELAM = /^\s*(?:hallo|hi|servus|gr(?:ü|ue|u)(?:ß|ss)\s+gott|guten\s+(?:tag|morgen|abend))(?![\p{L}])[\s,.!]*/iu;
const HITAP = /^(?:(?:herr|frau)\s+(?:(?:dr\.?|doktor)\s+)?[\p{L}][\p{L}-]*)/iu;
/**
 * Baştaki selam ve hitap dolgudur ("Guten Tag, Frau Brandl, ich habe …"). Hitap selamsız geldiyse virgül ya da ünlemle
 * ayrılmış olmalı ("Frau Brandl ist nicht da" hitap değildir). Yalnız Herr/Frau hitabı: selamdan sonraki büyük harfli tek sözcük
 * ad sayılmaz (inceleme #227 P1-1: "Hallo! Nein/Nicht/Montag, ich komme." açığı; "Hallo Tobi, …" bu yüzden soyulmaz).
 * Dönen biçimler: selamsız, selamsız + hitapsız (boş kalan aday yok).
 */
export function hitapsiz(answer: string): string[] {
  const out: string[] = [];
  let s = String(answer || "");
  const sm = SELAM.exec(s);
  if (sm) { s = s.slice(sm[0].length); if (s.trim()) out.push(s); }
  const hm = HITAP.exec(s);
  if (hm) {
    const kalan = s.slice(hm[0].length), ayrac = /^\s*[,!.]/.test(kalan);
    if ((ayrac || (sm && HITAP.test(s))) && kalan.replace(/^[\s,!.]+/, "").trim()) out.push(kalan.replace(/^[\s,!.]+/, ""));
  }
  return out;
}

/**
 * Kural kararı. PM-101 md. 6'nın üç eşdeğerliği yalnız "doğru"ya çevirir; özgün yolun "doğru" dediği hiçbir cevabın
 * sonucu değişmez. Dikte bu işlevi kullanmaz (`dikteKarar`).
 */
export function ruleVerdict(accepted: string[], answer: string): Verdict {
  const v = kuralKarar(accepted, answer);
  if (v.kind === "correct") return v;
  const accE = accepted.map(esdegerBicim);
  // selamla başlayan kabulde selam cevabın özüdür: selamı soyulmuş cevap onunla karşılaştırılmaz ("Guten Tag, guten Morgen!" ≠ "Guten Morgen!")
  const selamsizE = accE.filter((a) => !SELAM.test(a));
  const degisti = accE.some((a, i) => a !== accepted[i]);
  for (const c of [answer, ...hitapsiz(answer)]) {
    const cE = esdegerBicim(c), liste = c === answer ? accE : selamsizE;
    if ((c === answer && !degisti && cE === c) || !liste.length) continue;
    const w = kuralKarar(liste, cE);
    if (w.kind === "correct") {
      const i = accE.indexOf(w.best);
      return { kind: "correct", best: i >= 0 ? accepted[i]! : w.best, via: "variant", note: w.note };
    }
  }
  return v;
}

/**
 * Dikte ("Duyduğunu yaz", PM-102 md. 4): yalnız duyulan cümle doğrudur. Büyük/küçük harf, noktalama, ümlaut yazımı
 * (ae/oe/ue) ve rakam/yazı farkı yok sayılır (yazım notu gösterilir); sözcük sırası, dolgu, eşanlamlı ve görev cümlesinin
 * öbür kabulleri dikte cevabı değildir. Hitapsız profilde ekrandaki "Patient/Patientin" iki biçimden biriyle karşılanır.
 */
export function dikteKarar(duyulan: string, answer: string): Verdict {
  const ALT = /(\p{L}+)\/(\p{L}+)/u;
  let bicimler = [duyulan];
  for (let k = 0; k < 4; k++) bicimler = bicimler.flatMap((b) => (ALT.test(b) ? [b.replace(ALT, "$1"), b.replace(ALT, "$2")] : [b]));
  const best = bicimler.find((b) => norm(b) === norm(answer));
  if (best && norm(answer)) return { kind: "correct", best, via: answer.trim() === best.trim() ? "exact" : "variant", note: yazimNotu(best, answer) };
  const ilk = bicimler[0] ?? duyulan;
  return { kind: "wrong", best: ilk, words: judge([ilk], [answer]).words, note: umlautEksik(ilk, answer) || undefined };
}

function kuralKarar(accepted: string[], answer: string): Verdict {
  const j = judge(accepted, [answer]);
  if (j.ok) return { kind: "correct", best: j.best, via: norm(j.best) === norm(answer) ? "exact" : "variant", note: yazimNotu(j.best, answer) };
  // fiil üçüncü yerde (Gern ich möchte…) dolgu kuralından önce: baştaki "gern" dolgu sayılıp doğru verilmesin (inceleme #76 2. tur K2)
  const v3once = v2Sira(accepted, answer);
  if (v3once?.kind === "v3") return { kind: "wrong", best: v3once.best, note: V3_NOT };
  const longer = accepted.find((a) => containsWithFiller(a, answer));
  if (longer) return { kind: "correct", best: longer, via: "variant" };
  if (!norm(answer)) return { kind: "wrong", best: accepted[0] || "" };
  // #58 A11: saat/tarih/rakam/ümlaut eşdeğeri, harf harf söyleme yuvaları, kelime sırası (V2)
  const es = esdegerBul(accepted, answer);
  if (es) return { kind: "correct", best: es, via: "variant", note: yazimNotu(es, answer) };
  if (heceEsit(accepted, answer)) return { kind: "correct", best: accepted[0] || "", via: "variant" };
  const sira = v3once;
  if (sira?.kind === "correct") return { kind: "correct", best: sira.best, via: "order" };
  // ümlautu unutulmuş cevap: doğru sayılmaz, yazım notu gösterilir
  for (const a of accepted) { const n = umlautEksik(a, answer); if (n) return { kind: "wrong", best: a, note: n }; }
  const best = j.best || accepted[0] || "";
  const sc = scoreHeard(best, answer).score;
  // çok uzak cevap: yapay zekâya sormaya değmez (anlam açıkça farklı)
  if (sc < 0.34 && !accepted.some((a) => bag(a) === bag(answer))) return { kind: "wrong", best, words: j.words, note: undefined };
  return { kind: "ask_ai", best };
}

export interface AiChecker { (expected: string[], answer: string, prompt_tr: string): Promise<{ ok: boolean; reason_tr: string }> }

/**
 * PM P0-6 (gerçek telefon): kapalı uçlu görevde (taşlarla sıraya koy, boşluk, dikte) eşdeğer/yapay zekâ yolu yok: kurallar tanımazsa
 * yanlış; aynı sözcükler başka sıradaysa "sıra yanlış" notuyla. "Denetleyemedi" yalnız serbest üretimde.
 */
export function kapaliYanlis(accepted: string[], answer: string, best: string): Verdict {
  const bagEsit = accepted.some((a) => bag(a) === bag(answer));
  return { kind: "wrong", best, words: judge(accepted, [answer]).words, note: bagEsit ? "Sözcükler doğru, sıra yanlış." : undefined };
}
/**
 * PM-185 P0-6 + PM kararı (#334 2. tur, "kesinlik önce; yanlış düzeltme hiç düzeltmemekten kötüdür"): serbest üretimde yapay
 * zekâdan ya da "denetleyemedi"den ÖNCE cihaz içi kaba denetim. Yalnız kurallarca tanınmayan (ask_ai), tek parça (iç noktalama
 * ve ikinci cümle yok) cevapta ve yalnız aynı sözcüklerin dizilişinde, iki KESİN durumda "yanlış" der:
 *  a. fiilsiz öbekte iki edatın nesneleri yer değiştirmiş ("von Montag bis Freitag" → "bis Montag von Freitag"),
 *  b. bildirme cümlesinde bilinen çekimli fiil cevabın SONUNA gitmiş (Türkçe sıra: "Ich am Montag Zeit habe.").
 * Öbür her durumda susar (null → nötr panel / yapay zekâ): eksik ya da fazladan sözcük, öne alma, öbek sırası. Ortaç/önek yeri
 * gibi kurallar gerçek içerikte geçerli cevapları reddettiği için alınmadı (PM: sağlanamıyorsa kesin durumlara indir).
 * Kabul ölçütü: gerçek içerikteki bütün üretim maddelerinde kabul cevaplarının bir-dışarıda denemesinde 0 yanlış red
 * (kabaDenetim.icerik.test.ts).
 */
const ISLEV = new Set(("der die das den dem des ein eine einen einem einer eines kein keine keinen keinem mein meine meinen meinem dein deine sein seine ihr ihre unser unsere euer eure " +
  "ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen man " +
  "in im an am auf aus bei mit nach von vom zu zum zur bis um für gegen ohne über unter vor hinter neben zwischen seit ab durch " +
  "und oder aber denn sondern weil dass wenn als ob wie wo was wann wer warum woher wohin welche welcher welches " +
  "nicht auch noch schon gern gerne sehr ja nein bitte danke so dann also doch mal nur immer oft leider wirklich ganz hier da dort jetzt heute morgen gestern " +
  "übermorgen vorgestern bald später früher etwas viel viele wenig mehr gut sehr zusammen allein lieber eigentlich vielleicht natürlich").split(" "));
const sozcukler = (s: string) => norm(s).split(" ").filter(Boolean);
/** ham yazımla sözcükler (büyük harf bilgisi için; noktalama atılır) */
const hamSoz = (s: string) => s.replace(/[.,!?;:„“"»«…]/g, " ").split(/\s+/).filter(Boolean);
/** kesinlik için yalnız bilinen çekimli fiil biçimleri (yardımcı, kip ve sık A1 fiilleri); bilinmeyen sözcükte hüküm yok */
const CEKIMLI = new Set(("bin bist ist sind seid war warst waren wart habe hast hat haben habt hatte hattest hatten hätte hättest hätten werde wirst wird werden würde würden " +
  "kann kannst können könnt konnte könnte könnten will willst wollen muss musst müssen darf darfst dürfen soll sollst sollen möchte möchtest möchten mag magst " +
  "gibt geht gehe gehst gehen komme kommst kommt kommen heiße heißt wohne wohnst wohnt arbeite arbeitest arbeitet brauche brauchst braucht mache machst macht " +
  "nehme nimmst nimmt esse isst trinke trinkst trinkt spreche sprichst spricht lerne lernst lernt kaufe kaufst kauft passt tut tue sehe siehst sieht finde findest findet " +
  "fahre fährst fährt kostet kosten liegt steht stehe stehst weiß weißt glaube glaubst glaubt suche suchst sucht").split(" ").map((w) => norm(w)));
const soruMu = (a: string) => /\?\s*$/.test(a.trim());
/** bildirme cümlesinin çekimli fiili: ikinci sözcük bilinen çekimli fiilse o; değilse bilinmez (hüküm yok) */
const cekimliFiil = (a: string): string | null => { const w = hamSoz(a); return !soruMu(a) && w.length >= 3 && CEKIMLI.has(norm(w[1]!)) ? norm(w[1]!) : null; };
/** edat + ardından gelen sözcük çiftleri (fiilsiz öbekte edatın neye bağlandığı) */
const EDAT = new Set(["in", "im", "an", "am", "auf", "aus", "bei", "mit", "nach", "von", "vom", "zu", "zum", "zur", "bis", "um", "für", "gegen", "ohne", "über", "unter", "vor", "hinter", "neben", "zwischen", "seit", "ab", "durch"]);
/** iki edatın nesnesi yer değiştirmiş mi: cevapta bir edatın ardındaki sözcük, kabul biçiminde BAŞKA bir edatın ardındaydı */
function edatTakas(kw: string[], aw: string[]): boolean {
  const sonra = (w: string[]) => w.flatMap((x, i) => (EDAT.has(x) && w[i + 1] && !EDAT.has(w[i + 1]!) ? [[x, w[i + 1]!] as const] : []));
  const k = sonra(kw), c = sonra(aw);
  return k.length >= 2 && c.some(([p, n]) => k.some(([q, m]) => q !== p && m === n));
}
/** c kuralında değişebilen kapalı sınıf: yer zarfları ve edatlar (yerine isim gelmesi Almancada kesin hata). Şahıs zamirleri
 *  DIŞARIDA (inceleme #352 2. tur takip): zamirin yerine istemdeki kişinin adı gelebilir ("Kommt er heute?" → "Kommt Tobi heute?") */
const KAPALI = new Set(["hier", "da", "dort", "drüben",
  "in", "im", "an", "am", "auf", "aus", "bei", "mit", "nach", "von", "vom", "zu", "zum", "zur", "bis", "um", "für", "gegen", "ohne", "über", "unter", "vor", "hinter", "neben", "zwischen", "seit", "ab", "durch"]);
/** edat işlevli isimler (inceleme #352 2. tur takip): edatın yerine gelince doğru olabilir ("um acht" → "Punkt acht",
 *  "im Januar" → "Anfang/Ende/Mitte Januar", "nach München" → "Richtung München"): hüküm yok. "Nähe" BİLEREK dışarıda:
 *  "Ich wohne Nähe München." yazı dilinde yanlış (doğrusu "in der Nähe von München"), kesin yanlış kalır */
const EDAT_ISIM = new Set(["Punkt", "Anfang", "Ende", "Mitte", "Richtung", "Ecke", "Höhe"].map((w) => norm(w)));
/** yüklem konumunu açan fiiller: ardındaki sözcük isim de olabilir ("Das ist Klasse.", "Ich bin Patient.") */
const YUKLEM_ONU = new Set(["bin", "bist", "ist", "sind", "seid", "war", "warst", "waren", "habe", "hast", "hat", "haben", "habt", "werde", "wirst", "wird", "werden", "bleibe", "bleibt", "heiße", "heißt"]);
/** büyük harfle yazılan nezaket zamirleri ve iyelikleri (isim değildir) */
const NEZAKET = new Set(["sie", "ihnen", "ihr", "ihre", "ihren", "ihrem", "ihrer", "ihres", "du", "dich", "dir", "dein", "deine", "deinen", "deinem", "deiner", "deines", "euch", "euer", "eure", "euren", "eurem", "eurer"]);
/** yazım hatası sayılacak kadar yakın mı (iki yönlü: kısa sözcükte 1, uzunda 2 harf) ya da aynı kökten mi (ilk 4 harf ortak) */
const yakinYazim = (x: string, y: string) => lev(x, y) <= (Math.max(x.length, y.length) >= 7 ? 2 : 1) || (x.length >= 4 && y.length >= 4 && x.slice(0, 4) === y.slice(0, 4));
/** c kuralı: kabul biçimiyle aynı uzunlukta, yalnız bir konumda farklı; o konumdaki sözcük her kabulde geçer, yenisi hiçbirinde geçmez */
function tekSozcukTakasi(accepted: string[], answer: string, aw: string[]): { a: string; eski: string; yeni: string } | null {
  // ön eleme (ucuz): cevapta cümle başı dışında büyük harfli, işlev sözcüğü olmayan bir sözcük yoksa kural hiç uygulanmaz
  if (!hamSoz(answer).some((w, i) => i > 0 && /^\p{Lu}/u.test(w) && !ISLEV.has(norm(w)) && !NEZAKET.has(norm(w)))) return null;
  const kabul = accepted.map((a) => ({ a, w: sozcukler(a) }));
  const hepsinde = (x: string) => kabul.every((k) => k.w.includes(x));
  const hicbirinde = (x: string) => !kabul.some((k) => k.w.includes(x));
  for (const k of kabul) {
    if (k.w.length !== aw.length || k.w.length < 2) continue;
    const fark = k.w.flatMap((x, i) => (x !== aw[i] ? [i] : []));
    if (fark.length !== 1) continue;
    const eski = k.w[fark[0]!]!, yeni = aw[fark[0]!]!;
    if (!hepsinde(eski) || !hicbirinde(yeni) || yakinYazim(eski, yeni) || /\d/.test(yeni + eski)) continue;
    // kesinlik: eş anlamlı takası (schon/bereits, Adresse/Anschrift, an/zu) hüküm değildir. Yalnız İSİM olmayan zorunlu sözcüğün
    // (küçük harfli, ör. "hier") yerine bir İSİM (cümle başı değil, büyük harfli, işlev sözcüğü değil: "Haus") gelmişse kesin
    const ha = hamSoz(answer), hk = hamSoz(k.a), i = fark[0]!;
    if (ha.length !== aw.length || hk.length !== k.w.length || i === 0) continue;
    const isim = (w: string) => /^\p{Lu}/u.test(w) && !ISLEV.has(norm(w)) && !NEZAKET.has(norm(w));
    // inceleme #352 P1-2: değişen sözcük KAPALI sınıftan (yer zarfı, edat; zamir değil); yüklem konumu (bin/ist/habe … ardı) dışarıda.
    // Açık sınıf takası ("frei" → "Urlaub", "super" → "Klasse", "gleich" → "Sofort", "krank" → "Patient") eş anlamlı olabilir: hüküm yok
    if (!KAPALI.has(eski) || (i > 0 && YUKLEM_ONU.has(k.w[i - 1]!)) || !isim(ha[i]!) || /^\p{Lu}/u.test(hk[i]!)) continue;
    if (EDAT.has(eski) && EDAT_ISIM.has(yeni)) continue; // edatın yerine edat işlevli isim: hüküm yok (inceleme #352 2. tur takip)
    return { a: k.a, eski: hk[i]!, yeni: ha[i]! };
  }
  return null;
}
export function kabaDenetim(accepted: string[], answer: string, _best: string): Verdict | null {
  const aw = sozcukler(answer);
  if (aw.length < 2) return null;
  const words = judge(accepted, [answer]).words;
  const yanlis = (b: string, note: string): Verdict => ({ kind: "wrong", best: b, words, note });
  const icNoktalama = /[,;:]/.test(answer.trim().replace(/[.!?]+$/, ""));
  // tek parça cevap (iç noktalama, birden çok cümle yok); öbür her durumda hüküm yok
  if (icNoktalama || /[.!?]\s*\S/.test(answer.trim()) || aw.length > 8) return null;
  // c. Y3-4 (PM-199): tek sözcük değişmiş; değişen sözcük kabullerin HEPSİNDE var, yerine gelen hiçbirinde yok, yazım hatası
  //    değil, değişen sözcük KAPALI sınıftan (yer zarfı, edat), yüklem konumunda değil ve yerine isim gelmiş ("Ich wohne
  //    hier." → "Ich wohne Haus."; "Wohnst du hier?" → "Wohnst du Haus?"). Öbür takaslar (isim↔isim, açık sınıf, yüklem) eş
  //    anlamlıdan ayrılamaz: hüküm yok, nötr panel ve itiraz sürer (yanlış ret üretmemek önce gelir; inceleme #352 P1-2).
  const takas = tekSozcukTakasi(accepted, answer, aw);
  if (takas) return yanlis(takas.a, `„${takas.yeni}“ burada olmaz; bu cümlede „${takas.eski}“ gerekir.`);
  for (const a of accepted.filter((x) => bag(x) === bag(answer))) {
    const kw = sozcukler(a);
    if (/[,;:]/.test(a.trim().replace(/[.!?]+$/, "")) || /[.!?]\s*\S/.test(a.trim())) continue;
    // a. fiilsiz öbekte iki edatın nesneleri yer değiştirmiş ("von Montag bis Freitag" → "bis Montag von Freitag")
    if (!kw.some((w) => CEKIMLI.has(w)) && edatTakas(kw, aw)) return yanlis(a, "Sözcükler doğru, sıra yanlış.");
    // b. bildirme cümlesinde bilinen çekimli fiil cevabın sonuna gitmiş (Türkçe sıra: "Ich am Montag Zeit habe.")
    const f = cekimliFiil(a);
    if (f && !soruMu(answer) && aw[aw.length - 1] === f && kw[kw.length - 1] !== f) return yanlis(a, "Sözcükler doğru, sıra yanlış: fiil ikinci yerde olur.");
  }
  return null;
}
export async function verdict(accepted: string[], answer: string, prompt_tr: string, ai?: AiChecker, kapali = false): Promise<Verdict> {
  const v = ruleVerdict(accepted, answer);
  if (v.kind !== "ask_ai") return v;
  if (kapali) return kapaliYanlis(accepted, answer, v.best);
  const kaba = kabaDenetim(accepted, answer, v.best);
  if (kaba) return kaba;
  if (!ai) {
    // yapay zekâsız: kurallarımın tanımadığı yakın cevap yanlış sayılmaz (doğru cevabın reddi 0, PM-032)
    return { kind: "unchecked", best: v.best, note: "Bu cevabı kendi kurallarım tanımadı. Doğrusu yanda; seninki de doğruysa bildir." };
  }
  try {
    const r = await ai(accepted, answer, prompt_tr);
    return r.ok ? { kind: "correct", best: v.best, via: "ai", note: r.reason_tr } : { kind: "wrong", best: v.best, words: judge(accepted, [answer]).words, note: r.reason_tr };
  } catch (e) {
    return { kind: "unchecked", best: v.best, note: (e as { message_tr?: string }).message_tr || "Öğretmen kontrolü şu an yapılamadı." };
  }
}

/** D-097 + PM-185 P0-6: puan ve öğrenci modeli için doğru sayılma — yalnızca kural/öğretmen "doğru" dediyse. "Benimki de aynı anlamda" /
 *  "Benim cevabım da doğru" beyanı doğru kanıtı ya da puan YAZMAZ: madde sayılmaz, kart yakın tekrara girer, itiraz içerik kuyruğuna gider.
 *  "Kontrol edilemedi" kendiliğinden başarı değildir (inceleme #43 P0-2). `claimed` parametresi eski çağrılar için; etkisi yok. */
export const countsAsCorrect = (kind: Verdict["kind"], _claimed = false) => kind === "correct";
