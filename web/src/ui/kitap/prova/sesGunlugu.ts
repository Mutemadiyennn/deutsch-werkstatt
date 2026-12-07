/**
 * K-19b ses günlüğü (özgüven): ünite sonu kayıtları yalnız cihazda, ayrı bir IndexedDB veritabanında (`dw-sesim`) durur; ilerleme
 * yedeğine girmez (yedek ana veritabanını okur), "kayıtlarımı indir" ayrıdır. Hedef başına ilk ve son kayıt korunur; toplam 150 MB'ı
 * aşınca en eski ara kayıtlar silinir, ara kayıt silmek yetmezse yeni kayıt atlanır (prova sürer). Budama kararı `core/rolProva.ts`.
 * Depolama yoksa (gizli pencere, izin) her çağrı sessizce boş döner: ekran kayıtsız da çalışır. Ses veritabanında Blob değil
 * ArrayBuffer olarak durur: WebKit'in geçici (özel) oturumları IndexedDB'ye Blob yazamaz, ArrayBuffer her yerde yazılır.
 */
import { sesBudama, SES_SINIR, type SesKaydiOzet } from "../../../core/rolProva.ts";

export interface SesKaydi extends SesKaydiOzet {
  /** "A1:u01:h0" (seviye, ünite, hedef sırası) */ hedef: string;
  seviye: string; unite: number; hedefNo: number; hedef_tr: string;
  /** konuşmanın süresi (ms; kaydın kendisinden ölçülür) */ sure: number;
  tip: string; blob: Blob;
}
export const sesHedefi = (seviye: string, unite: number, hedefNo: number) => `${seviye}:u${String(unite).padStart(2, "0")}:h${hedefNo}`;

const DB_AD = "dw-sesim";
const DEPO = "kayit";
let acik: Promise<IDBDatabase> | null = null;
function ac(): Promise<IDBDatabase> {
  if (acik) return acik;
  acik = new Promise<IDBDatabase>((ok, red) => {
    if (typeof indexedDB === "undefined") { red(new Error("indexedDB yok")); return; }
    const r = indexedDB.open(DB_AD, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(DEPO)) r.result.createObjectStore(DEPO, { keyPath: "id" }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => red(r.error ?? new Error("açılmadı"));
  });
  acik.catch(() => { acik = null; });
  return acik;
}
function istek<T>(f: (s: IDBObjectStore) => IDBRequest<T>, kip: IDBTransactionMode = "readonly"): Promise<T> {
  return ac().then((db) => new Promise<T>((ok, red) => {
    const t = db.transaction(DEPO, kip);
    const r = f(t.objectStore(DEPO));
    t.oncomplete = () => ok(r.result);
    t.onerror = () => red(t.error ?? r.error ?? new Error("işlem"));
    t.onabort = () => red(t.error ?? new Error("iptal"));
  }));
}

type Saklanan = Omit<SesKaydi, "blob"> & { veri: ArrayBuffer };
const blobOku = (b: Blob): Promise<ArrayBuffer> =>
  typeof b.arrayBuffer === "function" ? b.arrayBuffer() : new Promise((ok, red) => { const r = new FileReader(); r.onload = () => ok(r.result as ArrayBuffer); r.onerror = () => red(r.error); r.readAsArrayBuffer(b); });
/** Bütün kayıtlar (eskiden yeniye). Depolama yoksa boş. */
export async function sesKayitlari(): Promise<SesKaydi[]> {
  try {
    const l = (await istek((s) => s.getAll())) as Saklanan[];
    return l.map(({ veri, ...k }) => ({ ...k, blob: new Blob([veri], { type: k.tip }) })).sort((a, b) => a.at - b.at);
  } catch { return []; }
}
/** Bir hedefin ilk ve son kaydı ("ilk gün" ve "bugün"); tek kayıt varsa ikisi aynıdır */
export async function hedefKayitlari(hedef: string): Promise<{ ilk: SesKaydi | null; son: SesKaydi | null }> {
  const l = (await sesKayitlari()).filter((k) => k.hedef === hedef);
  return { ilk: l[0] ?? null, son: l[l.length - 1] ?? null };
}

/**
 * Yeni kaydı saklar: önce budama (sınır), sığmazsa atlanır. Dönen: "kaydedildi" | "sigmadi" | "depo-yok".
 * `sinir` yalnız test için.
 */
export async function sesKaydet(k: SesKaydi, sinir = SES_SINIR): Promise<"kaydedildi" | "sigmadi" | "depo-yok"> {
  try {
    const var_ = await sesKayitlari();
    const { sil, sigmaz } = sesBudama(var_.map(({ id, hedef, at, boyut }) => ({ id, hedef, at, boyut })), { id: k.id, hedef: k.hedef, at: k.at, boyut: k.boyut }, sinir);
    if (sigmaz) return "sigmadi";
    const { blob, ...ust } = k;
    const kayit: Saklanan = { ...ust, veri: await blobOku(blob) };
    for (const id of sil) await istek((s) => s.delete(id), "readwrite");
    await istek((s) => s.put(kayit), "readwrite");
    return "kaydedildi";
  } catch (e) {
    // depolama doldu (QuotaExceededError): kayıt atlanır, prova sürer
    return (e as { name?: string })?.name === "QuotaExceededError" ? "sigmadi" : "depo-yok";
  }
}

/** Kaydın dosya adı: "sesim-A1-u01-hedef1-2026-12-07.webm" (yalnız harf, rakam, tire, nokta) */
export function sesDosyaAdi(k: Pick<SesKaydi, "seviye" | "unite" | "hedefNo" | "at" | "tip">): string {
  const d = new Date(k.at);
  const g = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const uzanti = /mp4|aac|m4a/.test(k.tip) ? "m4a" : /ogg/.test(k.tip) ? "ogg" : /wav/.test(k.tip) ? "wav" : "webm";
  return `sesim-${k.seviye}-u${String(k.unite).padStart(2, "0")}-hedef${k.hedefNo + 1}-${g}.${uzanti}`;
}
/** "Kayıtlarımı indir": her kayıt ayrı dosya olarak indirilir (iPhone'da paylaşım sayfası açılır). İndirilen sayı döner. */
export async function kayitlariIndir(): Promise<number> {
  const l = await sesKayitlari();
  for (const k of l) {
    const url = URL.createObjectURL(k.blob);
    const a = document.createElement("a");
    a.href = url; a.download = sesDosyaAdi(k); a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    await new Promise((r) => setTimeout(r, 250));
  }
  return l.length;
}
