/**
 * K-27c: Almanca bir cümleyi kitabın kaydındaki aralığından bulur (saf; ağ ve ses yok).
 * Kesit dosyası (gizli raf, `kitap/ses/kesit-<sv>-uNN.json`) cümlenin sade hâlini kaydın başlangıç ve bitiş saniyesine bağlar;
 * kayıt kesilip yeni dosya üretilmez, oynatıcı aralığı çalar. Cümle dosyada yoksa çağıran cihaz sesine düşer.
 */
/** `son`: cümlenin kayıttaki son işareti ("?", "!", "."); soru ile düz cümle aynı sözcüklerden oluşabilir, tonlaması ayrıdır */
export type Kesit = { dosya: string; bas: number; bit: number; adim?: string | undefined; kim?: string | undefined; son?: string | undefined };
export type KesitDosyasi = { kesitler: Record<string, readonly Kesit[]> };

const KONUSMACI = /^\s*(?:(?:Frau|Herr|Dr\.)\s+)?[A-ZÄÖÜ][\p{L}\p{N}_-]{0,20}\s*:\s+(?=\S)/u;
/**
 * Sadeleştirme: rafın kesit dizinini üreten kuralın aynısı (anahtarlar bu biçimde yazılıdır; kural değişirse ikisi birlikte değişir).
 * Baştaki konuşmacı adı atılır · küçük harf (ä ö ü ß korunur) · sözcük içi kesme ve tire bitişik atılır ("gibt's" → "gibts",
 * "E-Mail" → "email") · kalan noktalama boşluğa döner · boşluklar teke iner.
 */
export function kesitSade(metin: string): string {
  let s = (metin ?? "").normalize("NFC").replace(KONUSMACI, "");
  s = s.replace(/ẞ/g, "ß").toLowerCase();
  s = s.replace(/[’'`´\-‐‑–](?=[\p{L}\p{N}_])/gu, "");
  s = s.replace(/[^\p{L}\p{N}_\s]|_/gu, " ");
  return s.replace(/\s+/g, " ").trim();
}

/** Metni cümlelere böler (kesitler cümle cümle tutulur): . ! ? … ve satır sonu sınırdır; "3. Mai" gibi rakamlı nokta sınır değildir */
export function kesitCumleleri(metin: string): string[] {
  return (metin ?? "").split(/(?<=[.!?…])(?<!\d\.)["“”„»«')\]]*\s+|\n+/u).map((x) => x.trim()).filter((x) => kesitSade(x) !== "");
}

const gecerli = (k: Kesit) => Number.isFinite(k.bas) && Number.isFinite(k.bit) && k.bas >= 0 && k.bit - k.bas >= 0.3 && k.bit - k.bas <= 30 && !!k.dosya;
const kimSade = (k: string | undefined) => kesitSade(k ?? "");

/**
 * Tek cümlenin kesiti: aynı konuşanın kaydı varsa o (`kim`), yoksa aynı adımın kaydı (`adim`), yoksa ilk geçerli kayıt.
 * Aralığı bozuk kayıt (bitiş başlangıçtan önce, 0,3 sn'den kısa, 30 sn'den uzun) yok sayılır.
 */
export function kesitBul(d: KesitDosyasi | null | undefined, cumle: string, o: { kim?: string | undefined; adim?: string | undefined } = {}): Kesit | null {
  // soru cümlesi yalnız soru olarak söylenmiş kayıttan çalınır (ve tersi); işareti yazılmamış eski kayıt ikisine de uyar
  const soru = /\?["“”«»')\]]*\s*$/u.test(cumle.trim());
  const l = (d?.kesitler[kesitSade(cumle)] ?? []).filter(gecerli).filter((k) => !k.son || (k.son === "?") === soru);
  if (!l.length) return null;
  const kim = kimSade(o.kim);
  return (kim ? l.find((k) => kimSade(k.kim) === kim) : undefined) ?? (o.adim ? l.find((k) => k.adim === o.adim) : undefined) ?? l[0]!;
}

/**
 * Metnin bütün cümlelerinin kesiti, sırayla. Cümlelerden biri bile kayıtta yoksa `null`: yarısı insan sesi, yarısı cihaz sesi olan
 * okuma olmaz; metin bütünüyle cihaz sesine kalır.
 */
export function kesitDizisi(d: KesitDosyasi | null | undefined, metin: string, o: { kim?: string | undefined; adim?: string | undefined } = {}): Kesit[] | null {
  const c = kesitCumleleri(metin);
  if (!d || !c.length) return null;
  const out: Kesit[] = [];
  for (const x of c) { const k = kesitBul(d, x, o); if (!k) return null; out.push(k); }
  return out;
}
