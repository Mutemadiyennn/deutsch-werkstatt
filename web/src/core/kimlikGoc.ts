/**
 * K-43: kimlik çakışması geçişi. A1 ve A2 paketlerinde aynı kimliği taşıyan adımlar var; K-43 öncesi iki kayıt türü
 * yalnız adım kimliğiyle tutuluyordu ("bu adımda hata var" işareti, hafıza oyununun en iyi hamlesi). Eski kayıt hangi seviyeye
 * taşınır: kimlik yalnız A2'de varsa A2'ye; iki seviyede de varsa (ya da hiçbirinde yoksa) A1'e (öğrenci A1'den başladı).
 * Karar cihazdaki paket önbelleğinden verilir; ilgili paketler cihazda yoksa karar yok (null): eski kayıt yerinde kalır, A1'de okunur.
 * Saf işlevler.
 */
import type { Sv } from "./kitapHata.ts";
import { uniteNo } from "./yonergeDili.ts";

export interface PaketKimlik { seviye: Sv; unite: number; idler: ReadonlySet<string> }

/** önbellekteki ham paketten seviye, ünite ve adım kimlikleri; paket değilse null */
export function paketKimlikleri(ham: unknown): PaketKimlik | null {
  const p = ham as { seviye?: unknown; unite?: unknown; bolumler?: unknown } | null;
  if (!p || typeof p !== "object" || (p.seviye !== "A1" && p.seviye !== "A2") || typeof p.unite !== "number" || !Array.isArray(p.bolumler)) return null;
  const idler = new Set<string>();
  for (const b of p.bolumler as { adimlar?: unknown }[]) {
    if (!b || !Array.isArray(b.adimlar)) continue;
    for (const a of b.adimlar as { id?: unknown }[]) if (a && typeof a.id === "string") idler.add(a.id);
  }
  return { seviye: p.seviye, unite: p.unite, idler };
}

/**
 * Eski kaydın seviyesi. Kimliğin ünitesi (`kb-02-…` → 2) bilinirse yalnız o ünitenin paketi, bilinmezse seviyenin bütün
 * önbellekteki paketleri bakılır. A1'de varsa A1 (iki seviyede de olsa); A1 bilinip orada yoksa A2; A2 bilinip orada yoksa A1;
 * ikisi de bilinip ikisinde de yoksa A1. A1 bilinmiyor ve kimlik A2'de varsa karar yok (iki seviyede de olabilir).
 */
export function gocSeviyesi(adim: string, paketler: readonly PaketKimlik[]): Sv | null {
  const u = uniteNo(adim);
  const ilgili = (sv: Sv) => paketler.filter((p) => p.seviye === sv && (u === null || p.unite === u));
  const a1 = ilgili("A1"), a2 = ilgili("A2");
  if (a1.some((p) => p.idler.has(adim))) return "A1";
  const a2de = a2.some((p) => p.idler.has(adim));
  if (a1.length) return a2de || !a2.length ? "A2" : "A1";
  if (a2.length && !a2de) return "A1";
  return null;
}

/** Hafıza oyunu en iyisi birleşirken: az hamle iyidir; geçersiz değer sayılmaz */
export function enIyiBirlesik(a: string | null | undefined, b: string | null | undefined): string | null {
  const s = [a, b].map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0);
  return s.length ? String(Math.min(...s)) : null;
}
