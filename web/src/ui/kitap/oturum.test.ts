import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../services/efekt.ts", () => ({ efekt: vi.fn(), xpUcur: vi.fn(), ustUsteSay: vi.fn((d: boolean) => (d ? 1 : 0)) }));
vi.mock("../../services/haptics.ts", () => ({ haptic: vi.fn() }));

import { efekt, xpUcur } from "../../services/efekt.ts";
import { haptic } from "../../services/haptics.ts";
import { resetBreakerForTests } from "../../services/ai.ts";
import { ApiError, type Api } from "../../services/api.ts";
import { db } from "../../data/db.ts";
import { ACIK_TURLER, degerlendir, dogruCevap, ekranlar, ilerle, konumAnahtari, konumUyar, yeniKonum, type Cevap } from "../../core/kitapOyna.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";
import { konumOku, konumYaz, sonucBildir } from "./oturum.ts";
import { CEVRIMDISI_NOT, nedenSor, partnerRaporu, partnerYanit, yazGeriBildirim } from "./yz.ts";

const A = ORNEK_UNITE.bolumler[0]!;
const adim = (id: string) => ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar).find((a) => a.id === id)!;
const yaz = adim("ek-01-A-02").govde as Extract<ReturnType<typeof adim>["govde"], { tur: "yaz" }>;
const partner = adim("kb-01-A-7").govde as Extract<ReturnType<typeof adim>["govde"], { tur: "partner" }>;

/** sahte sunucu: çağrıları sayar; `hata` verilirse fırlatır */
function sahteApi(cikti: (task: string) => unknown, hata?: Error): Api & { cagri: string[] } {
  const cagri: string[] = [];
  return { configured: true, cagri, health: async () => ({ provider: "gemini" }), usage: async () => ({}), photos: async () => [],
    ai: async (task: string) => { cagri.push(task); if (hata) throw hata; return cikti(task); } } as unknown as Api & { cagri: string[] };
}
const cevrimdisi = () => vi.stubGlobal("navigator", { onLine: false });

beforeEach(() => { vi.mocked(efekt).mockClear(); vi.mocked(haptic).mockClear(); vi.mocked(xpUcur).mockClear(); resetBreakerForTests(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("her doğru ve yanlışta efekt ve titreşim", () => {
  it("doğru: dogru efekti, başarı titreşimi, puan uçuşu; yanlış: yanlis efekti, hata titreşimi", () => {
    sonucBildir({ dogru: true });
    expect(efekt).toHaveBeenLastCalledWith("dogru"); expect(haptic).toHaveBeenLastCalledWith("success"); expect(xpUcur).toHaveBeenCalledWith(10);
    sonucBildir({ dogru: false });
    expect(efekt).toHaveBeenLastCalledWith("yanlis"); expect(haptic).toHaveBeenLastCalledWith("error");
    expect(xpUcur).toHaveBeenCalledTimes(1);
  });
  it("sahte ünitenin bütün kapalı ekranlarında: her doğruda ve her yanlışta bir efekt ve bir titreşim", () => {
    let dogru = 0, yanlis = 0;
    for (const b of ORNEK_UNITE.bolumler) for (const e of ekranlar(b)) {
      const a = b.adimlar[e.adim]!;
      if (ACIK_TURLER.includes(a.govde.tur)) continue;
      sonucBildir(degerlendir(a, e.oge, dogruCevap(a, e.oge))); dogru++;
      const bozuk: Cevap = a.govde.tur === "bosluk" || a.govde.tur === "dikte" ? { tur: a.govde.tur, metin: "xyz" } : a.govde.tur === "sec" ? { tur: "sec", secilen: [] }
        : a.govde.tur === "esle" ? { tur: "esle", ciftler: [] } : a.govde.tur === "sirala" ? { tur: "sirala", sira: [] } : a.govde.tur === "metinde_isaretle" ? { tur: "metinde_isaretle", secilen: ["Am"] }
        : { tur: "tekrarla", duyulan: "xyz" };
      sonucBildir(degerlendir(a, e.oge, bozuk)); yanlis++;
    }
    const efektler = vi.mocked(efekt).mock.calls.map((c) => c[0]);
    const titresim = vi.mocked(haptic).mock.calls.map((c) => c[0]);
    expect(dogru).toBeGreaterThan(10);
    expect(efektler.filter((x) => x === "dogru").length).toBe(dogru);
    expect(efektler.filter((x) => x === "yanlis").length).toBe(yanlis);
    expect(titresim.filter((x) => x === "success").length).toBe(dogru);
    expect(titresim.filter((x) => x === "error").length).toBe(yanlis);
  });
  it("açık uçlu sonuçta efekt yok, yalnız seçim titreşimi", () => {
    sonucBildir({ dogru: null });
    expect(efekt).not.toHaveBeenCalled(); expect(haptic).toHaveBeenCalledWith("selection");
  });
});

describe("ilerleme: oturum kapanıp açılınca kaldığı adımdan sürer", () => {
  it("dört ekran sonra yazılan konum yeni oturumda okunur; sıradaki ekran beşinci", async () => {
    await db.meta.clear();
    const anahtar = konumAnahtari("ornek", 1, "A"); const d = ekranlar(A);
    let k = yeniKonum(1);
    for (let i = 0; i < 4; i++) { const e = d[k.ekran]!; const a = A.adimlar[e.adim]!; k = ilerle(k, d, A.adimlar, degerlendir(a, e.oge, dogruCevap(a, e.oge))); await konumYaz(anahtar, k); }
    // "oturum kapandı": bellekte hiçbir şey yok; yalnız depodan
    const geri = konumUyar(await konumOku(anahtar), d.length)!;
    expect(geri.ekran).toBe(4);
    expect(A.adimlar[d[geri.ekran]!.adim]!.id).toBe("kb-01-A-1b");
    expect(geri.puan).toBe(k.puan);
    expect(Object.keys(geri.sonuc)).toHaveLength(4);
  });
  it("bozuk kayıt yok sayılır (baştan başlar); başka bölümün kaydı karışmaz", async () => {
    await db.meta.put({ key: konumAnahtari("ornek", 1, "TEST"), value: { ekran: "x" } });
    expect(await konumOku(konumAnahtari("ornek", 1, "TEST"))).toBeUndefined();
    expect(await konumOku(konumAnahtari("ornek", 2, "A"))).toBeUndefined();
  });
});

describe("internet yokken yaz, partner ve Neden? bozulmaz", () => {
  it("Neden?: çevrimdışıyken sunucuya gidilmez, 'çevrimiçi olunca' durumu döner; bağlantı hatasında da", async () => {
    cevrimdisi();
    const api = sahteApi(() => ({ tr: "x", note_tr: "y", examples: [] }));
    expect(await nedenSor(api, "hätte", "Boşluğu doldur.")).toEqual({ durum: "cevrimdisi" });
    expect(api.cagri).toEqual([]);
    vi.unstubAllGlobals();
    const kopuk = sahteApi(() => null, new ApiError("upstream_busy", "Bağlantı kurulamadı.", true));
    expect(await nedenSor(kopuk, "hätte", "")).toEqual({ durum: "cevrimdisi" });
    expect(CEVRIMDISI_NOT).toContain("çevrimiçi olunca");
    const tamam = sahteApi(() => ({ tr: "sahip olurdum", note_tr: "Kibar istek kalıbı.", examples: [] }));
    expect(await nedenSor(tamam, "hätte", "")).toMatchObject({ durum: "tamam", note_tr: "Kibar istek kalıbı." });
  });
  it("yaz: çevrimdışıyken model cevap ve eksik zorunlu kelimeler yerelde; sunucu hatasında da", async () => {
    cevrimdisi();
    const api = sahteApi(() => ({}));
    const r = await yazGeriBildirim(api, yaz, "Kafede sipariş ver.", "Ein Kaffee, bitte.");
    expect(r).toMatchObject({ model_de: yaz.model_de, eksik: ["hätte gern"], cevrimdisi: true });
    expect(r.geri).toBeUndefined(); expect(api.cagri).toEqual([]);
    vi.unstubAllGlobals();
    const r2 = await yazGeriBildirim(sahteApi(() => null, new ApiError("timeout", "Zaman aşımı.", true)), yaz, "Kafede sipariş ver.", "Ich hätte gern Tee.");
    expect(r2).toMatchObject({ eksik: [], cevrimdisi: true });
  });
  it("partner: çevrimdışıyken yanıt istenmez, prova yerelde sürer; rapor hedef kalıpları yerelde ölçer", async () => {
    cevrimdisi();
    const api = sahteApi(() => ({ reply_de: "Gern.", end: false }));
    const gecmis = [{ r: "partner" as const, de: partner.acilis_de }, { r: "learner" as const, de: "Ich hätte gern einen Tee." }];
    expect(await partnerYanit(api, partner, gecmis)).toEqual({ durum: "cevrimdisi" });
    const rapor = await partnerRaporu(api, partner, [...gecmis, { r: "learner", de: "Was kostet der Tee?" }, { r: "learner", de: "Danke." }]);
    expect(api.cagri).toEqual([]);
    expect(rapor.cevrimdisi).toBe(true);
    expect(rapor.kaliplar.map((k) => k.kullandi)).toEqual([true, true, false]);
    expect(rapor.ozet).toContain("2");
  });
  it("partner çevrimiçi: yanıt ve en çok üç düzeltmeli rapor sunucudan", async () => {
    const api = sahteApi((t) => t === "roleplay_turn" ? { reply_de: "Gern. Sonst noch etwas?", end: false }
      : { goals: [], strengths_tr: ["Kibar başladın."], fixes: [1, 2, 3].map((i) => ({ said: `s${i}`, better: `b${i}`, why_tr: `w${i}` })), english_fallbacks: 0, gaps_de: [], summary_tr: "İyi. Kısa kaldın. Üçüncü cümle." });
    const g = [{ r: "partner" as const, de: partner.acilis_de }, { r: "learner" as const, de: "Ich hätte gern einen Tee." }];
    expect(await partnerYanit(api, partner, g)).toMatchObject({ durum: "tamam", reply_de: "Gern. Sonst noch etwas?" });
    const r = await partnerRaporu(api, partner, g);
    expect(r.duzeltmeler).toHaveLength(3); expect(r.ozet).toBe("İyi. Kısa kaldın.");
    expect(api.cagri).toEqual(["roleplay_turn", "feedback_tr"]);
  });
});
