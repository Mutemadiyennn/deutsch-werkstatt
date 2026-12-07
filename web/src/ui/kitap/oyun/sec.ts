/** K-8b: ortak kabuğun oyun seçimi kancası (tek giriş; oyunlar bu klasörde). */
import type { Adim } from "../../../core/kitapTur.ts";
import { bulmacaCevabi, bulmacaKurulur, hafizaTurlari, izgaraBosluk, izgaraKur, izgaraModel, oyunSec, zarHavuzu, type BulmacaAlt } from "../../../core/kitapOyun.ts";

/**
 * K-8c1: kelime ızgarası. Bosluk gövdesinde (kelime avı, harf yılanı, harf tablosu, çapraz bulmaca) her öğenin cevabı ızgarada
 * saklıdır; yaz gövdesinde `[oyun: kelime avı]` notu örnek metnin kelimelerinden ön ısınma ızgarası açar, sonra yazma gelir.
 * Izgara kurulamıyorsa (cümle, uzun ya da yinelenen cevap) null: bosluk adımı karolarla oynanır, yaz adımı bugünkü gibi.
 */
export function oyunIzgara(a: Adim): { kip: "bosluk" | "av"; kelimeler: string[]; yazim: string[] } | null {
  const s = oyunSec(a);
  if (!s) return null;
  if (a.govde.tur === "bosluk" && (s.oyun === "kelime_avi" || (s.oyun === "bulmaca" && s.alt === "izgara"))) {
    const ks = izgaraBosluk(a.govde.ogeler);
    return ks && izgaraKur(ks, a.id) ? { kip: "bosluk", kelimeler: ks, yazim: a.govde.ogeler.map((o) => bulmacaCevabi(o.kabul)) } : null;
  }
  if (a.govde.tur === "yaz" && s.oyun === "kelime_avi") {
    const m = izgaraModel(a.govde.model_de);
    return m && izgaraKur(m.map((x) => x.kelime), a.id) ? { kip: "av", kelimeler: m.map((x) => x.kelime), yazim: m.map((x) => x.yazim) } : null;
  }
  return null;
}

/** Bulmaca ailesinin karo oyunu (harf ya da hece) bu adımda kurulabiliyorsa alt türü; değilse null (K-8a görünümü) */
export function oyunBulmaca(a: Adim): Exclude<BulmacaAlt, "izgara"> | null {
  if (a.govde.tur !== "bosluk") return null;
  const s = oyunSec(a);
  if (!s || (s.oyun !== "bulmaca" && s.oyun !== "kelime_avi")) return null;
  if (oyunIzgara(a)) return null;
  // ızgarası kurulamayan ızgara türü (cümle, uzun cevap) karolarla oynanır (düz boşluğa inmez)
  const alt = s.alt === "hece" ? "hece" : "harf";
  return bulmacaKurulur(a.govde, alt) ? alt : null;
}

/** Hafıza ailesi (`esle` gövdesi; not hafıza, kart ya da domino): kart oyununda kartlar açık başlar. Kurulamazsa null. */
export function oyunHafiza(a: Adim): { acik: boolean } | null {
  if (a.govde.tur !== "esle") return null;
  const s = oyunSec(a);
  if (!s || !["hafiza", "kart", "domino"].includes(s.oyun)) return null;
  return hafizaTurlari(a.govde, a.id) ? { acik: s.oyun !== "hafiza" } : null;
}

/** Quiz (`sec` gövdesi, not quiz) */
export function oyunQuiz(a: Adim): boolean {
  return a.govde.tur === "sec" && oyunSec(a)?.oyun === "quiz" && a.govde.ogeler.length > 0;
}

/** Zar (`esle` gövdesi, not zar ya da çark): görev havuzu kurulabiliyorsa true */
export function oyunZar(a: Adim): boolean {
  if (a.govde.tur !== "esle") return false;
  const s = oyunSec(a);
  return !!s && s.oyun === "zar" && zarHavuzu(a.govde, a.id) !== null;
}
