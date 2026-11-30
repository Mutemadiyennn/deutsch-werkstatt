/**
 * Önceki günlerin K(t)'si cihazda (PM-092 md. 3.2, PM-100 md. 2): akış planı, akışın gösterimi ve medya süzgeci aynı kaynağı kullanır.
 * Dosyalı gün: cihazda görülmüş kart; ders ancak gerçekten bittiyse biter (inceleme #231 P2-1/P2-2): `ders:<id>` kaydında `bitti`/`ilkBitti`
 * (Ders ekranı ya da akışın dil noktası durağı) ya da o günün akış kaydında dersin dil durağı (`dil:<id>`, `dil:<id>:2`) bitmiş.
 * Dosyasız gün: kesin tablo.
 */
import type { LearnerItem, Lexeme } from "@dw/shared";
import { kayitCumleleri } from "../core/akis.ts";
import { getMeta, setMeta } from "../data/db.ts";
import { yerelGunu } from "../core/cevapOrnek.ts";
import { kayitGoc } from "../core/durakBol.ts";
import { akisAnahtar } from "../core/akisKayit.ts";
import { akisDersBitti, oncekiKume, type OncekiKume } from "../core/onceki.ts";
import { loadIndex, loadKesin, loadM1Gun } from "./content.ts";
import { gecilenGunler } from "./seviye.ts";

/** Yalnız e2e paketi: `localStorage["dw-e2e-onceki"] = "hepsi"` → dosyalı önceki günler oynanmış sayılır (29. günün dikey dilimi) */
function hepsiOynandi(): boolean {
  if (import.meta.env.MODE !== "e2e") return false;
  try { return localStorage.getItem("dw-e2e-onceki") === "hepsi"; } catch { return false; }
}

export async function oncekiBilinen(day: number, items: ReadonlyMap<string, LearnerItem>): Promise<OncekiKume> {
  const [idx, kesin] = await Promise.all([loadIndex(), loadKesin()]);
  const dosyali = idx.m1.filter((g) => g.day < day);
  const hepsi = hepsiOynandi();
  const biten: string[] = [];
  // PM-114 B: atlanan günün dosyası yüklenmez (A2'den başlayan öğrencinin 57. günü 56 dosya indirmez); kesin tablo + kartlar
  // sınavla geçilen gün (#345) atlanan gibi: dosyası yüklenmez, kartları kesin tablodan bilinir
  const { atlanan } = await gecilenGunler(idx.m1.map((g) => g.day)).then((x) => ({ atlanan: new Set([...x.atlanan, ...x.sinavla]) })).catch(() => ({ atlanan: new Set<number>() }));
  for (const g of dosyali) {
    if (atlanan.has(g.day)) continue;
    try {
      const d = await loadM1Gun(g.day);
      const akis = kayitGoc(await getMeta<unknown>(akisAnahtar(g.day))).kayit;   // PM-192: göçlü ve güvenli (bozuk kayıt patlatmaz)
      for (const id of d.dersler) if (hepsi || (await dersBitti(id)) || (akis && akisDersBitti(akis, id))) biten.push(id);
    } catch { /* gün yüklenemedi: dersleri bilinmez sayılır */ }
  }
  return oncekiKume({ day, dosyali, kesin, gorulmus: (k) => !!items.get(k)?.passive?.fsrs, bitenDosyali: biten, hepsiOynandi: hepsi, atlanan });
}

/** `ders:<id>` kaydı gerçekten bitmiş mi (yarıda bırakılan ders bitmiş sayılmaz) */
export async function dersBitti(id: string): Promise<boolean> {
  const m = await getMeta<{ bitti?: unknown; ilkBitti?: unknown }>(`ders:${id}`);
  return !!(m && (m.bitti || m.ilkBitti));
}

/** PM-204: tarihsiz eski akış kayıtlarının (plan `tarih` alanından önceki) gösterim günü; ilk okunduğu gün yazılır */
export const ESKI_GUN_ANAHTAR = "akis:eski-gun";

/**
 * #353 P1-2 (H4 §4): önceki günlerin akışında gösterilmiş cümleler (plan + öğrencinin "Başka cümle" ile gördükleri) (cihazdaki `akis:<gün>` kayıtları; kaydı olmayan gün
 * katkı vermez). Planlayıcının tekrar adımı bunları yeniden göstermez. Bozuk kayıt patlatmaz.
 * PM-204: her cümlenin son gösterim günü (`tarih`; planın `tarih` alanı). Alanı olmayan eski kayıtta gün bilinmez: "yeterince eski"
 * sayılmaz, ilk okunduğu gün (bugün) `akis:eski-gun` kaydına yazılır ve yeniden gösterim aralığı oradan başlar.
 */
export async function oncekiGosterilen(day: number, lex: ReadonlyMap<string, Lexeme>, simdi = new Date()): Promise<{ kume: Set<string>; tarih: Map<string, string> }> {
  const kume = new Set<string>(), tarih = new Map<string, string>();
  const eski = { ...((await getMeta<Record<string, string>>(ESKI_GUN_ANAHTAR).catch(() => null)) ?? {}) };
  let yaz = false;
  for (let d = 1; d < day; d++) {
    try {
      const k = kayitGoc(await getMeta<unknown>(akisAnahtar(d))).kayit;
      if (!k) continue;
      let t = typeof k.plan.tarih === "string" ? k.plan.tarih : typeof eski[d] === "string" ? eski[d] : undefined;
      if (!t) { t = yerelGunu(simdi); eski[d] = t; yaz = true; }
      for (const de of kayitCumleleri(k, lex)) { kume.add(de); const o = tarih.get(de); if (!o || t > o) tarih.set(de, t); }
    } catch { /* okunamayan gün: katkı yok */ }
  }
  if (yaz) await setMeta(ESKI_GUN_ANAHTAR, eski).catch(() => undefined);
  return { kume, tarih };
}
