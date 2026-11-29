/**
 * D-1 P0-1 onarımı (PM kararı, #310'un üstüne): eski kodda akışın `tekrar` adımı iskelete düşüyor ve kartın TANIMA yoluna sahte
 * "doğru" yazıyordu (`KIP.tekrar = "duy"` → edilgen yol). Kart kaydı doğru cevapta olay izi tutmaz; sahte kayıt yalnız günün akış
 * kaydından (`meta["akis:<gün>"]`) kesin ayırt edilir: planda türü `tekrar` olan adımın, `yol` alanı OLMAYAN (düzeltmeden önce
 * yazılmış; düzeltilmiş kod `tekrar` sonucuna her zaman `yol` yazar) `dogru: true` sonucu.
 *
 * Onarım: etkilenen kartların tanıma yolunun vadesi bir kez "şimdi"ye çekilir (kart tekrar sırasına geri gelir). Aralık (FSRS
 * kararlılığı) geri kurulmaz: kayıt önceki durumu ya da inceleme günlüğünü tutmaz, sahte doğrudan önceki değer kanıtla bilinmez.
 * Sayaçlar (n, ok, s), XP, seri, üretim yolu ve başka hiçbir alan değişmez; hiçbir şey silinmez.
 * Saf: girdi bozuk ya da eski biçimliyse sessizce boş sonuç (asla hata fırlatmaz).
 */
import type { LearnerItem } from "@dw/shared";

/** tek seferlik onarımın uygulandı işareti (meta anahtarı) */
export const ONARIM_ANAHTARI = "onarim:d1-tekrar";

const nesne = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Bir akış kaydından sahte "doğru" yazılmış kartlar (kart → sahte doğru sayısı). Bozuk ya da tanınmayan biçimde boş. */
export function sahteTekrarlar(kayit: unknown): Map<string, number> {
  const out = new Map<string, number>();
  try {
    if (!nesne(kayit) || kayit.surum !== 1 || !nesne(kayit.plan) || !Array.isArray(kayit.plan.duraklar) || !Array.isArray(kayit.sonuclar)) return out;
    const tekrar = new Set<string>();
    for (const d of kayit.plan.duraklar) {
      if (!nesne(d) || !Array.isArray(d.adimlar)) continue;
      for (const a of d.adimlar) if (nesne(a) && a.tur === "tekrar" && typeof a.id === "string") tekrar.add(a.id);
    }
    for (const r of kayit.sonuclar) {
      if (!nesne(r) || typeof r.adim !== "string" || typeof r.kart !== "string") continue;
      if (tekrar.has(r.adim) && r.dogru === true && r.yol === undefined) out.set(r.kart, (out.get(r.kart) ?? 0) + 1);
    }
  } catch { return new Map(); }
  return out;
}

/** Bütün akış kayıtlarından etkilenen kartlar (kart → toplam sahte doğru) */
export function etkilenenKartlar(kayitlar: Iterable<unknown>): Map<string, number> {
  const out = new Map<string, number>();
  for (const k of kayitlar) for (const [kart, n] of sahteTekrarlar(k)) out.set(kart, (out.get(kart) ?? 0) + n);
  return out;
}

/**
 * Kartın tanıma yolunun vadesini "şimdi"ye çeker (yalnız vade gelecekteyse). Değişmeyen kart için `null`.
 * Yalnız `passive.fsrs.due` ve onun aynası `passive.due` değişir.
 */
export function vadeyiCek(it: LearnerItem | undefined, simdi: Date): LearnerItem | null {
  const f = it?.passive?.fsrs;
  if (!it || !f || typeof f.due !== "string") return null;
  const due = Date.parse(f.due);
  if (!Number.isFinite(due) || due <= simdi.getTime()) return null;
  const iso = simdi.toISOString();
  return { ...it, passive: { ...it.passive, due: iso, fsrs: { ...f, due: iso } } };
}
