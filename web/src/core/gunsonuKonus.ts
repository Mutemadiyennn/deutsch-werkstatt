/**
 * Kod-3 gün sonu sesli konuşması: saf parçalar (ekran `ui/soru/GunSonuKonus.tsx`).
 * Her günün sonunda öğrenci günün durumunu (`prova`) bir karakterle sesli konuşur: karakter açar (içerikten, istek yok), öğrencinin her
 * cevabına `gunsonu_konus` bir yanıt + en çok bir düzeltme döner; 6 cevapta ya da `end: true` ile biter, kesin üst sınır 8 cevap.
 * Bitince `feedback_tr` bir kez çağrılır. Bir konuşmada sağlayıcıya giden istek en çok 9'dur (8 cevap isteği + 1 rapor; "Tekrar dene"
 * de istek sayılır). Yapay zekâya ad gitmez: öğrenci satırı `ogrenciMetniGizle` (ad "[Name]", profil "[…]"), karakter satırında ad "[Name]".
 */
import type { AiInput, AiOutput, Gun } from "@dw/shared";
import { ogrenciMetniGizle } from "./gizlilik.ts";
import { redact, type Hakkimda } from "./persona.ts";

/** öğrenci bu kadar cevap verince konuşma biter */
export const HEDEF_CEVAP = 6;
/** kesin üst sınır: cevap sayısı ve cevap başına giden istek (yeniden denemeler dahil) */
export const UST_SINIR = 8;
/** bir konuşmada sağlayıcıya giden en çok istek: 8 cevap isteği + 1 rapor */
export const ISTEK_MAX = UST_SINIR + 1;
/** raporda en çok güçlü yan ve düzeltme */
export const RAPOR_MAX = 3;

type Prova = NonNullable<Gun["prova"]>;
export type Duzeltme = NonNullable<AiOutput<"gunsonu_konus">["duzeltme"]>;
export interface Satir { r: "partner" | "learner"; de: string; /** yalnız öğrenci satırında: yanıt geldiyse düzeltme ya da null (onay) */ duzeltme?: Duzeltme | null }
export interface KonusDurum { dokum: Satir[]; cevap: number; istek: number; bitti: boolean }
export interface KonusBaglam { durum_tr: string; karakter: string; hedefler: string[]; acilis: string; seviye: "A1" | "A2" | "B1" }
export interface Kisi { name?: string; address?: "Herr" | "Frau"; profil?: Hakkimda }

/** Günün hedef kalıpları: provadaki uygun cevaplar (sırayla, tekrarsız, en çok 8) */
export function hedefKaliplari(p: Prova): string[] {
  const out: string[] = [];
  for (const d of p.dugumler) for (const s of d.secenekler) if (s.uygun && s.de.trim() && !out.includes(s.de.trim())) out.push(s.de.trim().slice(0, 200));
  return out.slice(0, 8);
}

/** Provadan konuşma bağlamı: durum, karakter (ad + rol), hedefler, açılış (başlangıç düğümünün sözü). Açılış yoksa null */
export function baglamKur(gun: Pick<Gun, "prova" | "level">, karakter?: { name: string; role_tr?: string }): KonusBaglam | null {
  const p = gun.prova; if (!p) return null;
  const acilis = (p.dugumler.find((d) => d.id === p.baslangic) ?? p.dugumler[0])?.de.trim();
  if (!acilis) return null;
  const k = karakter ? `${karakter.name}${karakter.role_tr ? ` (${karakter.role_tr})` : ""}` : p.title_tr;
  return { durum_tr: p.durum_tr, karakter: k.slice(0, 300), hedefler: hedefKaliplari(p), acilis, seviye: gun.level };
}

export const baslat = (acilis: string): KonusDurum => ({ dokum: [{ r: "partner", de: acilis }], cevap: 0, istek: 0, bitti: false });

/** konuşma bitti mi: 6 cevap, `end: true` (en az bir cevaptan sonra) ya da kesin üst sınır */
export const bittiMi = (cevap: number, end: boolean) => cevap >= Math.min(HEDEF_CEVAP, UST_SINIR) || (end && cevap >= 1);

/** öğrencinin cevabı: bitmiş konuşmaya ya da üst sınırdan sonra eklenmez */
export function cevapEkle(d: KonusDurum, de: string): KonusDurum {
  const t = de.trim();
  if (!t || d.bitti || d.cevap >= UST_SINIR || bekliyorMu(d)) return d;
  return { ...d, dokum: [...d.dokum, { r: "learner", de: t }], cevap: d.cevap + 1 };
}
/** son öğrenci cevabının yanıtı bekleniyor mu */
export const bekliyorMu = (d: KonusDurum) => d.dokum.at(-1)?.r === "learner";
/** cevap isteği gönderilebilir mi (yeniden deneme dahil, konuşma başına en çok 8) */
export const istekHakki = (d: KonusDurum) => d.istek < UST_SINIR;
export const istekSay = (d: KonusDurum): KonusDurum => ({ ...d, istek: d.istek + 1 });

/** yanıt geldi: son öğrenci satırına düzeltme (en çok bir), ardından karakterin yanıtı; bitiş denetlenir. Beklenmeyen yanıt yok sayılır */
export function yanitEkle(d: KonusDurum, o: AiOutput<"gunsonu_konus">): KonusDurum {
  if (!bekliyorMu(d)) return d;
  const son = d.dokum.at(-1)!;
  const dokum = [...d.dokum.slice(0, -1), { ...son, duzeltme: o.duzeltme ?? null }, { r: "partner" as const, de: o.reply_de }];
  // istek hakkı bittiyse (yeniden denemeler) yeni cevap gönderilemez: konuşma burada biter
  return { ...d, dokum, bitti: bittiMi(d.cevap, o.end) || !istekHakki(d) };
}

/** karakter satırı yapay zekâya: ekranda yerleşen ad "[Name]" olur */
const karsiGizle = (de: string, k: Kisi) => redact(de, { name: k.name }).slice(0, 600);
/** öğrenci satırı: ad "[Name]", profil alanları "[…]" (karakterin ve hedeflerin sözcükleri korunur) */
const ogrenciGizle = (de: string, k: Kisi, koru: string[]) => ogrenciMetniGizle(de, { name: k.name, profil: k.profil }, koru).slice(0, 600);

function maskeliDokum(d: KonusDurum, b: KonusBaglam, k: Kisi) {
  const koru = [...b.hedefler, ...d.dokum.filter((s) => s.r === "partner").map((s) => karsiGizle(s.de, k))];
  return d.dokum.map((s) => ({ r: s.r, de: s.r === "learner" ? ogrenciGizle(s.de, k, koru) : karsiGizle(s.de, k) }));
}

/** `gunsonu_konus` girdisi: döküm en çok son 20 satır (açılış her zaman başta kalır) */
export function konusGirdisi(d: KonusDurum, b: KonusBaglam, k: Kisi): AiInput<"gunsonu_konus"> {
  const m = maskeliDokum(d, b, k);
  const dokum = m.length > 20 ? [m[0]!, ...m.slice(-19)] : m;
  return { durum_tr: b.durum_tr.slice(0, 800), karakter: b.karakter, hedefler: b.hedefler, dokum, seviye: b.seviye, ...(k.address ? { address_de: k.address } : {}) };
}

/** `feedback_tr` girdisi (rapor; bir kez) */
export function raporGirdisi(d: KonusDurum, b: KonusBaglam, k: Kisi): AiInput<"feedback_tr"> {
  return {
    scene_tr: `${b.durum_tr} Gün sonu konuşması: ${b.karakter}`.slice(0, 800),
    goals: b.hedefler.map((de, i) => ({ id: `h${i + 1}`, de })),
    transcript: maskeliDokum(d, b, k).slice(0, 60)
  };
}

export interface Rapor { guclu: string[]; duzeltmeler: { said: string; better: string; why_tr: string }[]; ozet: string }
/** ekranda gösterilen rapor: en çok 3 güçlü yan, en çok 3 düzeltme, özet (1–2 cümle) */
export function raporKur(o: AiOutput<"feedback_tr">): Rapor {
  const cumle = o.summary_tr.trim().match(/[^.!?]+[.!?]*/g) ?? [];
  return {
    guclu: o.strengths_tr.map((x) => x.trim()).filter(Boolean).slice(0, RAPOR_MAX),
    duzeltmeler: o.fixes.filter((f) => f.said.trim() && f.better.trim()).slice(0, RAPOR_MAX),
    ozet: cumle.slice(0, 2).join("").trim()
  };
}

/** cihazda saklanan rapor (`meta` tablosu) */
export const raporAnahtar = (gun: number) => `gunsonu-konus:${gun}`;
export interface RaporKaydi { gun: number; tarih: string; rapor: Rapor; cevap: number }
