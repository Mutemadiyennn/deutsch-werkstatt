/**
 * iPhone kabuğu görünürlüğü (PM-071 1. adım): telefondaki kabuğun sürümü ve içinde GERÇEKTEN bulunan eklentiler.
 * Kabuk sürümü yapımda Info.plist'e yazılır (ios-build.yml, kabuk.json); burada çalışma anında okunur. Tarayıcıda kabuk yoktur.
 * Ekranlar Capacitor'ı doğrudan çağırmaz; bu dosya tek giriş noktasıdır.
 */
type Cap = { isNativePlatform?: () => boolean; isPluginAvailable?: (ad: string) => boolean; Plugins?: Record<string, any> } | undefined;

/** kabuğa kurulan eklentiler (ios-build.yml ile aynı liste): eklenti adı → öğrenciye görünen Türkçe ad */
export const KABUK_EKLENTILERI: readonly (readonly [string, string])[] = [
  ["SpeechRecognition", "konuşma tanıma"],
  ["VoiceRecorder", "ses kaydı"],
  ["TextToSpeech", "seslendirme"],
  ["Haptics", "titreşim"],
  ["LocalNotifications", "bildirim"],
  ["Keyboard", "klavye"],
  ["StatusBar", "durum çubuğu"],
  ["Badge", "rozet"],
  ["Share", "paylaşım"],
  ["App", "uygulama"],
];

export type KabukBilgisi =
  | { kabukta: false }
  | { kabukta: true; surum: string | null; var: string[]; yok: string[] };

export async function kabukBilgisi(cap: Cap = (globalThis as any).Capacitor): Promise<KabukBilgisi> {
  if (!cap?.isNativePlatform?.()) return { kabukta: false };
  const bulunur = (ad: string) => { try { return cap.isPluginAvailable ? !!cap.isPluginAvailable(ad) : !!cap.Plugins?.[ad]; } catch { return false; } };
  const v: string[] = [], y: string[] = [];
  for (const [ad, tr] of KABUK_EKLENTILERI) (bulunur(ad) ? v : y).push(tr);
  let surum: string | null = null;
  try {
    const i = await cap.Plugins?.App?.getInfo?.();
    if (i?.version) surum = i.build && i.build !== i.version ? `${i.version} (${i.build})` : String(i.version);
  } catch { /* App eklentisi yoksa sürüm bilinmez */ }
  return { kabukta: true, surum, var: v, yok: y };
}

/** Profil → Ses ve mikrofon satırı */
export function kabukSatiri(b: KabukBilgisi): string {
  if (!b.kabukta) return "Kabuk: yok (tarayıcıda açık)";
  const s = `Kabuk ${b.surum ?? "sürümü bilinmiyor"}`;
  return `${s} · eklentiler: ${b.var.join(", ") || "yok"}${b.yok.length ? ` · eksik: ${b.yok.join(", ")}` : ""}`;
}

/**
 * K-16 basamak A: yetenek tablosu. Her yetenek için kabukta hangi eklenti ve yöntem gerekir, kabuk yoksa web'de ne olur.
 * Ekranlar ve servisler eklentiyi bu dosyadan sorar (`yetenekVar`, `eklentiAl`); "var mı" sorusu ve yedek yol tek yerde.
 * Basamak: A = bugünkü kabukta var (yalnız web köprüsü), B = yeni eklenti + yeniden derleme, C = yerel uzantı (Swift).
 */
export type YetenekId =
  | "bildirim" | "bildirimEylem" | "rozet" | "titresim" | "durumCubugu" | "klavye" | "paylas"
  | "ekranAcik" | "arkaSes" | "kaliciDosya" | "kisayol" | "canliEtkinlik" | "aracTakimi";
export type Yetenek = {
  id: YetenekId;
  /** öğrenciye görünen ad (eski kabuk satırında) */
  ad: string;
  eklenti: string;
  /** eklentide bulunması gereken yöntem (eski sürüm eklentide yöntem eksik olabilir) */
  yontem: string;
  basamak: "A" | "B" | "C";
  /** kabuk yoksa ya da yetenek eksikse ne olur */
  yedek: string;
};
export const YETENEKLER: readonly Yetenek[] = [
  { id: "bildirim", ad: "bildirim", eklenti: "LocalNotifications", yontem: "schedule", basamak: "A", yedek: "Tarayıcıda bildirim kurulmaz; mola zili sayfa açıkken çalar." },
  { id: "bildirimEylem", ad: "bildirim düğmeleri", eklenti: "LocalNotifications", yontem: "registerActionTypes", basamak: "A", yedek: "Bildirim düğmesiz gelir; dokununca uygulama açılır." },
  { id: "rozet", ad: "rozet", eklenti: "Badge", yontem: "set", basamak: "A", yedek: "Ana ekrana eklenmiş web uygulamasında rozet (varsa); yoksa rozet yok." },
  { id: "titresim", ad: "titreşim", eklenti: "Haptics", yontem: "notification", basamak: "A", yedek: "Tarayıcının titreşimi (iPhone Safari'de yok; sessiz geçer)." },
  { id: "durumCubugu", ad: "durum çubuğu", eklenti: "StatusBar", yontem: "setStyle", basamak: "A", yedek: "Sayfanın tema rengi (meta theme-color)." },
  { id: "klavye", ad: "klavye", eklenti: "Keyboard", yontem: "addListener", basamak: "A", yedek: "Görünür alan (visualViewport) küçülünce cevap alanı görünür yere kaydırılır." },
  { id: "paylas", ad: "paylaşım", eklenti: "Share", yontem: "share", basamak: "A", yedek: "Paylaşım sayfası (dosyayla) ya da dosya indirme." },
  { id: "ekranAcik", ad: "ekranı açık tutma", eklenti: "KeepAwake", yontem: "keepAwake", basamak: "B", yedek: "Ekran kilidi sistem süresine göre kapanır." },
  { id: "arkaSes", ad: "arka planda dinleme", eklenti: "NowPlaying", yontem: "update", basamak: "B", yedek: "Uygulama arka plana geçince ses durur." },
  { id: "kaliciDosya", ad: "kalıcı indirme", eklenti: "Filesystem", yontem: "writeFile", basamak: "B", yedek: "İndirilen dersler tarayıcı deposunda (sistem yer açarken silebilir)." },
  { id: "kisayol", ad: "simge kısayolları", eklenti: "AppShortcuts", yontem: "set", basamak: "B", yedek: "Kısayol yok; uygulama açılınca Bugün ekranı gelir." },
  { id: "canliEtkinlik", ad: "kilit ekranı sayacı", eklenti: "LiveActivity", yontem: "start", basamak: "C", yedek: "Mola bitişinde yerel bildirim (sayaç kilit ekranında görünmez)." },
  { id: "aracTakimi", ad: "ana ekran araç takımı", eklenti: "WidgetBridge", yontem: "write", basamak: "C", yedek: "Araç takımı yok." },
];

/** yayımlanmış en yeni kabukta bulunan B ve C yetenekleri. Derleme hattı açılıp yeni kabuk yayımlanınca buraya eklenir;
 *  boşken "kabuk eski" satırı hiç görünmez (öğrenciye olmayan bir kabuğu önermeyiz). */
export const YENI_KABUKTA: readonly YetenekId[] = [];

const capAl = (): Cap => (globalThis as any).Capacitor;

/** kabukta eklenti nesnesi (yoksa undefined); tarayıcıda e2e sahte kabuğu da `window.Capacitor` ile buradan görünür */
export function eklentiAl<T = any>(ad: string, cap: Cap = capAl()): T | undefined {
  try { return (cap?.Plugins?.[ad] as T | undefined) ?? undefined; } catch { return undefined; }
}

/** yetenek bu cihazda kullanılabilir mi: eklenti ve gereken yöntem var mı */
export function yetenekVar(id: YetenekId, cap: Cap = capAl()): boolean {
  const y = YETENEKLER.find((x) => x.id === id);
  if (!y) return false;
  const e = eklentiAl<Record<string, unknown>>(y.eklenti, cap);
  return !!e && typeof e[y.yontem] === "function";
}

/** Ben'deki "kabuk eski" satırı: kabuktaysan ve yeni kabukta çıkmış bir yetenek sende yoksa tek cümle; yoksa null */
export function eskiKabukNotu(cap: Cap = capAl(), yeni: readonly YetenekId[] = YENI_KABUKTA): string | null {
  if (!cap?.isNativePlatform?.()) return null;
  const eksik = YETENEKLER.filter((y) => yeni.includes(y.id) && !yetenekVar(y.id, cap)).map((y) => y.ad);
  if (!eksik.length) return null;
  const liste = eksik.length === 1 ? eksik[0]! : `${eksik.slice(0, -1).join(", ")} ve ${eksik[eksik.length - 1]}`;
  return `Telefonundaki uygulama kabuğu eski. Yeni kabukta ${liste} var; kurunca kendiliğinden açılır.`;
}
