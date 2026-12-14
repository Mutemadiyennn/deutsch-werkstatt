/**
 * PM-061 / D-112 (#58 B12) kapalı medya rafı — uygulama tarafı. Rafın adresi ve anahtarı YALNIZCA bu cihazda (`meta` →
 * `raf`); depoya, teste, yedek dosyasına (exportAll `meta` tablosunu almaz) ve hiçbir sunucuya gitmez. Kapalı dosyalar
 * anahtarla çekilir ve cihazda IndexedDB'de (`meta` → `raf:depo:<adres>`) tutulur; servis işçisi bu isteklere dokunmaz.
 * Önbellek eskiden Cache Storage'daydı (`dw2-kapali`); WebKit'te sayfa yeniden yüklenince kayıt ve dosya gelmiyordu (KAPI-İŞ
 * 7123119259), IndexedDB yeniden yüklemede de kalır. Eski Cache Storage yalnız temizlikte silinir. Raf yoksa ya da
 * ulaşılamazsa çağıran açık yedeği gösterir (hiçbir ekran boş kalmaz).
 */
import { delMeta, delMetaPrefix, getMeta, setMeta } from "../data/db.ts";
import { db } from "../data/db.ts";
import type { z } from "zod";

export interface RafAyar { adres: string; anahtar: string }
export type RafDurum = "parola-kisa" | "dosya-yok" | "bagli" | "anahtar-yanlis" | "ulasilamiyor" | "ayar-yok" | "adres-gecersiz" | "eksik" | "anahtar-tanimsiz" | "koruma-yok";
export const RAF_DURUM_TR: Record<RafDurum, string> = {
  bagli: "Bağlandı: raf çalışıyor.",
  "parola-kisa": "Parola en az 32 karakter olmalı (rafa girilenle aynı). Kaydedilmedi; istek gönderilmedi.",
  "dosya-yok": "Parola doğru, raf boş: sınama dosyası henüz yüklenmemiş.",
  "anahtar-yanlis": "Parola yanlış (ya da adres başka bir rafı gösteriyor).",
  "anahtar-tanimsiz": "Raf hazır değil: rafın parolası Pages ayarlarında tanımlı değil ya da tanımlandıktan sonra yeniden dağıtılmadı.",
  "koruma-yok": "Raf hazır değil: rafın koruması dağıtılmamış. Pages'te son dağıtımın en yeni sürümü içerdiğini kontrol et.",
  ulasilamiyor: "Ulaşılamıyor: internet yok ya da adres yanlış.",
  "ayar-yok": "Adres ve parola girilmedi; açık kaynaklı medya gösteriliyor.",
  "eksik": "Adres ve parolanın ikisi de gerekli. Bir şey değiştirilmedi.",
  "adres-gecersiz": "Adres https:// ile başlamalı ve rafın kendi adresi olmalı. Kaydedilmedi."
};
/** eski Cache Storage adı: yalnız temizlikte silinir */
const ONBELLEK = "dw2-kapali";
/** cihazdaki kapalı önbellek: `meta` → `raf:depo:<adres>/<yol>`; dosya `{ tur, veri: ArrayBuffer }`, kayıt `{ ham }`.
 *  `exportAll` `meta` tablosunu almaz (yedeğe ve sunucuya gitmez). Blob yerine ArrayBuffer: her tarayıcıda klonlanır. */
const DEPO = "raf:depo:";
interface DepoDosya { tur: string; veri: ArrayBuffer; at: number }
interface DepoKayit { ham: unknown; at: number }
async function depoOku<T>(url: string): Promise<T | undefined> { try { return await getMeta<T>(DEPO + url); } catch { return undefined; } }
/** yazılamazsa (kota) gösterim sürer: yalnız çevrimdışı yedek eksik kalır */
async function depoYaz(url: string, v: DepoDosya | DepoKayit) { try { await setMeta(DEPO + url, v); } catch { /* kota dolu */ } }
/** Rafta her zaman bulunan küçük sınama dosyası (doldurma hattı yazar) */
export const SAGLIK = "saglik.txt";

/** Anahtar başka bir yere gitmesin (inceleme #98 P1-1): yalnızca https, uygulamanın kendi kökeni değil, sorgu/parça yok.
 *  Şemasız adres `fetch` için göreli yoldur ve anahtar uygulama sunucusuna giderdi. Geçerliyse temiz kök adres, değilse null. */
export function rafAdres(adres: string, kendi = typeof location !== "undefined" ? location.origin : ""): string | null {
  let u: URL;
  try { u = new URL(adres.trim()); } catch { return null; }
  if (u.protocol !== "https:" || !u.hostname || u.username || u.password || u.search || u.hash) return null;
  if (kendi && u.origin === kendi) return null;
  return (u.origin + u.pathname).replace(/\/+$/, "");
}

export const rafOku = async (): Promise<RafAyar | null> => {
  const r = await getMeta<RafAyar>("raf");
  const adres = r?.anahtar ? rafAdres(r.adres ?? "") : null;
  return adres && r ? { adres, anahtar: r.anahtar } : null;
};
/** Kaydeder; adres geçersizse hiçbir şey yazmaz ve false döner. Boş ayar = sil (önbellek ve yerel adresler de). */
export async function rafYaz(a: RafAyar | null): Promise<boolean> {
  if (!a || !a.adres.trim() || !a.anahtar.trim()) { await delMeta("raf"); await rafTemizle(); return true; }
  const adres = rafAdres(a.adres);
  if (!adres) return false;
  const eski = await rafOku();
  if (eski && (eski.adres !== adres || eski.anahtar !== a.anahtar.trim())) await rafTemizle();
  await setMeta("raf", { adres, anahtar: a.anahtar.trim() });
  kayitSoz = null;
  return true;
}
/** rafın kabul ettiği en kısa parola (worker/src/raf.ts ANAHTAR_EN_AZ ile aynı) */
export const PAROLA_EN_AZ = 32;
const istek = (a: RafAyar, yol: string, zaman = 10_000) => {
  const adres = rafAdres(a.adres);
  if (!adres) return Promise.reject(new Error("raf adresi geçersiz"));
  return fetch(`${adres}/${yol.replace(/^\/+/, "")}`, { headers: { Authorization: `Bearer ${a.anahtar}` }, cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.timeout?.(zaman) })
    .then((r) => { damgaIsaret(r); return r; });
};
/** K-69: koruma damgayı veriyor mu. Yeni koruma doğrulanmış her cevaba `X-Raf-Damga: 1` koyar; işaret görülmeden `surum.txt`
 *  istenmez (eski korumada ya da damgasız rafta istek 404 olur ve tarayıcı bunu konsola hata diye yazar). Raf silinince sıfırlanır. */
const DAMGA_VAR = "raf:damga-var";
let damgaVar = false;
function damgaIsaret(r: Response) {
  if (damgaVar || r.headers?.get("X-Raf-Damga") !== "1") return;
  damgaVar = true;
  void setMeta(DAMGA_VAR, true).catch(() => { /* kota dolu: bu oturumda yine bilinir */ });
}

/** Bu oturumda verilen yerel (blob:) adresler: aynı dosya ikinci kez istenince yenisi yaratılmaz; Sil hepsini bırakır */
const yerel = new Map<string, string>();
/** Sil ya da ayar değişince: kapalı önbellek ve yerel adresler gider (inceleme #98 P2) */
export async function rafTemizle() {
  for (const u of yerel.values()) URL.revokeObjectURL(u);
  yerel.clear(); kayitSoz = null;
  try { await delMetaPrefix(DEPO); } catch { /* veri tabanı yoksa geç */ }
  damgaVar = false;
  try { await delMeta(RAF_DAMGA_META); await delMeta(DAMGA_VAR); } catch { /* K-69: başka rafın damgası ve işareti kalmasın */ }
  try { if (typeof caches !== "undefined") await caches.delete(ONBELLEK); } catch { /* önbellek yoksa geç */ }
}

/** "Rafı sına" (PM 14:40 madde 1b): anahtarla tek dosya ister; sonucu öğrenci kendi görür */
export async function rafSina(a?: RafAyar | null): Promise<RafDurum> {
  const ayar = a ?? (await rafOku());
  if (!ayar) return "ayar-yok";
  if (!rafAdres(ayar.adres)) return "adres-gecersiz";
  try {
    let r = await istek(ayar, SAGLIK);
    let isaret = r.headers.get("X-Raf");
    if (r.ok) return isaret === "1" ? "bagli" : "koruma-yok";
    if (r.status === 503 && isaret === "anahtar-yok") return "anahtar-tanimsiz";
    if (r.status === 404 && isaret === "1") return "dosya-yok";
    if (r.status === 404) {
      // korumanın yanlış parolaya cevabı bilerek gecikmeli (1,2 sn). Süre ikinci (bağlantısı ısınmış) istekte ölçülür:
      // ilk istekte DNS/TLS/ön uçuş soğuk hücresel ağda hızlı 404'ü de geciktirebilir (inceleme #118 P1-2)
      const t0 = Date.now();
      r = await istek(ayar, SAGLIK); isaret = r.headers.get("X-Raf");
      if (r.status === 404 && isaret === "1") return "dosya-yok";
      return Date.now() - t0 >= 900 ? "anahtar-yanlis" : "koruma-yok";
    }
    return r.status === 401 || r.status === 403 ? "anahtar-yanlis" : "ulasilamiyor";
  } catch { return "ulasilamiyor"; }
}

/** K-69: rafın yayın damgası (`surum.txt`: "<kısa kimlik> <UTC saat>"; kitap, kişi yok). Son okunan `meta` → `raf:damga`;
 *  hata kaydı ve yedek dosyası bunu taşır. Koruma bu dosyayı anahtarsız verir; uygulama yalnız korumanın işaretini
 *  (`X-Raf-Damga`) gördükten sonra ister. */
export const RAF_DAMGA = "surum.txt";
export const RAF_DAMGA_META = "raf:damga";
/** "abc1234 2026-12-12T16:40:00Z" → "abc1234 · 12.12 16:40 UTC"; biçim tutmazsa null */
export function rafDamgaCoz(metin: unknown): string | null {
  if (typeof metin !== "string") return null;
  const m = /^([0-9a-f]{7,12})\s+(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?Z\s*$/.exec(metin.trim());
  return m ? `${m[1]} · ${m[4]}.${m[3]} ${m[5]}:${m[6]} UTC` : null;
}
/** Son bilinen damga (okunamazsa null; hata atmaz) */
export async function rafDamgaSon(): Promise<string | null> {
  try { return (await getMeta<string>(RAF_DAMGA_META)) ?? null; } catch { return null; }
}
/** Rafın şu anki damgasını okur ve saklar; raf yoksa null, ulaşılamazsa ya da koruma damga vermiyorsa son bilinen damga
 *  (5 sn; hata atmaz) */
export async function rafDamgaOku(): Promise<string | null> {
  const ayar = await rafOku().catch(() => null);
  if (!ayar) return null;
  if (!damgaVar) { try { damgaVar = (await getMeta<boolean>(DAMGA_VAR)) === true; } catch { /* veri tabanı yok */ } }
  if (!damgaVar) return rafDamgaSon();
  try {
    const r = await istek(ayar, RAF_DAMGA, 5_000);
    const d = r.ok ? rafDamgaCoz(await r.text()) : null;
    if (d) { try { await setMeta(RAF_DAMGA_META, d); } catch { /* kota dolu */ } return d; }
  } catch { /* ağ yok: son bilinen */ }
  return rafDamgaSon();
}

/** Kapalı dosyanın yerel adresi (blob:) ya da null (raf yok/ulaşılamaz → çağıran açık yedeği gösterir) */
export async function rafDosya(yol: string): Promise<string | null> {
  const ayar = await rafOku();
  if (!ayar) return null;
  const anahtarUrl = `${ayar.adres}/${yol.replace(/^\/+/, "")}`;
  const hazir = yerel.get(anahtarUrl);
  if (hazir) return hazir;
  try {
    const d = await dosyaVerisi(ayar, yol, anahtarUrl);
    if (!d) return null;
    const u = URL.createObjectURL(new Blob([d.veri], d.tur ? { type: d.tur } : {}));
    yerel.set(anahtarUrl, u);
    return u;
  } catch { return null; }
}
/** Kapalı dosyanın saklı kopyası; yoksa raftan çekilip saklanır (`rafDosya` ve `rafVeri` aynı yolu kullanır) */
async function dosyaVerisi(ayar: RafAyar, yol: string, anahtarUrl: string): Promise<DepoDosya | null> {
  let d = await depoOku<DepoDosya>(anahtarUrl);
  if (!d?.veri || typeof d.veri.byteLength !== "number") {
    const y = await istek(ayar, yol, 15_000);
    if (!y.ok) return null;
    d = { tur: y.headers.get("content-type") ?? "", veri: await y.arrayBuffer(), at: Date.now() };
    await depoYaz(anahtarUrl, d);
  }
  return d;
}
/**
 * K-27c: kapalı dosyanın ham baytları (ses çözmek için) ya da null. `blob:` adresi `fetch` ile okunamaz (içerik güvenlik
 * kuralı bağlantıya izin vermez); baytlar saklı kopyadan verilir. Dönen tampon kopyadır: çözücü onu tüketebilir.
 */
export async function rafVeri(yol: string): Promise<ArrayBuffer | null> {
  const ayar = await rafOku();
  if (!ayar) return null;
  try {
    const d = await dosyaVerisi(ayar, yol, `${ayar.adres}/${yol.replace(/^\/+/, "")}`);
    return d ? d.veri.slice(0) : null;
  } catch { return null; }
}

/** Rafın kelime fotoğrafı kaydı (`kayit.json` → `kart["lx:X#kart"]`): dosya yolu ve atıf. Açık kayıtla aynı alanlar. */
export interface RafKart { dosya: string; yazar?: string | null; lisans: string; lisans_url?: string | null; sayfa?: string | null }
export const RAF_KAYIT = "kayit.json";
/** Rafta güvenli dosya yolu: göreli, `..` yok; yalnız ad verilmişse `foto/` altında (doldurma hattı `foto/<sha16>.jpg`) */
export function rafYol(dosya: unknown): string | null {
  if (typeof dosya !== "string") return null;
  const y = dosya.trim().replace(/^\/+/, "");
  if (!y || !/^[\w./-]+$/.test(y) || y.split("/").some((p) => p === ".." || p === ".")) return null;
  return y.includes("/") ? y : `foto/${y}`;
}
const metin = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim().slice(0, 200) : null);
type Atif = Omit<RafKart, "dosya">;
/** Doldurma hattının `sorgular[*].adaylar[]` kayıtları (dosya → yazar, lisans, sayfa): kart kaydında atıf yoksa buradan */
function adayAtiflari(ham: unknown): Map<string, Atif> {
  const m = new Map<string, Atif>();
  const sorgular = (ham as { sorgular?: unknown } | null)?.sorgular;
  if (!sorgular || typeof sorgular !== "object") return m;
  for (const v of Object.values(sorgular as Record<string, unknown>)) {
    const adaylar = (v as { adaylar?: unknown } | null)?.adaylar;
    if (!Array.isArray(adaylar)) continue;
    for (const a of adaylar as Record<string, unknown>[]) {
      const d = a && rafYol(a.dosya), lisans = a && metin(a.lisans);
      if (d && lisans && !m.has(d)) m.set(d, { lisans, yazar: metin(a.yazar), lisans_url: metin(a.lisans_url), sayfa: metin(a.sayfa) });
    }
  }
  return m;
}
/**
 * `kayit.json`'un `kart` bölümünü süzer. Atıf (yazar, lisans, sayfa) kart kaydında yoksa aynı dosyanın `sorgular` adayından
 * alınır (inceleme #204 P1-1). Geçersiz yol ya da hiçbir yerde lisansı olmayan kayıt atlanır (atıf kuralı: lisans ekranda).
 */
export function rafKartSuz(ham: unknown): Record<string, RafKart> {
  const kart = (ham as { kart?: unknown } | null)?.kart;
  const out: Record<string, RafKart> = {};
  if (!kart || typeof kart !== "object") return out;
  let aday: Map<string, Atif> | null = null;
  for (const [k, v] of Object.entries(kart as Record<string, unknown>)) {
    if (!/^lx:[^#\s]+#(kart|ornek\d+)$/.test(k) || !v || typeof v !== "object") continue;
    const x = v as Record<string, unknown>;
    const dosya = rafYol(x.dosya);
    if (!dosya) continue;
    const lisans = metin(x.lisans);
    const a: Atif | undefined = lisans ? { lisans, yazar: metin(x.yazar), lisans_url: metin(x.lisans_url), sayfa: metin(x.sayfa) } : (aday ??= adayAtiflari(ham)).get(dosya);
    if (!a) continue;
    out[k] = { dosya, ...a };
  }
  return out;
}
export interface RafKayit { kart: Record<string, RafKart>; /** önbellekte kayıt yoktu: ağdan arkada çekiliyor, sonuç sonraki istekte */ gecici: boolean }
let kayitSoz: Promise<RafKayit> | null = null;
/**
 * Rafın kart kaydı; raf yoksa boş. Önbellekte varsa beklemeden o (arkada tazelenir, sonraki açılışta yeni hâli).
 * Önbellek boşsa ekran beklemez (ilk açılış bütçesi, inceleme #204 P2-2): boş + `gecici` döner, kayıt arkada çekilir ve
 * önbelleğe girer; sonuç ne olursa olsun bir sonraki istek yeniden bakar (geçici ağ hatası oturum boyunca saklanmaz).
 * Profil'de "Kaydet ve rafı sına" kaydı önceden çeker (`rafKayitCek`).
 */
export function rafKayit(): Promise<RafKayit> {
  const soz = (kayitSoz ??= (async (): Promise<RafKayit> => {
    const ayar = await rafOku();
    if (!ayar) return { kart: {}, gecici: false };
    const eski = await depoOku<DepoKayit>(`${ayar.adres}/${RAF_KAYIT}`);
    if (eski && "ham" in eski) { void kayitCek(ayar).catch(() => null); return { kart: rafKartSuz(eski.ham), gecici: false }; }
    void kayitCek(ayar).catch(() => null).finally(() => { if (kayitSoz === soz) kayitSoz = null; });
    return { kart: {}, gecici: true };
  })());
  return soz;
}
async function kayitCek(ayar: RafAyar, zaman = 15_000): Promise<Record<string, RafKart> | null> {
  const y = await istek(ayar, RAF_KAYIT, zaman);
  if (!y.ok) return null;
  const ham: unknown = await y.json();
  await depoYaz(`${ayar.adres}/${RAF_KAYIT}`, { ham, at: Date.now() });
  return rafKartSuz(ham);
}
/** Profil → "Kaydet ve rafı sına": kaydı şimdi çeker ve önbelleğe koyar; kelime fotoğrafı sayısı (ulaşılamazsa null) */
export async function rafKayitCek(): Promise<number | null> {
  const ayar = await rafOku();
  if (!ayar) return null;
  try {
    const k = await kayitCek(ayar, 10_000);
    kayitSoz = null;
    return k ? Object.keys(k).filter((x) => x.endsWith("#kart")).length : null;
  } catch { return null; }
}

// ── K-3: kitap paketi yüklemesi (yalnız ekleme; yukarıdaki işlevler değişmedi) ──────────────────────────────────────────
/** Ek başlıklı istek (aralıklı indirme için); `istek` ile aynı güvenlik ayarları */
const istekEk = (a: RafAyar, yol: string, zaman: number, ek: Record<string, string>) => {
  const adres = rafAdres(a.adres);
  if (!adres) return Promise.reject(new Error("raf adresi geçersiz"));
  return fetch(`${adres}/${yol.replace(/^\/+/, "")}`, { headers: { Authorization: `Bearer ${a.anahtar}`, ...ek }, cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.timeout?.(zaman) });
};
const temizYol = (yol: string) => yol.replace(/^\/+/, "");

/**
 * Raftaki JSON dosyasını parolayla çeker, şemayla doğrular ve `meta`da (`raf:depo:<adres>/<yol>`) saklar. Bozuk JSON ya da
 * şemaya uymayan içerik `null` döner ve hiçbir şey saklanmaz (hatalı paket telefona gitmez). Ağ yoksa ya da raf geçici
 * hata verirse son geçerli kopya (yeniden doğrulanarak) döner; dosya rafta yoksa (404) `null`.
 */
export async function rafJson<T>(yol: string, sema: z.ZodType<T>, zaman = 15_000): Promise<T | null> {
  const ayar = await rafOku();
  if (!ayar) return null;
  const url = `${ayar.adres}/${temizYol(yol)}`;
  const onbellek = async () => {
    const e = await depoOku<DepoKayit>(url);
    if (!e || !("ham" in e)) return null;
    const r = sema.safeParse(e.ham);
    return r.success ? r.data : null;
  };
  let y: Response, metin: string;
  try {
    y = await istek(ayar, yol, zaman);
    if (!y.ok) return y.status === 404 ? null : await onbellek();
    metin = await y.text();
  } catch { return await onbellek(); }
  let ham: unknown;
  try { ham = JSON.parse(metin); } catch { return null; }
  const r = sema.safeParse(ham);
  if (!r.success) return null;
  await depoYaz(url, { ham, at: Date.now() });
  return r.data;
}

/**
 * K-43: cihazın önbelleğindeki JSON kayıtları (ağa gitmez); yolu `son` ile biten kayıtların ham değeri. Yalnız anahtarlar taranır,
 * medya dosyalarının içeriği okunmaz. Depo yoksa boş.
 */
export async function rafOnbellekJsonlari(son: string): Promise<unknown[]> {
  try {
    const anahtarlar = (await db.meta.where("key").startsWith(DEPO).primaryKeys()).map(String).filter((k) => k.endsWith(son));
    const v = await db.meta.bulkGet(anahtarlar);
    return v.map((m) => (m && m.value && typeof m.value === "object" && "ham" in m.value ? (m.value as DepoKayit).ham : undefined)).filter((x) => x !== undefined);
  } catch { return []; }
}

/** Tek dosyayı indirir; kesilirse alınan bayttan (`Range`) yeniden dener. Başarısızsa null. */
async function dosyaIndir(ayar: RafAyar, yol: string, oran: (x: number) => void, zaman: number, deneme: number): Promise<DepoDosya | null> {
  const parca: Uint8Array[] = [];
  let alinan = 0, toplam = 0, tur = "";
  for (let k = 0; k < deneme; k++) {
    try {
      const r = await istekEk(ayar, yol, zaman, alinan ? { Range: `bytes=${alinan}-` } : {});
      if (!r.ok) { if ([401, 403, 404].includes(r.status)) return null; continue; }
      if (alinan && r.status !== 206) { parca.length = 0; alinan = 0; } // sunucu aralığı yok saydı: baştan
      tur ||= r.headers.get("content-type") ?? "";
      const cr = /\/(\d+)\s*$/.exec(r.headers.get("content-range") ?? "");
      const uzunluk = Number(r.headers.get("content-length") ?? 0);
      toplam = cr ? Number(cr[1]) : uzunluk ? alinan + uzunluk : toplam;
      const okuyucu = r.body?.getReader();
      if (!okuyucu) { const b = new Uint8Array(await r.arrayBuffer()); parca.push(b); alinan += b.byteLength; }
      else for (;;) {
        const { done, value } = await okuyucu.read();
        if (done) break;
        parca.push(value); alinan += value.byteLength;
        if (toplam) oran(Math.min(alinan / toplam, 1));
      }
      if (toplam && alinan < toplam) continue; // bağlantı erken kapandı: kaldığı yerden
      const veri = new Uint8Array(alinan);
      let i = 0;
      for (const p of parca) { veri.set(p, i); i += p.byteLength; }
      oran(1);
      return { tur, veri: veri.buffer, at: Date.now() };
    } catch { /* kesildi ya da zaman aşımı: sonraki denemede kaldığı yerden */ }
  }
  return null;
}

export interface RafIndirSonuc { tamam: string[]; hata: string[]; /** K-5: inen bir dosya cihaza yazılamadı (yer yok); inenler korunur */ kota?: boolean }
/**
 * Dosyaları sırayla indirip `meta`da saklar (`rafDosya` bunları çevrimdışı da verir). Önceden inmiş dosya atlanır.
 * Dosya başına zaman aşımı 120 sn; kesilen indirme `Range` ile kaldığı yerden en çok `deneme` kez sürer.
 * `ilerleme` 0'dan başlar, 1'de biter (dosya sayısına göre; dosyanın içinde bayta göre).
 */
export async function rafIndir(yollar: readonly string[], ilerleme?: (oran: number) => void, o: { zaman?: number; deneme?: number } = {}): Promise<RafIndirSonuc> {
  const liste = [...new Set(yollar.map(temizYol))];
  const sonuc: RafIndirSonuc = { tamam: [], hata: [] };
  const ayar = await rafOku();
  if (!ayar) { sonuc.hata.push(...liste); return sonuc; }
  const n = liste.length;
  let son = 0;
  const bildir = (x: number) => { const v = Math.max(son, Math.min(1, x)); if (v !== son || x === 0) { son = v; ilerleme?.(v); } };
  bildir(0);
  for (let i = 0; i < n; i++) {
    const yol = liste[i]!, url = `${ayar.adres}/${yol}`;
    const eski = await depoOku<DepoDosya>(url);
    if (eski?.veri && typeof eski.veri.byteLength === "number") { sonuc.tamam.push(yol); bildir((i + 1) / n); continue; }
    const d = await dosyaIndir(ayar, yol, (f) => bildir((i + f) / n), o.zaman ?? 120_000, o.deneme ?? 3);
    let yazildi = false;
    if (d) { try { await setMeta(DEPO + url, d); yazildi = true; } catch { sonuc.kota = true; /* kota dolu */ } }
    (yazildi ? sonuc.tamam : sonuc.hata).push(yol);
    bildir((i + 1) / n);
  }
  bildir(1);
  return sonuc;
}

/** Verilen yollardan cihazda saklı olanlar */
export async function rafSakli(yollar: readonly string[]): Promise<Set<string>> {
  const ayar = await rafOku();
  const out = new Set<string>();
  if (!ayar) return out;
  for (const y of yollar) {
    const d = await depoOku<DepoDosya>(`${ayar.adres}/${temizYol(y)}`);
    if (d?.veri && typeof d.veri.byteLength === "number") out.add(temizYol(y));
  }
  return out;
}

/** Öneki tutan saklı dosyaları ve yerel adreslerini siler (ör. "a2/ses/kb-1-"). Boş önek hiçbir şey silmez (hepsi: rafTemizle). */
export async function rafSil(onek: string): Promise<void> {
  const ayar = await rafOku();
  const o = temizYol(onek);
  if (!ayar || !o) return;
  const bas = `${ayar.adres}/${o}`;
  for (const [k, u] of yerel) if (k.startsWith(bas)) { URL.revokeObjectURL(u); yerel.delete(k); }
  kayitSoz = null;
  try { await delMetaPrefix(DEPO + bas); } catch { /* veri tabanı yoksa geç */ }
}

/**
 * Cihazdaki raf yeri, önek başına bayt. Önek verilmezse dosyanın klasörünün ilk iki parçası ("a2/ses", "a2/u01", "foto");
 * kökteki dosyalar "(kök)". Verilen önekler 0 bayttan başlar; hiçbirini tutmayan dosya sayılmaz.
 */
export async function rafYer(onekler?: readonly string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const ayar = await rafOku();
  const liste = onekler?.map(temizYol);
  for (const o of liste ?? []) out[o] = 0;
  if (!ayar) return out;
  const bas = `${DEPO}${ayar.adres}/`;
  try {
    await db.meta.where("key").startsWith(bas).each((m) => {
      const yol = m.key.slice(bas.length);
      const v = m.value as Partial<DepoDosya & DepoKayit> | undefined;
      const bayt = v?.veri && typeof v.veri.byteLength === "number" ? v.veri.byteLength : v && "ham" in v ? new TextEncoder().encode(JSON.stringify(v.ham) ?? "").byteLength : 0;
      const k = liste ? liste.find((o) => yol.startsWith(o)) : yol.split("/").slice(0, -1).slice(0, 2).join("/") || "(kök)";
      if (k !== undefined) out[k] = (out[k] ?? 0) + bayt;
    });
  } catch { /* veri tabanı yoksa boş */ }
  return out;
}
