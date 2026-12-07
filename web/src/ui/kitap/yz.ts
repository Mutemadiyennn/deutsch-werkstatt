/**
 * Kitap oynatıcısının yapay zekâ çağrıları ve çevrimdışı yolları. İnternet yokken (ya da yapay zekâ kapalı/hatalıysa)
 * hiçbir adım bozulmaz: "Neden?" yerine "çevrimiçi olunca" notu, `yaz` için yerel denetim (zorunlu kelimeler + model
 * cevap), `partner` için yerel prova (hedef kalıplar sırayla) ve yerel rapor. Yapay zekâya ad gitmez.
 */
import type { AiInput, AiOutput } from "@dw/shared";
import type { Govde } from "../../core/kitapTur.ts";
import { ai } from "../../services/ai.ts";
import type { Api } from "../../services/api.ts";
import { ogrenciMetniGizle } from "../../core/gizlilik.ts";
import { eksikZorunlu } from "../../core/medya.ts";
import { kullanilanKaliplar } from "../../core/kitapOyna.ts";
import { hazirKonusmaMi } from "../../services/yzPay.ts";
import { cevapParagraflari, gorevTanimsizMi, type EkMadde } from "../../core/kitapYardim.ts";

export const cevrimici = (): boolean => !(typeof navigator !== "undefined" && (navigator as { onLine?: boolean }).onLine === false);
export const CEVRIMDISI_NOT = "Açıklama çevrimiçi olunca gelir.";
export interface Kisi { name?: string; address?: "Herr" | "Frau" }
type YazG = Extract<Govde, { tur: "yaz" }>;
type PartnerG = Extract<Govde, { tur: "partner" }>;
export type Satir = { r: "partner" | "learner"; de: string };

/* ---------- "Neden?" ---------- */
export type Neden = { durum: "tamam"; tr: string; note_tr: string } | { durum: "cevrimdisi" } | { durum: "hata"; ileti: string };
export async function nedenSor(api: Api, dogrusu: string, baglam: string): Promise<Neden> {
  if (!cevrimici()) return { durum: "cevrimdisi" };
  try {
    const o = await ai(api, "explain_tr", { de: dogrusu.slice(0, 120), context: baglam.slice(0, 400) });
    return { durum: "tamam", tr: o.tr, note_tr: o.note_tr };
  } catch (e) {
    // bağlantı yok ya da yapay zekâ kapalı: düğme bozuk görünmez, çevrimdışı notu çıkar
    const kod = (e as { code?: string }).code;
    if (!cevrimici() || kod === "not_configured" || kod === "upstream_busy") return { durum: "cevrimdisi" };
    return { durum: "hata", ileti: (e as { message_tr?: string }).message_tr ?? "Açıklama şu an alınamadı." };
  }
}

/* ---------- yaz ---------- */
export type YazSonuc = { model_de: string; eksik: string[]; cevrimdisi: boolean; geri?: { guclu: string[]; duzeltmeler: { said: string; better: string; why_tr: string }[]; ozet: string } };
export async function yazGeriBildirim(api: Api, g: YazG, yonerge_tr: string, metin: string, kisi: Kisi = {}): Promise<YazSonuc> {
  const yerel: YazSonuc = { model_de: g.model_de, eksik: eksikZorunlu(metin, g.zorunlu ?? []), cevrimdisi: true };
  if (!cevrimici() || !metin.trim()) return yerel;
  try {
    const koru = [...(g.zorunlu ?? []), ...(g.kalip_de ?? []), g.model_de];
    const o = await ai(api, "feedback_tr", {
      scene_tr: `Yazma görevi: ${yonerge_tr}`.slice(0, 800),
      goals: (g.zorunlu ?? []).slice(0, 8).map((de, i) => ({ id: `z${i + 1}`, de })),
      transcript: [{ r: "learner", de: ogrenciMetniGizle(metin, { name: kisi.name }, koru).slice(0, 600) }]
    });
    return { ...yerel, cevrimdisi: false, geri: raporKur(o) };
  } catch { return yerel; }
}

/* ---------- partner ---------- */
export function partnerGirdisi(g: PartnerG, gecmis: readonly Satir[], kisi: Kisi): AiInput<"roleplay_turn"> {
  const koru = [...g.hedef_kalip_de, ...gecmis.filter((s) => s.r === "partner").map((s) => s.de)];
  return {
    partner_de: `${g.rol_partner_tr}. ${g.acilis_de}`.slice(0, 1500),
    scene_tr: `${g.durum_tr} Öğrencinin rolü: ${g.rol_ogrenci_tr}`.slice(0, 800),
    goals_de: g.hedef_kalip_de.slice(0, 8),
    level: 2,
    history: gecmis.slice(-40).map((s) => ({ r: s.r, de: (s.r === "learner" ? ogrenciMetniGizle(s.de, { name: kisi.name }, koru) : s.de).slice(0, 600) })),
    stuck: 0,
    ...(kisi.address ? { address_de: kisi.address } : {})
  };
}
/** K-6b3 düzeltme üslubu: öğrencinin son sözüne en çok bir not (dogal · anlasilmadi iki seçenek · turkce); emin değilse yok */
export type PartnerDuzeltme = { tur: "dogal" | "anlasilmadi" | "turkce"; de: string; ikinci_de?: string };
/**
 * Partner yanıtının dört sonucu (K-6b3, yedi yol): tamam · hazır (pay doldu: `yedek`, 429/kota, yapay zekâ kapalı ya da devre
 * kesici açık → hazır konuşma) · çevrimdışı (cihazın ağı yok) · hata (zaman aşımı, bozuk çıktı, sunucu hatası →
 * ekranda "Tekrar dene" ve "Yapay zekâsız devam"; öğrenci dönen çarkla kalmaz).
 */
export type PartnerYanit = { durum: "tamam"; reply_de: string; end: boolean; duzeltme: PartnerDuzeltme | null } | { durum: "cevrimdisi" } | { durum: "hazir" }
  | { durum: "hata"; neden: "zaman" | "bozuk" | "sunucu" };
const sadeMetin = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Sunucunun notunu süzer: söylenenle aynı "doğal hâl" (yalnız büyük harf ya da noktalama) düzeltme değildir; tek seçenekli ya da iki
 *  seçeneği aynı "anlaşılmadı" tahmin sayılır ve düşer. Eski sunucu alanı göndermez → null. */
export function partnerDuzeltme(d: PartnerDuzeltme | null | undefined, soz: string): PartnerDuzeltme | null {
  if (!d || !d.de?.trim()) return null;
  if (d.tur === "anlasilmadi") return d.ikinci_de?.trim() && sadeMetin(d.ikinci_de) !== sadeMetin(d.de) ? { tur: d.tur, de: d.de.trim(), ikinci_de: d.ikinci_de.trim() } : null;
  if (d.tur === "dogal" && sadeMetin(d.de) === sadeMetin(soz)) return null;
  return { tur: d.tur, de: d.de.trim() };
}
export async function partnerYanit(api: Api, g: PartnerG, gecmis: readonly Satir[], kisi: Kisi = {}): Promise<PartnerYanit> {
  if (!cevrimici()) return { durum: "cevrimdisi" };
  // K-6b md. 3: pay doldu (sunucu `yedek` dedi ya da kalan %20'nin altında): sağlayıcıya istek gitmez
  if (hazirKonusmaMi()) return { durum: "hazir" };
  try {
    const o = await ai(api, "roleplay_turn", partnerGirdisi(g, gecmis, kisi));
    const soz = [...gecmis].reverse().find((s) => s.r === "learner")?.de ?? "";
    return { durum: "tamam", reply_de: o.reply_de, end: o.end, duzeltme: partnerDuzeltme(o.duzeltme, soz) };
  } catch (e) { return partnerHatasi(e); }
}
/** Hatanın partner ekranındaki karşılığı (birim testli; yedi yolun dördü buradan geçer) */
export function partnerHatasi(e: unknown): PartnerYanit {
  if ((e as { yedek?: boolean }).yedek) return { durum: "hazir" };
  const kod = (e as { code?: string }).code;
  if (kod === "quota_user" || kod === "quota_upstream" || kod === "not_configured") return { durum: "hazir" };
  // ağ gerçekten yoksa yerel prova; ağ var ama bağlantı kurulamadı ya da sunucu yoğunsa öğrenci seçer (yeniden dene / yapay zekâsız)
  if (!cevrimici()) return { durum: "cevrimdisi" };
  return { durum: "hata", neden: kod === "timeout" ? "zaman" : kod === "bad_output" ? "bozuk" : "sunucu" };
}
/** Hazır konuşma: öğrencinin sözü o turun hedef kalıbını taşıyor mu (yerel normalleştirme; yer tutucu "…" serbest) */
export const hazirEslesir = (kalip: string, soz: string): boolean => kullanilanKaliplar([kalip], [soz])[0]!.kullandi;
/** Hazır konuşma: öğrencinin sırası (hedef kalıp listesi sırayla); liste bitince null */
export const hazirKalip = (g: PartnerG, dogruTur: number): string | null => g.hedef_kalip_de[dogruTur] ?? null;
export type PartnerRapor = { kaliplar: { kalip: string; kullandi: boolean }[]; guclu: string[]; duzeltmeler: { said: string; better: string; why_tr: string }[]; ozet: string; cevrimdisi: boolean };
export async function partnerRaporu(api: Api, g: PartnerG, gecmis: readonly Satir[], kisi: Kisi = {}, hazir = false): Promise<PartnerRapor> {
  const ogrenci = gecmis.filter((s) => s.r === "learner").map((s) => s.de);
  const kaliplar = kullanilanKaliplar(g.hedef_kalip_de, ogrenci);
  const yerel: PartnerRapor = { kaliplar, guclu: [], duzeltmeler: [], ozet: `Hedef kalıplardan ${kaliplar.filter((k) => k.kullandi).length} tanesini kullandın.`, cevrimdisi: true };
  if (!cevrimici() || !ogrenci.length || hazir || hazirKonusmaMi()) return yerel;
  try {
    const koru = [...g.hedef_kalip_de, ...gecmis.filter((s) => s.r === "partner").map((s) => s.de)];
    const o = await ai(api, "feedback_tr", {
      scene_tr: `${g.durum_tr} Öğrencinin rolü: ${g.rol_ogrenci_tr}`.slice(0, 800),
      goals: g.hedef_kalip_de.slice(0, 8).map((de, i) => ({ id: `h${i + 1}`, de })),
      transcript: gecmis.slice(0, 60).map((s) => ({ r: s.r, de: (s.r === "learner" ? ogrenciMetniGizle(s.de, { name: kisi.name }, koru) : s.de).slice(0, 600) }))
    });
    const r = raporKur(o);
    return { kaliplar, guclu: r.guclu, duzeltmeler: r.duzeltmeler, ozet: r.ozet || yerel.ozet, cevrimdisi: false };
  } catch { return yerel; }
}

/** Rapor: en çok üç güçlü yan, en çok üç düzeltme, kısa özet */
export function raporKur(o: AiOutput<"feedback_tr">): { guclu: string[]; duzeltmeler: { said: string; better: string; why_tr: string }[]; ozet: string } {
  return {
    guclu: o.strengths_tr.map((x) => x.trim()).filter(Boolean).slice(0, 3),
    duzeltmeler: o.fixes.filter((f) => f.said.trim() && f.better.trim()).slice(0, 3),
    ozet: (o.summary_tr.trim().match(/[^.!?]+[.!?]*/g) ?? []).slice(0, 2).join("").trim()
  };
}
/** Çevrimdışı partner provası: karşı taraf yalnız açılışı söyler; öğrenci hedef kalıpları sırayla kullanır (bu ipucuyla) */
export const yerelKalip = (g: PartnerG, ogrenciTur: number): string => g.hedef_kalip_de[ogrenciTur % g.hedef_kalip_de.length]!;

/* ---------- K-6b: "Öğretmene sor" ve "Bir tane daha" ---------- */
/**
 * Sunucu görevi tanımıyorsa (eski sürüm: `invalid_request`) iki düğme oturum boyunca görünmez; her adımda yeniden sorulmaz.
 * Hata gösterilmez, konsola yazılmaz.
 */
const tanimsiz = new Set<"ogretmene_sor" | "bir_tane_daha">();
const yardimAbone = new Set<() => void>();
export const yardimDegisti = (f: () => void) => { yardimAbone.add(f); return () => { yardimAbone.delete(f); }; };
export const gorevAcik = (g: "ogretmene_sor" | "bir_tane_daha") => !tanimsiz.has(g);
export const yardimSifirla = () => { tanimsiz.clear(); yardimAbone.forEach((f) => f()); };
/** iki görev aynı sunucu sürümüyle geldi (K-6a): biri tanınmıyorsa sunucu eskidir, ikisi birlikte gizlenir */
function tanimsizIsaretle(_g: "ogretmene_sor" | "bir_tane_daha") { if (tanimsiz.size < 2) { tanimsiz.add("ogretmene_sor"); tanimsiz.add("bir_tane_daha"); yardimAbone.forEach((f) => f()); } }

export type SorSonuc =
  | { durum: "tamam"; paragraflar: string[]; ornek_de: string; ornek_tr: string }
  | { durum: "cevrimdisi" } | { durum: "tanimsiz" } | { durum: "hata"; ileti: string };
/** "Öğretmene sor": aynı soru ikinci kez sağlayıcıya gitmez (`ai` önbelleği); öğrencinin adı girdide yok (girdi adımdan kurulur) */
export async function ogretmeneSor(api: Api, girdi: AiInput<"ogretmene_sor">): Promise<SorSonuc> {
  if (!cevrimici()) return { durum: "cevrimdisi" };
  if (!gorevAcik("ogretmene_sor")) return { durum: "tanimsiz" };
  try {
    const o = await ai(api, "ogretmene_sor", girdi);
    return { durum: "tamam", paragraflar: cevapParagraflari(o.cevap_tr), ornek_de: o.ornek_de, ornek_tr: o.ornek_tr };
  } catch (e) {
    const kod = (e as { code?: string }).code;
    if (gorevTanimsizMi(kod)) { tanimsizIsaretle("ogretmene_sor"); return { durum: "tanimsiz" }; }
    if (!cevrimici()) return { durum: "cevrimdisi" };
    return { durum: "hata", ileti: kod === "quota_user" || kod === "quota_upstream" ? "Bugünkü soru hakkın doldu; yarın yeniden sorabilirsin." : "Cevap şu an gelmedi." };
  }
}

export type BirDahaSonuc = { durum: "tamam"; madde: EkMadde } | { durum: "yok" } | { durum: "cevrimdisi" } | { durum: "tanimsiz" } | { durum: "hata" };
/** "Bir tane daha": sunucunun reddettiği (iki ret) madde `yok` olur; çevrimdışıyken düğme zaten görünmez */
export async function birTaneDaha(api: Api, girdi: AiInput<"bir_tane_daha">): Promise<BirDahaSonuc> {
  if (!cevrimici()) return { durum: "cevrimdisi" };
  if (!gorevAcik("bir_tane_daha")) return { durum: "tanimsiz" };
  try {
    const o = await ai(api, "bir_tane_daha", girdi);
    return "yok" in o ? { durum: "yok" } : { durum: "tamam", madde: o };
  } catch (e) {
    const kod = (e as { code?: string }).code;
    if (gorevTanimsizMi(kod)) { tanimsizIsaretle("bir_tane_daha"); return { durum: "tanimsiz" }; }
    return !cevrimici() ? { durum: "cevrimdisi" } : { durum: "hata" };
  }
}
