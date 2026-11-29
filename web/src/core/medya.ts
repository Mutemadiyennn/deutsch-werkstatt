/**
 * Medya bölüm oynatıcısının saf parçaları (#58 A4, PM-053): bölüm adımları a–g, dikte değerlendirmesi, zorunlu kelime
 * denetimi, bölüm zaman aralığı, transkript kelimesinden karta. Ekran: `screens/Medya.tsx`.
 */
import type { Bolum, Dikte, Lexeme, Medya, MedyaCumle } from "@dw/shared";
import { norm } from "./grading.ts";
import { tohumluRng } from "./halkaTur.ts";

/** PM-053 §2 sırası; içerikte olmayan adım atlanır */
export type Adim = "dinle" | "ana" | "ayrinti" | "cumle" | "dikte" | "transkript" | "golge" | "cevapla";
export const ADIM_TR: Record<Adim, string> = {
  dinle: "Baştan sona dinle", ana: "Ana fikir", ayrinti: "Ayrıntılar", cumle: "Cümle cümle", dikte: "Duyduğunu yaz",
  transkript: "Metin ve kelimeler", golge: "Dinle ve aynısını söyle", cevapla: "Sen ne derdin?"
};
/** PM-097 md. 1: sesin iki turu. İlk tur "önce duy" (dinle, anlama, cümle cümle, metin); ikinci tur üretim (dikte, gölge, cevapla) */
export const IKINCI_TUR: readonly Adim[] = ["dikte", "golge", "cevapla"];
export function adimlar(b: Bolum, tur?: Medya["tur"]): Adim[] {
  const hepsi = tumAdimlar(b);
  return !tur ? hepsi : hepsi.filter((a) => IKINCI_TUR.includes(a) === (tur === "ikinci"));
}
/** Kaydın yalnız o turun adımı olan bölümleri (ikinci turda üretim maddesi olmayan bölüm düşer) */
export function turaGore(m: Medya, tur: NonNullable<Medya["tur"]>): Medya {
  // eylem sorusu ("ne yapacaksın?") yalnız ilk turun sonunda: aynı soru iki kez sorulmaz (döngüsüzlük; inceleme #207 P1-2)
  const { eylem, ...geri } = m;
  return { ...geri, ...(tur === "ilk" && eylem ? { eylem } : {}), tur, bolumler: m.bolumler.filter((b) => adimlar(b, tur).length > 0) };
}
/** Kayıtta ikinci tur (dikte, gölge, cevapla) var mı */
export const ikinciTurVar = (m: Pick<Medya, "bolumler">) => m.bolumler.some((b) => adimlar(b, "ikinci").length > 0);
function tumAdimlar(b: Bolum): Adim[] {
  const out: Adim[] = ["dinle", "ana"];
  if (b.ayrinti.length) out.push("ayrinti");
  out.push("cumle");
  if (b.dikte.length) out.push("dikte");
  out.push("transkript");
  if (b.golge.length) out.push("golge");
  if (b.cevapla) out.push("cevapla");
  return out;
}

/** Bölümün cümleleri (sırayla) */
export const bolumCumleleri = (m: Medya, b: Bolum): MedyaCumle[] => b.cumleler.map((id) => m.cumleler.find((c) => c.id === id)).filter((c): c is MedyaCumle => !!c);

/** Hizalanmış videoda bölümün zaman aralığı (yoksa null: cihaz sesiyle cümle cümle) */
export function aralik(cs: MedyaCumle[]): { t0: number; t1: number } | null {
  const a = cs[0], z = cs[cs.length - 1];
  return a?.t0 !== undefined && z?.t1 !== undefined ? { t0: a.t0, t1: z.t1 } : null;
}

/** Yazım katlama: büyük/küçük harf ve ümlaut (ae/ä, ss/ß) farkı yok; noktalama yok */
const fold = (s: string) => norm(s);
/** Kesin karşılaştırma: noktalama ve fazla boşluk yok, harf ve ümlaut korunur */
const strict = (s: string) => s.replace(/[.,!?;:„“"'»«()]/g, " ").replace(/\s+/g, " ").trim();

export type DikteSonuc = { ok: boolean; yazim?: string; beklenen: string };
/**
 * Dikte (orta/zor/usta): ilk kabul (doğru yazım) → doğru. Kabul listesindeki yazım varyantı ya da yalnızca büyük harf/ümlaut
 * farkı → yine doğru ama doğru yazım gösterilir (A11: "Doğru. Yazımı: Mittwoch"). Başka kelime kabul edilmez.
 */
export function dikteDegerlendir(d: Exclude<Dikte, { seviye: "kolay" | "gercek" }>, answer: string): DikteSonuc {
  const beklenen = d.accepted[0]!;
  const a = answer.trim();
  if (!a) return { ok: false, beklenen };
  if (strict(beklenen) === strict(a)) return { ok: true, beklenen };
  // kabul listesindeki yazım varyantı (küçük harf, ümlautsuz) da doğru — ama doğru yazım gösterilir (A11, PM-054.2)
  if (d.accepted.some((x) => strict(x) === strict(a) || fold(x) === fold(a))) return { ok: true, yazim: beklenen, beklenen };
  return { ok: false, beklenen };
}

/** Zorunlu kelimeler (yazma ve "gerçek hayat" dikte): eksik olanları döndürür (tam kelime/kelime grubu, harf duyarsız) */
export function eksikZorunlu(text: string, zorunlu: string[]): string[] {
  const t = ` ${fold(text)} `;
  return zorunlu.filter((z) => !t.includes(` ${fold(z)} `));
}

/** Zor dikte: bankadan seçilen kelimelerle kurulan cümle */
export const bankadan = (secilen: string[]) => secilen.join(" ");

/** Sık düzensiz biçimler → mastar (sein, haben, werden, kip fiilleri, wissen) */
const DUZENSIZ: Record<string, string> = Object.fromEntries(Object.entries({
  sein: "bin bist ist sind seid war warst waren wart gewesen", haben: "habe hast hat habt hatte hattest hatten gehabt",
  werden: "werde wirst wird werdet wurde wurden geworden", können: "kann kannst könnt konnte konnten", müssen: "muss musst müsst musste mussten",
  wollen: "will willst wollt wollte wollten", dürfen: "darf darfst dürft durfte durften", mögen: "mag magst mögt möchte möchtest möchten möchtet",
  sollen: "soll sollst sollt sollte sollten", wissen: "weiß weißt wisst wusste wussten gewusst"
}).flatMap(([lemma, forms]) => forms.split(" ").map((f) => [f, lemma])));
const EKLER: Record<string, string[]> = {
  verb: ["est", "st", "et", "en", "e", "t", "n"], noun: ["en", "es", "er", "e", "n", "s"],
  adj: ["em", "en", "er", "es", "e"], det: ["em", "en", "er", "es", "e"], pron: ["em", "en", "er", "es", "e"]
};
/**
 * Transkript kelimesi → kart. Sıra: birebir (kelime/çoğul) → fiil biçimleri ve düzensiz tablo → sözcük türüne göre ek atma
 * (fiil: sag-t → sagen; isim: Tage → Tag; sıfat/tanımlık: meine → mein). Ek atma yalnızca uyumlu türde: "bist" edat
 * "bis"e, "wirst" zamir "wir"e gitmez (inceleme #60 2. tur P1-A).
 */
export function kartBul(word: string, lex: Lexeme[]): Lexeme | undefined {
  const w = word.replace(/[.,!?;:„“"'»«()]/g, "");
  if (!w) return undefined;
  const heads = (l: Lexeme) => l.de.toLowerCase().split(/\s*,\s*/);
  const exact = lex.find((l) => l.de === w || l.pl === w) ?? lex.find((l) => heads(l).includes(w.toLowerCase()) || l.pl?.toLowerCase() === w.toLowerCase());
  if (exact) return exact;
  const low = w.toLowerCase();
  const irr = DUZENSIZ[low];
  if (irr) { const hit = lex.find((l) => l.pos === "verb" && l.de.toLowerCase() === irr); if (hit) return hit; }
  const vf = lex.find((l) => l.pos === "verb" && [l.verb?.praesens3, l.verb?.praeteritum, l.verb?.perfekt?.split(/\s+/).pop()].some((f) => f?.toLowerCase() === low));
  if (vf) return vf;
  for (const l of lex) {
    const ekler = EKLER[l.pos];
    if (!ekler) continue;
    for (const suf of ekler) {
      if (low.length <= suf.length + 2 || !low.endsWith(suf)) continue;
      const stem = low.slice(0, -suf.length);
      const ok = l.pos === "verb" ? [stem + "en", stem + "n"].includes(l.de.toLowerCase()) : heads(l).includes(stem);
      if (ok) return l;
    }
  }
  return undefined;
}

/** Kaldığı yer (her seans yarıda bırakılıp sürdürülebilir; #58 "Öğrencinin bir günü") */
/** `ilkBitti`: en az bir kez bitirildi — "Baştan çalış" bunu korur; yol ve Bugün tamamlanan adımı yeniden önermez (inceleme #66 P1-2) */
export interface MedyaIlerleme { b: number; s: number; k: number; dogru: number; toplam: number; bitti?: boolean; ilkBitti?: boolean; eylem?: boolean }
/** ilerleme kaydı: eski düzen `m1:medya:<id>`; akışın iki turu ayrı (`…:1`, `…:2`) — eski kayıt akış turunu bitmiş saymaz */
export const ilerlemeAnahtari = (medyaId: string, tur?: Medya["tur"]) => `m1:medya:${medyaId}${tur === "ilk" ? ":1" : tur === "ikinci" ? ":2" : ""}`;
export const BASLANGIC: MedyaIlerleme = { b: 0, s: 0, k: 0, dogru: 0, toplam: 0 };

/** Bir sonraki konum: aynı adımda sonraki alt madde → sonraki adım → sonraki bölüm → bitti (eylem ayrı) */
export function ileri(p: MedyaIlerleme, m: Medya, altSayisi: number): MedyaIlerleme {
  if (p.k + 1 < altSayisi) return { ...p, k: p.k + 1 };
  const steps = adimlar(m.bolumler[p.b]!, m.tur);
  if (p.s + 1 < steps.length) return { ...p, s: p.s + 1, k: 0 };
  if (p.b + 1 < m.bolumler.length) return { ...p, b: p.b + 1, s: 0, k: 0 };
  return { ...p, bitti: true, ilkBitti: true };
}

/** Satır birden çok cümleyse ve dikte hedefi bunlardan biriyse: { sira, toplam } ("Kayıtta 2 cümle var; 2. cümleyi yaz") */
export function hedefSira(line: string, hedef: string): { sira: number; toplam: number } | null {
  const cs = (line.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => x.trim()).filter(Boolean);
  if (cs.length < 2) return null;
  const i = cs.findIndex((x) => fold(x) === fold(hedef));
  return i >= 0 ? { sira: i + 1, toplam: cs.length } : null;
}

/** Kayıtlı konum içerikle uyuşmuyorsa (bölüm/adım sayısı değişti) baştan; uyuşuyorsa aynen */
export function gecerliKonum(p: MedyaIlerleme | undefined, m: Medya): MedyaIlerleme {
  if (!p) return { ...BASLANGIC };
  if (p.bitti) return p;
  const bas = { ...BASLANGIC, ...(p.ilkBitti ? { ilkBitti: true } : {}) };
  const b = m.bolumler[p.b];
  if (!b) return bas;
  const steps = adimlar(b, m.tur);
  const step = steps[p.s];
  if (!step) return bas;
  const n = step === "ayrinti" ? b.ayrinti.length : step === "dikte" ? b.dikte.length : step === "golge" ? b.golge.length : 1;
  return p.k < n ? p : { ...p, k: 0 };
}

/** Dikte basamağının öğrenciden istediği Almanca (seçilen sözcük, boşluğa giren, sıralanan ya da yazılan cümle, özet örneği) */
export function dikteCevabi(d: Dikte): string {
  switch (d.seviye) {
    case "kolay": return d.opts[d.ans] ?? "";
    case "orta": case "zor": case "usta": return d.accepted[0] ?? "";
    case "gercek": return d.ornek_de;
  }
}
/**
 * Önce öğret sonra iste (1. gün öğrenci simülasyonu P0-1; PM #12 7063091182 önerisi a): akış günü medya ekranında, cevabında
 * öğrencinin o ana kadar bilmediği sözcük geçen dikte basamağı atlanır. Kart ve halka ilerledikçe basamaklar geri gelir.
 */
export function dikteSuz(m: Medya, bilinmiyor: (de: string) => boolean): Medya {
  // "Sen ne derdin?" (cevapla) da üretimdir: kabul edilen ilk cevap bilinmeyen sözcük taşıyorsa o gün sorulmaz
  const cevap = (c: NonNullable<Bolum["cevapla"]>) => ((c as { accepted?: string[] }).accepted?.[0] ?? "");
  return { ...m, bolumler: m.bolumler.map((b) => {
    const { cevapla, ...geri } = b;
    return { ...geri, dikte: b.dikte.filter((d) => !bilinmiyor(dikteCevabi(d))), ...(cevapla && !bilinmiyor(cevap(cevapla)) ? { cevapla } : {}) };
  }) };
}

/**
 * Şık sırası (D-1 P1-2, PM-158): içerikte doğru şık çoğunlukla ilk sırada yazılır; gösterimde şıklar soru kimliğine bağlı
 * tohumla karışır. Dönen dizi gösterim sırası → içerik indeksi (`ans` içerikte değişmez). Aynı tohum aynı sırayı verir:
 * öğrenci soruya geri dönünce şıklar yer değiştirmez; farklı sorularda doğru şıkkın konumu dengeli dağılır.
 */
export function sikSirasi(tohum: string, n: number): number[] {
  const r = tohumluRng(`sik:${tohum}`);
  const x = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)) % (i + 1); [x[i], x[j]] = [x[j]!, x[i]!]; }
  return x;
}
/** Seçmeli medya sorusunun tohumu: kayıt + bölüm + yer (+ içerik kimliği; kimlikler yalnız kayıt içinde tekildir, `d1` her
 *  kayıtta vardır). Ekran ve test aynı kuralı kullanır. */
export const soruTohumu = (m: Pick<Medya, "id">, b: Pick<Bolum, "id"> | null, yer: string, id?: string) => `${m.id}/${b?.id ?? "-"}/${yer}${id ? `:${id}` : ""}`;
export type SecmeliTohum = { tohum: string; n: number; ans: number };
/** Kaydın ekranda seçmeli gösterilen bütün soruları (ana fikir, ayrıntı, kolay dikte, eylem) ve tohumları */
export function medyaSorulari(m: Medya): SecmeliTohum[] {
  const out: SecmeliTohum[] = [];
  for (const b of m.bolumler) {
    out.push({ tohum: soruTohumu(m, b, "ana", b.ana_fikir.id), n: b.ana_fikir.opts.length, ans: b.ana_fikir.ans });
    b.ayrinti.forEach((q, k) => out.push({ tohum: soruTohumu(m, b, `y${k}`, q.id), n: q.opts.length, ans: q.ans }));
    for (const d of b.dikte) if (d.seviye === "kolay") out.push({ tohum: soruTohumu(m, b, "dikte", d.id), n: d.opts.length, ans: d.ans });
  }
  if (m.eylem) out.push({ tohum: soruTohumu(m, null, "eylem", m.eylem.id), n: m.eylem.opts.length, ans: m.eylem.ans });
  return out;
}
