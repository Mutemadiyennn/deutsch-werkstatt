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
export type PartnerYanit = { durum: "tamam"; reply_de: string; end: boolean } | { durum: "cevrimdisi" };
export async function partnerYanit(api: Api, g: PartnerG, gecmis: readonly Satir[], kisi: Kisi = {}): Promise<PartnerYanit> {
  if (!cevrimici()) return { durum: "cevrimdisi" };
  try {
    const o = await ai(api, "roleplay_turn", partnerGirdisi(g, gecmis, kisi));
    return { durum: "tamam", reply_de: o.reply_de, end: o.end };
  } catch { return { durum: "cevrimdisi" }; }
}
export type PartnerRapor = { kaliplar: { kalip: string; kullandi: boolean }[]; guclu: string[]; duzeltmeler: { said: string; better: string; why_tr: string }[]; ozet: string; cevrimdisi: boolean };
export async function partnerRaporu(api: Api, g: PartnerG, gecmis: readonly Satir[], kisi: Kisi = {}): Promise<PartnerRapor> {
  const ogrenci = gecmis.filter((s) => s.r === "learner").map((s) => s.de);
  const kaliplar = kullanilanKaliplar(g.hedef_kalip_de, ogrenci);
  const yerel: PartnerRapor = { kaliplar, guclu: [], duzeltmeler: [], ozet: `Hedef kalıplardan ${kaliplar.filter((k) => k.kullandi).length} tanesini kullandın.`, cevrimdisi: true };
  if (!cevrimici() || !ogrenci.length) return yerel;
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
