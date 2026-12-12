/**
 * K-14b Köy (kitap yolu) yan etkileri: raftaki `kitap/koy.json` (önbellekli: çevrimdışı da açılır), bitmiş üniteler, konuşma
 * sonucunun yıldıza ve kelime merdiveninin 6. basamağına yazılması.
 */
import { getMeta, setMeta } from "../data/db.ts";
import { rafJson } from "./raf.ts";
import { kitapDizini, uniteYuzdeleri } from "./kitapYol.ts";
import { MERDIVEN_ANAHTAR, merdivenId, kalipYerel } from "../core/merdiven.ts";
import { uniteAnahtari as uniteAnahtariYol } from "../core/kitapYol.ts";
import { KOY_YILDIZ_ANAHTAR, KOY_YOLU, KoyDosya, kalipKimlikleri, merdivene6, uniteAnahtari, yildizHesapla, yildizYaz, yildizlarMi, type KoyKonusma, type Yildizlar } from "../core/koyKitap.ts";
import { merdivenOku, svAdi, tekrarDosyasiVarsa } from "./tekrar.ts";

/** Köy verisi; raf bağlı değilse ya da dosya yoksa/bozuksa `null` (Köy yalnız kısayolla çalışır) */
export const koyOku = (): Promise<KoyDosya | null> => rafJson(KOY_YOLU, KoyDosya).catch(() => null);

/** Bitmiş ünitelerin anahtarları (Yol'daki "bitti" ile aynı ölçü: adımların tamamı) */
export async function bitenUniteler(): Promise<Set<string>> {
  const dz = await kitapDizini().catch(() => null);
  const y = await uniteYuzdeleri(dz?.dizin ?? null).catch(() => new Map<string, number>());
  const out = new Set<string>();
  for (const u of dz?.dizin?.uniteler ?? []) {
    if ((y.get(uniteAnahtariYol(u.seviye, u.unite)) ?? 0) >= 100) out.add(uniteAnahtari(u.seviye, u.unite));
  }
  return out;
}

export async function yildizOku(): Promise<Yildizlar> {
  const v = await getMeta<unknown>(KOY_YILDIZ_ANAHTAR).catch(() => undefined);
  return yildizlarMi(v) ? v : {};
}

/** Konuşma bitti: önce yıldız, sonra kullanılan kalıplar merdivenin 6. basamağına; dönen yıldız ekrana */
export async function konusmaBitti(k: KoyKonusma, kullanilan: readonly string[], simdi = new Date()): Promise<{ yildiz: number; basamak6: number }> {
  const yildiz = yildizHesapla(k.hedef_kalip_de.length, kullanilan.length);
  await setMeta(KOY_YILDIZ_ANAHTAR, yildizYaz(await yildizOku(), k.id, yildiz, simdi));
  let basamak6 = 0;
  const sv = svAdi(k.seviye);
  if (sv && kullanilan.length) {
    const dosya = await tekrarDosyasiVarsa(sv, k.unite).catch(() => null);
    if (dosya) {
      const idler = kalipKimlikleri(kullanilan, dosya.kalip).map((i) => merdivenId(sv, k.unite, kalipYerel(i)));
      const m = await merdivenOku();
      const yeni = merdivene6(m, idler, simdi);
      basamak6 = idler.filter((id) => m[id]).length;
      if (basamak6) await setMeta(MERDIVEN_ANAHTAR, yeni);
    }
  }
  return { yildiz, basamak6 };
}
