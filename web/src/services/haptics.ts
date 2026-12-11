/**
 * Titreşim eşlemesi (EK 2 §7; K-16 A: kit olaylarına bağlı desenler): doğru = success, yanlış = error, seçim = selection,
 * çentik = centik (bir bölüm ya da tur dolunca; tek hafif vuruş), kutlama = kutlama (ders ve ünite sonu; başarı + iki artan vuruş).
 * iPhone kabuğunda Capacitor Haptics, web'de navigator.vibrate.
 */
export type Kind = "success" | "error" | "selection" | "centik" | "kutlama";
/** web yedeği (navigator.vibrate) desenleri; ms */
export const WEB_DESEN: Record<Kind, number | number[]> = { success: 12, error: [30, 40, 30], selection: 6, centik: 10, kutlama: [14, 60, 18, 60, 28] };
let enabled = true;
export const setHaptics = (on: boolean) => { enabled = on; };
export function haptic(kind: Kind) {
  if (!enabled) return;
  try {
    const H = (globalThis as any).Capacitor?.Plugins?.Haptics;
    if (H) {
      if (kind === "selection") { H.selectionStart?.(); H.selectionChanged?.(); H.selectionEnd?.(); return; }
      if (kind === "centik") { H.impact?.({ style: "LIGHT" }); return; }
      H.notification?.({ type: kind === "error" ? "ERROR" : "SUCCESS" });
      if (kind === "kutlama") {
        setTimeout(() => { try { H.impact?.({ style: "MEDIUM" }); } catch { /* yok */ } }, 180);
        setTimeout(() => { try { H.impact?.({ style: "HEAVY" }); } catch { /* yok */ } }, 360);
      }
      return;
    }
    navigator.vibrate?.(WEB_DESEN[kind]);
  } catch {}
}

/** Mola başı ve sonu (#58 A6: "zil ve titreşim"): seçim dokunuşundan belirgin, iki vuruşluk titreşim */
export function hapticAlarm() {
  if (!enabled) return;
  try {
    const H = (globalThis as any).Capacitor?.Plugins?.Haptics;
    if (H?.vibrate) { H.vibrate({ duration: 300 }); return; }
    navigator.vibrate?.([220, 120, 220]);
  } catch {}
}
