/**
 * Akış adımı sonuçlarının kart kaydına yazılması (saf; `screens/Akis.tsx` ve 7 günlük simülasyon testi aynı kuralı kullanır).
 *
 * G-12 (PM-199 eki 2) kök nedeni: akış her doğru üretimin oturumunu `akis@<gün no>` diye yazıyordu. Ben (`core/ben.ts`) ve kalıcılık
 * kuralı (`srs.ts`) "@"ten sonrasını oturumun başladığı an (ms) sayar; gün numarası 5 ms'ye, yani 1 Ocak 1970'e düşüyordu. Akıştan
 * gelen bütün üretim kanıtı tek "güne" yığılıyor, "söyleyebiliyorum" (ve onun açtığı "anlıyorum") ile "kalıcı oldu" hiç dolmuyordu.
 * Oturum artık `akis:<gün>@<başlangıç ms>` (Bahçe'nin `sessionKey` biçimi). Eski `akis@<gün>` girdileri tarihsizdir; tarih uydurulmaz,
 * Ben onları kanıt günü saymaz (aynı kartın yeni doğru üretimi yeni girdiyle gelir).
 */
import type { LearnerItem } from "@dw/shared";
import { KIP, type Adim } from "./akis.ts";
import type { AdimSonucu } from "./akisKayit.ts";
import { review, sessionKey, yakinTekrar } from "./srs.ts";

/** Akış oturumu: gün + oturumun (ekranın açıldığı) an; aynı gün ekrana her dönüş ayrı oturumdur */
export const akisOturumu = (gun: number, basladi: number) => sessionKey(`akis:${gun}`, basladi);

/** Etkin kanıt yalnız gerçekten üretim istenen adımda: cümlesiz yedeği anlama sorusu olan adım edilgen yazılır (inceleme #184 Y-1) */
export const akisYolu = (adim: Adim | undefined): "active" | "passive" =>
  adim && (KIP[adim.tur] === "kur" || KIP[adim.tur] === "soyle") && (adim.cumle || adim.tur === "tr_de" || adim.ders) ? "active" : "passive";

/**
 * Yeni sonuçları kartlara işler; değişen kartları döner (`items` yerinde güncellenir). Tanıtım değerlendirme değildir; sözlükte
 * olmayan kart yazılmaz; itiraz (`kanit: false`) yalnız yakın tekrar (PM-185 P0-6).
 */
export function akisKanitiYaz(v: {
  items: Map<string, LearnerItem>; sonuclar: readonly AdimSonucu[]; adim: Adim | undefined; kartVar: (k: string) => boolean;
  oturum: string; simdi?: Date;
}): LearnerItem[] {
  const yol = akisYolu(v.adim);
  const degisen: LearnerItem[] = [];
  for (const r of v.sonuclar) {
    if (!v.kartVar(r.kart) || v.adim?.tur === "tanit") continue;
    const it = r.kanit === false
      ? yakinTekrar(v.items.get(r.kart), { itemId: r.kart, kind: "lexeme", path: r.yol ?? yol }, v.simdi)
      : review(v.items.get(r.kart), { itemId: r.kart, kind: "lexeme", path: r.yol ?? yol, outcome: r.dogru ? "correct" : "wrong", session: v.oturum, source: "drill", ctx: v.adim?.tur }, v.simdi);
    v.items.set(r.kart, it); degisen.push(it);
  }
  return degisen;
}
