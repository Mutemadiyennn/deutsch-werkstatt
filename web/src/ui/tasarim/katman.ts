/**
 * Kipli katman davranışı (A0 P2-3; AltCekmece, KutlamaKatmani): açılınca odak katmana taşınır, Tab katmanın içinde döner
 * (odak tuzağı), Esc ve tarayıcının geri hareketi katmanı kapatır, kapanınca odak açılıştaki öğeye döner.
 * Geri: açılışta geçmişe adresi değiştirmeyen bir kayıt eklenir (hashchange olmaz, yönlendirici etkilenmez); geri gelince
 * `kapat` çağrılır. Katman başka yoldan (Kapat, örtü) kapanırsa kayıt `history.back()` ile geri alınır.
 * `aktif` yanlışsa (katalogdaki yerinde örnek) hiçbir şey yapmaz.
 */
import { useLayoutEffect, useRef } from "preact/hooks";

const ODAKLANIR = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const KAYIT = "dsKatman";

/** Tab'ın gideceği öğe: sondan başa, baştan sona döner (saf; birim testli). */
export function tuzakHedefi<T>(odaklar: readonly T[], simdiki: T | null, geri: boolean): T | null {
  if (!odaklar.length) return null;
  const i = simdiki === null ? -1 : odaklar.indexOf(simdiki);
  // içerde değilse ya da ilkteyse sona; arada tarayıcının kendi sırası
  if (geri) return i <= 0 ? odaklar[odaklar.length - 1]! : null;
  return i === -1 || i === odaklar.length - 1 ? odaklar[0]! : null;
}

/** `katmandanCik`'ın bekleyen gidişi: katmanın geçmiş kaydı geri alınınca (popstate) katman kapanmaz, bu çağrılır */
let disari: (() => void) | null = null;
/**
 * Katmandan adres değiştirerek çık (inceleme #355 P2-7; ör. durak sonu "Bugünlük yeter"): önce katmanın geçmiş kaydı
 * `history.back()` ile geri alınır, sonra `git` (ör. `location.hash = …`). Geçmişte boşa giden bir geri adımı kalmaz.
 */
export function katmandanCik(git: () => void): void {
  if (typeof history === "undefined" || !history.state?.[KAYIT]) { git(); return; }
  disari = git;
  history.back();
}

export function useKatman<E extends HTMLElement>(aktif: boolean, kapat?: () => void) {
  const kok = useRef<E>(null);
  const kapatRef = useRef(kapat);
  kapatRef.current = kapat;
  // yerleşim etkisi: odak, katman boyandığı karede taşınır (bir kare boyunca odak dışarıda kalmaz)
  useLayoutEffect(() => {
    if (!aktif || typeof document === "undefined") return;
    const once = document.activeElement as HTMLElement | null;
    const el = kok.current;
    const odaklar = () => (el ? [...el.querySelectorAll<HTMLElement>(ODAKLANIR)].filter((x) => x.getClientRects().length > 0) : []);
    (odaklar()[0] ?? el)?.focus({ preventScroll: true });
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); kapatRef.current?.(); return; }
      if (e.key !== "Tab" || !el) return;
      const o = odaklar();
      const simdiki = el.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
      const h = tuzakHedefi(o, simdiki, e.shiftKey);
      if (h) { e.preventDefault(); h.focus(); }
      else if (!o.length) { e.preventDefault(); el.focus(); }
    };
    document.addEventListener("keydown", tus, true);
    let geriyleKapandi = false;
    history.pushState({ ...(history.state ?? {}), [KAYIT]: true }, "");
    const geri = () => { geriyleKapandi = true; const d = disari; if (d) { disari = null; d(); return; } kapatRef.current?.(); };
    window.addEventListener("popstate", geri);
    return () => {
      document.removeEventListener("keydown", tus, true);
      window.removeEventListener("popstate", geri);
      if (!geriyleKapandi && history.state?.[KAYIT]) history.back();
      if (once && once.isConnected) once.focus({ preventScroll: true });
    };
  }, [aktif]);
  return kok;
}
