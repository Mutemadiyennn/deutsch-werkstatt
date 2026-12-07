/**
 * K-19b prova verisi: rafın `kitap/rol/<a1|a2>-uNN.json` dosyası (şemayla; bozuk ya da yoksa null → kart görünmez), sahte ünitenin
 * sahte sahnesi, provanın kaldığı yer ve konuşma sayacı (`meta`). Saf mantık `core/rolProva.ts`'te.
 */
import { getMeta, setMeta } from "../../../data/db.ts";
import { rafJson } from "../../../services/raf.ts";
import { RolDosya, KONUSMA_ANAHTAR, konusmaEkle, gunAnahtari, type KonusmaGunu, type KonusmaKaydi, type RolDosyaT, type Tur } from "../../../core/rolProva.ts";
import { rolDosyaYolu } from "../../../core/rolProva.ts";
import { ORNEK_ROL } from "./ornekRol.ts";

/** Ünitenin rol dosyası; sahte ünitede sahte sahne. Raf yok, dosya yok ya da bozuksa null. */
export async function rolDosyasi(seviye: string, unite: number, ornek: boolean): Promise<RolDosyaT | null> {
  if (ornek) return unite === ORNEK_ROL.unite ? ORNEK_ROL : null;
  if (seviye !== "A1" && seviye !== "A2") return null;
  try {
    const d = await rafJson(rolDosyaYolu(seviye, unite), RolDosya);
    return d && d.seviye === seviye && d.unite === unite ? d : null;
  } catch { return null; }
}

/** Provanın kaldığı yer: tur ve sıra; bitti ya da atlandıysa kart yeniden çıkmaz */
export interface ProvaKonum { tur: Tur; sira: number; bitti?: boolean; atlandi?: boolean; satir: number; metinsiz: number }
export const provaAnahtari = (seviye: string, unite: number, gun: number) => `kitap:prova:${seviye}:u${String(unite).padStart(2, "0")}:g${gun}`;
export async function provaOku(a: string): Promise<ProvaKonum | null> {
  try { return (await getMeta<ProvaKonum>(a)) ?? null; } catch { return null; }
}
export async function provaYaz(a: string, k: ProvaKonum): Promise<void> {
  try { await setMeta(a, k); } catch { /* depolama yoksa yalnız bu oturum */ }
}

/** Konuşma sayacı: bugüne ekler (depolama yoksa sessizce yalnız bu oturum) */
export async function konusmaKaydet(ek: Partial<KonusmaGunu>, simdi = new Date()): Promise<KonusmaKaydi> {
  try {
    const k = konusmaEkle((await getMeta<KonusmaKaydi>(KONUSMA_ANAHTAR)) ?? {}, gunAnahtari(simdi), ek);
    await setMeta(KONUSMA_ANAHTAR, k);
    return k;
  } catch { return {}; }
}
export async function konusmaKaydi(): Promise<KonusmaKaydi> {
  try { return (await getMeta<KonusmaKaydi>(KONUSMA_ANAHTAR)) ?? {}; } catch { return {}; }
}
