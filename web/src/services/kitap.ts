/**
 * Kitap dersi servisi (K-3): ünite paketini gizli raftan yükler, ünitenin dosyalarını indirir, durumunu ve ilerlemesini tutar.
 * Paket `<seviye>/uNN/paket.json` (şemayla doğrulanır; hatalı paket hiç saklanmaz). İlerleme `meta` → `kitap:<seviye>:u<NN>`.
 */
import { kitap } from "@dw/shared";
import { getMeta, setMeta } from "../data/db.ts";
import { adimKaydet, bosIlerleme, type AdimSonuc, type KitapIlerleme } from "../core/kitap.ts";
import { rafIndir, rafJson, rafSakli, type RafIndirSonuc } from "./raf.ts";

type Paket = kitap.Paket;
export type Seviye = Paket["seviye"];
const nn = (u: number) => String(u).padStart(2, "0");
export const paketYolu = (seviye: Seviye, unite: number) => `${seviye.toLowerCase()}/u${nn(unite)}/paket.json`;
export const ilerlemeAnahtari = (seviye: Seviye, unite: number) => `kitap:${seviye}:u${nn(unite)}`;

/** Ünite paketi; raf yoksa, dosya yoksa ya da paket hatalıysa null */
export async function kitapPaketi(seviye: Seviye, unite: number): Promise<Paket | null> {
  const p = await rafJson(paketYolu(seviye, unite), kitap.Paket);
  return p && p.seviye === seviye && p.unite === unite ? p : null;
}

/**
 * Ünitenin indirilecek dosyaları: adımların ses, video ve altyazısı; A2'de bölümlerin sayfa görüntüleri
 * (`a2/sayfa/kb|ub/NNN.webp`). A1 sayfa adları PDF sırasıdır ve pakette yoktur; A1'de yalnız medya.
 */
export function uniteDosyalari(p: Paket): string[] {
  const s = new Set<string>();
  for (const b of p.bolumler) {
    if (p.seviye === "A2") {
      for (const n of b.kb_sayfa) s.add(`a2/sayfa/kb/${String(n).padStart(3, "0")}.webp`);
      for (const n of b.ub_sayfa) s.add(`a2/sayfa/ub/${String(n).padStart(3, "0")}.webp`);
    }
    for (const a of b.adimlar) for (const y of [a.medya?.ses, a.medya?.video, a.medya?.altyazi]) if (y) s.add(y.replace(/^\/+/, ""));
  }
  return [...s];
}

export const uniteIndir = (p: Paket, ilerleme?: (oran: number) => void): Promise<RafIndirSonuc> => rafIndir(uniteDosyalari(p), ilerleme);

export type UniteDurumu = "yok" | "indirilmemis" | "kismi" | "hazir";
/** Paket yoksa "yok"; dosyaların hiçbiri cihazda değilse "indirilmemiş", bir kısmıysa "kısmi", hepsiyse "hazır" */
export async function uniteDurumu(p: Paket | null): Promise<UniteDurumu> {
  if (!p) return "yok";
  const d = uniteDosyalari(p);
  if (!d.length) return "hazir";
  const var_ = (await rafSakli(d)).size;
  return var_ === 0 ? "indirilmemis" : var_ < d.length ? "kismi" : "hazir";
}

/** Ünite ilerlemesi (yoksa ya da bozuksa boş) */
export async function kitapIlerleme(seviye: Seviye, unite: number): Promise<KitapIlerleme> {
  const v = await getMeta<KitapIlerleme>(ilerlemeAnahtari(seviye, unite));
  return v && v.surum === 1 && v.adimlar && typeof v.adimlar === "object" ? v : bosIlerleme();
}
/** Adım sonucunu kaydeder ve yeni ilerlemeyi döner */
export async function kitapAdimKaydet(seviye: Seviye, unite: number, id: string, s: AdimSonuc, simdi = Date.now()): Promise<KitapIlerleme> {
  const il = adimKaydet(await kitapIlerleme(seviye, unite), id, s, simdi);
  await setMeta(ilerlemeAnahtari(seviye, unite), il);
  return il;
}
