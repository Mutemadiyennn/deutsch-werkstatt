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
 * (`a2/sayfa/kb|ub/NNN.webp`); A1'de `a1/cilt1b/sayfa/pNNN.webp` (ders 1–7) ya da `a1/cilt2/sayfa/pNNN.webp` (ders 8–14; numara o cildin PDF sırası).
 */
export function uniteDosyalari(p: Paket): string[] {
  const s = new Set<string>();
  for (const b of p.bolumler) {
    for (const y of sayfaYollari(p, b.kb_sayfa, "kb")) s.add(y);
    for (const y of sayfaYollari(p, b.ub_sayfa, "ub")) s.add(y);
    for (const a of b.adimlar) for (const y of [a.medya?.ses, a.medya?.video, a.medya?.altyazi]) if (y) s.add(y.replace(/^\/+/, ""));
  }
  return [...s];
}

const uc = (n: number) => String(n).padStart(3, "0");
/** A1 ders 1–7 cilt 1, 8–14 cilt 2 */
export const a1Cilt = (ders: number): 1 | 2 => (ders <= 7 ? 1 : 2);
/** A1 cildin raftaki klasörü (K-4b): cilt 1'in görüntüleri yeniden işlendi, `a1/cilt1b/`; cilt 2 `a1/cilt2/` */
export const a1CiltKlasoru = (ders: number) => (a1Cilt(ders) === 1 ? "a1/cilt1b" : "a1/cilt2");
/** Bölümün sayfa görüntüsü yolları: A2 `a2/sayfa/<kb|ub>/NNN.webp`; A1 `a1/cilt1b|cilt2/sayfa/pNNN.webp` (iki kitap aynı ciltte, PDF sırası) */
export function sayfaYollari(p: Pick<Paket, "seviye" | "unite">, sayfalar: readonly number[], kitap_: "kb" | "ub"): string[] {
  return p.seviye === "A1" ? sayfalar.map((n) => `${a1CiltKlasoru(p.unite)}/sayfa/p${uc(n)}.webp`) : sayfalar.map((n) => `a2/sayfa/${kitap_}/${uc(n)}.webp`);
}
/**
 * Adımın kırpımının sayfa görüntüsü (sayfasız adımda null); seviye A1/A2 değilse (sahte ünite) null. Sayfası ve kutusu olan
 * ek adım (A1 foto-hikâyesinin kareleri) ders kitabının sayfasını kırpar.
 */
export function adimSayfaYolu(p: Pick<Paket, "unite"> & { seviye: string }, a: { kaynak: string; sayfa?: number }): string | null {
  if ((p.seviye !== "A1" && p.seviye !== "A2") || !a.sayfa) return null;
  return sayfaYollari({ seviye: p.seviye, unite: p.unite }, [a.sayfa], a.kaynak === "ub" ? "ub" : "kb")[0] ?? null;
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
/**
 * Adım sonucunu kaydeder ve yeni ilerlemeyi döner. K-5: kayıtlar sıraya girer (oku-değiştir-yaz); art arda biten iki adımın
 * kaydı birbirini ezmez (hızlı geçişte bir adımın "tamam"ı kayboluyor, gün yüzde 100'e varmıyordu).
 */
let kayitKuyrugu: Promise<unknown> = Promise.resolve();
export function kitapAdimKaydet(seviye: Seviye, unite: number, id: string, s: AdimSonuc, simdi = Date.now()): Promise<KitapIlerleme> {
  const is = kayitKuyrugu.catch(() => undefined).then(async () => {
    const il = adimKaydet(await kitapIlerleme(seviye, unite), id, s, simdi);
    await setMeta(ilerlemeAnahtari(seviye, unite), il);
    return il;
  });
  kayitKuyrugu = is;
  return is;
}
