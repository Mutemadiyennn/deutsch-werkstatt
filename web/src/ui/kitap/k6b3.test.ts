/**
 * K-6b3: partner sağlamlığı ve düzeltme üslubu (birim). Yanıtın dört sonucu (tamam · hazır · çevrimdışı · hata), yedi yolun
 * yz katmanındaki karşılığı; düzeltme notunun süzgeci (tur başına en çok bir, tahmin yok, eski sunucu alanı göndermez).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiTasks } from "@dw/shared";
import { resetBreakerForTests } from "../../services/ai.ts";
import { ApiError, YedekHatasi, type Api } from "../../services/api.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";
import { partnerDuzeltme, partnerHatasi, partnerYanit, type Satir } from "./yz.ts";

const partner = ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar).find((a) => a.govde.tur === "partner")!;
const g = partner.govde as Extract<typeof partner.govde, { tur: "partner" }>;
const gecmis: Satir[] = [{ r: "partner", de: g.acilis_de }, { r: "learner", de: "Ich will Kaffee." }];

function sahteApi(cikti: () => unknown, hata?: Error): Api & { n: number } {
  const a = { configured: true, n: 0, health: async () => ({ provider: "gemini" }), usage: async () => ({}), photos: async () => [],
    ai: async () => { a.n++; if (hata) throw hata; return cikti(); } };
  return a as unknown as Api & { n: number };
}

beforeEach(() => { resetBreakerForTests(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("partner yanıtı: yedi yolun yz katmanı", () => {
  it("zaman aşımı → hata (zaman): ekran 'Tekrar dene' ve 'Yapay zekâsız devam' gösterir, çark kalmaz", async () => {
    expect(await partnerYanit(sahteApi(() => null, new ApiError("timeout", "x", true)), g, gecmis)).toEqual({ durum: "hata", neden: "zaman" });
  });
  it("sınır dolması (429 kota, sunucunun yedek cevabı, yapay zekâ kapalı) → hazır konuşma", async () => {
    expect(await partnerYanit(sahteApi(() => null, new ApiError("quota_upstream", "x", false)), g, gecmis)).toEqual({ durum: "hazir" });
    expect(await partnerYanit(sahteApi(() => null, new ApiError("quota_user", "x", false)), g, gecmis)).toEqual({ durum: "hazir" });
    expect(await partnerYanit(sahteApi(() => null, new YedekHatasi()), g, gecmis)).toEqual({ durum: "hazir" });
    expect(partnerHatasi(new ApiError("not_configured", "x", false))).toEqual({ durum: "hazir" });
  });
  it("bozuk çıktı (şemaya uymayan) → hata (bozuk); ekrana ve önbelleğe girmez", async () => {
    expect(await partnerYanit(sahteApi(() => ({ cevap: 1 })), g, gecmis)).toEqual({ durum: "hata", neden: "bozuk" });
  });
  it("sunucu yoğun ya da bağlantı kurulamadı (ağ var) → hata (sunucu); ağ yoksa çevrimdışı ve istek gitmez", async () => {
    expect(await partnerYanit(sahteApi(() => null, new ApiError("upstream_busy", "x", true)), g, gecmis)).toEqual({ durum: "hata", neden: "sunucu" });
    vi.stubGlobal("navigator", { onLine: false });
    const api = sahteApi(() => ({ reply_de: "Ja?", end: false }));
    expect(await partnerYanit(api, g, gecmis)).toEqual({ durum: "cevrimdisi" });
    expect(api.n).toBe(0);
    expect(partnerHatasi(new ApiError("upstream_busy", "x", true))).toEqual({ durum: "cevrimdisi" });
  });
  it("eski sunucu (alan yok) → düzeltme yok, konuşma sürer", async () => {
    expect(await partnerYanit(sahteApi(() => ({ reply_de: "Gern. Mit Milch?", end: false })), g, gecmis))
      .toEqual({ durum: "tamam", reply_de: "Gern. Mit Milch?", end: false, duzeltme: null });
  });
});

describe("düzeltme üslubu: dört durum", () => {
  it("anlaşılır ama hatalı → konuşma sürer + tek satır doğal hâl", async () => {
    const y = await partnerYanit(sahteApi(() => ({ reply_de: "Gern. Mit Milch?", end: false, duzeltme: { tur: "dogal", de: "Ich hätte gern einen Kaffee." } })), g, gecmis);
    expect(y).toEqual({ durum: "tamam", reply_de: "Gern. Mit Milch?", end: false, duzeltme: { tur: "dogal", de: "Ich hätte gern einen Kaffee." } });
  });
  it("anlaşılmadı → iki seçenek; tek seçenek ya da iki aynı seçenek tahmindir ve düşer", () => {
    expect(partnerDuzeltme({ tur: "anlasilmadi", de: "Ich möchte zahlen.", ikinci_de: "Ich möchte bestellen." }, "Ich zahl bestell"))
      .toEqual({ tur: "anlasilmadi", de: "Ich möchte zahlen.", ikinci_de: "Ich möchte bestellen." });
    expect(partnerDuzeltme({ tur: "anlasilmadi", de: "Ich möchte zahlen." }, "x")).toBeNull();
    expect(partnerDuzeltme({ tur: "anlasilmadi", de: "Ich möchte zahlen.", ikinci_de: "ich möchte zahlen" }, "x")).toBeNull();
  });
  it("Türkçe yazdı → Almancası", () => {
    expect(partnerDuzeltme({ tur: "turkce", de: "Ich habe Kopfschmerzen.", ikinci_de: "fazla" }, "Başım ağrıyor")).toEqual({ tur: "turkce", de: "Ich habe Kopfschmerzen." });
  });
  it("emin değil (null) ya da söylenenle aynı (yalnız büyük harf ve noktalama) → düzeltme yok", () => {
    expect(partnerDuzeltme(null, "Ich hätte gern einen Kaffee.")).toBeNull();
    expect(partnerDuzeltme(undefined, "x")).toBeNull();
    expect(partnerDuzeltme({ tur: "dogal", de: "Ich hätte gern einen Kaffee." }, "ich hätte gern einen kaffee")).toBeNull();
  });
  it("sözleşme: alan isteğe bağlı ve tek (tur başına en çok bir düzeltme); eski çıktı da geçerli", () => {
    const s = AiTasks.roleplay_turn.output;
    expect(s.safeParse({ reply_de: "Ja.", end: false }).success).toBe(true);
    expect(s.safeParse({ reply_de: "Ja.", end: false, duzeltme: null }).success).toBe(true);
    expect(s.safeParse({ reply_de: "Ja.", end: false, duzeltme: { tur: "dogal", de: "Ja, gern." } }).success).toBe(true);
    expect(s.safeParse({ reply_de: "Ja.", end: false, duzeltme: [{ tur: "dogal", de: "a" }, { tur: "dogal", de: "b" }] }).success).toBe(false);
    expect(s.safeParse({ reply_de: "Ja.", end: false, duzeltme: { tur: "ders", de: "a" } }).success).toBe(false);
  });
});
