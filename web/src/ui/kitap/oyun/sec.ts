/** K-8b: ortak kabuğun oyun seçimi kancası (tek giriş; oyunlar bu klasörde). */
import type { Adim } from "../../../core/kitapTur.ts";
import { bulmacaKurulur, oyunSec, type BulmacaAlt } from "../../../core/kitapOyun.ts";

/** Bulmaca ailesinin karo oyunu (harf ya da hece) bu adımda kurulabiliyorsa alt türü; değilse null (K-8a görünümü) */
export function oyunBulmaca(a: Adim): Exclude<BulmacaAlt, "izgara"> | null {
  if (a.govde.tur !== "bosluk") return null;
  const s = oyunSec(a);
  if (!s || (s.oyun !== "bulmaca" && s.oyun !== "kelime_avi")) return null;
  // ızgara ekranı gelene kadar ızgara türü de karolarla oynanır (düz boşluğa inmez)
  const alt = s.alt === "hece" ? "hece" : "harf";
  return bulmacaKurulur(a.govde, alt) ? alt : null;
}
