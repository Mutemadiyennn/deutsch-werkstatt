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
import POLICY from "../policy.json" with { type: "json" };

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
  // Y1-3 (PM-199): öneri için asgari benzerlik (policy `prova.oneri_benzerlik_min`); ortak kelimesi olmayan cevaba "Hallo." önerilmez
  const yakin = sonuc.filter((x) => { const en = enYakin(answer, x.s.accepted.length ? x.s.accepted : [x.s.de]); return x.v.kind === "unchecked" && !(baskaUygun && telafiMi(d, x.i)) && ayniTutum(answer, en) && benzerlik(answer, en) >= ONERI_BENZERLIK_MIN; })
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
/** Kelime kümesi benzerliği (ortak kelime / bütün kelimeler; 0–1) */
export function benzerlik(a: string, b: string): number {
  const x = kelimeKume(a), y = kelimeKume(b);
  return [...x].filter((w) => y.has(w)).length / Math.max(1, new Set([...x, ...y]).size);
}
export const ONERI_BENZERLIK_MIN = POLICY.prova.oneri_benzerlik_min;
/** Kelime kümesi benzerliği en yüksek kabul biçimi */
export function enYakin(cevap: string, kabul: string[]): string {
  let en = kabul[0] ?? "", puan = -1;
  for (const k of kabul) { const o = benzerlik(cevap, k); if (o > puan) { puan = o; en = k; } }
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

/* ---------- Senaryo dışı cevap (prova esnekliği, PM kararı #12 7258436510; #346 inceleme kararları) ---------- */

/**
 * Yapay zekânın prova kipindeki kararı (equiv_check, mode "prova"); null = denetlenemedi (YZ yok, 12 sn'de yanıt yok, çevrimdışı).
 * `match`: cevap, gönderilen beklenen seçeneklerden birinin AYNI anlamı ve doğruysa onun sırası (`yzSecenekleri` ile eşlenir).
 */
export type YzKarari = { ok: boolean; match?: number | null; reason_tr?: string; redirect_de?: string; better_de?: string } | null;

/**
 * Kuralların hiçbir seçenekle eşleştiremediği cevabın sonucu (PM üçlü karar; #346 4. tur PM KALICI kararı: YZ onayı ASLA üretim kanıtı
 * yazmaz — üretim kanıtı yalnız kabul listesiyle eşleşen cevaba yazılır; YZ'nin yanlış onayı öğrenci modelini bozamaz):
 *  - esdeger: YZ "aynı anlam" dedi ve cihaz içi dal denetimi (`esdegerTutar`) tuttu → konuşma o seçeneğin dalına ilerler, ekranda kısa
 *    olumlu not ("Bunu da söyleyebilirsin."); kanıt YAZILMAZ (nötr), cevap yerel aday günlüğüne düşer (`adayEkle`)
 *  - yonlendir: Almancası doğru, niyet farklı → Türkçe kısa not + karakter düğümün sözünü yeniden söyler (YZ'nin yönlendirmesi
 *    yalnız izinli kelimelerle ve düğümün sözünü içeriyorsa); kanıt YAZILMAZ (nötr)
 *  - yanlis: Almancası yanlış → yanlış + doğrusu (YZ düzeltmesi doğrulanırsa o, değilse senaryodaki doğru)
 *  - notr: denetlenemedi (YZ yok ya da YZ'nin esdeger/yonlendir kararı cihaz içi asgari denetimi geçmedi, P1-4) → kanıt yazılmaz; "Benimki de doğru" (D-097; kanıt yazmaz) ya da "Doğrusunu söyleyip geç" ile ilerlenir
 */
export type Sapma =
  | { kind: "esdeger"; i: number }
  | { kind: "yonlendir"; yonlendirme: string | null }
  | { kind: "yanlis"; dogrusu: string; neden?: string }
  | { kind: "notr" };

/** Cümlenin kelimeleri (küçük harf; rakam grupları dahil) */
export const kelimeler = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\s'-]/gu, " ").split(/[\s-]+/).filter(Boolean);
const sade = (s: string) => kelimeler(s).join(" ");
/** Almanca olmayan (Türkçeye özgü harf) ya da yer tutucu/köşeli parantez taşıyan YZ metni ekrana çıkmaz */
const guvensiz = (s: string) => /[[\]{}]/.test(s) || /[ğıİşŞĞ]/.test(s);

/** Metin yalnız izinli (o güne kadar öğretilmiş ya da bu provada geçen) kelimelerden mi; en çok `enCok` kelime */
export function izinliMi(cumle: string, izinli: ReadonlySet<string>, enCok = 10): boolean {
  const t = cumle.trim();
  if (!t || guvensiz(t) || t.length > 160) return false;
  const k = kelimeler(t);
  return k.length > 0 && k.length <= enCok && k.every((w) => /^\d+$/.test(w) || izinli.has(w));
}

/**
 * YZ'nin yönlendirmesi (P1-1): "kısa tepki + düğümün sözü" biçiminde olmalı. Tepki tek cümle, soru değil, en çok
 * `tepkiEnCok` kelime ve izinli; düğümün sözü aynen (noktalama/büyük harf serbest) sonda. Değilse null → güvenli yol
 * (Türkçe not + karakter kendi sözünü yeniden söyler).
 */
export function yonlendirmeDogrula(r: string | undefined, dugumDe: string, izinli: ReadonlySet<string>, tepkiEnCok = 8): string | null {
  const t = (r ?? "").trim();
  if (!t || guvensiz(t)) return null;
  const hedef = sade(dugumDe), tum = sade(t);
  if (!hedef || !tum.endsWith(hedef) || tum === hedef) return null;
  const tepki = tum.slice(0, tum.length - hedef.length).trim();
  // tepkinin özgün metni: düğümün sözünden önceki kısım (soru işareti ya da iç cümle sonu yok)
  const ham = t.slice(0, Math.max(0, t.length - dugumDe.trim().length)).trim();
  if (/\?/.test(ham) || /[.!]\s+\S/.test(ham)) return null;
  return izinliMi(tepki, izinli, tepkiEnCok) ? t : null;
}

/** YZ'nin düzeltmesi (P2): gösterilmeden doğrulanır (yer tutucu yok, Almanca, kelimeleri izinli ya da öğrencinin kendi cevabında); değilse null */
export function duzeltmeDogrula(b: string | undefined, cevap: string, izinli: ReadonlySet<string>): string | null {
  const t = (b ?? "").trim();
  if (!t) return null;
  const k = new Set([...izinli, ...kelimeler(cevap)]);
  return izinliMi(t, k, 20) ? t : null;
}

/** YZ'ye gönderilen beklenen seçenekler: konuşmayı ilerleten uygun seçeneklerin Almancası (en çok 6); `match` bu sırayla eşlenir */
export function yzSecenekleri(d: Dugum): { i: number; de: string }[] {
  return d.secenekler.map((s, i) => ({ i, s })).filter(({ s, i }) => s.uygun && !telafiMi(d, i)).slice(0, 6).map(({ s, i }) => ({ i, de: s.accepted[0] ?? s.de }));
}

/**
 * Provanın öğrenciye gösterilen replikleri: karşı tarafın sözleri ve hazırlıkta dinletilen uygun cevaplar (`hazirlikCumleleri`).
 * Kabul varyantları sayılmaz (gösterilmez; ör. 1. günde "leider" yalnız kabulde). Yönlendirme bunlarla ve öğretilmişlerle kurulur.
 */
export function provaKelimeleri(p: ProvaT): Set<string> {
  const s = new Set<string>();
  for (const d of p.dugumler) for (const w of kelimeler(d.de)) s.add(w);
  for (const c of hazirlikCumleleri(p)) for (const w of kelimeler(c.de)) s.add(w);
  return s;
}

/** O güne kadar (bu gün dahil) kesin tablodaki kartların ve çerçeve sözcüklerinin kelimeleri: biçim, çoğul, 3. tekil */
export function ogretilmisKelimeler(kesin: ReadonlyMap<number, { kartlar: string[]; cerceve?: string[] }>, lexemes: readonly { id: string; de: string; pl?: string; verb?: { praesens3?: string } }[], day: number): Set<string> {
  const ids = new Set<string>();
  for (const [g, v] of kesin) if (g <= day) for (const k of [...v.kartlar, ...(v.cerceve ?? [])]) ids.add(k);
  const s = new Set<string>();
  for (const l of lexemes) if (ids.has(l.id)) for (const t of [l.de, l.pl ?? "", l.verb?.praesens3 ?? ""]) for (const w of kelimeler(t)) s.add(w);
  // kimliği sözlükte olmayan çerçeve sözcüğü: kimlikteki sözcük (lx:das → das)
  for (const id of ids) { const w = /^lx:([^#]+)/.exec(id)?.[1]; if (w) for (const x of kelimeler(w)) s.add(x); }
  return s;
}

/* ---- P1-4 (#346 2. tur, PM kararı): YZ'nin "aynı anlam" ve "doğru ama niyet farklı" kararı cihazda asgari denetimden geçer ---- */
/** Türkçeye özgü harfler (ç dahil; Almancada yok) */
const TR_HARF = /[şŞğĞıİçÇ]/;
/** Yalnız bunlardan oluşan cevap Almanca sayılmaz (İngilizce/Türkçe evet-hayır ve onay sözcükleri) */
const YABANCI_EVET_HAYIR = new Set(["yes", "no", "yeah", "yep", "nope", "ok", "okay", "evet", "hayir", "hayır", "tamam", "olur", "yok"]);
/** İşlev kelimeleri: içerik bağı için tek başına sayılmaz */
const ISLEV_KELIME = new Set(["ja", "nein", "nee", "doch", "genau", "und", "oder", "aber", "auch", "ich", "du", "er", "sie", "es", "wir", "ihr", "mir", "mich", "dir",
  "das", "der", "die", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "bitte", "danke", "so"]);
/** Olumsuz tutum sözcükleri (nein, nee, nicht, kein-, nie, leider …): tutum işareti; içerik bağında sayılmaz (P1-5) */
const TUTUM_SOZ = new Set(["nein", "nee", "nicht", "nichts", "nie", "niemals", "kein", "keine", "keinen", "keinem", "keiner", "keines", "leider"]);
const sade2 = (s: string) => kelimeler(s).join(" ");
const TUTUM_POL = POLICY.prova.tutum;
/** olumsuzluk sözcüğü taşıyan olumlu kalıplar ("kein Problem", "nicht schlecht"): olumsuz sayılmaz */
const OLUMLU_IFADE = TUTUM_POL.olumlu_ifade.map(sade2);
/** kısa onay/ret kalıbı → olumsuz mu (kapalı liste, `policy.prova.tutum`) */
const KISA_KALIP = new Map<string, boolean>([...TUTUM_POL.kisa_olumlu.map((x) => [sade2(x), false] as const), ...TUTUM_POL.kisa_olumsuz.map((x) => [sade2(x), true] as const)]);
/** Cevabın olumsuzluk durumu: olumlu kalıplar çıkarıldıktan sonra bir tutum sözcüğü var mı */
export function olumsuzDurum(s: string): boolean {
  let t = ` ${sade2(s)} `;
  for (const f of OLUMLU_IFADE) while (t.includes(` ${f} `)) t = t.replace(` ${f} `, " ");
  return t.split(" ").some((w) => TUTUM_SOZ.has(w));
}
/** Kısa onay/ret kalıbıysa tutumu (true: olumsuz), değilse undefined */
export const kisaKalip = (s: string): boolean | undefined => KISA_KALIP.get(sade2(s));
/** Onay ya da ret sözcüğüyle başlayan biçim ("Ja, …", "Gern …", "Nein, …", "Leider …"; `policy.prova.tutum.onay_ret_bas`) */
const ONAY_RET_BAS = TUTUM_POL.onay_ret_bas.map(sade2);
export const onayRetBasMi = (s: string) => { const t = sade2(s); return ONAY_RET_BAS.some((w) => t === w || t.startsWith(`${w} `)); };
const kabulBicimleri = (s: Dugum["secenekler"][number]) => (s.accepted.length ? s.accepted : [s.de]);
/** Düğümün bütün metni (söz + seçeneklerin Almancası ve kabul biçimleri): cevabın "tanınan" kelimesi bunlarda ya da izinli kümede aranır */
const dugumKelimeleri = (d: Dugum) => new Set([d.de, ...d.secenekler.flatMap((s) => [s.de, ...s.accepted])].flatMap((x) => kelimeler(x)));

/**
 * Asgari biçim ve dil (PM P1-4 md. 2 ve 4): yer tutucu/köşeli-süslü parantez ve Türkçeye özgü harf yok; yalnız yabancı
 * evet-hayır sözcüklerinden ibaret değil; en az bir 2+ harfli kelime ve bunlardan en az biri `taninan` kümede.
 */
export function asgariBicim(cevap: string, taninan: ReadonlySet<string>): boolean {
  const t = cevap.trim();
  if (!t || /[[\]{}]/.test(t) || TR_HARF.test(t)) return false;
  const k = kelimeler(t).filter((w) => /^\p{L}{2,}$/u.test(w));
  if (!k.length || k.every((w) => YABANCI_EVET_HAYIR.has(w))) return false;
  return k.some((w) => taninan.has(w));
}

/**
 * YZ'nin "aynı anlam" (`match`) kararının cihaz içi DAL SEÇİMİ denetimi (PM P1-4, #346 3. tur P1-5, 4. tur P1-6 + PM kalıcı kararı).
 * Bu denetim yalnız hangi dala gidileceğini belirler; YZ onayı hiçbir durumda üretim kanıtı yazmaz (bkz. `Sapma`).
 *  0. Cevap dalın kendi kabul biçimiyse geçer (kurallar zaten tanır; tarama bu adımı dışarıda bırakarak ölçer)
 *  1. Kısa onay/ret kalıbı (`policy.prova.tutum`, kapalı liste) yalnız seçilen dalın kabul biçimlerinden en az biri bir onay ya da
 *     ret sözcüğüyle başlıyorsa ve aynı tutumdaysa geçer (P1-6: "Super." → "Ich habe Fieber." geçmez; "Gerne." → "Danke, nur das." geçmez);
 *     aksi hâlde içerik bağı aranır: kısa kalıp içerik taşımadığı için bağ kurulamaz, geçmez
 *  2. Tutum (HER düğümde): cevabın olumsuzluk durumu seçilen dalın kabul biçimlerinden en az birininkiyle aynı
 *  3. `asgariBicim` (dil + biçim)
 *  4. İçerik bağı: cevapta dalın kabul biçimlerinden ya da izinli kümeden en az bir içerik kelimesi (işlev ve tutum sözcükleri sayılmaz);
 *     dalın kabul biçimi tek kelimeyse tutum yeter; cevap yalnız "Ja."/"Nein." (+ işlev/tutum sözcükleri) ise yalnız onay/ret başlangıçlı dalda
 *  5. Yanlış dal yok (`baskaDalYakin`): başka yere giden aynı tutumlu dala özgü kelime cevapta varsa ya da cevap seçilen dalı rakibinden
 *     ayırmıyorsa geçmez; belirsizlikte nötr
 */
export function esdegerTutar(d: Dugum, i: number, cevap: string, izinli: ReadonlySet<string>): boolean {
  const s = d.secenekler[i];
  if (!s) return false;
  const kabul = kabulBicimleri(s);
  // dalın kendi kabul biçimi (büyük-küçük harf ve noktalama dışında aynı): saat ("15:30?") ve yalnız işlev kelimeli kabul ("Und du?") da geçer
  if (kabul.some((x) => sade2(x) === sade2(cevap))) return true;
  const icerik = (w: string) => !ISLEV_KELIME.has(w) && !TUTUM_SOZ.has(w) && /\p{L}{2,}/u.test(w);
  const dalKelime = new Set(kabul.flatMap((x) => kelimeler(x)));
  const k = kelimeler(cevap);
  const kisa = kisaKalip(cevap);
  if (kisa !== undefined) {
    // kısa kalıbın kelimeleri (super, gerne, klar, in Ordnung …) içerik taşımaz: onay/ret başlangıçlı dal yoksa içerik bağı kurulamaz → nötr
    return kabul.some((x) => onayRetBasMi(x) && olumsuzDurum(x) === kisa);
  }
  if (!asgariBicim(cevap, new Set([...izinli, ...dugumKelimeleri(d)]))) return false;
  const neg = olumsuzDurum(cevap);
  if (!kabul.some((x) => olumsuzDurum(x) === neg)) return false;
  if (baskaDalYakin(d, i, k, neg)) return false;
  if (kabul.some((x) => kelimeler(x).length === 1)) return true;
  if (k.every((w) => ISLEV_KELIME.has(w) || TUTUM_SOZ.has(w)) && k.some((w) => w === "ja" || w === "nein" || w === "nee" || w === "genau"))
    return kabul.some((x) => onayRetBasMi(x) && olumsuzDurum(x) === neg);
  const kaynak = new Set([...izinli, ...dalKelime]);
  return k.some((w) => icerik(w) && kaynak.has(w));
}
/** İlerleten (uygun, telafi olmayan) ve seçilen daldan başka yere giden dallar */
const baskaYonler = (d: Dugum, i: number) => d.secenekler.map((x, j) => ({ x, j })).filter(({ x, j }) => j !== i && x.uygun && !telafiMi(d, j) && x.sonraki !== d.secenekler[i]!.sonraki);
/**
 * Yanlış dal denetimi (PM kalıcı kararı md. 3; belirsizlikte nötr). Rakip: başka yere giden ilerleten dal. Ayırıcı kelimeler: yalnız
 * birinin kabul biçimlerinde geçen içerik kelimeleri ("danke" ayırır; öteki işlev ve tutum sözcükleri ayırmaz).
 *  - cevapta rakibe özgü bir kelime varsa geçmez (tutumu ne olursa olsun: "Danke, nur das." → "Was kostet der Kuchen?" dalına gidilmez;
 *    tutumu ayrı rakipte karşı tarafın sözündeki kelimeler bağlamdır, sayılmaz)
 *  - rakibin cevapla aynı tutumda biçimi varsa (tutum ayırmıyorsa) cevap seçilen dala özgü bir kelime taşımalı; seçilen dalın ayırıcısı
 *    biçimlerinin en az `ayirici_oran`ında geçen kelimelerdir (tek biçimdeki yan kelime ayırmaz). Seçilen dalın ayırıcısı yoksa
 *    (rakip onu kapsayıp fazlasını istiyorsa) rakibe özgü kelimenin yokluğu yeter.
 */
const AYIRICI_ORAN = POLICY.prova.ayirici_oran;
function baskaDalYakin(d: Dugum, i: number, k: string[], neg: boolean): boolean {
  const baglam = new Set(kelimeler(d.de));
  const ayir = (w: string) => w === "danke" || (!ISLEV_KELIME.has(w) && !TUTUM_SOZ.has(w));
  const W = (j: number) => new Set(kabulBicimleri(d.secenekler[j]!).flatMap((x) => kelimeler(x).filter(ayir)));
  const cevap = new Set(k.filter(ayir));
  const wi = W(i);
  const bic = kabulBicimleri(d.secenekler[i]!).map((y) => new Set(kelimeler(y).filter(ayir)));
  return baskaYonler(d, i).some(({ x, j }) => {
    const wc = W(j);
    const ayniTutumlu = kabulBicimleri(x).some((y) => olumsuzDurum(y) === neg);
    // tutumu ayrı rakipte karşı tarafın sözündeki kelime bağlamdır, ayırmaz ("Kein Kuchen, danke." → "Nein, danke" dalı)
    if ([...wc].some((w) => !wi.has(w) && cevap.has(w) && (ayniTutumlu || !baglam.has(w)))) return true;
    if (!ayniTutumlu) return false;
    const ayirici = [...wi].filter((w) => !wc.has(w) && bic.filter((b) => b.has(w)).length >= AYIRICI_ORAN * bic.length);
    return ayirici.length > 0 && !ayirici.some((w) => cevap.has(w));
  });
}

/** `denetim`: cihaz içi denetimde kullanılan cevap (öğrencinin kendi adı çıkarılmış: "Ayşe" Türkçe harfi yüzünden düşmesin); varsayılan cevabın kendisi */
export function sapmaKarari(d: Dugum, e: Eslesme, cevap: string, yz: YzKarari, izinli: ReadonlySet<string>, denetim = cevap): Sapma {
  if (!yz) return { kind: "notr" };
  const neden = yz.reason_tr?.trim() || undefined;
  if (!yz.ok) return { kind: "yanlis", dogrusu: duzeltmeDogrula(yz.better_de, cevap, izinli) ?? e.best, ...(neden ? { neden } : {}) };
  // P1-4: YZ'ye körü körüne güvenilmez; cihaz içi denetim tutmazsa nötr (kanıt yazılmaz)
  const m = typeof yz.match === "number" ? yzSecenekleri(d)[yz.match] : undefined;
  if (m) return esdegerTutar(d, m.i, denetim, izinli) ? { kind: "esdeger", i: m.i } : { kind: "notr" };
  if (!asgariBicim(denetim, new Set([...izinli, ...dugumKelimeleri(d)]))) return { kind: "notr" };
  return { kind: "yonlendir", yonlendirme: yonlendirmeDogrula(yz.redirect_de, d.de, izinli) };
}

/** Aynı düğümde en çok bu kadar yönlendirme (P1-3); sonra ipucu + "Doğrusunu söyleyip geç" */
export const YONLENDIRME_EN_COK = POLICY.prova.yonlendirme_en_cok;
/** İpucu: beklenen cevabın başlangıcı ("Ja, Dienstag …") */
export function ipucuBasi(d: Dugum, n = POLICY.prova.ipucu_kelime): string {
  const i = dogruSecenek(d);
  const s = i === null ? undefined : d.secenekler[i];
  const t = (s?.accepted[0] ?? s?.de ?? "").trim().split(/\s+/);
  return t.length <= n ? t.join(" ") : `${t.slice(0, n).join(" ")} …`;
}

/** Provada olan bir adım: karşı tarafın düğümü, öğrencinin cevabı, sonuç. `yz`: senaryo dışı, YZ onayıyla ilerlendi (aynı anlam ya da
 *  yönlendirme; kanıt yazılmaz, PM kalıcı kararı); `denetlenmedi`: senaryo dışı, denetlenemedi (kanıt yazılmaz) */
export interface Kayit { dugum: string; cevap: string; secenek: number | null; uygun: boolean; beyan?: boolean; dogrusu?: string; yz?: boolean; denetlenmedi?: boolean }

/**
 * Sondaki Türkçe geri bildirim (#58 A7): bir iyi şey + en fazla 3 düzeltme.
 *  - iyi şey: ilk uygun cevabın geri bildirimi (yoksa cesaretlendirme)
 *  - düzeltmeler: uygun olmayan seçeneklerin geri bildirimi, sonra tanınmayan cevapların doğru biçimi; tekrarlar atılır
 */
export function rapor(p: ProvaT, kayitlar: Kayit[]): { iyi: string; duzeltmeler: string[] } {
  const fb = (k: Kayit) => (k.secenek === null ? undefined : dugumBul(p, k.dugum)?.secenekler[k.secenek]?.geri_bildirim_tr);
  const iyiK = kayitlar.find((k) => kanitMi(k) && fb(k));
  const yzK = kayitlar.find((k) => k.yz && k.cevap);
  const iyi = iyiK ? fb(iyiK)! : yzK ? `Senaryoda olmayan bir cümleyle de konuştun: **${yzK.cevap}**`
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

/**
 * Üretim kanıtı yazılır mı (PM kalıcı kararı md. 1, 4): yalnız kurallarla (kabul listesi) eşleşen uygun cevap. YZ onayı (aynı anlam,
 * yönlendirme), beyan ("Benimki de doğru"), denetlenemeyen ve "Doğrusunu söyleyip geç" kanıt yazmaz.
 */
export const kanitMi = (k: Kayit) => k.uygun && !k.beyan && !k.denetlenmedi && !k.yz && !k.dogrusu && k.secenek !== null;

/* ---------- Aday kabul günlüğü (PM kalıcı kararı md. 2) ---------- */
/** YZ'nin onayladığı, kuralların tanımadığı söyleniş: içerik ekibi sık görülenleri kabul listesine ekler. Cihazda kalır, gönderilmez. */
export interface Aday { dugum: string; secenek: number; cevap: string; n: number; son: string }
export const ADAY_EN_COK = POLICY.prova.aday_en_cok;
/**
 * Cevabı günlük için sadeleştirir: öğrencinin adı `{name}`, profil değerleri `{…}`, 3+ basamaklı sayı `{sayı}` olur (kişisel bilgi
 * ayıklanır; `redact` çıktısı verilir: ad "[Name]", profil "[…]"); küçük harf, noktalama yok.
 */
export function adayNormal(redakte: string): string {
  const t = redakte.replace(/\[Name\]/g, " qqname ").replace(/\[…\]/g, " qqprofil ").replace(/\d{3,}/g, " qqsayi ").replace(/[[\]{}]/g, " ");
  return kelimeler(t).join(" ").replace(/\bqqname\b/g, "{name}").replace(/\bqqprofil\b/g, "{…}").replace(/\bqqsayi\b/g, "{sayı}");
}
/** Günlüğe ekler: aynı düğüm + seçenek + cevap varsa sayaç artar; en çok `enCok` kayıt, en eski (son görülme) düşer */
export function adayEkle(liste: readonly Aday[], dugum: string, secenek: number, cevap: string, at: string, enCok = ADAY_EN_COK): Aday[] {
  if (!cevap) return [...liste];
  const i = liste.findIndex((x) => x.dugum === dugum && x.secenek === secenek && x.cevap === cevap);
  const yeni = i >= 0 ? liste.map((x, j) => (j === i ? { ...x, n: x.n + 1, son: at } : x)) : [...liste, { dugum, secenek, cevap, n: 1, son: at }];
  return yeni.sort((a, b) => (a.son < b.son ? 1 : a.son > b.son ? -1 : 0)).slice(0, enCok);
}

/** Sonsuz döngü koruması: aynı düğüme dönüş en çok bu kadar; sonra uygun seçeneğin dalına geçilir */
export const EN_COK_TEKRAR = 3;
