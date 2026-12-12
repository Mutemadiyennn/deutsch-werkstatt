/**
 * K-41a: dil dengesinin yan etkileri. Ayar cihazda (`localStorage`; yoksa bellekte) ve değişince açık adım hemen uyar
 * (dinleyici). Kalıp sayacı ve gün kaydı `meta`da, `kitap-oyna:` önekiyle: ilerleme yedeğine girer. Yazmalar sıradadır
 * (art arda iki adım birbirinin sayısını silmez).
 */
import { getMeta, setMeta } from "../data/db.ts";
import { ayarGecerli, gunKaydiEkle, gunKaydiOku, sayacArtir, sayacOku, yerelGun, type KalipSayac, type YonergeAyar, type YonergeGun } from "../core/yonergeDili.ts";

export const YONERGE_AYAR_ANAHTAR = "dw:yonerge-dili";
export const YONERGE_SAYAC_ANAHTAR = "kitap-oyna:yonerge:sayac";
export const yonergeGunAnahtari = (d = new Date()) => `kitap-oyna:yonerge:gun:${yerelGun(d)}`;

/* ---------- Ayar ---------- */
// uçtan uca sürümde var olan testler bugünkü (Türkçe) hâli görür; yeni test ayarı açıkça kurar (K-41a kabul md. 2)
const VARSAYILAN: YonergeAyar = import.meta.env?.MODE === "e2e" ? "turkce" : "kademeli";
let bellek: YonergeAyar | null = null;
const dinleyiciler = new Set<() => void>();
export function yonergeAyari(): YonergeAyar {
  try { const v = globalThis.localStorage?.getItem(YONERGE_AYAR_ANAHTAR); if (ayarGecerli(v)) return v; } catch { /* bellekte */ }
  return bellek ?? VARSAYILAN;
}
export function yonergeAyariYaz(a: YonergeAyar) {
  bellek = a;
  try { globalThis.localStorage?.setItem(YONERGE_AYAR_ANAHTAR, a); } catch { /* bellekte sürer */ }
  for (const f of [...dinleyiciler]) f();
}
export function yonergeAyariDinle(f: () => void): () => void { dinleyiciler.add(f); return () => { dinleyiciler.delete(f); }; }

/* ---------- Kalıp sayacı (bellekte de tutulur: hızlı geçişte iki okuma aynı eski sayıyı görmez) ---------- */
let sayac: Record<string, number> | null = null;
let kuyruk: Promise<unknown> = Promise.resolve();
async function sayacYukle(): Promise<Record<string, number>> {
  if (!sayac) sayac = sayacOku(await getMeta(YONERGE_SAYAC_ANAHTAR).catch(() => undefined));
  return sayac;
}
/** Görüş: önceki sayaç döner (çip kararı onunla verilir), sonra kalıplar birer artar ve yazılır */
export function kalipGorus(idler: readonly string[]): Promise<KalipSayac> {
  const is = kuyruk.then(async () => {
    const once = await sayacYukle();
    if (!idler.length) return once;
    sayac = sayacArtir(once, idler);
    await setMeta(YONERGE_SAYAC_ANAHTAR, sayac).catch(() => { /* cihaz yazamadıysa bu oturumda bellekte sürer */ });
    return once;
  });
  kuyruk = is.catch(() => {});
  return is;
}
/** Testler ve geri yükleme için: bellekteki sayacı unut */
export function yonergeBellekSifirla() { sayac = null; }

/* ---------- Gün kaydı ---------- */
export function yonergeOlay(olay: "gorulen" | "bakilan", adim: string, simdi = new Date()): Promise<void> {
  const is = kuyruk.then(async () => {
    const k = yonergeGunAnahtari(simdi);
    const g = gunKaydiEkle(gunKaydiOku(await getMeta(k).catch(() => undefined)), olay, adim);
    await setMeta(k, g).catch(() => {});
  });
  kuyruk = is.catch(() => {});
  return is.catch(() => {});
}
export const yonergeGunuOku = async (simdi = new Date()): Promise<YonergeGun> => gunKaydiOku(await getMeta(yonergeGunAnahtari(simdi)).catch(() => undefined));
