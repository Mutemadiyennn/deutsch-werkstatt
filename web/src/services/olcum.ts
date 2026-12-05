/**
 * Yapay zekâ doğruluk ölçümünü telefondan tek dokunuşla koşmak (Kod-1c).
 * Sunucu 200 maddelik veriyi kendisi tutar; uygulama yalnız `{ bas, adet }` parçaları gönderir ve sayacı gösterir.
 * Kalınan yer sunucudadır (GET /v1/ai/olcum/son, kimliksiz): uygulama kapanırsa ölçüm kaldığı yerden sürer.
 */
import { ApiError, type Api } from "./api.ts";

export const OLCUM_PARCA = 10;

export interface OlcumOzet {
  dogruya_yanlis_oran: number;
  yanlisa_dogru_oran: number;
  turler: Record<string, { yakalanan: number; toplam: number }>;
  p50_ms: number;
  p95_ms: number;
  zorunlu: boolean[];
  ort_cagri: number;
  cevapsiz: number;
}
export interface OlcumDurum { durum: "yok" | "suruyor" | "bitti"; sonraki: number; toplam: number; saglayici?: string; tarih?: string; ozet?: OlcumOzet }

type Istek = Pick<Api, "istek">;

/** Eşik: iki oran ≤ %5 ve p95 ≤ 8 sn */
export const esikTuttu = (o: OlcumOzet): boolean => o.dogruya_yanlis_oran <= 5 && o.yanlisa_dogru_oran <= 5 && o.p95_ms <= 8000;

/** Kalınan yer (kimliksiz) */
export const olcumSon = (api: Istek): Promise<OlcumDurum> => api.istek<OlcumDurum>("/v1/ai/olcum/son", { auth: false, timeoutMs: 8000 });

/** Düğmenin altında görünen tek cümle; para gerektiren bir yol önerilmez */
export function olcumHata(e: unknown): string {
  const k = e instanceof ApiError ? e.code : null;
  if (k === "not_configured") return "Yapay zekâ şu an kapalı olduğu için ölçüm yapılamıyor.";
  if (k === "quota_user") return "Bugünkü yapay zekâ hakkı doldu; ölçüm yarın kaldığı yerden sürdürülebilir.";
  if (k === "quota_upstream") return "Yapay zekânın ücretsiz payı şimdilik doldu; ölçüm daha sonra kaldığı yerden sürdürülebilir.";
  if (k === "invalid_request") return "Ölçümün yeri değişmiş; sayfa yenilenince kaldığı yerden sürdürülebilir.";
  return "Ölçüm yarıda kaldı; kaldığı yerden sürdürülebilir.";
}

/**
 * `bas`tan sona 10'arlı parçalarla koşar; her parçadan sonra `ilerle` sunucunun bildirdiği yeri alır.
 * Hata olursa fırlatır (yer sunucuda kalır). `dur()` true dönerse bir sonraki parçaya geçmez.
 */
export async function olcumKos(api: Istek, bas: number, ilerle: (d: OlcumDurum) => void, dur: () => boolean = () => false): Promise<OlcumDurum> {
  let d: OlcumDurum = { durum: bas ? "suruyor" : "yok", sonraki: bas, toplam: 200 };
  let ilk = true;
  while (ilk || (d.durum === "suruyor" && d.sonraki < d.toplam)) {
    if (!ilk && dur()) break;
    ilk = false;
    // sunucu maddeler arasında ücretsiz katman için bekler (10 madde ≈ 1 dk); süre bol tutulur
    d = await api.istek<OlcumDurum>("/v1/ai/olcum", { method: "POST", body: JSON.stringify({ bas: d.sonraki, adet: OLCUM_PARCA }), timeoutMs: 240_000 });
    ilerle(d);
  }
  return d;
}
