/**
 * Harita ailesi (Aşama A1; PM-198, hedef docs/v2/design/TARGET4/G5-harita): Bugün ve Yol'un saf kuralları.
 *  - Parça düğümleri (PM-192 md. 2): akış gününde madde dizisi durakları (halka, ısınma, dil) yolda ayrı düğümdür ("Kelimeler 1/3");
 *    öteki adımlar akıştaki ilk duraklarının sırasında bir kez. Kayıt yoksa (gün başlamadı) adımlar kendi sırasıyla, parçasız.
 *  - Görsel durum (PM-191 eki md. 2): tamam = dolu ton + tik; etkin = dolu ton + halka + "Başla"; yarım = beyaz + yarım halka +
 *    "Devam et"; gelmemiş = gri; altın = altın dolgu + yıldız.
 *  - Altın ustalık (PM-191 eki md. 1) mevcut kanıttan: durağın ipucusuz üretim cevapları (bkz. `altinDuraklari`); eşik
 *    `policy.altin` yoksa hiçbir durak altın değildir (görsel durum hazır, kural PM kararını bekler).
 * Yerleşim: düğümler dikey sırada, yatay kayma `KAYMA` döngüsü (hedefteki zikzak); yan sahne ve Brezi boş tarafta.
 */
import type { Gun } from "@dw/shared";
import type { Adim, AkisOzet, GunDurum } from "./gun.ts";
import { durakDugumleri, gunSonuId } from "./gun.ts";
import type { AkisKaydi, AdimSonucu } from "./akisKayit.ts";
import { durakAdimlari } from "./akisKayit.ts";
import POLICY from "../policy.json" with { type: "json" };

export type GorselDurum = "tamam" | "altin" | "etkin" | "yarim" | "gelmemis";

/** Yolda bir düğüm: bir adım ya da (akış gününde) bir adımın bir durağı */
export interface HaritaDugum {
  anahtar: string;
  adim: Adim;
  /** adımın sözleşme düğümü (`data-test=adim`): adımın birden çok parçası varsa yalnız biri */
  temsil: boolean;
  /** akış durağı (parça düğümü) */
  durak?: { id: string; tur: string; title_tr: string; tahmini_dk: number; bolum?: { no: number; toplam: number }; kelimeler?: readonly string[] };
  durum: GorselDurum;
  /** etkin/yarım düğümün ilerleme halkası (0–1) */
  oran: number;
}

const PARCALI = new Set(["halka", "isinma", "dil"]);

/**
 * Günün düğümleri (akış sırasıyla). `simdiId`: `plan.sonraki.id` (BAŞLA'nın adımı). `altin`: altın durakların kimlikleri.
 * Adımın kendi durumu (bitti/simdi) korunur; parçaların durumu akış kaydından.
 */
export function haritaDugumleri(g: Pick<GunDurum, "day" | "adimlar">, ozet: AkisOzet | undefined, simdiId: string | null | undefined, altin: ReadonlySet<string> = new Set()): HaritaDugum[] {
  const adimDurum = (a: Adim): GorselDurum => (a.bitti || a.akisTamam) && simdiId !== a.id ? "tamam" : simdiId === a.id ? "etkin" : "gelmemis";
  if (!ozet) return g.adimlar.map((a) => ({ anahtar: a.id, adim: a, temsil: true, durum: adimDurum(a), oran: 0 }));
  const out: HaritaDugum[] = [];
  const gorulen = new Set<string>();
  const biten = new Set(ozet.biten);
  ozet.duraklar.forEach((d, i) => {
    if (d.tur === "gunsonu") return;
    const ids = durakDugumleri(g.day, d, g.adimlar);
    if (PARCALI.has(d.tur)) {
      const a = g.adimlar.find((x) => x.id === ids[0]);
      if (!a) return;
      const simdi = i === ozet.durak && simdiId === a.id;
      const oran = simdi && d.madde ? Math.min(1, (ozet.adim ?? 0) / d.madde) : 0;
      const durum: GorselDurum = biten.has(d.id) ? (altin.has(d.id) ? "altin" : "tamam") : simdi ? (oran > 0 ? "yarim" : "etkin") : "gelmemis";
      out.push({ anahtar: `${a.id}@${d.id}`, adim: a, temsil: false, durak: { id: d.id, tur: d.tur, title_tr: d.title_tr, tahmini_dk: d.tahmini_dk, ...(d.bolum ? { bolum: d.bolum } : {}), ...(d.kelimeler?.length ? { kelimeler: d.kelimeler } : {}) }, durum, oran });
      gorulen.add(a.id);
      return;
    }
    for (const id of ids) {
      if (gorulen.has(id)) continue;
      const a = g.adimlar.find((x) => x.id === id);
      if (!a) continue;
      gorulen.add(id);
      out.push({ anahtar: a.id, adim: a, temsil: true, durum: adimDurum(a), oran: 0 });
    }
  });
  // kayıtta durağı olmayan adımlar (ör. hazırlanan, akışta yer almayan) sonda, kendi sıralarıyla
  for (const a of g.adimlar) if (!gorulen.has(a.id)) out.push({ anahtar: a.id, adim: a, temsil: true, durum: adimDurum(a), oran: 0 });
  // her adımın tek sözleşme düğümü: BAŞLA'nın parçası; yoksa ilk yapılmamış parça; o da yoksa son parça
  const parcalar = new Map<string, HaritaDugum[]>();
  for (const n of out) if (n.durak) parcalar.set(n.adim.id, [...(parcalar.get(n.adim.id) ?? []), n]);
  for (const ns of parcalar.values()) {
    const t = ns.find((n) => n.durum === "etkin" || n.durum === "yarim") ?? ns.find((n) => n.durum === "gelmemis") ?? ns[ns.length - 1]!;
    t.temsil = true;
  }
  return out;
}

/** Düğüm etiketinin iki satırı (PM-191 md. 2): tür adı (+ parça) ve güne özgü küçük satır. Terim, "=", "+", "→" yok. */
const TUR_KISA: Record<Adim["tur"], string> = { bahce: "Kelimeler", ders: "Ders", medya: "Dinle", prova: "Prova", okuma: "Okuma", sinav: "Deneme sınavı" };
const DURAK_KISA: Record<string, string> = { halka: "Kelimeler", isinma: "Isınma", dil: "Dil noktası" };
/** düğümü adım olan (parçasız) durağın haritadaki adı: adımın türü (ses → medya "Dinle", video → "İzle") */
const DURAK_ADIM_AD: Record<string, string> = { ses: "Dinle", video: "İzle", prova: TUR_KISA.prova, okuma: TUR_KISA.okuma };
/**
 * Durağın haritadaki adı (inceleme #355 P2-1, PM 7278279982): düğüm etiketinin ilk satırı ve durak sonu çekmecesinin "Sıradaki"
 * adı aynı kuraldan: parça "Kelimeler 2/4", "Isınma 1/2", "Dil noktası"; öteki duraklar türün adı. Bilinmeyen türde durağın adı.
 */
export function durakAdi(d: { tur: string; title_tr: string; bolum?: { no: number; toplam: number } }): string {
  const bas = DURAK_KISA[d.tur];
  if (bas) return d.bolum && d.bolum.toplam > 1 ? `${bas} ${d.bolum.no}/${d.bolum.toplam}` : bas;
  return DURAK_ADIM_AD[d.tur] ?? d.title_tr;
}
/** biten parçanın alt satırındaki ilk kelimeler: en çok 3, toplam ≤ `ILK_KELIME_MAX` karakter (en az 1) */
const ILK_KELIME_MAX = 26;
export function ilkKelimeler(kelimeler: readonly string[]): string {
  const out: string[] = [];
  for (const k of kelimeler) { if (out.length === 3 || (out.length && [...out, k].join(", ").length > ILK_KELIME_MAX)) break; out.push(k); }
  return out.join(", ");
}
/**
 * PM-205 md. 2 (parça alt yazısı tekrar etmez): biten parça = kendi ilk kelimeleri (yoksa konusu); bekleyen (etkin ya da gelmemiş)
 * parça = "N kelime · M dk"; yarım parça = "M dk kaldı". `de`: alt satır Almanca kelimeler.
 */
export function dugumEtiketi(n: HaritaDugum): { ad: string; alt: string; de?: boolean } {
  const a = n.adim;
  if (n.durak) {
    const bas = DURAK_KISA[n.durak.tur] ?? TUR_KISA[a.tur];
    const ad = DURAK_KISA[n.durak.tur] ? durakAdi(n.durak) : n.durak.bolum && n.durak.bolum.toplam > 1 ? `${bas} ${n.durak.bolum.no}/${n.durak.bolum.toplam}` : bas;
    const dk = Math.max(1, Math.round(n.durak.tahmini_dk * (1 - n.oran)));
    const kel = n.durak.kelimeler ?? [];
    // parçanın adı planda "Ad 2/3" biçiminde; kesir etiketin ilk satırında, alt satırda yinelenmez
    const konu = n.durak.title_tr.replace(/ \d+\/\d+$/, "");
    if (n.durum === "yarim") return { ad, alt: `${dk} dk kaldı` };
    if (n.durum === "tamam" || n.durum === "altin") return kel.length ? { ad, alt: ilkKelimeler(kel), de: true } : { ad, alt: konu === ad || konu === bas ? "" : konu };
    return { ad, alt: kel.length ? `${kel.length} kelime · ${dk} dk` : `${dk} dk` };
  }
  const ad = a.tur === "medya" && a.alt === "video" ? "İzle" : TUR_KISA[a.tur];
  return { ad, alt: a.title_tr === ad ? "" : a.title_tr };
}

/**
 * Gün kartının süresi (PM-205 md. 6): gün başında "yaklaşık N dk" (kayıt varsa planın toplamı, yoksa paketteki tahmin), gün içinde
 * "yaklaşık N dk kaldı" (biten duraklar düşülür). Gün bitmişse ya da süre bilinmiyorsa boş.
 */
export function gunSuresi(ozet: Pick<AkisOzet, "biten" | "duraklar"> | undefined, tahmin: number | undefined, bitti = false): string {
  if (bitti) return "";
  if (!ozet) return tahmin ? `yaklaşık ${tahmin} dk` : "";
  const biten = new Set(ozet.biten);
  const kalan = Math.round(ozet.duraklar.filter((d) => !biten.has(d.id)).reduce((t, d) => t + d.tahmini_dk, 0));
  if (!kalan) return "";
  return biten.size ? `yaklaşık ${kalan} dk kaldı` : `yaklaşık ${kalan} dk`;
}

/** Yatay kayma döngüsü (px; hedef tabaka G5: 250, 320, 250, 150 / 430 genişlikte) */
export const KAYMA = [35, 105, 35, -65] as const;
/** satır yüksekliği (px): düğüm 66 + gölge + iki satırlık etiket + boşluk */
export const SATIR = 132;

/**
 * Yan sahnenin (gün karakteri) satırı: art arda iki satırın düğümleri aynı yanda (ikisi de sağda ya da solda) ve Brezi o iki
 * satırda değil. Döner: üst satırın dizini ve sahnenin yanı; yer yoksa null.
 */
export function sahneYeri(kaymalar: readonly number[], breziSatir: number | null): { satir: number; yan: "sol" | "sag" } | null {
  for (let i = 0; i + 1 < kaymalar.length; i++) {
    if (breziSatir !== null && (breziSatir === i || breziSatir === i + 1)) continue;
    if (kaymalar[i]! > 0 && kaymalar[i + 1]! > 0) return { satir: i, yan: "sol" };
    if (kaymalar[i]! < 0 && kaymalar[i + 1]! < 0) return { satir: i, yan: "sag" };
  }
  return null;
}

/** Brezi'nin sözü (etkin/yarım düğümün yanında; tek kısa cümle) */
export function breziSozu(n: HaritaDugum | undefined, baslandi: boolean): string {
  if (!n) return "";
  if (n.durum === "yarim") { const dk = Math.max(1, Math.round((n.durak?.tahmini_dk ?? 0) * (1 - n.oran))); return `Kaldığın yerden: ${dk} dk kaldı.`; }
  const b = n.durak?.bolum;
  if (b && b.toplam > 1 && b.no === b.toplam) return "Son parça. Hadi!";
  if (b && b.toplam > 1) return "Kısa bir parça. Hadi!";
  return baslandi ? "Sıradaki bu. Hadi!" : "Hazırsan başlayalım.";
}

/** Gün sonu ucunun kimliği (BAŞLA orada mı) */
export const gunSonuSimdi = (day: number, simdiId: string | null | undefined) => simdiId === gunSonuId(day);

/* ---------- Altın ustalık (PM-191 eki md. 1) ---------- */
/** Önerilen politika (PM kararı bekliyor; `policy.json`'da yok): durağın ipucusuz üretim cevabı en az `uretim_min`, yanlışı en çok `hata_max` */
export interface AltinPolitikasi { uretim_min: number; hata_max: number }
/**
 * Altın durağın mevcut kanıttan kuralı: durağın üretim yolundaki (`yol: "active"`) cevapları sayılır; ipucuyla verilen
 * (`kanit: false`) sayılmaz. Bağımsız üretim (OD kanıt düzeylerinin en yükseği) en az `uretim_min` ve yanlış en çok `hata_max`
 * ise durak altındır. Politika yoksa hiçbir durak altın değildir.
 */
export function altinDuraklari(k: Pick<AkisKaydi, "plan" | "biten" | "sonuclar" | "geri">, p: AltinPolitikasi | undefined | null): string[] {
  if (!p) return [];
  const out: string[] = [];
  for (const d of k.plan.duraklar) {
    if (!k.biten.includes(d.id) || !PARCALI.has(d.tur)) continue;
    const ids = new Set(durakAdimlari(k as AkisKaydi, d).map((a) => a.id));
    const r = k.sonuclar.filter((x) => ids.has(x.adim) && x.yol === "active" && x.kanit !== false);
    const dogru = r.filter((x) => x.dogru).length, yanlis = r.length - dogru;
    if (dogru >= p.uretim_min && yanlis <= p.hata_max) out.push(d.id);
  }
  return out;
}

/** Durağın en uzun "üst üste doğru" dizisi (durak sonu çekmecesindeki gerçek başarı satırı; PM-192 md. 3) */
export function ustUsteDogru(sonuclar: readonly AdimSonucu[], adimlar: ReadonlySet<string>): number {
  let en = 0, n = 0;
  for (const r of sonuclar) { if (!adimlar.has(r.adim)) continue; n = r.dogru ? n + 1 : 0; en = Math.max(en, n); }
  return en;
}
/** Başarı çipi ("N cevap üst üste doğru") bu sayıdan itibaren görünür: `policy.odul.ustuste_min` (PM-205; PM-192 md. 3 örneği 5) */
export const UST_USTE_SATIR: number = POLICY.odul.ustuste_min;

/* ---------- Yol boyunca karakter (PM-191 eki md. 3) ---------- */
const NESNE: Record<string, NonNullable<GunDurum["sahne"]>["nesne"]> = { "sesli-mesaj": "telefon", "bekleme-anonsu": "telefon", anons: "hoparlor", radyo: "dalga" };
/** söz balonu yalnız kısa satırda (Almanca metin kısaltılmaz; uzun satırda balon yok) */
export const SAHNE_SOZ_MAX = 30;
/**
 * Günün sahnesi: o gün konuşan kişi = günün ilk ses kaydının konuşanı (içerikten); sözü o kaydın ilk satırı (aynı kişiyse ve
 * kısaysa); nesnesi kaydın türünden. Ses kaydı yoksa günün ilk karakteri, sözsüz. Karakter yoksa null.
 */
export function gunSahnesi(g: Pick<Gun, "sesler" | "characters">): GunDurum["sahne"] | undefined {
  const s = g.sesler.find((x) => x.speaker);
  if (s) {
    const ilk = s.script[0];
    const soz = ilk && (!ilk.speaker || ilk.speaker === s.speaker) && ilk.de.length <= SAHNE_SOZ_MAX ? ilk.de : undefined;
    const nesne = NESNE[s.tur ?? ""];
    return { kim: s.speaker!, ...(soz ? { soz } : {}), ...(nesne ? { nesne } : {}) };
  }
  return g.characters[0] ? { kim: g.characters[0] } : undefined;
}
