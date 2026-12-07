/** K-8b: ortak kabuğun oyun seçimi kancası (tek giriş; oyunlar bu klasörde). */
import type { Adim } from "../../../core/kitapTur.ts";
import { bulmacaKurulur, hafizaTurlari, oyunSec, zarHavuzu, type BulmacaAlt } from "../../../core/kitapOyun.ts";

/** Bulmaca ailesinin karo oyunu (harf ya da hece) bu adımda kurulabiliyorsa alt türü; değilse null (K-8a görünümü) */
export function oyunBulmaca(a: Adim): Exclude<BulmacaAlt, "izgara"> | null {
  if (a.govde.tur !== "bosluk") return null;
  const s = oyunSec(a);
  if (!s || (s.oyun !== "bulmaca" && s.oyun !== "kelime_avi")) return null;
  // ızgara ekranı gelene kadar ızgara türü de karolarla oynanır (düz boşluğa inmez)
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
