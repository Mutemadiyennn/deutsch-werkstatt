/**
 * K-5 kitap yolunun yan etkileri: politika bayrağı, raftaki kitap dizini (önbellekli, çevrimdışı son kopya), ünitelerin
 * ilerleme yüzdeleri, ünite indirme yöneticisi (Yol ve ünite ekranı aynı durumu görür) ve ilerleme yedeği.
 */
import { yedekDosyaAdi } from "../core/acilis.ts";
import { KitapDizin, KITAP_DIZIN_YOLU, type KitapSeviye } from "@dw/shared";
import POLICY from "../policy.json" with { type: "json" };
import { db, getMeta, setMeta } from "../data/db.ts";
import { rafJson, rafOku } from "./raf.ts";
import { ilerlemeAnahtari, kitapIlerleme, kitapPaketi, uniteDosyalari, uniteDurumu, uniteIndir } from "./kitap.ts";
import { ilerlemeYuzde, uniteAnahtari, yedekAnahtariMi, yedekKur, type IndirmeDurumu, type Yedek } from "../core/kitapYol.ts";
import type { KitapIlerleme } from "../core/kitap.ts";
import type { Paket } from "../core/kitapTur.ts";
import { HATA_ONEK, hataAnahtari, hataAnahtariSv, hataKaydiKur, svNormal, type HataKaydi } from "../core/kitapHata.ts";
import { kimlikGocu } from "./kimlikGoc.ts";

/**
 * Bayrak `policy.kitap_yolu.acik` (varsayılan açık): açıkken Yol ve Bugün yalnız iki kitabı gösterir. Yalnız e2e paketinde
 * `sessionStorage["e2e-kitap-yolu"]` ("1" / "0") geçersiz kılar; e2e'de varsayılan KAPALI (var olan testler eski yolu sınar).
 */
export function kitapYoluAcik(): boolean {
  if (import.meta.env.MODE === "e2e") { try { return sessionStorage.getItem("e2e-kitap-yolu") === "1"; } catch { return false; } }
  return (POLICY as { kitap_yolu?: { acik?: boolean } }).kitap_yolu?.acik !== false;
}

/* ---------- Dizin ---------- */
const DIZIN_SON = "kitap:dizin:son";
export type DizinSonuc = { dizin: KitapDizin | null; kaynak: "ag" | "onbellek" | "yok"; raf: boolean };
let dizinBellek: { at: number; p: Promise<DizinSonuc> } | null = null;
const DIZIN_TAZE_MS = 60_000;
const cevrimdisi = () => typeof navigator !== "undefined" && navigator.onLine === false;

/** Raftaki dizin. Ağ yoksa (ya da raf cevap vermezse) cihazdaki son kopya; o da yoksa `dizin: null`. Bir dakika bellekte tutulur. */
export function kitapDizini(yenile = false): Promise<DizinSonuc> {
  if (!yenile && dizinBellek && Date.now() - dizinBellek.at < DIZIN_TAZE_MS) return dizinBellek.p;
  const p = (async (): Promise<DizinSonuc> => {
    const raf = !!(await rafOku());
    const son = async (): Promise<KitapDizin | null> => { const r = KitapDizin.safeParse(await getMeta<unknown>(DIZIN_SON).catch(() => undefined)); return r.success ? r.data : null; };
    if (!raf) { const d = await son(); return { dizin: d, kaynak: d ? "onbellek" : "yok", raf }; }
    if (!cevrimdisi()) {
      const d = await rafJson(KITAP_DIZIN_YOLU, KitapDizin).catch(() => null);
      if (d) { await setMeta(DIZIN_SON, d).catch(() => { /* kota */ }); return { dizin: d, kaynak: "ag", raf }; }
    }
    const d = await son();
    return { dizin: d, kaynak: d ? "onbellek" : "yok", raf };
  })();
  const kayit = { at: Date.now(), p };
  dizinBellek = kayit;
  // yalnız ağdan gelen dizin bellekte kalır: raf sonradan bağlanırsa ya da ağ gelirse bir sonraki çağrı yeniden sorar
  p.then((r) => { if (r.kaynak !== "ag" && dizinBellek === kayit) dizinBellek = null; }, () => { if (dizinBellek === kayit) dizinBellek = null; });
  return p;
}
/** yalnız testler */
export const dizinBellekSil = () => { dizinBellek = null; };

/** Paketli ünitelerin yüzdeleri (paket indirilmeden: ilerlemedeki tamam adım / dizindeki adım sayısı) */
export async function uniteYuzdeleri(dizin: KitapDizin | null): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  for (const u of dizin?.uniteler ?? []) {
    if (!u.paket) continue;
    const il = await getMeta<KitapIlerleme>(ilerlemeAnahtari(u.seviye, u.unite)).catch(() => undefined);
    m.set(uniteAnahtari(u.seviye, u.unite), ilerlemeYuzde(il && il.surum === 1 && il.adimlar ? il : undefined, u.adim));
  }
  return m;
}

/* ---------- İndirme ---------- */
const indirmeKaydi = (seviye: string, unite: number) => `kitap:indirme:${seviye}:u${String(unite).padStart(2, "0")}`;
export type IndirmeHali =
  | { durum: "iniyor"; oran: number; mb?: number }
  | { durum: "hazir" }
  | { durum: "kesildi"; eksik: number; toplam: number }
  | { durum: "kota"; eksik: number; toplam: number }
  | { durum: "raf-yok" };
const haller = new Map<string, IndirmeHali>();
const dinleyiciler = new Set<() => void>();
const bildir = () => { for (const f of dinleyiciler) f(); };
export function indirmeDinle(f: () => void): () => void { dinleyiciler.add(f); return () => { dinleyiciler.delete(f); }; }
export const indirmeHali = (seviye: string, unite: number): IndirmeHali | undefined => haller.get(uniteAnahtari(seviye, unite));
/** yalnız testler */
export const indirmeSifirla = () => { haller.clear(); };

/** Haritanın hafif dosya durumu: indirme kaydından (her dosyayı açmaz); süren indirme önce gelir */
export async function indirmeDurumlari(dizin: KitapDizin | null): Promise<Map<string, IndirmeDurumu>> {
  const m = new Map<string, IndirmeDurumu>();
  for (const u of dizin?.uniteler ?? []) {
    if (!u.paket) continue;
    const k = uniteAnahtari(u.seviye, u.unite);
    const h = haller.get(k);
    if (h?.durum === "iniyor") { m.set(k, "iniyor"); continue; }
    const kayit = await getMeta<{ durum: "hazir" | "kismi" }>(indirmeKaydi(u.seviye, u.unite)).catch(() => undefined);
    m.set(k, kayit?.durum === "hazir" ? "hazir" : kayit?.durum === "kismi" ? "kismi" : "indirilmemis");
  }
  return m;
}
/** Ünite ekranının kesin dosya durumu (cihazdaki dosyalara bakar) ve kaydı günceller */
export async function uniteDosyaDurumu(p: Paket): Promise<IndirmeDurumu> {
  const k = uniteAnahtari(p.seviye, p.unite);
  if (haller.get(k)?.durum === "iniyor") return "iniyor";
  const d = await uniteDurumu(p);
  if (d === "hazir" || d === "kismi") await setMeta(indirmeKaydi(p.seviye, p.unite), { durum: d }).catch(() => { /* kota */ });
  return d;
}

/** Yalnız e2e tabakası: `sessionStorage["e2e-kitap-kota"] = "1"` → son iki dosya "yer yok" sayılır (üretimde dal düşer) */
function e2eKota<T extends { tamam: string[]; hata: string[]; kota?: boolean }>(r: T): T {
  if (import.meta.env.MODE !== "e2e") return r;
  try { if (sessionStorage.getItem("e2e-kitap-kota") !== "1") return r; } catch { return r; }
  const hata = [...r.hata, ...r.tamam.slice(-2)];
  return { ...r, tamam: r.tamam.slice(0, -2), hata, kota: true };
}
/**
 * Üniteyi çevrimdışı için indirir. Aynı ünite için ikinci çağrı sürene katılır. Kesilirse inen dosyalar cihazda kalır;
 * yeniden çağrılınca yalnız eksikler iner (kaldığı dosyadan). Yer yoksa (kota) ilerleme ve inen dosyalar korunur.
 */
const surenler = new Map<string, Promise<IndirmeHali>>();
export function uniteyiIndir(seviye: KitapSeviye, unite: number, mb?: number): Promise<IndirmeHali> {
  const k = uniteAnahtari(seviye, unite);
  const eski = surenler.get(k);
  if (eski) return eski;
  const is = (async (): Promise<IndirmeHali> => {
    if (!(await rafOku())) return { durum: "raf-yok" };
    haller.set(k, { durum: "iniyor", oran: 0, ...(mb !== undefined ? { mb } : {}) }); bildir();
    const p = await kitapPaketi(seviye, unite).catch(() => null);
    if (!p) return { durum: "kesildi", eksik: 1, toplam: 1 };
    const toplam = uniteDosyalari(p).length;
    let son = 0;
    const r = e2eKota(await uniteIndir(p, (oran) => { if (oran - son >= 0.01 || oran >= 1) { son = oran; haller.set(k, { durum: "iniyor", oran, ...(mb !== undefined ? { mb } : {}) }); bildir(); } }));
    if (!r.hata.length) { await setMeta(indirmeKaydi(seviye, unite), { durum: "hazir" }).catch(() => { /* kota */ }); return { durum: "hazir" }; }
    if (r.tamam.length) await setMeta(indirmeKaydi(seviye, unite), { durum: "kismi" }).catch(() => { /* kota */ });
    return r.kota ? { durum: "kota", eksik: r.hata.length, toplam } : { durum: "kesildi", eksik: r.hata.length, toplam };
  })().then((h) => { haller.set(k, h); surenler.delete(k); bildir(); return h; },
    () => { const h: IndirmeHali = { durum: "kesildi", eksik: 1, toplam: 1 }; haller.set(k, h); surenler.delete(k); bildir(); return h; });
  surenler.set(k, is);
  return is;
}

/* ---------- İlerleme yedeği (md. 7) ---------- */
const YEDEK_SON = "kitap:yedek:son";
export const sonYedek = async (): Promise<string | undefined> => (await getMeta<string>(YEDEK_SON).catch(() => undefined)) ?? undefined;
async function yedekGirdileri(): Promise<{ key: string; value: unknown }[]> {
  return (await db.meta.toArray()).filter((g) => yedekAnahtariMi(g.key));
}
/** Yedekteki ilerleme var mı (hatırlatma yalnız ilerleme varken) */
export async function ilerlemeVarMi(): Promise<boolean> {
  return (await db.meta.where("key").startsWith("kitap:A").count()) > 0;
}
/** Dışa aktarım: tek JSON dosyası (kişisel ad yok); son yedeğin tarihi yazılır */
export async function yedekDisaAktar(simdi = new Date()): Promise<{ yedek: Yedek; metin: string; dosyaAdi: string }> {
  const tarih = simdi.toISOString();
  const yedek = yedekKur(await yedekGirdileri(), tarih);
  await setMeta(YEDEK_SON, tarih);
  return { yedek, metin: JSON.stringify(yedek), dosyaAdi: yedekDosyaAdi("ilerleme", tarih) };
}
/**
 * Geri yükleme (önce onay ekranda alınır): yedeğe giren anahtarların hepsi silinir, yedektekiler yazılır; tek işlem
 * (yarıda kalırsa hiçbir şey değişmez).
 */
export async function yedekGeriYukle(y: Yedek): Promise<number> {
  await db.transaction("rw", db.meta, async () => {
    const silinecek = (await db.meta.toCollection().primaryKeys()).filter((k) => yedekAnahtariMi(String(k)));
    await db.meta.bulkDelete(silinecek);
    await db.meta.bulkPut(Object.entries(y.anahtarlar).map(([key, value]) => ({ key, value })));
  });
  dizinBellek = null;
  return Object.keys(y.anahtarlar).length;
}
/** Kayıtlı ünite ilerlemesi (ekranlar için ince sarmalayıcı) */
export const uniteIlerlemesi = (seviye: KitapSeviye, unite: number) => kitapIlerleme(seviye, unite);

/* ---------- "Bu adımda hata var" (K-13 md. 5): yalnız cihazda, yedeğe girer ---------- */
export async function hataBildir(adim: string, not?: string | null, simdi = new Date()): Promise<HataKaydi> {
  const k = hataKaydiKur(adim, not, simdi);
  await setMeta(hataAnahtari(adim), k);
  return k;
}
export const hataIsaretliMi = async (adim: string): Promise<boolean> => !!(await getMeta<HataKaydi>(hataAnahtari(adim)).catch(() => undefined));
/** işaretlenen adım sayısı (Ben ekranı); önce seviyesiz eski kayıtlar taşınır (K-43) */
export const hataSayisiOku = async (): Promise<number> => { await kimlikGocu(); return db.meta.where("key").startsWith(HATA_ONEK).count().catch(() => 0); };
/**
 * K-43: seviyeli işaret (`kitap-hata:<A1|A2>:<adım>`): A1 ve A2'deki aynı kimlikli adımlar birbirini işaretlemez. Seviye A1/A2 değilse
 * (sahte ünite) eski anahtar. A1'de yeniden işaretlenen adımın karar bekleyen eski kaydı silinir (tek kayıt; sayaç iki saymaz).
 */
export async function adimHataBildir(seviye: string | null | undefined, adim: string, not?: string | null, simdi = new Date()): Promise<HataKaydi> {
  const sv = svNormal(seviye);
  if (!sv) return hataBildir(adim, not, simdi);
  await kimlikGocu();
  const k: HataKaydi = { ...hataKaydiKur(adim, not, simdi), seviye: sv };
  await db.transaction("rw", db.meta, async () => {
    await db.meta.put({ key: hataAnahtariSv(sv, adim), value: k });
    if (sv === "A1") await db.meta.delete(hataAnahtari(adim));
  });
  return k;
}
/** K-43: adım bu seviyede işaretli mi; karar bekleyen eski kayıt A1'de okunur (öğrenci A1'den başladı) */
export async function adimHataIsaretli(seviye: string | null | undefined, adim: string): Promise<boolean> {
  const sv = svNormal(seviye);
  if (!sv) return hataIsaretliMi(adim);
  await kimlikGocu();
  if (await getMeta<HataKaydi>(hataAnahtariSv(sv, adim)).catch(() => undefined)) return true;
  return sv === "A1" && (await hataIsaretliMi(adim));
}
