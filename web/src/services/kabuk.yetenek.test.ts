import { afterEach, describe, expect, it } from "vitest";
import { YETENEKLER, YENI_KABUKTA, eklentiAl, eskiKabukNotu, yetenekVar } from "./kabuk.ts";

const kabuk = (Plugins: Record<string, unknown>) => ({ isNativePlatform: () => true, Plugins });
afterEach(() => { delete (globalThis as any).Capacitor; });

describe("K-16 A: yetenek tablosu", () => {
  it("her yeteneğin adı, eklentisi, yöntemi, basamağı ve web yedeği var; kimlikler tekil", () => {
    expect(new Set(YETENEKLER.map((y) => y.id)).size).toBe(YETENEKLER.length);
    for (const y of YETENEKLER) {
      expect(y.ad.length).toBeGreaterThan(2); expect(y.eklenti).toMatch(/^[A-Z]/); expect(y.yontem.length).toBeGreaterThan(1);
      expect(["A", "B", "C"]).toContain(y.basamak); expect(y.yedek).toMatch(/\.$/);
    }
    expect(YETENEKLER.filter((y) => y.basamak === "A").map((y) => y.id)).toEqual(["bildirim", "bildirimEylem", "rozet", "titresim", "durumCubugu", "klavye", "paylas"]);
  });
  it("yetenek: eklenti ve gereken yöntem birlikte varsa var; tarayıcıda yok", () => {
    expect(yetenekVar("rozet", undefined)).toBe(false);
    expect(yetenekVar("rozet", kabuk({ Badge: { set: async () => undefined } }))).toBe(true);
    // eski eklenti: nesne var, yöntem yok
    expect(yetenekVar("bildirimEylem", kabuk({ LocalNotifications: { schedule: async () => undefined } }))).toBe(false);
    expect(yetenekVar("bildirim", kabuk({ LocalNotifications: { schedule: async () => undefined } }))).toBe(true);
  });
  it("varsayılan: window.Capacitor'dan okunur (e2e sahte kabuğu da buradan görünür)", () => {
    (globalThis as any).Capacitor = kabuk({ Haptics: { notification: () => undefined } });
    expect(yetenekVar("titresim")).toBe(true);
    expect(eklentiAl("Haptics")).toBeTruthy();
    expect(eklentiAl("Yok")).toBeUndefined();
  });
  it("kabuk eski satırı: yeni kabuk yayımlanmadıysa hiç yok; yayımlandıysa eksik yetenekler tek cümlede", () => {
    expect(YENI_KABUKTA).toEqual([]);
    expect(eskiKabukNotu(kabuk({}))).toBeNull();
    expect(eskiKabukNotu(undefined, ["canliEtkinlik"])).toBeNull();
    expect(eskiKabukNotu(kabuk({}), ["canliEtkinlik"])).toBe("Telefonundaki uygulama kabuğu eski. Yeni kabukta kilit ekranı sayacı var; kurunca kendiliğinden açılır.");
    expect(eskiKabukNotu(kabuk({}), ["canliEtkinlik", "kisayol", "ekranAcik"])).toBe("Telefonundaki uygulama kabuğu eski. Yeni kabukta ekranı açık tutma, simge kısayolları ve kilit ekranı sayacı var; kurunca kendiliğinden açılır.");
    expect(eskiKabukNotu(kabuk({ LiveActivity: { start: async () => undefined } }), ["canliEtkinlik"])).toBeNull();
  });
});
