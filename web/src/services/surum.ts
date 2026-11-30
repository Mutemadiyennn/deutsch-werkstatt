/**
 * Ayarlar'ın en altındaki uygulama sürümü satırı (M1; rakip: iOS Ayarlar › Hakkında).
 *  - Derleme damgası `__BUILD__` (vite.config.ts; `/v2/sw-assets.json` → `build` ile aynı) her zaman bilinir.
 *  - Yayın adı (v2-YYYYMMDD-n) derlemeden sonra verilir: yayın (scripts/yayin.sh, deploy-v2.yml) gh-pages'e yazarken
 *    `sw-assets.json`'a `surum` alanını ekler. Uygulama dosyayı çalışma anında okur; servis işçisi dosyayı kabuk önbelleğine
 *    aldığı için çevrimdışı da gelir. Dosyanın `build`'i çalışan derlemeninkiyle aynı değilse (sunucuda daha yeni yayın)
 *    ad gösterilmez: satır yalnız çalışan derlemeyi anlatır. Ad yoksa ya da okunamazsa yalnız damga görünür.
 */
export const SURUM_DESEN = /^v2-\d{8}-\d+$/;

export interface SurumBilgi { /** yayın adı (v2-YYYYMMDD-n) ya da null */ surum: string | null; /** derleme damgası */ damga: string }

/** `sw-assets.json` içeriğinden çalışan derlemenin yayın adı */
export function surumCoz(veri: unknown, damga: string): SurumBilgi {
  const v = (veri && typeof veri === "object" ? veri : {}) as { build?: unknown; surum?: unknown };
  const surum = v.build === damga && typeof v.surum === "string" && SURUM_DESEN.test(v.surum) ? v.surum : null;
  return { surum, damga };
}

/** Yayın adını okur; hata, ağ yokluğu ya da bozuk dosyada yalnız damga döner (hata atmaz) */
export async function surumOku(damga: string, al: typeof fetch = fetch): Promise<SurumBilgi> {
  try {
    const r = await al("./sw-assets.json");
    return r.ok ? surumCoz(await r.json(), damga) : { surum: null, damga };
  } catch { return { surum: null, damga }; }
}
