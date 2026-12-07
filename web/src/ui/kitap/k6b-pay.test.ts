/**
 * K-6b md. 3: kalan pay ve hazır konuşma — istemci yanıttaki `pay` ve `yedek`i taşır; `yedek` ya da %20 altında partner
 * sağlayıcıya gitmez (çağrı 0), rapor yerel; pay ertesi gün (sahte saatle) kendiliğinden döner; hazır konuşmanın yerel eşleşmesi.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { createApi, type Api } from "../../services/api.ts";
import { resetBreakerForTests, aiState } from "../../services/ai.ts";
import { bugun, hazirKonusmaMi, kalanYuzde, payBildir, paySifirlaTestIcin, yedekBildir, HAZIR_ESIGI } from "../../services/yzPay.ts";
import { db } from "../../data/db.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";
import { hazirEslesir, hazirKalip, partnerRaporu, partnerYanit } from "./yz.ts";
import type { Govde } from "../../core/kitapTur.ts";

const partner = ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar).map((a) => a.govde).find((g): g is Extract<Govde, { tur: "partner" }> => g.tur === "partner")!;
const GUN = "2026-12-07";
const T = Date.parse(`${GUN}T10:00:00Z`);
const ERTESI = Date.parse("2026-12-08T00:05:00Z");

/** gerçek istemci (`createApi`) + sahte fetch: sunucunun gövdesi verilir, istekler sayılır */
function sunucu(govde: (task: string) => unknown) {
  const istek: { task: string; body: string }[] = [];
  const api = createApi({ base: "https://api.e2e.test", token: async () => "t", fetch: (async (_u: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)); istek.push({ task: b.task, body: String(init.body) });
    return new Response(JSON.stringify(govde(b.task)), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as unknown as typeof fetch });
  return { api: api as Api, istek };
}
const ROL = { reply_de: "Gern. Sonst noch etwas?", end: false };

beforeEach(async () => { paySifirlaTestIcin(); resetBreakerForTests(); await db.aicache.clear(); });

describe("kalan pay", () => {
  it("yanıttaki pay saklanır; yüzde bugünün kaydından; dünkü kayıt yok sayılır; bozuk pay yok sayılır", async () => {
    const { api } = sunucu((task) => ({ task, output: ROL, model: "m", ms: 3, pay: { gun: bugun(), istek: 120, sinir: 400, kalan: 280 } }));
    expect(kalanYuzde()).toBeNull();
    const y = await partnerYanit(api, partner, [{ r: "partner", de: partner.acilis_de }, { r: "learner", de: "Ich hätte gern einen Tee." }]);
    expect(y.durum).toBe("tamam");
    expect(kalanYuzde()).toBe(70);
    expect(kalanYuzde(Date.now() + 2 * 86_400_000)).toBeNull();
    payBildir({ gun: 3, kalan: "x" });
    expect(kalanYuzde()).toBe(70);
  });

  it("%20 eşiği: kalan %21'de yapay zekâ, %19'da hazır konuşma", () => {
    expect(HAZIR_ESIGI).toBe(0.2);
    payBildir({ gun: GUN, istek: 316, sinir: 400, kalan: 84 });
    expect(hazirKonusmaMi(T)).toBe(false);
    payBildir({ gun: GUN, istek: 324, sinir: 400, kalan: 76 });
    expect(hazirKonusmaMi(T)).toBe(true);
    expect(kalanYuzde(T)).toBe(19);
  });
});

describe("hazır konuşma", () => {
  it("sunucu `yedek` dedi: partner hazır konuşmaya geçer, sonraki turlar ve rapor sağlayıcıya gitmez; devre kesici açılmaz", async () => {
    const s = sunucu((task) => ({ task, output: null, yedek: true, model: "", ms: 1, pay: { gun: bugun(), istek: 330, sinir: 400, kalan: 70 } }));
    const gecmis = [{ r: "partner" as const, de: partner.acilis_de }, { r: "learner" as const, de: "Ich hätte gern einen Kaffee." }];
    expect((await partnerYanit(s.api, partner, gecmis)).durum).toBe("hazir");
    expect(s.istek).toHaveLength(1);
    expect(hazirKonusmaMi()).toBe(true);
    expect(aiState(s.api).available).toBe(true);
    expect((await partnerYanit(s.api, partner, gecmis)).durum).toBe("hazir");
    const r = await partnerRaporu(s.api, partner, gecmis);
    expect(r.cevrimdisi).toBe(true);
    expect(s.istek).toHaveLength(1); // yalnız ilk istek: sonrası 0
  });

  it("pay %20 altındayken baştan hazır: sağlayıcı isteği 0", async () => {
    payBildir({ gun: bugun(), istek: 390, sinir: 400, kalan: 10 });
    const s = sunucu(() => { throw new Error("çağrılmamalı"); });
    expect((await partnerYanit(s.api, partner, [{ r: "learner", de: "Zahlen, bitte." }])).durum).toBe("hazir");
    expect((await partnerRaporu(s.api, partner, [{ r: "learner", de: "Zahlen, bitte." }])).cevrimdisi).toBe(true);
    expect(s.istek).toHaveLength(0);
  });

  it("ertesi gün (sahte saat) kendiliğinden yapay zekâya döner", () => {
    yedekBildir(GUN);
    expect(hazirKonusmaMi(T)).toBe(true);
    expect(hazirKonusmaMi(ERTESI)).toBe(false);
    payBildir({ gun: GUN, istek: 400, sinir: 400, kalan: 0 });
    expect(hazirKonusmaMi(ERTESI)).toBe(false);
    expect(kalanYuzde(ERTESI)).toBeNull();
  });

  it("kalıplar sırayla; eşleşme yerel normalleştirmeyle (büyük harf, ä→ae, noktalama, yer tutucu serbest)", () => {
    expect(hazirKalip(partner, 0)).toBe("Ich hätte gern …");
    expect(hazirKalip(partner, partner.hedef_kalip_de.length)).toBeNull();
    expect(hazirEslesir("Ich hätte gern …", "ich haette gern einen Tee")).toBe(true);
    expect(hazirEslesir("Ich hätte gern …", "Ich hätte gern ein Wasser.")).toBe(true);
    expect(hazirEslesir("Was kostet …?", "was kostet der Kuchen")).toBe(true);
    expect(hazirEslesir("Zahlen, bitte.", "zahlen bitte")).toBe(true);
    expect(hazirEslesir("Zahlen, bitte.", "Ich möchte zahlen")).toBe(false);
    expect(hazirEslesir("Ich hätte gern …", "")).toBe(false);
  });
});
