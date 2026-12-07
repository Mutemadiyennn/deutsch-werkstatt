/**
 * Soru soru yazma (K-13 Ek md. 1, hedef 17): `yaz.sorular_de` varsa yazma görevi konuşma hedefinin yazılı karşılığıdır.
 * Saf işlevler: her soruya düşen örnek cümle ve öğrencinin cevaplarından gönderilecek metin.
 */
import { cumleler } from "./okuma.ts";

/** anlam taşımayan kısa kelimeler (soru ile örnek cümleyi eşlerken sayılmaz) */
const BOS = new Set(["der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem", "einer", "und", "oder", "aber", "ist", "sind",
  "bin", "bist", "hast", "habe", "hat", "was", "wie", "wo", "wer", "wann", "warum", "woher", "wohin", "welche", "welcher", "welches",
  "du", "ich", "sie", "er", "es", "wir", "ihr", "mein", "meine", "dein", "deine", "ihre", "ihr", "nicht", "auch", "gern", "gerne", "mit", "auf", "in", "im", "am", "an", "zu", "zum", "zur"]);

/** kelimenin kaba kökü: küçük harf, noktalama yok, ilk beş harf ("Lieblingswort" ~ "Lieblingswörter" değil ama "Kinder" ~ "Kind" olur) */
function kokler(t: string): Set<string> {
  const out = new Set<string>();
  for (const w of t.toLowerCase().split(/[^a-zäöüß]+/)) {
    if (w.length < 3 || BOS.has(w)) continue;
    out.add(w.slice(0, 5));
  }
  return out;
}

/**
 * Her soruya örnek cevaptan bir cümle düşürür. Cümle sayısı soru sayısına eşitse sırayla; değilse soruyla en çok kökü paylaşan cümle,
 * hiç paylaşan yoksa aynı sıradaki cümle; o da yoksa boş (o soruda "Örnek cevap" düğmesi görünmez).
 */
export function soruOrnekleri(model: string, sorular: readonly string[]): string[] {
  const c = cumleler(model);
  if (c.length === sorular.length) return c;
  const ck = c.map(kokler);
  return sorular.map((q, i) => {
    const qk = kokler(q);
    let en = -1, puan = 0;
    ck.forEach((k, j) => { let p = 0; for (const x of qk) if (k.has(x)) p++; if (p > puan) { puan = p; en = j; } });
    return en >= 0 ? c[en]! : c[i] ?? "";
  });
}

/** öğrencinin cevapları tek metin olarak (geri bildirim ve kayıt için); boş cevap atlanır, her cevap kendi satırında */
export function yazMetni(cevaplar: readonly string[]): string {
  return cevaplar.map((c) => c.trim()).filter(Boolean).join("\n");
}

/** kalıp metinde kullanıldı mı ("Ich heiße …" → "ich heiße" geçiyor mu; büyük/küçük harf ve fazla boşluk önemsiz) */
export function kalipKullanildi(kalip: string, metin: string): boolean {
  const bas = kalip.split("…")[0]!.trim().toLowerCase().replace(/\s+/g, " ");
  return !!bas && metin.toLowerCase().replace(/\s+/g, " ").includes(bas);
}
