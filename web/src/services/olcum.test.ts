import { describe, expect, it } from "vitest";
import { ApiError } from "./api.ts";
import { esikTuttu, olcumHata, olcumKos, olcumSon, type OlcumDurum, type OlcumOzet } from "./olcum.ts";

const OZET: OlcumOzet = { dogruya_yanlis_oran: 2, yanlisa_dogru_oran: 4.5, turler: {}, p50_ms: 1500, p95_ms: 7900, zorunlu: [true, true], ort_cagri: 1.1, cevapsiz: 0 };

/** sahte sunucu: kalınan yer, pay, her maddenin sayımı; `kes` verilirse o yerde bağlantı kopar */
function sunucu(kes?: number) {
  const s = { sonraki: 0, bitti: false, pay: 0, istek: 0, sayim: new Array(200).fill(0), kes, yollar: [] as string[] };
  const istek = async <T,>(yol: string, init: { method?: string; body?: string; auth?: boolean } = {}): Promise<T> => {
    s.yollar.push(yol);
    const durum = (): OlcumDurum => ({ durum: s.bitti ? "bitti" : s.sonraki ? "suruyor" : "yok", sonraki: s.sonraki, toplam: 200, ...(s.bitti ? { ozet: OZET } : {}) });
    if (yol === "/v1/ai/olcum/son") return durum() as T;
    const { bas, adet } = JSON.parse(init.body!);
    if (s.kes !== undefined && bas === s.kes) { s.kes = undefined; throw new ApiError("upstream_busy", "Bağlantı kurulamadı.", true); }
    if (bas !== 0 && bas !== s.sonraki) throw new ApiError("invalid_request", "x", false);
    s.istek++; s.pay++;
    for (let i = bas; i < bas + adet; i++) s.sayim[i]++;
    s.sonraki = bas + adet; s.bitti = s.sonraki >= 200;
    return durum() as T;
  };
  return { s, api: { istek } as never };
}

describe("doğruluk ölçümü (telefondan)", () => {
  it("200 madde 20 istekte biter; sayaç 20 kez ilerler; pay 20 düşer", async () => {
    const { s, api } = sunucu();
    const sayac: number[] = [];
    const d = await olcumKos(api, 0, (x) => sayac.push(x.sonraki));
    expect(s.istek).toBe(20);
    expect(sayac).toEqual(Array.from({ length: 20 }, (_, i) => (i + 1) * 10));
    expect(s.pay).toBe(20);
    expect(d.durum).toBe("bitti");
    expect(d.ozet).toEqual(OZET);
  });
  it("70. maddede kesilir; yer sunucudan okunup 71'den sürer; hiçbir madde iki kez sayılmaz", async () => {
    const { s, api } = sunucu(70);
    await expect(olcumKos(api, 0, () => {})).rejects.toBeInstanceOf(ApiError);
    const yer = await olcumSon(api);
    expect([yer.durum, yer.sonraki]).toEqual(["suruyor", 70]);
    const ilk: number[] = [];
    await olcumKos(api, yer.sonraki, (x) => ilk.push(x.sonraki));
    expect(ilk[0]).toBe(80); // 71–80. maddeler
    expect(s.sayim.every((n: number) => n === 1)).toBe(true);
    expect(s.pay).toBe(20);
  });
  it("durdurulunca bir sonraki parçaya geçmez", async () => {
    const { s, api } = sunucu();
    let n = 0;
    await olcumKos(api, 0, () => {}, () => ++n >= 3);
    expect(s.istek).toBe(3);
  });
  it("eşik tuttu: iki oran ≤ %5 ve p95 ≤ 8 sn", () => {
    expect(esikTuttu(OZET)).toBe(true);
    expect(esikTuttu({ ...OZET, dogruya_yanlis_oran: 5, yanlisa_dogru_oran: 5, p95_ms: 8000 })).toBe(true);
  });
  it("eşik tutmadı: bir oran %5'i ya da p95 8 sn'yi geçerse", () => {
    expect(esikTuttu({ ...OZET, dogruya_yanlis_oran: 5.1 })).toBe(false);
    expect(esikTuttu({ ...OZET, yanlisa_dogru_oran: 12 })).toBe(false);
    expect(esikTuttu({ ...OZET, p95_ms: 8001 })).toBe(false);
  });
  it("sağlayıcı kapalı ya da pay bitmiş: tek cümle, para gerektiren yol önerilmez", () => {
    for (const k of ["not_configured", "quota_user", "quota_upstream", "invalid_request", "upstream_busy"] as const) {
      const m = olcumHata(new ApiError(k, "x", false));
      expect(m.split(/[.!?](\s|$)/).filter((p) => p && p.trim()).length).toBe(1);
      expect(m).not.toMatch(/öde|satın|ücretli|abonelik|kredi|fatura|plan yükselt/i);
    }
    expect(olcumHata(new ApiError("not_configured", "x", false))).toContain("kapalı");
    expect(olcumHata(new ApiError("quota_user", "x", false))).toContain("hakkı doldu");
    expect(olcumHata(new Error("?"))).toMatch(/kaldığı yerden/);
  });
});
