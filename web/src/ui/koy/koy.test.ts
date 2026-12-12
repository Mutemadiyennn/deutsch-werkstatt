/** K-14b: açılma kuralı, yıldız kaydı, 6. basamak kaydı, `koy.json` yokken Köy (sahte veri; kitap içeriği yok). */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DwDB, getMeta, useDb } from "../../data/db.ts";
import { KOY_YILDIZ_ANAHTAR, konusmaAdimi, mekanAcik, mekanKartlari, yildizHesapla, type KoyDosya } from "../../core/koyKitap.ts";
import { MERDIVEN_ANAHTAR, type Merdiven } from "../../core/merdiven.ts";
import { yedekAnahtariMi } from "../../core/kitapYol.ts";

const TEKRAR = { surum: 1, seviye: "A1", unite: 2, kelimeler: [], karisik: [], kalip: [
  { adim: "kb-02-A-1", de: "Ich nehme einen Tee.", tr: "Bir çay alayım.", ornek: [] },
  { adim: "kb-02-A-1", de: "Was kostet das?", tr: "Bu ne kadar?", ornek: [] },
] };
vi.mock("../../services/tekrar.ts", async (asil) => ({ ...(await asil<typeof import("../../services/tekrar.ts")>()), tekrarDosyasiVarsa: vi.fn(async () => TEKRAR) }));
const { konusmaBitti, koyOku, yildizOku } = await import("../../services/koyKitap.ts");
const { merdivenOku, dersBitti } = await import("../../services/tekrar.ts");
const { serbestKonusma } = await import("./KoyKitap.tsx");

const kon = (id: string, mekan: string, unite: number, kaliplar = ["Ich nehme einen Tee.", "Was kostet das?", "Danke schön."]) => ({
  id, mekan, paket: `a1-u0${unite}`, adim: "kb-02-A-1", seviye: "A1" as const, unite, ad_tr: "Kafede sipariş", durum_tr: "Kafedesin.", rol_ogrenci_tr: "Müşterisin.",
  rol_partner_tr: "Garsondur.", acilis_de: "Hallo! Was darf es sein?", hedef_kalip_de: kaliplar, en_az_tur: 4, arama: false,
});
const VERI: KoyDosya = { surum: 1, konusmalar: [kon("k1", "kafe", 2), kon("k2", "kafe", 3), kon("k3", "praxis", 9)], mekanlar: [
  { id: "kafe", ad_de: "Café", yer_tr: "Kafe", acilis: { seviye: "A1", unite: 2 }, renk: { yazi: "#F5C98A", zemin: "#3A2A16" }, sahne: "kafe", karakter: "ch:kraus", konusma: ["k1", "k2"] },
  { id: "praxis", ad_de: "Praxis", yer_tr: "Muayenehane", acilis: { seviye: "A1", unite: 9 }, renk: { yazi: "#7BE3D4", zemin: "#12544D" }, sahne: "praxis", karakter: "ch:weber", konusma: ["k3"] },
] };
let n = 0;
beforeEach(() => { useDb(new DwDB(`koy-${n++}`)); });
const G = (d: number) => new Date(2026, 0, 5 + d, 9);

describe("K-14b Köy: açılma kuralı", () => {
  it("mekân ilk konuşmasının ünitesi bitince açılır; kilitli kart neyle açılacağını söyler", () => {
    expect(mekanAcik(VERI.mekanlar[0]!, new Set())).toBe(false);
    expect(mekanAcik(VERI.mekanlar[0]!, new Set(["A1:2"]))).toBe(true);
    const k = mekanKartlari(VERI, new Set(["A1:2"]), {});
    expect(k.map((x) => [x.m.id, x.hal, x.alt])).toEqual([["kafe", "yeni", "1 konuşma · yeni"], ["praxis", "kilitli", "Ders 9 bitince açılır"]]);
  });
  it("açık mekânda yalnız ünitesi biten konuşma oynanır; serbest konuşma kapalı mekânda kurulmaz", () => {
    expect(mekanKartlari(VERI, new Set(["A1:2", "A1:3"]), { k1: { yildiz: 2, kez: 1, son: "" } })[0]).toMatchObject({ hal: "acik", konusma: 2, yildiz: 2, alt: "2 konuşma · 2 yıldız" });
    expect(serbestKonusma(VERI, "praxis", new Set(["A1:2"]))).toBeNull();
    const s = serbestKonusma(VERI, "pazar", new Set(["A1:2"]))!;
    expect(s.hedef_kalip_de.length).toBeGreaterThan(0);
    expect(konusmaAdimi(s).govde.tur).toBe("partner");
  });
});

describe("K-14b Köy: kayıt", () => {
  it("yıldız: kullanılan hedef kalıp oranı, en az bir; en iyisi kalır, kez sayılır; ilerleme yedeğine girer", async () => {
    expect([yildizHesapla(3, 0), yildizHesapla(3, 1), yildizHesapla(3, 2), yildizHesapla(3, 3), yildizHesapla(4, 2)]).toEqual([1, 1, 2, 3, 2]);
    expect((await konusmaBitti(VERI.konusmalar[0]!, ["Ich nehme einen Tee.", "Was kostet das?"], G(0))).yildiz).toBe(2);
    await konusmaBitti(VERI.konusmalar[0]!, [], G(1));
    expect((await yildizOku()).k1).toMatchObject({ yildiz: 2, kez: 2 });
    expect(await getMeta(KOY_YILDIZ_ANAHTAR)).toBeTruthy();
    expect(yedekAnahtariMi(KOY_YILDIZ_ANAHTAR)).toBe(true);
  });
  it("konuşmada kullanılan kalıp merdivende 6. basamağa çıkar; kullanılmayan ve kaydı olmayan değişmez", async () => {
    await dersBitti("a1", 2, [], [0, 1], G(0));
    const r = await konusmaBitti(VERI.konusmalar[0]!, ["ich nehme einen Tee", "Danke schön."], G(1));
    expect(r.basamak6).toBe(1);
    const m: Merdiven = await merdivenOku();
    expect(m["a1:u02:kalip:0"]).toMatchObject({ basamak: 6 });
    expect(m["a1:u02:kalip:0"]!.partner).toBeTruthy();
    expect(Date.parse(m["a1:u02:kalip:0"]!.vade)).toBeGreaterThan(G(7).getTime());
    expect(m["a1:u02:kalip:1"]).toMatchObject({ basamak: 2 });
    expect(Object.keys(m).every((k) => k.startsWith("a1:u02:"))).toBe(true);
    expect(await getMeta(MERDIVEN_ANAHTAR)).toBeTruthy();
  });
  it("raf bağlı değilse ya da koy.json yoksa veri null; Köy yalnız kısayolla çalışır", async () => {
    expect(await koyOku()).toBeNull();
    expect(mekanKartlari({ surum: 1, mekanlar: [], konusmalar: [] }, new Set(), {})).toEqual([]);
  });
});

describe("K-84 Köy: veri gelmese de ekran hazır, etkin olmayan öğe düğme değil", () => {
  it("veri gelmeyince: bekleme satırı kalkınca açılış kapısı bırakılır, ızgara 2 sn içinde görünür", async () => {
    const { acilisKapisiKur } = await import("../../core/acilis.ts");
    const { koyKapiTut, koyIzgaraHazir, KOY_SABIR_MS } = await import("../../screens/Koy.tsx");
    const kareler: (() => void)[] = [];
    const kapi = acilisKapisiKur((f) => { kareler.push(f); });
    const kos = () => { for (let i = 0; i < 10 && kareler.length; i++) kareler.splice(0).forEach((f) => f()); };
    kapi.basla();
    // bekleme satırı çizildi (yerleşim etkisi kapıyı tuttu); dizin bir kare bile geçmeden indi, satır kalktı (temizlik bıraktı)
    const birak = koyKapiTut(kapi);
    expect(kapi.tutanlar()).toEqual(["koy"]);
    birak?.();
    kos();
    expect(kapi.acik()).toBe(true);
    expect(kapi.tutanlar()).toEqual([]);
    // kapı açıldıktan sonra yeniden çizilen satır kapıyı tutmaz
    expect(koyKapiTut(kapi)).toBeUndefined();
    // plan, hata ve boş dizin gelmese de ızgara sabır süresinde görünür; süre gezginin 2 sn kuralının altında
    expect(koyIzgaraHazir({ plan: false, err: false, yok: false, sabir: false })).toBe(false);
    expect(koyIzgaraHazir({ plan: false, err: false, yok: false, sabir: true })).toBe(true);
    expect(KOY_SABIR_MS).toBeLessThan(2000);
  });
  it("etkin olmayan öğe düğme değil: kilitli kart işlevsizse düğme çizilmez; işlevliyse basılır", async () => {
    const { KoyMekanKarti } = await import("../kitap/kit/koy.tsx");
    const { DukkanKarti } = await import("../../screens/Koy.tsx");
    const renk = { yazi: "#F5C98A", zemin: "#3A2A16" };
    const islevsiz = KoyMekanKarti({ id: "kafe", ad: "Café", alt: "Ders 2 bitince açılır", hal: "kilitli", renk, href: "#/koy/m/kafe" }) as { type: unknown; props: Record<string, unknown> };
    expect(islevsiz.type).toBe("div");
    expect(islevsiz.props.onClick).toBeUndefined();
    const bas = vi.fn();
    const islevli = KoyMekanKarti({ id: "kafe", ad: "Café", alt: "Ders 2 bitince açılır", hal: "kilitli", renk, href: "#/koy/m/kafe", onKilitli: bas }) as { type: unknown; props: Record<string, unknown> };
    expect(islevli.type).toBe("button");
    (islevli.props.onClick as () => void)();
    expect(bas).toHaveBeenCalledTimes(1);
    // açık kart bağlantıdır; eski Köy'de kilitli dükkân etkin düğmedir (devre dışı değil) ve dokununca söyler
    expect((KoyMekanKarti({ id: "kafe", ad: "Café", alt: "yeni", hal: "yeni", renk, href: "#/koy/m/kafe" }) as { type: unknown }).type).toBe("a");
    const dukkan = { id: "kafe", ad: "Kafe", alt: "Ders 3 bitince açılır", href: "#/koy/kafe", kilitli: true } as unknown as Parameters<typeof DukkanKarti>[0]["d"];
    const kd = DukkanKarti({ d: dukkan, onKilitli: bas }) as { type: unknown; props: Record<string, unknown> };
    expect(kd.type).toBe("button");
    expect(kd.props.disabled).toBeUndefined();
    (kd.props.onClick as () => void)();
    expect(bas).toHaveBeenCalledTimes(2);
  });
});
