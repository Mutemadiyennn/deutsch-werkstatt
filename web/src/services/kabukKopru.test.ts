import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bildirimEylemleriKur, dosyaPaylas, durumCubuguUygula, eylemSifirla, eylemSonucu, EYLEM_TURLERI, GUN_ERTELE_ID, MOLA_ERTELE_ID, rozetYaz, rozetYenile } from "./kabukKopru.ts";
import { db } from "../data/db.ts";

const kabuk = (Plugins: Record<string, unknown>) => { (globalThis as any).Capacitor = { isNativePlatform: () => true, Plugins }; };
beforeEach(() => { eylemSifirla(); });
afterEach(() => { delete (globalThis as any).Capacitor; vi.unstubAllGlobals(); });

describe("K-16 A: bildirim düğmeleri", () => {
  const simdi = new Date(2026, 11, 7, 20, 0);
  it("mola: 'Devam et' açar, '5 dk daha' 5 dakika sonraya aynı metinle kurar", () => {
    const b = { id: 4101, title: "Mola bitti", body: "Sıradaki seansa hazırsan uygulamayı aç.", actionTypeId: "dw-mola" };
    expect(eylemSonucu("devam", b, simdi)).toEqual({ tur: "ac", adres: null });
    expect(eylemSonucu("tap", b, simdi)).toEqual({ tur: "ac", adres: null });
    const s = eylemSonucu("ertele", b, simdi);
    expect(s.tur === "kur" && s.bildirim.id).toBe(MOLA_ERTELE_ID);
    expect(s.tur === "kur" && s.bildirim.schedule.at.getTime() - simdi.getTime()).toBe(5 * 60_000);
    expect(s.tur === "kur" && s.bildirim.title).toBe("Mola bitti");
  });
  it("günlük: 'Devam et' Bugün'e götürür, '1 saat sonra' 60 dakika sonraya kurar; tanımadığı bildirim yok sayılır", () => {
    const b = { id: 7101, title: "Kısa bir tur yeter", body: "x", actionTypeId: "dw-gun" };
    expect(eylemSonucu("devam", b, simdi)).toEqual({ tur: "ac", adres: "#/today" });
    const s = eylemSonucu("ertele", b, simdi);
    expect(s.tur === "kur" && [s.bildirim.id, (s.bildirim.schedule.at.getTime() - simdi.getTime()) / 60_000]).toEqual([GUN_ERTELE_ID, 60]);
    expect(eylemSonucu("ertele", { id: 1 }, simdi)).toEqual({ tur: "yok" });
    expect(eylemSonucu("devam", undefined, simdi)).toEqual({ tur: "yok" });
  });
  it("düğme adları sade Türkçe; açan düğme uygulamayı öne getirir, erteleyen getirmez", () => {
    expect(EYLEM_TURLERI.flatMap((t) => t.actions.map((a) => a.title))).toEqual(["Devam et", "5 dk daha", "Devam et", "1 saat sonra"]);
    expect(EYLEM_TURLERI.every((t) => t.actions[0].foreground && !("foreground" in t.actions[1]))).toBe(true);
  });
  it("kabukta düğme türleri bir kez kaydedilir; ertele dinleyiciden yeni bildirim kurar", async () => {
    let dinle: ((a: { actionId: string; notification?: unknown }) => void) | undefined;
    const L = { schedule: vi.fn(async () => undefined), registerActionTypes: vi.fn(async () => undefined), addListener: vi.fn((_: string, f: typeof dinle) => { dinle = f; }) };
    kabuk({ LocalNotifications: L });
    vi.stubGlobal("location", { hash: "#/ben" });
    const git = vi.fn();
    expect(await bildirimEylemleriKur(git)).toBe(true);
    expect(await bildirimEylemleriKur(git)).toBe(true);
    expect(L.registerActionTypes).toHaveBeenCalledTimes(1);
    expect(L.addListener.mock.calls[0]![0]).toBe("localNotificationActionPerformed");
    dinle!({ actionId: "ertele", notification: { id: 4101, actionTypeId: "dw-mola" } });
    expect(L.schedule.mock.calls[0]![0].notifications[0].id).toBe(MOLA_ERTELE_ID);
    dinle!({ actionId: "devam", notification: { id: 7102, actionTypeId: "dw-gun" } });
    expect(git).toHaveBeenCalledWith("#/today");
  });
  it("eski eklenti (registerActionTypes yok) ya da tarayıcı: hiçbir şey yapmaz, hata atmaz", async () => {
    expect(await bildirimEylemleriKur()).toBe(false);
    kabuk({ LocalNotifications: { schedule: async () => undefined } });
    expect(await bildirimEylemleriKur()).toBe(false);
    kabuk({ LocalNotifications: { schedule: async () => undefined, registerActionTypes: async () => { throw new Error("eski"); }, addListener: () => undefined } });
    expect(await bildirimEylemleriKur()).toBe(false);
  });
});

describe("K-16 A: rozet", () => {
  it("kabukta sayı yazar, 0'da temizler, 999'da durur", async () => {
    const B = { set: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) };
    kabuk({ Badge: B });
    expect(await rozetYaz(14)).toBe("kabuk"); expect(B.set).toHaveBeenLastCalledWith({ count: 14 });
    await rozetYaz(5000); expect(B.set).toHaveBeenLastCalledWith({ count: 999 });
    await rozetYaz(0); expect(B.clear).toHaveBeenCalledTimes(1);
  });
  it("kabuk yoksa web rozeti (varsa); hiçbiri yoksa 'yok'; izin hatası sessiz", async () => {
    expect(await rozetYaz(3)).toBe("yok");
    const setAppBadge = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { setAppBadge });
    expect(await rozetYaz(3)).toBe("web"); expect(setAppBadge).toHaveBeenCalledWith(3);
    kabuk({ Badge: { set: async () => { throw new Error("izin yok"); } } });
    expect(await rozetYaz(3)).toBe("yok");
  });
  it("kitap yolu kapalıyken vadesi gelen tekrar sayısı rozete gider (yalnız vadesi gelmiş sözcükler)", async () => {
    const B = { set: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) };
    kabuk({ Badge: B });
    await db.items.clear();
    const gecmis = "2026-12-01T00:00:00.000Z", gelecek = "2027-01-01T00:00:00.000Z";
    const kart = (id: string, due: string, kind = "lexeme") => ({ itemId: id, kind, passive: { fsrs: { due } }, active: { fsrs: { due: gelecek } } });
    await db.items.bulkPut([kart("a", gecmis), kart("b", gecmis), kart("c", gelecek), kart("d", gecmis, "chunk")] as never[]);
    expect(await rozetYenile(new Date("2026-12-07T12:00:00Z"), false)).toBe(2);
    expect(B.set).toHaveBeenLastCalledWith({ count: 2 });
    await db.items.clear();
  });
});

describe("K-16 A: durum çubuğu ve paylaşım", () => {
  it("koyu temada açık yazı (DARK), açık temada koyu yazı (LIGHT); eklenti yoksa null", async () => {
    expect(await durumCubuguUygula(true)).toBeNull();
    const S = { setStyle: vi.fn(async () => undefined) };
    kabuk({ StatusBar: S });
    expect(await durumCubuguUygula(true)).toBe("DARK");
    expect(await durumCubuguUygula(false)).toBe("LIGHT");
    expect(S.setStyle.mock.calls.map((c) => (c as unknown as [{ style: string }])[0].style)).toEqual(["DARK", "LIGHT"]);
  });
  it("yedek dosyası paylaşım sayfasıyla; paylaşım yoksa false (indirilir), vazgeçerse 'vazgecti'", async () => {
    vi.stubGlobal("navigator", {});
    expect(await dosyaPaylas("{}", "yedek.json")).toBe(false);
    const share = vi.fn(async (_: unknown) => undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });
    expect(await dosyaPaylas("{\"a\":1}", "yedek.json")).toBe(true);
    const v = share.mock.calls[0]![0] as { files: File[] };
    expect(v.files[0]!.name).toBe("yedek.json"); expect(await v.files[0]!.text()).toBe("{\"a\":1}");
    share.mockRejectedValueOnce(Object.assign(new Error("x"), { name: "AbortError" }));
    expect(await dosyaPaylas("{}", "y.json")).toBe("vazgecti");
    share.mockRejectedValueOnce(new Error("NotAllowed"));
    expect(await dosyaPaylas("{}", "y.json")).toBe(false);
  });
});
