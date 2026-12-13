/**
 * K-6c2 kelime merdiveni ve günlük ısınma (saf mantık; ekran, depo, saat bilmez).
 * Merdiven: kelime ve kalıp başına altı basamak. Basamak görevin biçimini, `srs.ts` (FSRS) zamanını belirler.
 *   1 kitaptaki cümlesinde duy ve anla (derste) · 2 duyunca tanı · 3 kitabın cümlesinde boşluğa yaz · 4 kitabın başka cümlesinde kullan
 *   · 5 kendi cümleni kur (yapay zekâ yoksa model cümleyle karşılaştır) · 6 partner konuşmasının hedef listesi.
 *   Doğru → bir basamak yukarı, aralık FSRS ile uzar (en erken ertesi gün); yanlış → bir basamak aşağı, ertesi gün yeniden.
 * Hatalarım: dersteki yanlış kapalı madde ertesi gün, sonra 3 ve 7 gün sonra döner; üç kez üst üste doğru → temizlenir.
 * Isınma: vadesi gelen merdiven maddeleri + dünün üç cümlesi + vadesi gelen hatalar, karışık; üst sınır 20 ("Bugün kısa": 5).
 * Veri (`kitap/tekrar/<sv>-uNN.json`) aynen kullanılır: boşluk cümlesi ve çeldirici veriden gelir, ekranda biçim üretilmez.
 */
import type { LearnerItem } from "@dw/shared";
import { review } from "./srs.ts";
import { emptyItem } from "./learner.ts";
import { ucAdayMi } from "./kitapYonerge.ts";

export const MERDIVEN_ONEK = "tekrar:";
export const MERDIVEN_ANAHTAR = "tekrar:merdiven";
export const HATALARIM_ANAHTAR = "tekrar:hatalar";
export const GECMIS_ANAHTAR = "tekrar:gecmis";
export const ISINMA_EN_COK = 20;
export const ISINMA_KISA = 5;
/** ısınmanın süre bütçesi (sn): 8 dakika */
export const ISINMA_SN = 480;
/** ısınmada eski (en az bir kez dönmüş) maddeye ayrılan en az yer */
export const ESKI_EN_AZ = 5;
/** vadesi bu kadar gün geçmiş madde "unutulmak üzere" sayılır ve öne alınır */
export const UNUTMA_GUN = 7;
/** Hatalarım aralıkları (gün): girişte 1, birinci doğrudan sonra 3, ikinciden sonra 7; üçüncü doğru temizler */
export const HATA_ARALIK = [1, 3, 7] as const;
export const HATA_TEMIZ = 3;
/**
 * Basamağa çıkınca en az aralık (gün). FSRS'in kısa adımları aynı gün döndürür; merdiven günlere yayılır: aralık her basamakta
 * büyür, FSRS daha uzun derse onunki geçerli. Yanlışta her zaman ertesi gün.
 */
export const EN_AZ_ARALIK: Record<Basamak, number> = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 4, 6: 7 };
/** "kalıcı kelime": 5. basamağa çıkmış */
export const KALICI_BASAMAK = 5;
const GUN = 86_400_000;

export type Basamak = 1 | 2 | 3 | 4 | 5 | 6;
export type Sv = "a1" | "a2";

// ── Veri (rafta `kitap/tekrar/<sv>-uNN.json`, K-6c1) ─────────────────────────────────────────────
export interface TCumle { adim: string; de: string; tr: string; dokum?: [number, number] }
export interface TBosluk { i: number; once: string; sonra: string; cevap: string; celdirici: string[]; tr: string }
export interface TKelime {
  id: string; de: string; tr: string; tur: string; artikel?: string;
  ilk: TCumle; baska: TCumle[]; bosluk: TBosluk[];
  kendi?: { yonerge_tr: string; model: TCumle };
  /**
   * sonraki ünitelerdeki gerçek cümleler (ünite numarasıyla; başka seviyedense `seviye` ile); yalnız öğrenci o üniteyi bitirince
   * kullanılır (Ek 3). Rafta ayrı dosyada durur (`kitap/tekrar-sonra/<sv>-uNN.json`), `sonraBirlestir` karta ekler (K-6c6).
   */
  sonra?: TSonraCumle[];
  /** sonraki ünitelerin cümlelerinden boşluk maddeleri; aynı koşulla 3. ve 4. basamakta (K-6c6 md. 3) */
  sonraBosluk?: TSonraBosluk[];
}
export type TSonraCumle = TCumle & { unite: number; seviye?: string };
export type TSonraBosluk = TBosluk & { unite: number; seviye?: string };
export interface TKalip { adim: string; de: string; tr: string; ornek: TCumle[] }
export interface TKarisik { adim: string; no: string | null; tur: string; unite: number }
export interface TekrarDosya { surum: number; seviye: string; unite: number; kelimeler: TKelime[]; kalip: TKalip[]; karisik: TKarisik[] }

/** Rafta `kitap/tekrar-sonra/<sv>-uNN.json` (K-6c5): kartın sonraki ünitelerdeki cümleleri; `bosluk[].i` → `sonra[i]` */
export interface TekrarSonraDosya {
  surum: number; seviye: string; unite: number;
  kelimeler: { id: string; sonra?: TSonraCumle[]; bosluk?: TBosluk[] }[];
}
export function tekrarSonraMi(v: unknown): v is TekrarSonraDosya {
  if (!v || typeof v !== "object") return false;
  const o = v as Partial<TekrarSonraDosya>;
  return typeof o.seviye === "string" && typeof o.unite === "number" && Array.isArray(o.kelimeler);
}

// ── Biten ünite (K-6c6) ─────────────────────────────────────────────────────────────────────────
/** Biten ünitenin anahtarı: seviye + numara (`a1:3`, `a2:1`). A1 ders 1 bitti diye A2 ünite 1'in cümlesi açılmaz. */
export const bitenAnahtar = (seviye: string, unite: number) => `${seviye.toLowerCase()}:${unite}`;
/**
 * Sonraki ünitenin cümlesi ya da boşluğu açık mı: cümlenin seviyesi (yoksa kartın dosyasının seviyesi) + ünitesi bitmiş olmalı.
 * Kümede sayı (eski çağrı) yalnız kartla aynı seviyedeki cümleyi açar.
 */
export function sonraAcik(c: { unite: number; seviye?: string }, biten: ReadonlySet<number | string>, dosyaSeviye = ""): boolean {
  if (biten.has(bitenAnahtar(c.seviye ?? dosyaSeviye, c.unite))) return true;
  const ayni = c.seviye === undefined || c.seviye.toLowerCase() === dosyaSeviye.toLowerCase();
  return ayni && biten.has(c.unite);
}
/** Kartın ünitesinden sonra gelen bitmiş ünite var mı (sıra: A1 1–14, sonra A2): yoksa sonraki-cümle dosyası istenmez */
export function sonrakiBitenVar(sv: Sv, unite: number, biten: ReadonlySet<string>): boolean {
  for (const a of biten) {
    const m = /^(a1|a2):(\d+)$/.exec(a);
    if (!m) continue;
    if (sv === "a1" ? m[1] === "a2" || Number(m[2]) > unite : m[1] === "a2" && Number(m[2]) > unite) return true;
  }
  return false;
}

const cumleMi = (c: unknown): c is TSonraCumle => {
  const x = c as Partial<TSonraCumle> | null;
  return !!x && typeof x.de === "string" && !!x.de && typeof x.tr === "string" && typeof x.adim === "string" && typeof x.unite === "number"
    && (x.seviye === undefined || typeof x.seviye === "string");
};
const boslukMu = (b: unknown): b is TBosluk => {
  const x = b as Partial<TBosluk> | null;
  return !!x && typeof x.i === "number" && typeof x.once === "string" && typeof x.sonra === "string" && typeof x.cevap === "string" && !!x.cevap
    && typeof x.tr === "string" && Array.isArray(x.celdirici) && x.celdirici.every((c) => typeof c === "string");
};
/**
 * Sonraki-cümle dosyasını tekrar dosyasının kartlarına ekler (aynı kimlik). Dosya yoksa, başka üniteninse ya da madde bozuksa
 * dokunulmaz; kartta zaten olan cümle yinelenmez. Boşluk maddesi ünitesini `sonra[i]`'den alır.
 */
export function sonraBirlestir(d: TekrarDosya, s: TekrarSonraDosya | null | undefined): TekrarDosya {
  if (!s || s.unite !== d.unite || s.seviye.toLowerCase() !== d.seviye.toLowerCase()) return d;
  const ek = new Map<string, { sonra: TSonraCumle[]; bosluk: TSonraBosluk[] }>();
  for (const k of s.kelimeler) {
    if (!k || typeof k.id !== "string") continue;
    const ham = Array.isArray(k.sonra) ? k.sonra : [];
    const sonra = ham.filter(cumleMi);
    const bosluk = (Array.isArray(k.bosluk) ? k.bosluk : []).filter(boslukMu).flatMap((b) => {
      const c = ham[b.i];
      return cumleMi(c) ? [{ ...b, unite: c.unite, ...(c.seviye ? { seviye: c.seviye } : {}) }] : [];
    });
    if (sonra.length || bosluk.length) ek.set(k.id, { sonra, bosluk });
  }
  if (!ek.size) return d;
  return {
    ...d,
    kelimeler: d.kelimeler.map((k) => {
      const e = ek.get(k.id);
      if (!e) return k;
      // rafta `ilk`i olmayan kart da var (K-6c6 ölçümü): tip güvencesine güvenilmez
      const gorulen = new Set<string>([(k.ilk as TCumle | undefined)?.de ?? "", ...(k.baska ?? []).map((c) => c.de), ...(k.sonra ?? []).map((c) => c.de)]);
      const yeni = e.sonra.filter((c) => !gorulen.has(c.de) && gorulen.add(c.de));
      const bGorulen = new Set([...(k.bosluk ?? []), ...(k.sonraBosluk ?? [])].map((b) => b.once + b.cevap + b.sonra));
      const yeniB = e.bosluk.filter((b) => !bGorulen.has(b.once + b.cevap + b.sonra) && bGorulen.add(b.once + b.cevap + b.sonra));
      return { ...k, sonra: [...(k.sonra ?? []), ...yeni], ...(k.sonraBosluk || yeniB.length ? { sonraBosluk: [...(k.sonraBosluk ?? []), ...yeniB] } : {}) };
    }),
  };
}

export function tekrarDosyaMi(v: unknown): v is TekrarDosya {
  if (!v || typeof v !== "object") return false;
  const o = v as Partial<TekrarDosya>;
  return typeof o.unite === "number" && Array.isArray(o.kelimeler) && Array.isArray(o.kalip) && Array.isArray(o.karisik);
}

// ── Merdiven kaydı ───────────────────────────────────────────────────────────────────────────────
export interface MerdivenKaydi {
  /** `a2:u02:kel-02-01` ya da `a2:u02:kalip:3` */
  id: string;
  tur: "kelime" | "kalip";
  basamak: Basamak;
  /** sonraki soru zamanı (ISO) */
  vade: string;
  /** FSRS durumu (zamanlama `srs.ts`) */
  srs: LearnerItem;
  /** üst üste doğru sayısı ve son sorulan görev türü (aynı tür art arda gelmesin) */
  seri: number;
  sonGorev?: Gorev;
  /** 6. basamağa çıktığı an: partner hedef listesine girdi */
  partner?: string;
}
export type Merdiven = Record<string, MerdivenKaydi>;

export const merdivenId = (sv: Sv, unite: number, yerel: string) => `${sv}:u${String(unite).padStart(2, "0")}:${yerel}`;
export const kalipYerel = (i: number) => `kalip:${i}`;

/** yerel günün başı (cihaz saati) */
export function gunBasi(t: Date): Date { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; }
export const ertesiGun = (t: Date) => new Date(gunBasi(t).getTime() + GUN);
export const gunEkle = (t: Date, n: number) => new Date(gunBasi(t).getTime() + n * GUN);

/** Ders bitince maddeler merdivene girer: ders 1–3'ü yaptırdı, ısınma 2. basamaktan sorar (ertesi gün). Var olan kayda dokunulmaz. */
export function merdiveneEkle(m: Merdiven, idler: readonly { id: string; tur: "kelime" | "kalip" }[], simdi: Date): Merdiven {
  const yeni: Merdiven = { ...m };
  for (const { id, tur } of idler) {
    if (yeni[id]) continue;
    yeni[id] = { id, tur, basamak: 2, vade: ertesiGun(simdi).toISOString(), srs: emptyItem(id, tur === "kelime" ? "lexeme" : "pattern"), seri: 0 };
  }
  return yeni;
}

/** Bir cevabı merdivene işler (saf; yeni kayıt döner). Yapay zekâsız 5. basamakta öğrencinin kendi karşılaştırması "dogru" sayılır. */
export function merdivenCevap(k: MerdivenKaydi, dogru: boolean, gorev: Gorev, simdi: Date): MerdivenKaydi {
  const yol = k.basamak <= 2 ? "passive" : "active";
  const srs = review(k.srs, { itemId: k.id, kind: k.srs.kind, path: yol, outcome: dogru ? "correct" : "wrong", session: `isinma@${simdi.getTime()}`, source: "drill", ctx: "merdiven" }, simdi);
  if (!dogru) {
    const basamak = Math.max(1, k.basamak - 1) as Basamak;
    return { ...k, basamak: basamak < 2 ? 2 : basamak, vade: ertesiGun(simdi).toISOString(), srs, seri: 0, sonGorev: gorev };
  }
  const basamak = Math.min(6, k.basamak + 1) as Basamak;
  const fsrsVade = new Date((yol === "passive" ? srs.passive : srs.active).due ?? ertesiGun(simdi).toISOString());
  const enErken = gunEkle(simdi, EN_AZ_ARALIK[basamak]);
  const vade = fsrsVade > enErken ? fsrsVade : enErken;
  return { ...k, basamak, vade: vade.toISOString(), srs, seri: k.seri + 1, sonGorev: gorev, ...(basamak === 6 && !k.partner ? { partner: simdi.toISOString() } : {}) };
}

/** 6. basamaktaki maddeler: partner konuşmasının hedef listesi (en yeni önce) */
export function partnerListesi(m: Merdiven): string[] {
  return Object.values(m).filter((k) => k.basamak === 6).sort((a, b) => (b.partner ?? "").localeCompare(a.partner ?? "")).map((k) => k.id);
}

/** unutulmaya yakınlık: vadeden bu yana geçen sürenin kararlılığa oranı (büyük → daha acil). Vadesi gelmemiş: negatif. */
export function unutmaYakinligi(k: MerdivenKaydi, simdi: Date): number {
  const st = k.basamak <= 2 ? k.srs.passive : k.srs.active;
  const kararlilik = Math.max(0.5, st.fsrs?.stability ?? 0.5);
  return (simdi.getTime() - Date.parse(k.vade)) / GUN / kararlilik;
}
export const vadeliMi = (k: MerdivenKaydi, simdi: Date) => Date.parse(k.vade) <= simdi.getTime();

// ── Hatalarım ────────────────────────────────────────────────────────────────────────────────────
export interface HataMaddesi {
  /** kitap adımı ve madde (`kb-02-A-3b#2`) */
  id: string;
  adim: string;
  /** doğru cevap ve kitaptaki cümle (yanlışta gösterilir) */
  cevap: string;
  cumle?: string;
  /** aynı kalıbın başka maddeleri (mümkünse onlarla sorulur) */
  kardes?: string[];
  seri: number;
  vade: string;
  kez: number;
}
export type Hatalarim = Record<string, HataMaddesi>;

/**
 * Isınmada sorulabilir hata mı: yalnız tek ve kısa bir Almanca cevap. Dersteki her yanlış "doğrusu" metniyle kaydediliyordu;
 * kelime listesinin tamamı ("ich – ben · heißen – …"), eşleştirmenin cevap anahtarı ("… – B · … – C") ve çok satırlı metin
 * ısınmada "dinle ve yaz" diye soruluyordu (sahibi telefonda gördü). Bunlar soru olamaz.
 */
export function hataSorulurMu(cevap: string | undefined): boolean {
  const t = (cevap ?? "").trim();
  if (!t || t.length > 80 || /[·\n]/u.test(t) || /\s[–—]\s/u.test(t)) return false;
  return t.split(/\s+/u).length <= 12;
}
const HATA_ETIKETI = /^\s*\p{L}\d?\s+[–—-]\s+(?=\S)/u;
/**
 * Hatanın boşluk cümlesi: baştaki madde harfi ("b – ") atılır. Cümle hâlâ liste ya da etiket satırıysa (Türkçe başlık ve iki
 * nokta: "vedalaşma: Auf Wiedersehen, …"; konuşma sırası ayracı; kelime listesi) boşluk tahmin edilemez: cümle düşer, yalnız
 * cevap dinletilip yazdırılır.
 */
export function hataCumlesi(cumle: string | undefined, cevap: string): string | undefined {
  const t = (cumle ?? "").replace(HATA_ETIKETI, "").trim();
  if (!t || t === cevap.trim() || !t.includes(cevap.trim())) return undefined;
  if (/[·\n]/u.test(t) || /\s[–—]\s/u.test(t) || t.length > 160) return undefined;
  if (/^\p{Ll}[^:]{0,30}:\s/u.test(t)) return undefined;
  return t;
}
/** Sorulamayan kayıtları ayıklar, kalanların cümlesini `hataCumlesi` ile düzeltir (cihazda birikmiş eski kayıtlar için de) */
export function hatalariSuz(h: Hatalarim): Hatalarim {
  const out: Hatalarim = {};
  for (const [id, m] of Object.entries(h)) {
    if (!hataSorulurMu(m.cevap)) continue;
    const { cumle: _c, ...kalan } = m;
    const c = hataCumlesi(m.cumle, m.cevap);
    out[id] = c ? { ...kalan, cumle: c } : kalan;
  }
  return out;
}
export function hataEkle(h: Hatalarim, m: { id: string; adim: string; cevap: string; cumle?: string; kardes?: string[] }, simdi: Date): Hatalarim {
  const eski = h[m.id];
  return { ...h, [m.id]: { ...m, seri: 0, vade: gunEkle(simdi, HATA_ARALIK[0]).toISOString(), kez: (eski?.kez ?? 0) + 1 } };
}
/** Hatalarım cevabı: doğru → seri +1 ve sonraki aralık; üçüncü doğruda temizlenir (`temiz: true`). Yanlış → seri 0, ertesi gün. */
export function hataCevap(h: Hatalarim, id: string, dogru: boolean, simdi: Date): { hatalar: Hatalarim; temiz: boolean } {
  const m = h[id];
  if (!m) return { hatalar: h, temiz: false };
  if (!dogru) return { hatalar: { ...h, [id]: { ...m, seri: 0, vade: gunEkle(simdi, HATA_ARALIK[0]).toISOString() } }, temiz: false };
  const seri = m.seri + 1;
  if (seri >= HATA_TEMIZ) { const { [id]: _, ...kalan } = h; return { hatalar: kalan, temiz: true }; }
  return { hatalar: { ...h, [id]: { ...m, seri, vade: gunEkle(simdi, HATA_ARALIK[seri]!).toISOString() } }, temiz: false };
}
/** Sorulacak madde: aynı kalıbın başka maddesi varsa sırayla o (aynı cevap ezberlenmesin), yoksa kendisi */
export const hataSoruMaddesi = (m: HataMaddesi) => (m.kardes?.length ? m.kardes[m.seri % m.kardes.length]! : m.id);

// ── Görevler ─────────────────────────────────────────────────────────────────────────────────────
export type Gorev = "duy_tani" | "bosluk_yaz" | "baska_sec" | "dinle_yaz" | "kendi_cumle" | "tr_de" | "hata";

export type Soru =
  | { gorev: "duy_tani"; id: string; ses: string; secenekler: string[]; dogru: number; cumle?: TCumle }
  | { gorev: "bosluk_yaz"; id: string; once: string; sonra: string; cevap: string; tr: string; cumle: TCumle | null }
  | { gorev: "baska_sec"; id: string; once: string; sonra: string; secenekler: string[]; dogru: number; tr: string }
  | { gorev: "dinle_yaz"; id: string; cumle: TCumle }
  | { gorev: "kendi_cumle"; id: string; kelime: string; yonerge_tr: string; model: TCumle | null }
  | { gorev: "tr_de"; id: string; tr: string; cevap: string }
  | { gorev: "hata"; id: string; adim: string; cevap: string; cumle?: string };

/** örneği kalıbın kendisi olan ("…" içeren) cümle gösterilmez (Ek 5) */
export const kalipOrnekMi = (c: { de: string }) => !c.de.includes("…") && !c.de.includes("...");

/** kalıp ve kelime için başka-cümle havuzu: kendi `baska`sı, öğrenci o üniteyi bitirdiyse `sonra` cümleleri (seviye + numara) */
export function baskaCumleler(k: TKelime, bitenUniteler: ReadonlySet<number | string> = new Set(), seviye = ""): TCumle[] {
  return [...k.baska, ...(k.sonra ?? []).filter((c) => sonraAcik(c, bitenUniteler, seviye))];
}

function karistir<T>(a: readonly T[], rng: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; }
  return b;
}

/** 2. basamak: duyduğun kelimenin anlamı, dört seçenek (aynı dosyanın başka kelimelerinin Türkçesi; aynı tür önce) */
function anlamSecenekleri(k: { tr: string; tur?: string }, havuz: readonly { tr: string; tur?: string }[], rng: () => number): { secenekler: string[]; dogru: number } {
  const diger = havuz.filter((x) => x.tr !== k.tr);
  const ayni = karistir(diger.filter((x) => x.tur === k.tur), rng), ote = karistir(diger.filter((x) => x.tur !== k.tur), rng);
  const sec = [...new Set([...ayni, ...ote].map((x) => x.tr))].slice(0, 3);
  const secenekler = karistir([k.tr, ...sec], rng);
  return { secenekler, dogru: secenekler.indexOf(k.tr) };
}

/**
 * Basamağa göre kelime sorusu. Boşluk ve çeldirici veriden aynen gelir. Boşluğu olmayan kelime (verinin ~%28'i) basamak 3–4'te
 * kitabın cümlesini dinleyip yazar (dinle_yaz); başka cümlesi varsa onu.
 */
export function kelimeSorusu(k: TKelime, basamak: Basamak, dosya: TekrarDosya, rng: () => number, o: { id: string; sonGorev?: Gorev; bitenUniteler?: ReadonlySet<number | string> }): Soru {
  const de = k.artikel ? `${k.artikel} ${k.de}` : k.de;
  const biten = o.bitenUniteler ?? new Set<number | string>();
  const baska = baskaCumleler(k, biten, dosya.seviye);
  // sonraki ünitelerin boşlukları (K-6c6 md. 3): ünite bitmişse 3. ve 4. basamağın adaylarına katılır
  const sb = (k.sonraBosluk ?? []).filter((b) => sonraAcik(b, biten, dosya.seviye));
  if (basamak <= 2) return { gorev: "duy_tani", id: o.id, ses: de, cumle: k.ilk, ...anlamSecenekleri(k, dosya.kelimeler, rng) };
  if (basamak === 3) {
    const aday = [...k.bosluk.slice(0, 1), ...sb];
    const b = aday.length > 1 ? aday[Math.floor(rng() * aday.length)]! : aday[0];
    if (b) return { gorev: "bosluk_yaz", id: o.id, once: b.once, sonra: b.sonra, cevap: b.cevap, tr: b.tr, cumle: null };
    return { gorev: "dinle_yaz", id: o.id, cumle: k.ilk };
  }
  if (basamak === 4) {
    const bs = [...k.bosluk.slice(1), ...sb.filter((b) => b.celdirici.length)];
    if (bs.length) {
      const b = bs[Math.floor(rng() * bs.length)]!;
      const secenekler = karistir([b.cevap, ...b.celdirici.slice(0, 3)], rng);
      return { gorev: "baska_sec", id: o.id, once: b.once, sonra: b.sonra, secenekler, dogru: secenekler.indexOf(b.cevap), tr: b.tr };
    }
    const c = baska.length ? baska[Math.floor(rng() * baska.length)]! : k.ilk;
    return o.sonGorev === "dinle_yaz" ? { gorev: "tr_de", id: o.id, tr: c.tr, cevap: c.de } : { gorev: "dinle_yaz", id: o.id, cumle: c };
  }
  return { gorev: "kendi_cumle", id: o.id, kelime: de, yonerge_tr: k.kendi?.yonerge_tr ?? `„${k.de}“ kelimesiyle kendi hayatından bir cümle kur.`, model: k.kendi?.model ?? k.ilk };
}

/** Basamağa göre kalıp sorusu: 2 duy ve anlamını seç · 3 örneğini dinle ve yaz · 4 Türkçesinden Almancasını söyle · 5 kendi cümlen */
export function kalipSorusu(p: TKalip, basamak: Basamak, dosya: TekrarDosya, rng: () => number, o: { id: string }): Soru {
  const ornek = p.ornek.filter(kalipOrnekMi);
  const ilk = ornek[0] ?? null;
  if (basamak <= 2) {
    const ses = ilk ?? (kalipOrnekMi(p) ? { de: p.de, tr: p.tr } : null);
    if (ses) return { gorev: "duy_tani", id: o.id, ses: ses.de, ...anlamSecenekleri({ tr: ses.tr }, dosya.kalip.flatMap((x) => x.ornek.filter(kalipOrnekMi).slice(0, 1)), rng) };
  }
  if (basamak <= 3 && ilk) return { gorev: "dinle_yaz", id: o.id, cumle: ilk };
  if (basamak <= 4 && ornek.length) { const c = ornek[ornek.length > 1 ? 1 : 0]!; return { gorev: "tr_de", id: o.id, tr: c.tr, cevap: c.de }; }
  return { gorev: "kendi_cumle", id: o.id, kelime: p.de, yonerge_tr: "Bu kalıpla kendi hayatından bir cümle kur.", model: ilk };
}

// ── Isınma ──────────────────────────────────────────────────────────────────────────────────────
export type IsinmaMaddesi =
  | { kaynak: "merdiven"; id: string; basamak: Basamak; gorev: Gorev }
  | { kaynak: "hata"; id: string; gorev: "hata" }
  | { kaynak: "uc"; id: string; de: string; tr?: string; gorev: "tr_de" | "dinle_yaz" };

export interface IsinmaGirdi {
  merdiven: Merdiven;
  hatalar: Hatalarim;
  /** dünün "üç cümlem"i (tam cümle süzgecinden geçer) */
  ucCumle: readonly { de: string; tr?: string }[];
  simdi: Date;
  kisa?: boolean;
  /** zayıf çıkan ünitelerin maddeleri öne alınır (ünite sonu karışık tekrar) */
  oncelikli?: ReadonlySet<string>;
  /** merdiven maddesinin bu basamaktaki görev türü (veriye göre; yoksa basamağın varsayılanı) */
  gorevi?: (k: MerdivenKaydi) => Gorev;
}

const VARSAYILAN_GOREV: Record<Basamak, Gorev> = { 1: "duy_tani", 2: "duy_tani", 3: "bosluk_yaz", 4: "baska_sec", 5: "kendi_cumle", 6: "kendi_cumle" };

/** Vadesi gelen bütün maddelerin sayısı (kart "bekleyen 18" der) */
export function bekleyenSayisi(g: Pick<IsinmaGirdi, "merdiven" | "hatalar" | "simdi">): number {
  const t = g.simdi.getTime();
  return Object.values(g.merdiven).filter((k) => k.basamak < 6 && Date.parse(k.vade) <= t).length + Object.values(g.hatalar).filter((h) => Date.parse(h.vade) <= t).length;
}

/**
 * Günün ısınması: kaynaklar karışık (merdiven, hata, üç cümle sırayla), en çok 20 (kısa: 5). Vadesi gelen çoksa en çok unutulmaya
 * yakın olan (ve zayıf ünitenin maddesi) seçilir; kalan ertesi güne. Görev türü art arda iki kezden çok gelmez (mümkünse hiç).
 * 6. basamak ısınmada sorulmaz (partner listesindedir).
 */
export function isinmaKur(g: IsinmaGirdi): IsinmaMaddesi[] {
  const t = g.simdi.getTime();
  const sinir = g.kisa ? ISINMA_KISA : ISINMA_EN_COK;
  const ilk = g.oncelikli ?? new Set<string>();
  const vadeli = Object.values(g.merdiven).filter((k) => k.basamak < 6 && Date.parse(k.vade) <= t);
  // ilk dönüş (dersten sonra hiç sorulmamış) güvenceli: eskiye en az ESKI_EN_AZ yer bırakarak en eski önce; kalan yer unutulmaya en yakın olana.
  // Böylece yeni kelime birikmenin altında kalmaz (hiç geri gelmeyen kelime 0) ve eski kelime de unutulmaz.
  const ilkDonus = (k: MerdivenKaydi) => k.srs.passive.n + k.srs.active.n === 0;
  // eski maddede sıra: öncelikli ünite, unutulmak üzere olan (vadesi UNUTMA_GUN günden çok geçmiş), sonra kalıcıya en yakın basamak
  // (pay sınırlıyken her şeyi biraz değil, bir kısmını kalıcıya taşımak), sonra en eski vade
  const gec = (k: MerdivenKaydi) => (t - Date.parse(k.vade)) / GUN >= UNUTMA_GUN;
  const acil = (a: MerdivenKaydi, b: MerdivenKaydi) => Number(ilk.has(b.id)) - Number(ilk.has(a.id)) || Number(gec(b)) - Number(gec(a))
    || (gec(a) && gec(b) ? unutmaYakinligi(b, g.simdi) - unutmaYakinligi(a, g.simdi) : b.basamak - a.basamak) || a.vade.localeCompare(b.vade) || a.id.localeCompare(b.id);
  const yeniler = vadeli.filter(ilkDonus).sort((a, b) => Number(ilk.has(b.id)) - Number(ilk.has(a.id)) || a.vade.localeCompare(b.vade) || a.id.localeCompare(b.id));
  const eskiler = vadeli.filter((k) => !ilkDonus(k)).sort(acil);
  const merdivenPay = Math.max(0, sinir - Math.min(g.ucCumle.length, 3) - Object.values(g.hatalar).filter((x) => Date.parse(x.vade) <= t).length);
  const yeniPay = Math.max(merdivenPay - ESKI_EN_AZ, merdivenPay - eskiler.length);
  const sirali = [...yeniler.slice(0, yeniPay), ...eskiler, ...yeniler.slice(yeniPay)];
  const onde = sirali.slice(0, merdivenPay).sort(acil).concat(sirali.slice(merdivenPay));
  const m = onde.map((k): IsinmaMaddesi => ({ kaynak: "merdiven", id: k.id, basamak: k.basamak, gorev: g.gorevi?.(k) ?? VARSAYILAN_GOREV[k.basamak] }));
  const h = Object.values(g.hatalar).filter((x) => Date.parse(x.vade) <= t).sort((a, b) => a.vade.localeCompare(b.vade) || a.id.localeCompare(b.id))
    .map((x): IsinmaMaddesi => ({ kaynak: "hata", id: x.id, gorev: "hata" }));
  const u = g.ucCumle.filter((c) => ucAdayMi(c.de)).slice(0, 3)
    .map((c, i): IsinmaMaddesi => ({ kaynak: "uc", id: `uc:${i}`, de: c.de, ...(c.tr ? { tr: c.tr } : {}), gorev: c.tr ? "tr_de" : "dinle_yaz" }));
  // kaynak payı: önce sırayla birer (karışık), sonra kalan yer merdivenle dolar
  const secilen: IsinmaMaddesi[] = [];
  const kuyruk = [m, h, u].map((x) => [...x]);
  // süre bütçesi: 8 dakika (görev başına tahmini süre); kendi cümle en çok KENDI_EN_COK. Sığmayan madde ertesi güne kalır.
  let sure = 0, kendi = 0;
  while (secilen.length < sinir && kuyruk.some((q) => q.length)) for (const q of kuyruk) {
    if (secilen.length >= sinir) break;
    const x = q.shift(); if (!x) continue;
    if (sure + GOREV_SN[x.gorev] > ISINMA_SN || (x.gorev === "kendi_cumle" && kendi >= KENDI_EN_COK)) continue;
    sure += GOREV_SN[x.gorev]; if (x.gorev === "kendi_cumle") kendi++;
    secilen.push(x);
  }
  return turKaristir(secilen);
}

/** Aynı görev türü art arda gelmesin: açgözlü dizilim; olmuyorsa en çok iki, üçüncüsü uygun bir araya sokulur. */
export function turKaristir<T extends { gorev: string }>(a: readonly T[]): T[] {
  const kalan = [...a], out: T[] = [];
  while (kalan.length) {
    const son = out[out.length - 1]?.gorev, onceki = out[out.length - 2]?.gorev;
    const i = kalan.findIndex((x) => x.gorev !== son);
    if (i >= 0) { out.push(kalan.splice(i, 1)[0]!); continue; }
    const x = kalan.shift()!;
    if (son !== onceki) { out.push(x); continue; }
    // araya sok: iki komşusu da başka türden olan ilk yer
    const yer = out.findIndex((y, j) => y.gorev !== x.gorev && (out[j + 1]?.gorev ?? "") !== x.gorev);
    if (yer >= 0) out.splice(yer + 1, 0, x); else out.push(x);
  }
  return out;
}
/** art arda aynı görev türünün en uzun dizisi (denetim listesi: üçten çok olmamalı) */
export function enUzunAyniTur(a: readonly { gorev: string }[]): number {
  let en = 0, n = 0;
  a.forEach((x, i) => { n = i && a[i - 1]!.gorev === x.gorev ? n + 1 : 1; en = Math.max(en, n); });
  return en;
}

// ── Ünite sonu karışık tekrar ───────────────────────────────────────────────────────────────────
export const ZAYIF_ORAN = 0.75;
/** Ünite sonu karışık tekrarın sonucu: kutlamadaki üçüncü sayı ve zayıf ünitelerin listesi (ısınmaya öne alınır) */
export function karisikSonuc(cevaplar: readonly { unite: number; dogru: boolean }[]): { dogru: number; toplam: number; metin: string; zayif: number[] } {
  const dogru = cevaplar.filter((c) => c.dogru).length, toplam = cevaplar.length;
  const uniteler = [...new Set(cevaplar.map((c) => c.unite))];
  const zayif = uniteler.filter((u) => { const c = cevaplar.filter((x) => x.unite === u); return c.filter((x) => x.dogru).length / c.length < ZAYIF_ORAN; }).sort((a, b) => a - b);
  return { dogru, toplam, metin: `eski konulardan ${dogru}/${toplam}`, zayif };
}
/** zayıf ünitelerin merdiven maddeleri (ısınmada öne alınır) */
export function zayifMaddeler(m: Merdiven, sv: Sv, zayif: readonly number[]): Set<string> {
  const on = zayif.map((u) => merdivenId(sv, u, ""));
  return new Set(Object.keys(m).filter((id) => on.some((o) => id.startsWith(o))));
}

// ── Öğrenciye görünen ölçü (Ben) ───────────────────────────────────────────────────────────────
export interface Olcu { kalici: number; pekisiyor: number; unutulmak: number; toplam: number }
/** kalıcı: 5. basamağa çıkmış · unutulmak üzere: vadesi geçmiş (kalıcı olmayan) · pekişiyor: kalanlar */
export function olcu(m: Merdiven, simdi: Date): Olcu {
  let kalici = 0, pekisiyor = 0, unutulmak = 0;
  for (const k of Object.values(m)) {
    if (k.basamak >= KALICI_BASAMAK) kalici++;
    else if (vadeliMi(k, simdi)) unutulmak++;
    else pekisiyor++;
  }
  return { kalici, pekisiyor, unutulmak, toplam: kalici + pekisiyor + unutulmak };
}
export type Gecmis = Record<string, number>;
const gunAnahtari = (t: Date) => { const d = gunBasi(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** günün kalıcı sayısını geçmişe yazar (en çok 60 gün tutulur) */
export function gecmisYaz(g: Gecmis, simdi: Date, kalici: number): Gecmis {
  const yeni = { ...g, [gunAnahtari(simdi)]: kalici };
  return Object.fromEntries(Object.entries(yeni).sort(([a], [b]) => a.localeCompare(b)).slice(-60));
}
/** haftalık çizgi: son yedi günün kalıcı sayısı (kaydı olmayan gün öncekini taşır) */
export function haftalikCizgi(g: Gecmis, simdi: Date): number[] {
  let son = 0;
  const once = Object.entries(g).filter(([k]) => k < gunAnahtari(gunEkle(simdi, -6))).sort(([a], [b]) => a.localeCompare(b)).pop();
  if (once) son = once[1];
  return Array.from({ length: 7 }, (_, i) => { const v = g[gunAnahtari(gunEkle(simdi, i - 6))]; if (typeof v === "number") son = v; return son; });
}

/** yedekten gelen merdiven kaydı geçerli mi (geri yüklemede bozuk kayıt reddedilir) */
export function merdivenMi(v: unknown): v is Merdiven {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  return Object.values(v as Record<string, unknown>).every((k) => {
    const o = k as Partial<MerdivenKaydi> | null;
    return !!o && typeof o.id === "string" && typeof o.basamak === "number" && o.basamak >= 1 && o.basamak <= 6 && typeof o.vade === "string" && !!o.srs && typeof o.seri === "number";
  });
}
export function hatalarimMi(v: unknown): v is Hatalarim {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  return Object.values(v as Record<string, unknown>).every((k) => {
    const o = k as Partial<HataMaddesi> | null;
    return !!o && typeof o.id === "string" && typeof o.cevap === "string" && typeof o.seri === "number" && typeof o.vade === "string";
  });
}

/** görev başına tahmini süre (sn; okuma + cevap + geri bildirim). Isınma 8 dakikayı aşmamalı (denetim listesi). */
export const GOREV_SN: Record<Gorev, number> = { duy_tani: 12, baska_sec: 16, bosluk_yaz: 22, dinle_yaz: 28, tr_de: 26, hata: 20, kendi_cumle: 45 };
export const isinmaSuresi = (l: readonly { gorev: Gorev }[]) => l.reduce((t, x) => t + GOREV_SN[x.gorev], 0);
/** kendi cümle görevi pahalıdır: bir ısınmada en çok bu kadar (kalanı ertesi güne kalır, basamak düşmez) */
export const KENDI_EN_COK = 4;
