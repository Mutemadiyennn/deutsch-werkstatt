/**
 * K-6b: "Öğretmene sor" ve "Bir tane daha" — girdi (ad ve kitap adı yok), önbellek (aynı soru sağlayıcıya bir kez), çevrimdışı,
 * hata, eski sunucu (görev tanınmıyor → oturum boyu gizli), `yok`, ek adımın biçimi ve belirteç tahmini.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiTasks } from "@dw/shared";
import { resetBreakerForTests } from "../../services/ai.ts";
import { ApiError, type Api } from "../../services/api.ts";
import { db } from "../../data/db.ts";
import { degerlendir, dogruCevap } from "../../core/kitapOyna.ts";
import { birDahaGirdisi, birDahaUygun, cevapParagraflari, ekAdim, EK_SINIR, HAZIR_SORULAR, maddeCumlesi, SORU_EN_COK, soruGirdisi } from "../../core/kitapYardim.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";
import { birTaneDaha, gorevAcik, ogretmeneSor, yardimSifirla } from "./yz.ts";
import { sorHali } from "./kit/OgretmeneSor.tsx";

const adim = (id: string) => ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar).find((a) => a.id === id)!;
const bosluk = adim("kb-01-A-1a");
const sec = adim("kb-01-A-1b");

function sahteApi(cikti: (task: string) => unknown, hata?: Error): Api & { cagri: { task: string; vars: unknown }[] } {
  const cagri: { task: string; vars: unknown }[] = [];
  return { configured: true, cagri, health: async () => ({ provider: "gemini" }), usage: async () => ({}), photos: async () => [],
    ai: async (task: string, vars: unknown) => { cagri.push({ task, vars }); if (hata) throw hata; return cikti(task); } } as unknown as Api & { cagri: { task: string; vars: unknown }[] };
}
const CEVAP = { cevap_tr: "Burada kibar bir istek var. Bu yüzden möchte kullanılır. Türkçedeki 'isterim' gibi düşün, ama daha kibar.", ornek_de: "Ich möchte einen Tee, bitte.", ornek_tr: "Bir çay istiyorum, lütfen." };

beforeEach(async () => { resetBreakerForTests(); yardimSifirla(); await db.aicache.clear(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("Öğretmene sor: girdi", () => {
  it("adımın metninden kurulur; öğrencinin adı ve kitap adı yok; sözleşmeye uyar; soru 200'de kesilir", () => {
    const g = soruGirdisi(bosluk, 0, "Neden bu cevap?", "möchte", "will");
    expect(AiTasks.ogretmene_sor.input.safeParse(g).success).toBe(true);
    const metin = JSON.stringify(g);
    expect(metin).not.toContain("{name}");
    expect(metin).not.toContain(ORNEK_UNITE.baslik_de);
    expect(g.cumle_de).toContain("…");
    expect(soruGirdisi(bosluk, 0, "x".repeat(260)).soru_tr.length).toBe(SORU_EN_COK);
    expect(soruGirdisi(bosluk, 0, "Neden?").ogrenci_cevap).toBeUndefined();
  });
  it("her türde maddenin cümlesi boş değil (sahte ünitenin bütün adımları)", () => {
    for (const a of ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar)) if (a.govde.tur !== "bilgi") expect(maddeCumlesi(a, 0).length, a.id).toBeGreaterThan(0);
  });
  it("girdi belirteci tahmini ≤ 500 (dört karakter bir belirteç; en uzun alanlarla)", () => {
    const g = soruGirdisi({ yonerge_tr: "y".repeat(400), govde: bosluk.govde }, 0, "s".repeat(300), "d".repeat(300), "o".repeat(300));
    expect(Math.ceil(JSON.stringify(g).length / 4)).toBeLessThanOrEqual(500);
  });
  it("cevap iki kısa paragraf, en çok 60 sözcük", () => {
    const p = cevapParagraflari(CEVAP.cevap_tr);
    expect(p).toHaveLength(2);
    const uzun = cevapParagraflari(Array.from({ length: 90 }, (_, i) => `kelime${i}${i % 10 === 9 ? "." : ""}`).join(" "));
    expect(uzun.join(" ").split(/\s+/).length).toBeLessThanOrEqual(60);
    expect(cevapParagraflari("Tek cümle.")).toEqual(["Tek cümle."]);
  });
  it("üç hazır soru", () => { expect(HAZIR_SORULAR).toHaveLength(3); });
});

describe("Öğretmene sor: yollar", () => {
  it("cevap → iki paragraf + örnek; aynı soru ikinci kez sağlayıcıya gitmez (istek 1)", async () => {
    const api = sahteApi(() => CEVAP);
    const g = soruGirdisi(bosluk, 0, "Neden bu cevap?", "möchte");
    const r1 = await ogretmeneSor(api, g);
    expect(r1).toMatchObject({ durum: "tamam", ornek_de: CEVAP.ornek_de, ornek_tr: CEVAP.ornek_tr });
    if (r1.durum === "tamam") expect(r1.paragraflar).toHaveLength(2);
    const r2 = await ogretmeneSor(api, g);
    expect(r2).toEqual(r1);
    expect(api.cagri.filter((c) => c.task === "ogretmene_sor")).toHaveLength(1);
  });
  it("çevrimdışı: istek yok, cevrimdisi", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const api = sahteApi(() => CEVAP);
    expect(await ogretmeneSor(api, soruGirdisi(bosluk, 0, "Neden?"))).toEqual({ durum: "cevrimdisi" });
    expect(api.cagri).toHaveLength(0);
  });
  it("hata: tek cümle ileti; şemaya uymayan çıktı da hata (ekrana girmez)", async () => {
    const r = await ogretmeneSor(sahteApi(() => null, new ApiError("timeout", "Zaman aşımı.", true)), soruGirdisi(bosluk, 0, "Neden?"));
    expect(r).toMatchObject({ durum: "hata" });
    const bozuk = await ogretmeneSor(sahteApi(() => ({ cevap_tr: "" })), soruGirdisi(bosluk, 0, "Başka?"));
    expect(bozuk).toMatchObject({ durum: "hata" });
  });
  it("eski sunucu (görev tanınmıyor): tanimsiz; iki düğme oturum boyu gizli, yeniden sorulmaz", async () => {
    const api = sahteApi(() => null, new ApiError("invalid_request", "Geçersiz istek.", false));
    expect(gorevAcik("ogretmene_sor")).toBe(true);
    expect(await ogretmeneSor(api, soruGirdisi(bosluk, 0, "Neden?"))).toEqual({ durum: "tanimsiz" });
    expect(gorevAcik("ogretmene_sor")).toBe(false);
    expect(await ogretmeneSor(api, soruGirdisi(sec, 0, "Neden?"))).toEqual({ durum: "tanimsiz" });
    expect(api.cagri).toHaveLength(1);
    // iki görev aynı sunucu sürümüyle geldi: biri tanınmıyorsa ikisi birlikte gizlenir, ikincisi hiç sorulmaz
    expect(gorevAcik("bir_tane_daha")).toBe(false);
    expect(await birTaneDaha(api, birDahaGirdisi(bosluk, 0, ORNEK_UNITE.kelimeler)!)).toEqual({ durum: "tanimsiz" });
    expect(api.cagri).toHaveLength(1);
    yardimSifirla();
    expect(await birTaneDaha(api, birDahaGirdisi(sec, 0, ORNEK_UNITE.kelimeler)!)).toEqual({ durum: "tanimsiz" });
    expect(gorevAcik("ogretmene_sor")).toBe(false);
    expect(api.cagri).toHaveLength(2);
  });
  it("çekmecenin yedi durumu ayrı", () => {
    expect(sorHali("", null)).toBe("bos");
    expect(sorHali("Neden?", null)).toBe("yaziyor");
    expect(sorHali("Neden?", "bekliyor")).toBe("bekliyor");
    expect(sorHali("Neden?", "uzun")).toBe("uzun");
    expect(sorHali("Neden?", { durum: "tamam", paragraflar: ["a"], ornek_de: "b", ornek_tr: "c" })).toBe("cevap");
    expect(sorHali("Neden?", { durum: "hata", ileti: "x" })).toBe("hata");
    expect(sorHali("", { durum: "cevrimdisi" })).toBe("cevrimdisi");
  });
});

describe("Bir tane daha", () => {
  it("yalnız boşluk ve tek cevaplı seçimde; girdi sözleşmeye uyar, ad ve kitap adı yok", () => {
    expect(birDahaUygun(bosluk.govde)).toBe(true);
    expect(birDahaUygun(sec.govde)).toBe(true);
    expect(birDahaUygun(adim("kb-01-A-7").govde)).toBe(false);
    for (const a of [bosluk, sec]) {
      const g = birDahaGirdisi(a, 0, ORNEK_UNITE.kelimeler)!;
      expect(AiTasks.bir_tane_daha.input.safeParse(g).success, a.id).toBe(true);
      expect(JSON.stringify(g)).not.toContain("{name}");
      expect(JSON.stringify(g)).not.toContain(ORNEK_UNITE.baslik_de);
      expect(Math.ceil(JSON.stringify(g).length / 4)).toBeLessThanOrEqual(700);
    }
    // ünitenin kelime listesi yoksa maddenin kendi kelimeleri
    expect(birDahaGirdisi(bosluk, 0, [])!.kelimeler.length).toBeGreaterThan(0);
  });
  it("gelen madde aynı gövdeyle tek maddelik ek adım; kırpımsız; değerlendirme çalışır; sınır 3", async () => {
    const madde = { tur: "bosluk" as const, once: "Ich", sonra: "einen Kaffee.", kabul: ["möchte"], tr: "Bir kahve istiyorum." };
    const api = sahteApi(() => madde);
    const r = await birTaneDaha(api, birDahaGirdisi(bosluk, 0, ORNEK_UNITE.kelimeler)!);
    expect(r).toEqual({ durum: "tamam", madde });
    const ek = ekAdim(bosluk, madde, 1);
    expect(ek.govde.tur).toBe("bosluk");
    expect(ek.kutu).toBeUndefined(); expect(ek.medya).toBeUndefined();
    expect(ek.id).toBe(bosluk.id);
    expect(degerlendir(ek, 0, dogruCevap(ek, 0)).dogru).toBe(true);
    const s = ekAdim(sec, { tur: "sec", soru_de: "Was ___ Sie?", secenekler: ["möchten", "möchte"], dogru: [0], tr: "Ne istersiniz?" }, 2);
    expect(degerlendir(s, 0, dogruCevap(s, 0)).dogru).toBe(true);
    expect(EK_SINIR).toBe(3);
  });
  it("`yok` → yok; çevrimdışı istek yok; hata", async () => {
    expect(await birTaneDaha(sahteApi(() => ({ yok: true })), birDahaGirdisi(bosluk, 0)!)).toEqual({ durum: "yok" });
    vi.stubGlobal("navigator", { onLine: false });
    const api = sahteApi(() => ({ yok: true }));
    expect(await birTaneDaha(api, birDahaGirdisi(sec, 0)!)).toEqual({ durum: "cevrimdisi" });
    expect(api.cagri).toHaveLength(0);
    vi.unstubAllGlobals();
    expect(await birTaneDaha(sahteApi(() => null, new ApiError("internal", "x", true)), birDahaGirdisi(sec, 0)!)).toEqual({ durum: "hata" });
  });
});
