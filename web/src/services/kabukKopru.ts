/**
 * K-16 basamak A: bugünkü iPhone kabuğunun eklentileriyle (yeniden derleme gerekmez) ince web köprüsü.
 * Her parça önce `kabuk.ts`'teki yetenek tablosuna sorar; yetenek yoksa web yedeğine düşer, hata hiçbir zaman ekrana çıkmaz.
 * - bildirim düğmeleri: mola bitişinde "Devam et" ve "5 dk daha", günlük hatırlatmada "Devam et" ve "1 saat sonra"
 * - rozet: kitap yolunda bugünkü ısınmanın bekleyen sayısı, yoksa vadesi gelen tekrar sayısı (arka plana geçerken ve açılışta)
 * - durum çubuğu temaya göre; klavye açılınca odaktaki cevap alanı görünür yere kayar
 * - ilerleme yedeği paylaşım sayfasıyla (Dosyalar'a kaydet); olmazsa indirme
 */
import { eklentiAl, yetenekVar } from "./kabuk.ts";
import { db } from "../data/db.ts";
import { vadesiGelen } from "../core/koy.ts";
import { kitapYoluAcik } from "./kitapYol.ts";
import { isinmaDurumu } from "./tekrar.ts";

/* ---------- bildirim düğmeleri ---------- */

export const MOLA_TUR = "dw-mola";
export const GUN_TUR = "dw-gun";
/** "5 dk daha" ve "1 saat sonra" ile kurulan tek seferlik bildirimler (mola 4101, günlük 7101–7107 ile çakışmaz) */
export const MOLA_ERTELE_ID = 4102;
export const GUN_ERTELE_ID = 7110;

export const EYLEM_TURLERI = [
  { id: MOLA_TUR, actions: [{ id: "devam", title: "Devam et", foreground: true }, { id: "ertele", title: "5 dk daha" }] },
  { id: GUN_TUR, actions: [{ id: "devam", title: "Devam et", foreground: true }, { id: "ertele", title: "1 saat sonra" }] },
] as const;

type Bildirim = { id: number; title?: string; body?: string; actionTypeId?: string; extra?: unknown };
export type EylemSonucu =
  | { tur: "ac"; adres: string | null }
  | { tur: "kur"; bildirim: { id: number; title: string; body: string; schedule: { at: Date; allowWhileIdle: boolean } } }
  | { tur: "yok" };

/** saf: bildirimdeki düğmeye basılınca ne olur. "Devam et" ve bildirime dokunmak uygulamayı açar (günlük hatırlatmada
 *  Bugün ekranına); ertele aynı metinle tek seferlik bildirim kurar (mola 5 dk, günlük 60 dk sonra). */
export function eylemSonucu(actionId: string, b: Bildirim | undefined, simdi: Date): EylemSonucu {
  const tur = b?.actionTypeId;
  if (tur !== MOLA_TUR && tur !== GUN_TUR) return { tur: "yok" };
  if (actionId === "ertele") {
    const dk = tur === MOLA_TUR ? 5 : 60;
    return {
      tur: "kur",
      bildirim: {
        id: tur === MOLA_TUR ? MOLA_ERTELE_ID : GUN_ERTELE_ID,
        title: b?.title || (tur === MOLA_TUR ? "Mola bitti" : "Bugünkü adımın hazır"),
        body: b?.body || "Kaldığın yerden devam et.",
        schedule: { at: new Date(simdi.getTime() + dk * 60_000), allowWhileIdle: true },
      },
    };
  }
  return { tur: "ac", adres: tur === GUN_TUR ? "#/today" : null };
}

type LN = {
  registerActionTypes?: (o: { types: typeof EYLEM_TURLERI | unknown[] }) => Promise<unknown>;
  addListener?: (ad: string, f: (a: { actionId: string; notification?: Bildirim }) => void) => unknown;
  schedule: (o: { notifications: unknown[] }) => Promise<unknown>;
};

let eylemKurulu = false;
/** düğme türlerini kaydeder ve dinleyiciyi bir kez bağlar; eklenti ya da yöntem yoksa hiçbir şey yapmaz (bildirim düğmesiz gelir) */
export async function bildirimEylemleriKur(git: (adres: string) => void = (a) => { location.hash = a; }): Promise<boolean> {
  if (eylemKurulu || !yetenekVar("bildirimEylem")) return eylemKurulu;
  const L = eklentiAl<LN>("LocalNotifications");
  if (!L) return false;
  try {
    await L.registerActionTypes?.({ types: EYLEM_TURLERI as unknown as unknown[] });
    L.addListener?.("localNotificationActionPerformed", (a) => {
      const s = eylemSonucu(a?.actionId ?? "tap", a?.notification, new Date());
      if (s.tur === "ac" && s.adres && !location.hash.startsWith(s.adres)) git(s.adres);
      if (s.tur === "kur") void L.schedule({ notifications: [s.bildirim] }).catch(() => undefined);
    });
    eylemKurulu = true;
  } catch { /* eski eklenti: düğmesiz bildirim */ }
  return eylemKurulu;
}
/** yalnız birim testi */
export const eylemSifirla = () => { eylemKurulu = false; };

/* ---------- rozet ---------- */

type Rozet = { set?: (o: { count: number }) => Promise<unknown>; clear?: () => Promise<unknown>; requestPermissions?: () => Promise<unknown> };

/** simge rozeti: sayı 0 ise temizlenir; kabuk yoksa ana ekrana eklenmiş web uygulamasının rozeti (varsa) */
export async function rozetYaz(sayi: number): Promise<"kabuk" | "web" | "yok"> {
  const n = Math.max(0, Math.min(999, Math.floor(sayi || 0)));
  try {
    if (yetenekVar("rozet")) {
      const B = eklentiAl<Rozet>("Badge")!;
      if (n === 0) await (B.clear ? B.clear() : B.set!({ count: 0 })); else await B.set!({ count: n });
      return "kabuk";
    }
    const nav = globalThis.navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (nav?.setAppBadge) { if (n === 0) await (nav.clearAppBadge?.() ?? nav.setAppBadge(0)); else await nav.setAppBadge(n); return "web"; }
  } catch { /* izin yok ya da eski eklenti */ }
  return "yok";
}

/**
 * Rozete yazılacak sayı. K-124: kitap yolu açıksa bugünkü ısınmada bekleyen madde sayısı (ısınma bittiyse 0); kapalıysa eski
 * öğrenme motorunun vadesi gelen tekrar sayısı (sözlük yüklenmez; Bahçe'nin ön elemesiyle aynı ölçü).
 */
export async function rozetYenile(simdi = new Date(), kitapYolu = kitapYoluAcik()): Promise<number> {
  try {
    const n = kitapYolu
      ? await isinmaDurumu(simdi).then((d) => (d.bitti ? 0 : d.bekleyen))
      : await db.items.filter((it) => vadesiGelen(it, simdi)).count();
    await rozetYaz(n);
    return n;
  } catch { return 0; }
}

/* ---------- durum çubuğu ---------- */

type Cubuk = { setStyle?: (o: { style: "DARK" | "LIGHT" | "DEFAULT" }) => Promise<unknown> };

/** sayfanın koyu mu açık mı çizildiği: data-theme, yoksa sistem tercihi */
export function koyuMu(kok: Element = document.documentElement): boolean {
  const t = kok.getAttribute("data-theme");
  if (t === "dark") return true;
  if (t === "light") return false;
  try { return !!globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches; } catch { return false; }
}

/** durum çubuğu yazısı temaya göre (koyu tema → açık yazı: Capacitor'da "DARK" stili) */
export async function durumCubuguUygula(koyu = koyuMu()): Promise<"DARK" | "LIGHT" | null> {
  if (!yetenekVar("durumCubugu")) return null;
  const stil = koyu ? "DARK" : "LIGHT";
  try { await eklentiAl<Cubuk>("StatusBar")!.setStyle!({ style: stil }); return stil; } catch { return null; }
}

/* ---------- klavye ---------- */

const yaziAlani = (e: Element | null): e is HTMLElement =>
  !!e && (e.tagName === "TEXTAREA" || (e.tagName === "INPUT" && !/^(button|checkbox|radio|range|file|submit)$/i.test((e as HTMLInputElement).type)) || (e as HTMLElement).isContentEditable === true);

/** odaktaki cevap alanını görünür yere getirir (klavye üstünde, ortada); alan zaten görünürse dokunmaz */
export function odagiGoster(alt = globalThis.visualViewport?.height ?? globalThis.innerHeight): boolean {
  const e = document.activeElement;
  if (!yaziAlani(e)) return false;
  const r = e.getBoundingClientRect();
  if (r.top >= 0 && r.bottom <= alt - 8) return false;
  try { e.scrollIntoView({ block: "center", behavior: "smooth" }); } catch { e.scrollIntoView(); }
  return true;
}

type Klavye = { addListener?: (ad: string, f: (i?: { keyboardHeight?: number }) => void) => unknown };
let klavyeBagli = false;
/** klavye açılınca cevap alanı görünür: kabukta eklentinin olayı, yoksa görünür alanın küçülmesi */
export function klavyeBagla(): "kabuk" | "web" | null {
  if (klavyeBagli) return null;
  klavyeBagli = true;
  if (yetenekVar("klavye")) {
    try {
      eklentiAl<Klavye>("Keyboard")!.addListener!("keyboardDidShow", (i) => {
        odagiGoster((globalThis.innerHeight || 0) - (i?.keyboardHeight ?? 0));
      });
      return "kabuk";
    } catch { /* web yoluna düş */ }
  }
  const vv = globalThis.visualViewport;
  if (!vv) return null;
  vv.addEventListener("resize", () => { if (vv.height < (globalThis.innerHeight || 0) - 80) odagiGoster(vv.height); });
  return "web";
}

/* ---------- paylaşım (ilerleme yedeği) ---------- */

/** yedek dosyasını paylaşım sayfasıyla verir (iPhone'da "Dosyalar'a kaydet" orada). Paylaşım yoksa false: çağıran indirir.
 *  Öğrenci paylaşımı kapatırsa (AbortError) "vazgecti" döner; çağıran indirmeye düşmez. */
export async function dosyaPaylas(metin: string, dosyaAdi: string, tur = "application/json"): Promise<true | false | "vazgecti"> {
  const nav = globalThis.navigator as Navigator & { canShare?: (v: unknown) => boolean; share?: (v: unknown) => Promise<void> };
  let dosya: File;
  try { dosya = new File([metin], dosyaAdi, { type: tur }); } catch { return false; }
  if (!nav?.share || !nav.canShare?.({ files: [dosya] })) return false;
  try { await nav.share({ files: [dosya], title: dosyaAdi }); return true; }
  catch (e) { return (e as { name?: string })?.name === "AbortError" ? "vazgecti" : false; }
}

/* ---------- açılış ---------- */

let kuruldu = false;
/** uygulama açılırken bir kez: düğme türleri, klavye, durum çubuğu (tema değişince yeniden), rozet (arka plana geçerken) */
export function kabukKopruKur(): void {
  if (kuruldu) return;
  kuruldu = true;
  void bildirimEylemleriKur();
  klavyeBagla();
  void durumCubuguUygula();
  try {
    new MutationObserver(() => void durumCubuguUygula()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    globalThis.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => void durumCubuguUygula());
  } catch { /* eski tarayıcı */ }
  if (yetenekVar("rozet") || "setAppBadge" in (globalThis.navigator ?? {})) {
    setTimeout(() => void rozetYenile(), 3000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void rozetYenile(); });
  }
}
