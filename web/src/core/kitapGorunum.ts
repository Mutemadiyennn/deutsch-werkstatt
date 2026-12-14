/**
 * K-8a: kitap kılığı. Adımın görünümü (kitaptaki biçim) ve kitap teması; tek tip akış denetimi. Ekran, depo ve saat bilmez.
 * Görünüm seçimi: adımda şema alanı (`gorunum`) varsa o, yoksa yönergenin başındaki `[biçim: …]` işareti, o da yoksa yok
 * (bugünkü gövde). Görev çeşitlenir, kumanda sabit kalır: görünüm yalnız gövdenin sahnesini değiştirir.
 */
import { yonergeAyir, type Gorunum } from "./kitapYonerge.ts";

export type { Gorunum } from "./kitapYonerge.ts";
export type KitapTema = "a1" | "a2";

/** Adımın görünümü: alan → işaret → null */
export function gorunumSec(a: { yonerge_tr: string; gorunum?: string; oyun?: string }): Gorunum | null {
  return yonergeAyir(a.yonerge_tr, a).bicim ?? null;
}

/** Paket seviyesinden kitap teması (sahte ünite A2 kılığıyla çizilir) */
export const kitapTemasi = (seviye: string | undefined): KitapTema => (seviye === "A1" ? "a1" : "a2");

/** Art arda en çok bu kadar aynı görünüm; fazlası gelirse araya görsel nefes girer */
export const TEK_TIP_SINIR = 6;

/**
 * Tek tip akış denetimi: aynı görünüm art arda `TEK_TIP_SINIR`'dan çok gelirse, sınırı aşan her dizinin başında (7., 13., …
 * adım) nefes noktası. Görünümsüz (null) adım diziyi keser. Dönen küme adım sıralarıdır.
 */
export function nefesNoktalari(gorunumler: readonly (Gorunum | null)[], sinir = TEK_TIP_SINIR): Set<number> {
  const nokta = new Set<number>();
  let seri = 0;
  gorunumler.forEach((g, i) => {
    seri = g !== null && i > 0 && gorunumler[i - 1] === g ? seri + 1 : 1;
    if (g !== null && seri > sinir && (seri - 1) % sinir === 0) nokta.add(i);
  });
  return nokta;
}

/** En uzun aynı görünüm dizisi (ölçüm; nefes sayılmadan) */
export function enUzunSeri(gorunumler: readonly (Gorunum | null)[]): number {
  let en = 0, seri = 0;
  gorunumler.forEach((g, i) => { seri = g !== null && i > 0 && gorunumler[i - 1] === g ? seri + 1 : g === null ? 0 : 1; en = Math.max(en, seri); });
  return en;
}

/** Bölüm harfinin rozette görünen kısa adı (A–E harfin kendisi; özel bölümler kısaltma) */
const ROZET: Record<string, string> = { HIKAYE: "Foto", OZET: "Özet", ANTRENMAN: "Ses", ARA: "Ara", ODAK: "Odak", YAZIM: "Yazım", TEST: "Test", DERGI: "Dergi", KELIME: "Kelime", SINAV: "Sınav", BECERI: "Beceri" };
export const bolumRozeti = (harf: string | undefined): string | null => (!harf ? null : harf.length === 1 ? harf : ROZET[harf] ?? harf);

/**
 * Kart görünümü: uzun Türkçe açıklama tek paragraf olmaz; satır sonu, madde işareti ya da cümle sonundan maddelere bölünür.
 * Kısa metin (tek cümle) tek madde kalır.
 */
export function kartMaddeleri(metin: string | undefined): string[] {
  if (!metin?.trim()) return [];
  const satir = metin.split(/\n+|\s*[•·]\s+/u).map((s) => s.trim()).filter(Boolean);
  if (satir.length > 1) return satir;
  return metin.split(/(?<=[.!?;:])\s+(?=[\p{Lu}"„«(])/u).map((s) => s.trim()).filter(Boolean);
}

/**
 * K-97: özet kartı tek paragraf duvar olmasın. Metinde sırayla "1) … 2) …" numaralı maddeler varsa her madde ayrı paragraftır; maddelerden
 * önceki giriş ve cümle başındaki etiketli bölümler ("Dikkat: …", "İletişim: …") de ayrı paragraf olur. Numaralı madde yoksa metin tek
 * paragraf kalır (satır sonları korunur).
 */
export function numaraliParagraflar(metin: string | null | undefined): string[] {
  const satirlar = (metin ?? "").split(/\n+/u).map((x) => x.trim()).filter(Boolean);
  return satirlar.flatMap((t) => {
    if (!/(^|\s)1\)\s/u.test(t) || !/\s2\)\s/u.test(t)) return [t];
    let sira = 1;
    // sıradaki numara (1, 2, 3 …) gelince satır başı; metnin içindeki başka "5)" gibi yazımlar bölmez
    const numarali = t.replace(/(^|\s)(\d{1,2})\)\s/gu, (m, bos: string, n: string) => (Number(n) === sira ? (sira++, `${bos ? "\n" : ""}${n}) `) : m));
    return numarali.split("\n").flatMap((x) => x.split(/(?<=[.!?…])\s+(?=\p{Lu}[\p{L}]{2,}:\s)/u)).map((x) => x.trim()).filter(Boolean);
  });
}

/**
 * Tablo görünümü: kitabın tablo satırı paketlerde "satır başı – hücre" diye yazılır ("06:00 – Guten", "Karte 2 – Vorname:").
 * Ayraç yoksa ilk kelime satır başıdır ("du komm" → "du" | "komm"). Tek kelimede ve virgüllü hücrede ("Name, Vorname:",
 * "Wenn man müde ist,") satır başı boş kalır.
 */
export function tabloHucre(once: string | undefined): { bas: string; hucre: string } {
  const t = (once ?? "").trim();
  // K-106 md. 6: birden çok „ – “ ayracı olan satır (sayı dizisi „hundert – zweihundert – dreihundert“) bölünmez
  if ((t.match(/\s[–—-]\s/gu) ?? []).length > 1) return { bas: "", hucre: t };
  const m = /^(.+?)\s+[–—-]\s+(.*)$/u.exec(t);
  if (m) return { bas: m[1]!.trim(), hucre: m[2]!.trim() };
  if (/[–—-]$/u.test(t)) return { bas: t.replace(/\s*[–—-]$/u, ""), hucre: "" };
  // K-101 md. 2: iki sözcüklü satır etiketi („Grafik A: > 50 km:“) bölünmez, satır başı olur
  const e = /^(\p{L}+ [\p{Lu}\d]{1,3}:)\s+(.+)$/u.exec(t);
  if (e) return { bas: e[1]!, hucre: e[2]!.trim() };
  // tek etiketli satır („25–50 km:“, „Nachname:“) bölünmez: bütünü hücrede kalır
  if (t.endsWith(":") && !/:\s/u.test(t)) return { bas: "", hucre: t };
  // K-74 md. 1: hücre içi virgül ve noktalama hücreyi bölmez ("Auf Wiedersehen," tek hücre; "Hallo!, Willkommen!," tek hücre)
  const i = t.indexOf(" ");
  // (ondalık virgül "1,65" sayılmaz; "sein: ich bin" gibi iki noktalı etiket satır başı kalır)
  if (i <= 0 || (/,(?:\s|$)/u.test(t) && !t.slice(0, i).endsWith(":"))) return { bas: "", hucre: t };
  // K-106 md. 6: ilk boşluktan bölme çekim tablosu içindir („du komm“, „sein: ich bin“). Ayraçsız satır yalnız ilk sözcük şahıs zamiri
  // (ya da iki noktalı etiket), kalan en çok iki sözcük ve satır `.`, `!`, `?` ile bitmiyorsa bölünür; öteki satır tek hücredir
  const bas = t.slice(0, i), kalan = t.slice(i + 1).trim();
  if (!(ZAMIR.test(bas) || bas.endsWith(":")) || kalan.split(/\s+/u).length > 2 || /[.!?]$/u.test(t)) return { bas: "", hucre: t };
  return { bas, hucre: kalan };
}
/** K-106 md. 6: şahıs zamiri ve eğik çizgili birleşimleri („er/sie“, „er/es/sie“, „sie/Sie“) */
const ZAMIR = /^(?:ich|du|er|sie|es|wir|ihr|man)(?:\/(?:ich|du|er|sie|es|wir|ihr|man))*$/iu;

/** Sütun etiketi: tek büyük harf ve iki nokta ("A: Hallo!", "B: Auf Wiedersehen,"); saat ("06:00") etiket değildir */
const SUTUN_ETIKETI = /^(\p{Lu}):\s+/u;

/**
 * K-74 md. 1: çok maddeli tablonun satırları birlikte ayrıştırılır. Kitabın sütun başlığı ("A:", "B:") satırın başı olur ve
 * hücrenin geri kalanı bölünmez; başlıksız boş satır önceki sütunu sürdürür (kitapta aynı sütunun alt satırı). Başlık yoksa
 * her satır `tabloHucre` ile ayrışır.
 */
export function tabloSatirlari(onceler: readonly (string | undefined)[], tekSatir: (t: string) => { bas: string; hucre: string } = tabloHucre): { bas: string; hucre: string }[] {
  let sutun = "";
  const satirlar = onceler.map((o) => {
    const t = (o ?? "").trim();
    const m = SUTUN_ETIKETI.exec(t);
    if (m) { sutun = m[1]!; return { bas: sutun, hucre: t.slice(m[0].length).trim() }; }
    if (!t && sutun) return { bas: sutun, hucre: "" };
    return tekSatir(t);
  });
  // K-119 B3: fiil tablosunda satır başı zamirse yalnız zamirden oluşan satır ("du", "Sie") da zamirle başlar (numarayla değil)
  if (!satirlar.some((s) => zamirMi(s.bas))) return satirlar;
  return satirlar.map((s) => (!s.bas && zamirMi(s.hucre) ? { bas: s.hucre, hucre: "" } : s));
}
/** K-119 B3: tek sözcüklü şahıs zamiri ("ich", "du", "Sie" …) */
const ZAMIRLER: ReadonlySet<string> = new Set(["ich", "du", "er", "sie", "es", "wir", "ihr", "man"]);
export const zamirMi = (t: string | undefined) => ZAMIRLER.has((t ?? "").trim().toLocaleLowerCase("de"));

/**
 * K-8a düzeltme md. 5 (sahibinin isteği): girdi adımında (dinle, oku) Türkçe özet ve çeviri baştan açık durmaz. Girdi adımı:
 * bilgi gövdesi, Türkçe metni var, kulvarı "girdi" ve (medyası var ya da evresi "giriş" değil; giriş evresi ders yönlendirmesidir).
 */
export function girdiKapali(a: { kulvar: string; evre: string; medya?: unknown; govde: { tur: string; metin_tr?: string } }): boolean {
  return a.govde.tur === "bilgi" && !!a.govde.metin_tr?.trim() && a.kulvar === "girdi" && (!!a.medya || a.evre !== "giris");
}

/**
 * Kapalı Türkçe metnin yerinde duran tek satırlık bağlam (kim, nerede): ilk iki noktaya kadarki kısa baş ("Lara kendini
 * tanıtıyor"). Uzunsa, Almanca alıntı ya da parantez taşıyorsa bağlam yok (özetin kendisini erken vermesin).
 */
export function girdiBaglami(metin: string | undefined): string | null {
  const m = /^([^:.!?„"“(]{3,60}):/u.exec((metin ?? "").trim());
  return m ? m[1]!.trim() : null;
}

/**
 * K-8a düzeltme md. 1 (ölçüm): adımın oynatıcıda hangi kitap görünümüyle çizildiği. Kendi düzeni olan gövdeler (bağlamlı
 * boşluk, seçim, tekrar; bilgi kartı ve kâğıdı) o düzenle, kalanlar sahne çerçevesiyle çizilir; resimli görünümün kahramanı
 * kırpımdır, kırpımı (kutu) olmayan resimli adım kendi görünümüyle çizilemez (null).
 */
export function cizilenGorunum(a: { yonerge_tr: string; gorunum?: string; oyun?: string; kutu?: unknown }): Gorunum | null {
  const g = gorunumSec(a);
  return g === "resimli" && !a.kutu ? null : g;
}
