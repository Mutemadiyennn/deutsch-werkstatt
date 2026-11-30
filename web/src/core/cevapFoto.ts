/**
 * Cevap kartının fotoğrafı (PM-200 md. 4 eki, kod kısmı): kart başlığının (kelime · anlamı) altında yalnız KARTIN KENDİ fotoğrafı
 * (`<id>#kart`, yoksa kartın kendi görsel sorgusu `img`); örnek cümlenin fotoğrafı (`#ornekN`) burada gösterilmez. Örnek cümle
 * fotoğrafı baş kelimeyi değil cümlenin sahnesini gösterebilir ("der Januar" kartında sınıf fotoğrafı). Kartın fotoğrafı yoksa
 * fotoğraf yok.
 */
import type { Lexeme } from "@dw/shared";

export function cevapKartiFoto(l: Pick<Lexeme, "id" | "img" | "tr">): { q: string | undefined; yer: string[]; alt: string } {
  return { q: l.img || undefined, yer: [`${l.id}#kart`], alt: l.tr };
}
