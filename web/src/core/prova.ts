/**
 * Konuşma provası, yapay zekâsız (#58 A7). Saf parçalar; ekran `screens/Prova.tsx`.
 *  - Hazırlık: provada gereken uygun cevaplar önce dinlenir (bölüm kilidi: hepsi dinlenmeden prova açılmaz)
 *  - Dallanan diyalog: öğrencinin cevabı düğümün seçeneklerinden biriyle eşleşir, karşı taraf o seçeneğin dalına göre tepki verir
 *  - Kuralların tanımadığı cevapta karar öğrencinin (D-097): "Duyduğum: …" + "Tekrar söyle" + "Doğru söyledim"
 *  - Hiçbir seçenekle eşleşmeyen (senaryo dışı) cevap: yapay zekâ varsa doğru+uygun → yönlendirme, yanlış → doğrusu;
 *    yoksa nötr (`sapmaKarari`; prova esnekliği)
 *  - Sonda Türkçe geri bildirim: 1 iyi şey, en fazla 3 düzeltme
 */
import type { Drill, Gun } from "@dw/shared";
import { drillVerdict } from "../ui/drill.tsx";

export type ProvaT = NonNullable<Gun["prova"]>;
export type Dugum = ProvaT["dugumler"][number];
export type Secenek = Dugum["secenekler"][number];

/** Hazırlıkta dinlenecek cümleler: uygun seçeneklerin Almancası (tekrarsız, diyalog sırasıyla) */
export function hazirlikCumleleri(p: ProvaT): { de: string; tr: string }[] {
  const out: { de: string; tr: string }[] = [];
  for (const d of p.dugumler) for (const s of d.secenekler) if (s.uygun && !out.some((x) => x.de === s.de)) out.push({ de: s.de, tr: s.tr });
  return out;
}

export const dugumBul = (p: ProvaT, id: string) => p.dugumler.find((d) => d.id === id);
export const sonMu = (d: Dugum | undefined) => !d || !!d.son || d.secenekler.length === 0;

export interface Eslesme {
  /** eşleşen seçenek (kesin) ya da en yakın seçenek (karar öğrencide) */
  i: number | null;
  kind: "correct" | "unchecked" | "wrong";
  /** en yakın seçeneğin gösterilecek biçimi */
  best: string;
  note?: string;
}

/**
 * Cevabı düğümün seçenekleriyle karşılaştırır. Önce kesin eşleşme (herhangi bir seçenek), sonra "yakın" (karar öğrencide);
 * yakın birden çoksa uygun seçenek öne alınır. Hiçbiri değilse yanlış (en yakın uygun seçenek gösterilir).
 */
export function eslestir(d: Dugum, answer: string, typed = true, durum = ""): Eslesme {
  // rakam dizisi rakam rakam okunur (0171 → null eins sieben eins): konuşma tanıma numarayı rakamla yazar (inceleme #68 P1-3)
  const cevaplar = [answer, ...(/\d{3,}/.test(answer) ? [rakamOku(answer)] : [])];
  const sonuc = d.secenekler.map((s, i) => {
    // istem: durum + karşı tarafın sözü + seçeneğin Türkçesi; istemde rakam varsa (adres) rakamla cevap yasak değil
    const drill: Drill = { id: `${d.id}:${i}`, k: "guided_response", situation_tr: `${durum} ${s.tr}`, prompt_de: d.de, accepted: s.accepted.length ? s.accepted : [s.de] };
    const v = cevaplar.map((a) => drillVerdict(drill, a, typed)).sort((x, y) => SIRA[x.kind] - SIRA[y.kind])[0]!;
    return { i, s, v };
  });
  const kesin = sonuc.find((x) => x.v.kind === "correct");
  if (kesin) return { i: kesin.i, kind: "correct", best: kesin.v.best };
  // "yakın" yalnızca olumsuzluğu aynı olan seçenek olabilir: "Nein, Donnerstag geht nicht." ≠ "Ja, Donnerstag geht." (inceleme #68 P1-1)
  const olumsuz = olumsuzMu(answer);
  // tutum (olumsuzluk, "zu teuer", "leider"), seçeneğin cevaba EN YAKIN kabul biçimiyle karşılaştırılır
  // telafi cümlesi (Wie bitte?) tanınmayan cevaba "şunu mu demek istedin" diye önerilmez; düğümde başka uygun cevap varsa yakın da sayılmaz (D-1 P1-1)
  const baskaUygun = d.secenekler.some((_, i) => d.secenekler[i]!.uygun && !telafiMi(d, i));
  const yakin = sonuc.filter((x) => x.v.kind === "unchecked" && !(baskaUygun && telafiMi(d, x.i)) && ayniTutum(answer, enYakin(answer, x.s.accepted.length ? x.s.accepted : [x.s.de])))
    .sort((a, b) => Number(b.s.uygun) - Number(a.s.uygun));
  if (yakin[0]) return { i: yakin[0].i, kind: "unchecked", best: yakin[0].v.best };
  const di = dogruSecenek(d);
  const uygun = (di !== null ? sonuc[di] : undefined) ?? sonuc[0];
  const not = sonuc.find((x) => x.v.note)?.v.note;
  return { i: null, kind: "wrong", best: uygun?.v.best ?? "", ...(not ? { note: not } : {}) };
}

const SIRA = { correct: 0, unchecked: 1, wrong: 2 } as const;
const OLUMSUZ = /\b(nicht|nichts|nie|niemals|nein|kein|keine|keinen|keinem|keiner|keines)\b/i;
export const olumsuzMu = (s: string) => OLUMSUZ.test(s);
/** Tutum belirten kelimeler: olumsuzluk, "zu" (zu teuer, zu spät), "leider" — kümeleri farklıysa cevap o biçime "yakın" sayılmaz */
const TUTUM = new Set(["nicht", "nichts", "nie", "niemals", "nein", "kein", "keine", "keinen", "keinem", "keiner", "keines", "zu", "leider"]);
const kelimeKume = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean));
const tutum = (s: string) => [...kelimeKume(s)].filter((w) => TUTUM.has(w)).sort().join(" ");
export const ayniTutum = (a: string, b: string) => tutum(a) === tutum(b);
/** Kelime kümesi benzerliği en yüksek kabul biçimi */
export function enYakin(cevap: string, kabul: string[]): string {
  const a = kelimeKume(cevap);
  let en = kabul[0] ?? "", puan = -1;
  for (const k of kabul) { const b = kelimeKume(k); const o = [...a].filter((w) => b.has(w)).length / Math.max(1, new Set([...a, ...b]).size); if (o > puan) { puan = o; en = k; } }
  return en;
}
const RAKAM = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun"];
/** Telefon numarası gibi (3+ rakamlı grup içeren) metinde bütün rakamları tek tek okur ("0171 39200 47" → "null eins … vier sieben") */
export const rakamOku = (s: string) => s.replace(/\d+/g, (m) => [...m].map((c) => RAKAM[Number(c)]).join(" "));

/**
 * Bir sonraki düğüm (inceleme #68 P1-4): aynı düğüme (kendine dönen dal dahil) en çok EN_COK_TEKRAR kez gelinir; sınır
 * dolunca uygun seçeneğin dalına geçilir, öğrenci uygun olmayan dalda dönüp durmaz. `ziyaret` her gelişte artar.
 */
export function sonrakiDugum(d: Dugum, secenek: number, ziyaret: Map<string, number>): string {
  const s = d.secenekler[secenek]!;
  let hedef = s.sonraki;
  // sınır yalnızca uygun OLMAYAN dalda: "Wie bitte?" gibi uygun bir tekrar isteği konuşmayı ileri atlatmaz
  if (!s.uygun && (ziyaret.get(hedef) ?? 0) >= EN_COK_TEKRAR) { const u = d.secenekler.find((x) => x.uygun); if (u) hedef = u.sonraki; }
  return hedef;
}

/**
 * "Doğru söyledim / Benimki de doğru" yalnızca kararı öğrenciye bırakmanın güvenli olduğu yerde (D-097): kurallar en
 * yakın seçeneği bulduysa (aynı olumsuzlukta) ya da sesli cevapta, olumsuzluğu uygun seçenekle aynıysa (tanıma yanlış
 * duymuş olabilir). Olumsuz cevap olumlu dala beyanla gidemez (inceleme #68 2. tur).
 */
export function beyanSecenegi(d: Dugum, e: Eslesme, cevap: string, sesli: boolean): number | null {
  // telafi cümlesi (kendine dönen uygun dal, ör. "Wie bitte?") beyanla seçilmez: karşıdaki aynı cümleyi yineler, döngü olur (D-1 P1-1)
  if (e.kind === "unchecked" && e.i !== null) return telafiMi(d, e.i) ? null : e.i;
  if (e.kind !== "wrong" || !sesli) return null;
  const u = d.secenekler.findIndex((s, i) => s.uygun && !telafiMi(d, i) && ayniTutum(cevap, enYakin(cevap, s.accepted.length ? s.accepted : [s.de])));
  return u >= 0 ? u : null;
}

/** Telafi cümlesi: kendi düğümüne dönen uygun seçenek (tekrar isteği: "Wie bitte?"); konuşmayı ilerletmez */
export const telafiMi = (d: Dugum, i: number) => { const s = d.secenekler[i]; return !!s && s.uygun && s.sonraki === d.id; };

/** "Doğrusuyla geç"in cümlesi: konuşmayı ilerleten uygun seçenek (telafi değil); yoksa ilk uygun */
export function dogruSecenek(d: Dugum): number | null {
  const i = d.secenekler.findIndex((_, k) => d.secenekler[k]!.uygun && !telafiMi(d, k));
  if (i >= 0) return i;
  const u = d.secenekler.findIndex((s) => s.uygun);
  return u >= 0 ? u : null;
}

/**
 * "Doğrusuyla geç" (doğru cümleyi gösterip ilerletir) ne zaman sunulur (D-1 P1-1): yanlış cevapta hemen; kuralların tam tanıyamadığı
 * (yakın) cevapta aynı düğümdeki ikinci tanınmayan denemeden sonra. `deneme`: bu düğümde tanınmayan cevap sayısı (bu dahil).
 */
export const dogrusuylaGecAcik = (e: Eslesme, deneme: number) => e.kind === "wrong" || (e.kind === "unchecked" && deneme >= TANINMAYAN_SINIR);
/** aynı düğümde bu kadar tanınmayan cevaptan sonra "Doğrusuyla geç" yakın cevapta da sunulur */
export const TANINMAYAN_SINIR = 2;

/* ---------- Senaryo dışı cevap (prova esnekliği, PM kararı #12 7258436510) ---------- */

/** Yapay zekânın prova kipindeki kararı (equiv_check, mode "prova"); null = denetlenemedi (YZ yok, 12 sn'de yanıt yok, çevrimdışı) */
export type YzKarari = { ok: boolean; fits?: boolean; reason_tr?: string; redirect_de?: string; better_de?: string } | null;

/**
 * Kuralların hiçbir seçenekle eşleştiremediği cevabın sonucu:
 *  - yonlendir: Almancası doğru ve duruma uygun → karakter tek cümleyle yönlendirir, kanıt olumlu, düğüm yeniden sorulur
 *  - yanlis: Almancası yanlış → yanlış + doğrusu
 *  - uymuyor: Almancası doğru ama bu söze cevap değil → senaryoda beklenen gösterilir
 *  - notr: denetlenemedi → kanıt yazılmaz, ilerlemeye izin
 */
export type Sapma =
  | { kind: "yonlendir"; yonlendirme: string }
  | { kind: "yanlis"; dogrusu: string; neden?: string }
  | { kind: "uymuyor"; neden?: string }
  | { kind: "notr" };

/** YZ'nin yönlendirme cümlesi izinli kelime denetiminden geçmezse karakterin hazır cümlesi (ardından düğüm yeniden sorulur) */
export const HAZIR_YONLENDIRME = "Das geht leider nicht.";

/** Cümlenin kelimeleri (küçük harf; rakam grupları dahil) */
export const kelimeler = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, " ").split(/[\s-]+/).filter(Boolean);

/** Yönlendirme cümlesi yalnız izinli (o güne kadar öğretilmiş ya da bu provada geçen) kelimelerden mi; ad/yuva ve uzun cümle geçmez */
export function izinliMi(cumle: string, izinli: ReadonlySet<string>): boolean {
  const t = cumle.trim();
  if (!t || /[[\]{}]/.test(t) || t.length > 120) return false;
  // tek cümle: içte cümle sonu yok
  if (/[.!?]\s+\S/.test(t)) return false;
  const k = kelimeler(t);
  return k.length > 0 && k.length <= 10 && k.every((w) => /^\d+$/.test(w) || izinli.has(w));
}

/** Provanın kendi Almancası (düğümler, seçenekler, kabuller): yönlendirme cümlesi bunlarla ve öğretilmiş kelimelerle kurulabilir */
export function provaKelimeleri(p: ProvaT): Set<string> {
  const s = new Set<string>();
  for (const d of p.dugumler) {
    for (const w of kelimeler(d.de)) s.add(w);
    for (const o of d.secenekler) for (const a of [o.de, ...o.accepted]) for (const w of kelimeler(a)) s.add(w);
  }
  return s;
}

/** O güne kadar (bu gün dahil) kesin tablodaki kartların kelimeleri: biçim, çoğul, 3. tekil */
export function ogretilmisKelimeler(kesin: ReadonlyMap<number, { kartlar: string[] }>, lexemes: readonly { id: string; de: string; pl?: string; verb?: { praesens3?: string } }[], day: number): Set<string> {
  const ids = new Set<string>();
  for (const [g, v] of kesin) if (g <= day) for (const k of v.kartlar) ids.add(k);
  const s = new Set<string>();
  for (const l of lexemes) if (ids.has(l.id)) for (const t of [l.de, l.pl ?? "", l.verb?.praesens3 ?? ""]) for (const w of kelimeler(t)) s.add(w);
  return s;
}

export function sapmaKarari(e: Eslesme, yz: YzKarari, izinli: ReadonlySet<string>): Sapma {
  if (!yz) return { kind: "notr" };
  const neden = yz.reason_tr?.trim() || undefined;
  if (!yz.ok) return { kind: "yanlis", dogrusu: yz.better_de?.trim() || e.best, ...(neden ? { neden } : {}) };
  if (yz.fits === false) return { kind: "uymuyor", ...(neden ? { neden } : {}) };
  const r = yz.redirect_de?.trim() ?? "";
  return { kind: "yonlendir", yonlendirme: r && izinliMi(r, izinli) ? r : HAZIR_YONLENDIRME };
}

/** Provada olan bir adım: karşı tarafın düğümü, öğrencinin cevabı, sonuç. `yz`: senaryo dışı, YZ "doğru ve uygun" dedi (kanıt olumlu);
 *  `denetlenmedi`: senaryo dışı, denetlenemedi (kanıt yazılmaz) */
export interface Kayit { dugum: string; cevap: string; secenek: number | null; uygun: boolean; beyan?: boolean; dogrusu?: string; yz?: boolean; denetlenmedi?: boolean }

/**
 * Sondaki Türkçe geri bildirim (#58 A7): bir iyi şey + en fazla 3 düzeltme.
 *  - iyi şey: ilk uygun cevabın geri bildirimi (yoksa cesaretlendirme)
 *  - düzeltmeler: uygun olmayan seçeneklerin geri bildirimi, sonra tanınmayan cevapların doğru biçimi; tekrarlar atılır
 */
export function rapor(p: ProvaT, kayitlar: Kayit[]): { iyi: string; duzeltmeler: string[] } {
  const fb = (k: Kayit) => (k.secenek === null ? undefined : dugumBul(p, k.dugum)?.secenekler[k.secenek]?.geri_bildirim_tr);
  const iyiK = kayitlar.find((k) => k.uygun && !k.beyan && !k.denetlenmedi && fb(k));
  const yzK = kayitlar.find((k) => k.yz && k.cevap);
  const iyi = iyiK ? fb(iyiK)! : yzK ? `Konuşmada beklenmeyen ama doğru bir cümle kurdun: **${yzK.cevap}**`
    : kayitlar.some((k) => k.uygun) ? "Konuşmayı sonuna kadar götürdün." : "Konuşmayı denedin; bir daha yaparsan daha kolay gelecek.";
  const d: string[] = [];
  for (const k of kayitlar) {
    if (k.secenek !== null && !k.uygun) { const t = fb(k); if (t && !d.includes(t)) d.push(t); }
  }
  for (const k of kayitlar) {
    if (k.secenek === null && k.dogrusu) { const t = `**${k.cevap || "…"}** yerine şöyle diyebilirsin: **${k.dogrusu}**`; if (!d.includes(t)) d.push(t); }
  }
  return { iyi, duzeltmeler: d.slice(0, 3) };
}

/** Sonsuz döngü koruması: aynı düğüme dönüş en çok bu kadar; sonra uygun seçeneğin dalına geçilir */
export const EN_COK_TEKRAR = 3;
