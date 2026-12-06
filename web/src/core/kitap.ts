/**
 * Kitap dersi saf mantığı (K-3): adım sonucu kaydı, bölüm ve ünite yüzdesi, kulvar süreleri, gün → adımlar, kaldığı adım.
 * Ekran, depo ve saat bilmez (zaman çağırandan gelir). Paket sözleşmesi: packages/shared/src/kitap.ts.
 */
import { kulvarPayi, kulvarSureleri, paketAdimlari, type KulvarAd, type kitap } from "@dw/shared";

type Paket = kitap.Paket;
type Adim = kitap.Adim;

/** Bir adımın sonucu: `oran` kapalı türde doğru payı (0..1); açık türde (yaz, konuş…) verilmez */
export interface AdimSonuc { tamam: boolean; oran?: number; puan?: number; sure_sn?: number }
export interface AdimKayit { tamam: boolean; oran?: number; puan?: number; deneme: number; sure_sn: number; ilk: number; son: number }
/** Ünite ilerlemesi (`meta` → `kitap:<seviye>:u<NN>`) */
export interface KitapIlerleme { surum: 1; adimlar: Record<string, AdimKayit>; son_adim?: string }
export const bosIlerleme = (): KitapIlerleme => ({ surum: 1, adimlar: {} });

/**
 * Sonucu kaydeder (yeni nesne döner). Bir kez tamamlanan adım tamam kalır; oran ve puan en iyisi tutulur, süre toplanır.
 */
export function adimKaydet(il: KitapIlerleme, id: string, s: AdimSonuc, simdi: number): KitapIlerleme {
  const e = il.adimlar[id];
  const enIyi = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.max(a, b));
  const oran = enIyi(e?.oran, s.oran === undefined ? undefined : Math.min(1, Math.max(0, s.oran)));
  const puan = enIyi(e?.puan, s.puan);
  const k: AdimKayit = {
    tamam: !!e?.tamam || s.tamam, deneme: (e?.deneme ?? 0) + 1, sure_sn: (e?.sure_sn ?? 0) + Math.max(0, s.sure_sn ?? 0),
    ilk: e?.ilk ?? simdi, son: simdi, ...(oran !== undefined ? { oran } : {}), ...(puan !== undefined ? { puan } : {})
  };
  return { ...il, adimlar: { ...il.adimlar, [id]: k }, son_adim: id };
}

const yuzdeHesap = (adimlar: readonly Adim[], il: KitapIlerleme) =>
  adimlar.length ? Math.round((100 * adimlar.filter((a) => il.adimlar[a.id]?.tamam).length) / adimlar.length) : 0;
/** Bölümde tamamlanan adımların yüzdesi (0..100, tam sayı); bölüm yoksa 0 */
export function bolumYuzde(p: Paket, il: KitapIlerleme, harf: string): number {
  const b = p.bolumler.find((x) => x.harf === harf);
  return b ? yuzdeHesap(b.adimlar, il) : 0;
}
/** Ünitede tamamlanan adımların yüzdesi (0..100) */
export const uniteYuzde = (p: Paket, il: KitapIlerleme): number => yuzdeHesap(paketAdimlari(p), il);

/** TEST bölümünün puanı ve geçme durumu (bölümde `test` yoksa null) */
export function testSonucu(p: Paket, il: KitapIlerleme): { puan: number; toplam: number; gecti: boolean } | null {
  const b = p.bolumler.find((x) => x.harf === "TEST" && x.test);
  if (!b?.test) return null;
  const puan = b.adimlar.reduce((t, a) => t + (il.adimlar[a.id]?.puan ?? 0), 0);
  return { puan, toplam: b.test.toplam, gecti: puan >= b.test.gecme_esigi };
}

const adimHaritasi = (p: Paket) => new Map(paketAdimlari(p).map((a) => [a.id, a]));
/** Günün adımları, günde yazılan sırayla (pakette olmayan kimlik atlanır) */
export function gunAdimlari(p: Paket, gun: number): Adim[] {
  const g = p.gunler.find((x) => x.gun === gun);
  if (!g) return [];
  const m = adimHaritasi(p);
  return g.adimlar.map((id) => m.get(id)).filter((a): a is Adim => !!a);
}
export interface GunOzet { gun: number; rol: string; adim: number; sure_sn: number; kulvar: Record<KulvarAd, number> }
/** Günlerin dağılımı: adım sayısı, toplam süre ve kulvar saniyeleri (gün sırasıyla) */
export function gunDagilimi(p: Paket): GunOzet[] {
  return [...p.gunler].sort((a, b) => a.gun - b.gun).map((g) => {
    const a = gunAdimlari(p, g.gun);
    return { gun: g.gun, rol: g.rol, adim: a.length, sure_sn: a.reduce((t, x) => t + x.sure_sn, 0), kulvar: kulvarSureleri(a) };
  });
}
/** Ünitenin ya da tek günün kulvar saniyeleri ve payları */
export function kulvarOzet(p: Paket, gun?: number): { sure: Record<KulvarAd, number>; pay: Record<KulvarAd, number> } {
  const a = gun === undefined ? paketAdimlari(p) : gunAdimlari(p, gun);
  return { sure: kulvarSureleri(a), pay: kulvarPayi(a) };
}

/** Kaldığı yer: gün sırasıyla ilk tamamlanmamış adım; hepsi bitmişse null */
export function kaldigiAdim(p: Paket, il: KitapIlerleme): { gun: number; adim: Adim; sira: number } | null {
  for (const g of [...p.gunler].sort((a, b) => a.gun - b.gun)) {
    const a = gunAdimlari(p, g.gun);
    const i = a.findIndex((x) => !il.adimlar[x.id]?.tamam);
    if (i >= 0) return { gun: g.gun, adim: a[i]!, sira: i };
  }
  return null;
}
/** Günün tamamlanma yüzdesi (0..100) */
export const gunYuzde = (p: Paket, il: KitapIlerleme, gun: number): number => yuzdeHesap(gunAdimlari(p, gun), il);
/** Bölüm harfi → adımın bölümü (ekranın başlığı için) */
export function adimBolumu(p: Paket, id: string): string | null {
  return p.bolumler.find((b) => b.adimlar.some((a) => a.id === id))?.harf ?? null;
}
