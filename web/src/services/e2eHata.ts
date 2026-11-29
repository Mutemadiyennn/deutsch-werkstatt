/**
 * Yalnız e2e: kayıt hatasını taklit eder (#343: tam ekran ve sekme sayfasında hata bildirimi, "Tekrar dene").
 * sessionStorage "e2e-kayit-hata" = "1" iken çağrıldığı kayıt yolu hata atar. Üretim paketinde dal düşer.
 */
export function e2eKayitHatasi(): void {
  if (import.meta.env.MODE !== "e2e") return;
  let x: string | null = null;
  try { x = sessionStorage.getItem("e2e-kayit-hata"); } catch { /* policy */ }
  if (x === "1") throw new Error("e2e: kayıt hatası");
}
