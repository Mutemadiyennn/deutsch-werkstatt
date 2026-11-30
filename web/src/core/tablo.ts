/**
 * Dil noktası tablosu telefonda (PM 7059008858 md. 1): 4 sütundan genişse "sabit sütunlar + seçilen bir sütun" olarak gösterilir.
 * Sabit sütunlar baştaki tanım sütunlarıdır (Kim, Türkçe, Rakam, Harf, Tarih, Saat); yoksa ilk sütun. Öteki sütunlar seçicide.
 */
const TANIM = /^(kim|türkçe|rakam|harf|tarih|saat)$/i;
export const TABLO_EN_COK = 4;

export interface TabloBolum { sabit: number[]; secilebilir: number[] }

export function tabloBol(sutunlar: readonly string[]): TabloBolum | null {
  if (sutunlar.length <= TABLO_EN_COK) return null;
  const sabit: number[] = [];
  for (let i = 0; i < sutunlar.length && TANIM.test(sutunlar[i]!.trim()); i++) sabit.push(i);
  if (!sabit.length) sabit.push(0);
  const secilebilir = sutunlar.map((_, i) => i).filter((i) => !sabit.includes(i));
  return secilebilir.length ? { sabit, secilebilir } : null;
}

/**
 * Tablo hücresinin dili (inceleme #351 P1-2). Başlık listesine güvenilmez: içerikte "anlamı", "amaç", "durum", "ne demek", "Türkçe
 * görürsün" … gibi onlarca başlık Türkçe metin taşır; "kişi", "örnek", "Almanca" … Almanca. Karar hücre içeriğinden verilir:
 *  1. her sözcük puanlanır: Türkçeye özgü harf (ı ş ğ ç â), Türkçe sık sözcük, Türkçe ek (-yor, -mak, kesme işaretiyle ek) → tr;
 *     Almancaya özgü harf/öbek (ä ß ch sch ck tz pf w ie ei), Almanca sık sözcük, Almanca son ek (-ung -chen -lich …) → de;
 *     dilbilgisi terimleri (Dativ, Perfekt …), sayılar, ek gösterimi (-e, -ung) yansızdır
 *  2. parantez içi ayrı değerlendirilir ("groß (büyük)": düğme yalnız "groß"u söyler, "(büyük)" Türkçe kalır)
 *  3. sütun bütünü belirsiz hücrenin kararını verir (aynı sütunda ötekiler açıkça Almancaysa "komme" de Almancadır)
 *  4. emin değilse dinleme düğmesi YOK (Türkçe metni Almanca sesle okutmaktansa sessiz kalmak); formül hücresi ("weil + özne + …",
 *     "ge-…-t") da söylenmez.
 * İçerikte sütun dili alanı (şema işi, #12) gelince bu sezgi yalnız yedek kalır.
 */
export type Dil = "de" | "tr";
export interface HucreDili { /** lang özniteliği (yoksa sayfa dili) */ dil: Dil | null; /** dinleme düğmesi olur mu */ ses: boolean; /** sesle söylenecek Almanca (parantez içi Türkçe atılmış) */ soz: string; /** ekranda düğmeden sonra Türkçe parantez ("(büyük)") */ ek?: string }

const TR_HARF = /[ıışğçİŞĞÇâîû]/;
const DE_HARF = /[äßÄ]/;
const DE_OBEK = /(sch|ch|ck|tz|pf|ph|th|qu|ie|ei|eu|äu|ee|oo)/;
const DE_SON = /(ung|ungen|chen|lich|keit|heit|schaft|isch|tion|ieren|iert|nd|nk|ng|cht|st|rt|lt|mm|nn|ll|ss|tt|ff|ck)$/;
const DE_BAS = /^(st|sp|schr|schw|schl|schn|sch|kr|gr|br|fr|pr|dr|bl|fl|gl|kl|pl|zw|kn|wr)/;
const TR_EK = /(yor|yorum|yorsun|yoruz|mak|mek|maz|mez|mıyor|miyor|ları|leri|ların|lerin|lar|ler|sın|sin|sun|sün|ımız|imiz|ınız|iniz|lık|lik|luk|lük|ıyla|iyle|yla|yle|dır|dir|dur|dür|tır|tir|nda|nde|ında|inde|dan|den|tan|ten|ız|iz|uz|üz|ım|im|um|üm)$/;
/** Almanca sık sözcükler (Türkçede sözcük olmayanlar; "da", "o", "bin" gibi iki dilde de olanlar yok) */
const DE_SOZ = new Set(("der die das den dem des ein eine einen einem einer eines kein keine keinen keinem keiner ich du er sie es wir ihr mich dich mir dir ihm ihn uns euch ihnen " +
  "sich mein meine meinen meinem dein deine sein seine unser unsere euer eure ist sind seid war waren warst hat habe hast haben habt hatte hatten wird werde wirst werden würde " +
  "kann kannst können könnte muss musst müssen darf soll sollen will willst wollen möchte möchten mag und oder aber nicht auch noch schon nur sehr gern gut ja nein bitte danke hallo " +
  "wie wo was wer wann warum woher wohin welche welcher welches mit zu von vor nach bei aus auf an im am um für ohne über unter zum zur vom beim ins dann denn doch mal hier dort " +
  "heute morgen gestern jetzt immer etwas nichts viel viele uhr herr frau guten tag ab als ob dass weil wenn mehr also gleich bis seit gegen durch man alles neu alt klein groß " +
  "schön leider wieder bald zeit jahr jahre woche monat geht gehen kommen komme kommt machen mache macht").split(" "));
/** Türkçe sık sözcükler (Almancada sözcük olmayanlar) */
const TR_SOZ = new Set(("ve ile için bir bu şu ne mi mı mu mü değil var yok gibi çok daha kim kime kimi kimin nerede nereye nereden nasıl neden olarak olur ya veya ki ama her hep " +
  "hiç artık sonra önce şimdi bugün yarın dün saat gün günü günler günün hafta sonu ay yıl sabah akşam gece öğlen öğle resmi resmî samimi ek bazen isim isimler fiil fiili kelime " +
  "kelimesi anlam anlamı soru cevap cümle cümlesi sıra yer yol iyi kötü büyük küçük yeni eski güzel ev daire iş alıştırma açıklama fikir danışma hekimi bilet tramvay numarası " +
  "makinesi istisna çoğul birden özne nesne edat bağlaç sıfat zamir hâl durum ifade kalıp örnek yazı konuşma telefonda biten türü eki zaman geçmiş sonda başta diğerleri devamı " +
  "kısa uzun olumlu olumsuz günlük kibar istek yan ana zıt yerine onun benim senin bizim sizin ben sen biz siz onlar kabul ret davet genel sebep gerekçe tavsiye öneri artı eksi " +
  "lütfen burada buraya orada evet hayır merhaba teşekkürler teşekkür olun konu hitap giriş rica kapanış katılmak sonuç karşılaştırma öncelik polis doktor adres imza uyruk ad soyadı yalnızca birazdan hadi tercih şey kişi").split(" "));
/** dilbilgisi terimleri: Türkçe açıklamada da Almanca adıyla geçer, dil kanıtı değildir */
const TERIM = /^(nominativ|akkusativ|akk|dativ|dat|genitiv|perfekt|präsens|präteritum|plusquamperfekt|partizip|infinitiv|konjunktiv|komparativ|superlativ|aktiv|passiv|futur|imperativ|modal|modalverb|artikel)$/i;

function sozPuani(w: string, ilk: boolean): { de: number; tr: number } {
  const k = w.toLocaleLowerCase("de");
  if (TERIM.test(k)) return { de: 0, tr: 0 };
  let de = 0, tr = 0;
  // kesme işaretiyle ek: Türkiye'de, Lena'ya, 7'de (Almancada yalnız geht's, 'n, 'ne)
  if (/\p{L}'(\p{L}{2,}|[ıiuü])$/u.test(w) || /\d'\p{L}+$/u.test(w)) tr += 3;
  const g = k.replace(/'.*$/, "");
  if (TR_SOZ.has(g)) tr += 2;
  if (DE_SOZ.has(g)) de += 2;
  if (TR_HARF.test(w)) tr += 3;
  if (DE_HARF.test(g)) de += 3;
  if (/[wxq]/.test(g)) de += 2;
  if (DE_OBEK.test(g)) de += 1;
  if (g.length >= 3 && DE_SON.test(g)) de += 1;
  if (DE_BAS.test(g)) de += 1;
  if (g.length >= 4 && /en$/.test(g) && !TR_HARF.test(g)) de += 1;
  if (!ilk && /^\p{Lu}/u.test(w) && g.length > 2) de += 1; // cümle içinde büyük harf: Almanca ad
  if (/y[aeıioöuü]|[aeıioöuü]y/.test(g)) tr += 1;
  if (/c(?![hk])/.test(g)) tr += 1;
  if (g.length >= 4 && TR_EK.test(g) && de === 0) tr += 1;
  return { de, tr };
}

/** bir metnin (parantezsiz) puanı */
export function metinPuani(s: string): { de: number; tr: number; soz: number } {
  const sozler = s.split(/[\s/,;:!?.„“"()…–+=→]+/).filter((w) => /\p{L}/u.test(w) && !/^-/.test(w) && !/-$/.test(w));
  let de = 0, tr = 0;
  sozler.forEach((w, i) => { const p = sozPuani(w.replace(/^[-']+|[-']+$/g, ""), i === 0); de += p.de; tr += p.tr; });
  return { de, tr, soz: sozler.length };
}
/** "karisik": iki dilin de kanıtı var, biri baskın değil (sütun oyu bunu Almanca yapamaz: düğme yok) */
type Egilim = "de" | "tr" | "de?" | "tr?" | "karisik" | null;
const egilim = ({ de, tr }: { de: number; tr: number }): Egilim =>
  de >= 2 && tr * 3 <= de ? "de" : tr >= 2 && de * 3 <= tr ? "tr" : de > 0 && tr === 0 ? "de?" : tr > 0 && de === 0 ? "tr?" : de > 0 && tr > 0 ? "karisik" : null;
/** formül hücresi: söylenecek doğal bir söz değil ("weil + özne + …", "ge-…-t", "-e ile biten") */
const FORMUL = /\s\+\s|^\+|\+$|(^|\s)-\p{L}|\p{L}-…|…-|=/u;
const PARANTEZ = /\s*\(([^()]*)\)/g;

/** tablonun bütün hücrelerinin dili (satır × sütun) */
export function tabloDilleri(head: readonly string[], rows: readonly (readonly string[])[]): HucreDili[][] {
  const ham = rows.map((r) => head.map((_, j) => {
    const m = r[j] ?? "";
    const ana = m.replace(PARANTEZ, " ").replace(/\s+/g, " ").trim();
    const icler = [...m.matchAll(PARANTEZ)].map((x) => x[1]!);
    const ic = icler.map((x) => egilim(metinPuani(x)));
    return { m, ana, icler, ic, e: ana ? egilim(metinPuani(ana)) : null };
  }));
  // sütun oyu: açık Almanca / açık Türkçe hücre sayısı (başlık Almanca bir sözcükse o da Almanca oyu: "kommen", "sein → war")
  const oy = head.map((h, j) => {
    let de = 0, tr = 0;
    for (const r of ham) { const e = r[j]!.e; if (e === "de") de++; else if (e === "tr") tr++; else if (e === "tr?") tr += 0.5; else if (e === "de?") de += 0.5; }
    if (/^(türkçe|türkçesi|anlam|anlamı|ne demek|söylemek istediğin)\b/i.test(h.trim())) tr += 2;
    else if (/^almanca\b/i.test(h.trim())) de += 2;
    else if (egilim(metinPuani(h.replace(PARANTEZ, " "))) === "de") de += 1;
    return { de, tr };
  });
  return ham.map((r) => r.map((c, j) => {
    const o = oy[j]!;
    let dil: Dil | null = null;
    if (c.e === "tr") dil = "tr";
    else if (c.e === "de") dil = o.tr > o.de ? null : "de";
    else if (c.e === "de?") dil = o.de >= 1.5 && o.de >= 3 * o.tr ? "de" : null;
    else if (c.e === "karisik") dil = o.tr >= 2 && o.de === 0 ? "tr" : null; // Türkçe sütunda "Lütfen …": güvenli yön Türkçe
    else if (c.e === "tr?") dil = o.tr >= 1 && o.de === 0 ? "tr" : o.de > o.tr ? null : "tr";
    else if (c.e === null && c.ana && /\p{L}/u.test(c.ana)) dil = o.de >= 2 && o.tr === 0 ? "de" : o.tr >= 1 && o.de === 0 ? "tr" : null;
    // parantezli hücre: Almanca ana kısım + parantez. Parantez yalnız açıkça Almancaysa ("zwei (zwo)", "(Obergeschoss)") söylenir;
    // Türkçe, karışık ya da belirsiz parantez ("(büyük)", "(ein yok)", "(rahat)") düğmenin dışında kalır
    const deIc = c.ic.map((x) => x === "de" || x === "de?");
    const trIc = c.ic.some((x) => x === "tr" || x === "tr?");
    if (!c.ana && c.icler.length) dil = c.ic.every((x) => x === "tr" || x === "tr?") ? "tr" : null; // "(imzan)"
    const ses = dil === "de" && !FORMUL.test(c.ana) && !(trIc && deIc.some(Boolean));
    if (ses && c.icler.length && !deIc.every(Boolean)) {
      const soz = c.m.replace(PARANTEZ, (t, ic: string) => (deIc[c.icler.indexOf(ic)] ? t : " ")).replace(/\s+/g, " ").trim();
      return { dil, ses, soz, ek: c.icler.filter((_, k) => !deIc[k]).map((x) => `(${x})`).join(" ") };
    }
    return { dil, ses, soz: c.m.trim() };
  }));
}

/** sütunun baskın dili (kart düzeninde Türkçe sütun anahtarın yanına yazılır) */
export function sutunDili(d: readonly HucreDili[][], j: number): Dil | null {
  let de = 0, tr = 0;
  for (const r of d) { const x = r[j]?.dil; if (x === "de") de++; else if (x === "tr") tr++; }
  return tr > de ? "tr" : de > tr ? "de" : null;
}

/**
 * Dil noktası tablosu sık mı (inceleme #231 P1-1): 5+ sütun ya da 4 sütunda en uzun sözcüklerin toplamı ≥ 40 harf. Sık tablo daha küçük
 * yazı ve dar hücre boşluğuyla çizilir; böylece bölünmeden (sütun seçicisiz) 390 pt'ye sığar.
 */
export function sikTablo(sutunlar: readonly string[], satirlar: readonly (readonly string[])[], goster: readonly number[]): boolean {
  if (goster.length >= 5) return true;
  if (goster.length < 4) return false;
  const enUzun = (i: number) => Math.max(0, ...[sutunlar[i] ?? "", ...satirlar.map((r) => r[i] ?? "")].flatMap((c) => c.split(/\s+/)).map((w) => w.length));
  return goster.reduce((a, i) => a + enUzun(i), 0) >= 40;
}
