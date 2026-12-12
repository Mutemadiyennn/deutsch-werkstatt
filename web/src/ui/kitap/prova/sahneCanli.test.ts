/**
 * K-19c ünite sonu sesli sınavı: canlı kip · düşüş · tek rapor çağrısı · en çok üç düzeltme · emin değilse boş.
 * Gerçek istemci (`createApi`) sahte fetch ile; canlı taşıyıcı birim testinde yoktur (kip seçimi saf işlevle sınanır).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { CanliRolKarti } from "@dw/shared";
import { createApi, type Api } from "../../../services/api.ts";
import { resetBreakerForTests } from "../../../services/ai.ts";
import type { RolGorevT } from "../../../core/rolProva.ts";
import { eminDuzeltmeler, sahneKipi, sahneRaporu, sinavKarti, SAHNE_CANLI_MS, SINAV_GOREVLISI } from "./UniteSahnesi.tsx";

const G: RolGorevT = {
  hedef_tr: "Kendini tanıt", gorev_tr: "Kendini tanıt: adın, nereden geldiğin ve nerede oturduğun.",
  beklenen_kalip_de: ["Ich heiße", "Ich komme aus", "Ich wohne in"], ornek_de: "Ich heiße Jonas. Ich komme aus Graz. Ich wohne in Linz.", sure_sn: 45
};
const DOKUM = [
  { r: "partner" as const, de: "Guten Tag! Wir fangen an. Erzählen Sie bitte." },
  { r: "learner" as const, de: "Ich heiße Jonas. Ich komme von Graz." },
  { r: "partner" as const, de: "Und wo wohnen Sie?" },
  { r: "learner" as const, de: "Ich wohne in Linz seit zwei Jahre." }
];
const fix = (said: string, better: string, why_tr = "Kısa neden.") => ({ said, better, why_tr });

function sunucu(govde: (task: string) => { status?: number; body: unknown }) {
  const istek: string[] = [];
  const api = createApi({ base: "https://api.e2e.test", token: async () => "t", fetch: (async (_u: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { task: string }; istek.push(b.task);
    const y = govde(b.task);
    return new Response(JSON.stringify(y.body), { status: y.status ?? 200, headers: { "Content-Type": "application/json" } });
  }) as unknown as typeof fetch });
  return { api: api as Api, istek };
}
const rapor = (fixes: ReturnType<typeof fix>[]) => ({ task: "feedback_tr", model: "m", ms: 3,
  output: { goals: [], strengths_tr: ["İyi başladın."], fixes, english_fallbacks: 0, gaps_de: [], summary_tr: "Tamam." } });

beforeEach(() => { resetBreakerForTests(); });

describe("K-19c sesli sınav", () => {
  it("canlı kip: seçilen ve taşıyıcısı olan sahne canlı açılır; görevlinin rol kartı şemaya uyar, ad gitmez", () => {
    expect(sahneKipi({ secim: "canli", tasiyici: true, toplamMs: 0, dusus: null })).toBe("canli");
    const k = sinavKarti(G, "Frau");
    expect(CanliRolKarti.safeParse(k).success).toBe(true);
    expect(JSON.stringify(k).length).toBeLessThanOrEqual(1500);
    expect(k.hedef_kaliplar).toEqual(G.beklenen_kalip_de);
    expect(k.kim).toBe(SINAV_GOREVLISI.kim);
    expect(k.hitap_de).toBe("Frau");
    expect(SINAV_GOREVLISI.kim).not.toBe("brezi");
    // uzun görev de sınırı aşmaz
    expect(CanliRolKarti.safeParse(sinavKarti({ ...G, gorev_tr: "x".repeat(2000) })).success).toBe(true);
    expect(CanliRolKarti.safeParse(sinavKarti({ ...G, gorev_tr: "ü".repeat(2000), beklenen_kalip_de: Array.from({ length: 8 }, (_, i) => `${i}${"a".repeat(130)}`) })).success).toBe(true);
  });

  it("düşüş: taşıyıcı yoksa, hata olduysa, 8 dakika dolduysa ya da kayıt seçildiyse bugünkü kayıt kipi", () => {
    expect(sahneKipi({ secim: "canli", tasiyici: false, toplamMs: 0, dusus: null })).toBe("kayit");
    expect(sahneKipi({ secim: "canli", tasiyici: true, toplamMs: 0, dusus: "baglanti_yok" })).toBe("kayit");
    expect(sahneKipi({ secim: "canli", tasiyici: true, toplamMs: 0, dusus: "izin_yok" })).toBe("kayit");
    expect(sahneKipi({ secim: "canli", tasiyici: true, toplamMs: SAHNE_CANLI_MS, dusus: null })).toBe("kayit");
    expect(sahneKipi({ secim: "canli", tasiyici: true, toplamMs: SAHNE_CANLI_MS - 1, dusus: null })).toBe("canli");
    expect(sahneKipi({ secim: "kayit", tasiyici: true, toplamMs: 0, dusus: null })).toBe("kayit");
  });

  it("rapor çağrısı tek: konuşma bitince yazı dökümüyle bir feedback_tr; öğrenci konuşmadıysa ya da yapay zekâ yoksa çağrı 0", async () => {
    const s = sunucu(() => ({ body: rapor([fix("Ich komme von Graz", "Ich komme aus Graz.", "Ülkeden, şehirden gelince 'aus'.")]) }));
    const d = await sahneRaporu(s.api, G, DOKUM);
    expect(s.istek).toEqual(["feedback_tr"]);
    expect(d).toEqual([{ said: "Ich komme von Graz", better: "Ich komme aus Graz.", why_tr: "Ülkeden, şehirden gelince 'aus'." }]);
    expect(await sahneRaporu(s.api, G, DOKUM.filter((x) => x.r === "partner"))).toEqual([]);
    expect(await sahneRaporu(undefined, G, DOKUM)).toEqual([]);
    expect(await sahneRaporu({ configured: false } as unknown as Api, G, DOKUM)).toEqual([]);
    expect(s.istek).toHaveLength(1);
  });

  it("düzeltme en çok üç; aynı cümle iki kez gelmez", () => {
    const ogrenci = "Ich heiße Jonas. Ich komme von Graz. Ich wohne in Linz seit zwei Jahre. Ich habe Hund. Ich bin gehen.";
    const d = eminDuzeltmeler([
      fix("Ich komme von Graz", "Ich komme aus Graz."), fix("ich komme von graz.", "Ich komme aus Graz."),
      fix("seit zwei Jahre", "seit zwei Jahren"), fix("Ich habe Hund", "Ich habe einen Hund."), fix("Ich bin gehen", "Ich gehe.")
    ], ogrenci);
    expect(d).toHaveLength(3);
    expect(d.map((x) => x.better)).toEqual(["Ich komme aus Graz.", "seit zwei Jahren", "Ich habe einen Hund."]);
  });

  it("emin değilse boş: söylenmemiş cümleyi düzelten, aynısını öneren, boş ya da bozuk rapor düzeltme vermez", async () => {
    const ogrenci = "Ich heiße Jonas. Ich wohne in Linz.";
    expect(eminDuzeltmeler([fix("Ich komme von Wien", "Ich komme aus Wien."), fix("Ich heiße Jonas", "Ich heiße Jonas."), fix("", "Hallo."), fix("Ich wohne", "")], ogrenci)).toEqual([]);
    // sözcüğün parçası eşleşme sayılmaz
    expect(eminDuzeltmeler([fix("wohn", "wohne")], ogrenci)).toEqual([]);
    const bozuk = sunucu(() => ({ body: { task: "feedback_tr", model: "m", ms: 3, output: { fixes: "yok" } } }));
    expect(await sahneRaporu(bozuk.api, G, DOKUM)).toEqual([]);
    resetBreakerForTests();
    const hata = sunucu(() => ({ status: 500, body: { error: { code: "internal", message_tr: "Sunucu yanıt vermiyor." } } }));
    expect(await sahneRaporu(hata.api, G, DOKUM)).toEqual([]);
    expect(hata.istek).toHaveLength(1);
  });
});
