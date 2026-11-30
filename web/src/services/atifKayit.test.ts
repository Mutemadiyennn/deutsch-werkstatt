import { describe, expect, it, vi } from "vitest";

const depo = new Map<string, unknown>();
vi.mock("../data/db.ts", () => ({
  getMeta: async (k: string) => depo.get(k),
  setMeta: async (k: string, v: unknown) => { await new Promise((r) => setTimeout(r, 1)); depo.set(k, v); }
}));
const { atifEkle, gosterilenAtiflar, ATIF_EN_COK, videoAtfi } = await import("./atifKayit.ts");

describe("gösterilen eserlerin atfı (PM #351 bakışı md. 1)", () => {
  it("aynı anda gösterilen iki eserin ikisi de kalır, aynısı bir kez yazılır", async () => {
    const a = { yazar: "Ali Örnek", lisans: "Pexels Lisansı", sayfa: "https://www.pexels.com/photo/1", tur: "foto" as const };
    const v = { yazar: "Eser, CC BY 4.0.", lisans: "CC BY 4.0", sayfa: "https://example.org/v", tur: "video" as const };
    await Promise.all([atifEkle(a), atifEkle(v), atifEkle({ ...a })]);
    expect(await gosterilenAtiflar()).toEqual([a, v]);
  });
  it("üst sınır: en yeni ATIF_EN_COK kayıt kalır, yinelenen yok; kayıtlı eser yeniden yazılmaz, düşmüş eser en yeni olarak döner (inceleme #351 P2-4)", async () => {
    depo.clear();
    const f = (i: number) => ({ yazar: `Yazar ${i}`, lisans: "Pexels Lisansı", sayfa: `https://www.pexels.com/photo/${i}`, tur: "foto" as const });
    for (let i = 0; i < ATIF_EN_COK + 25; i++) await atifEkle(f(i));
    let l = await gosterilenAtiflar();
    expect(l).toHaveLength(ATIF_EN_COK);
    expect(l[0]).toEqual(f(25));
    expect(l.at(-1)).toEqual(f(ATIF_EN_COK + 24));
    await atifEkle(f(30));
    expect(await gosterilenAtiflar()).toEqual(l);
    await atifEkle(f(0));
    l = await gosterilenAtiflar();
    expect(l).toHaveLength(ATIF_EN_COK);
    expect(l[0]).toEqual(f(26));
    expect(l.at(-1)).toEqual(f(0));
    expect(new Set(l.map((x) => x.sayfa)).size).toBe(l.length);
  });
  it("video atfı: lisans bağlantısı ve 'kesit' notu (inceleme #351 P2-5)", () => {
    const a = videoAtfi({ atif: "Eser, CC BY 4.0.", lisans: "CC BY 4.0", url: "https://example.org/v", bas_sn: 12, bit_sn: 95.5 });
    expect(a).toEqual({ yazar: "Eser, CC BY 4.0.", lisans: "CC BY 4.0", lisans_url: "https://creativecommons.org/licenses/by/4.0/", sayfa: "https://example.org/v", tur: "video", not: "kesit 0:12–1:35" });
    expect(videoAtfi({ atif: "x", lisans: "kendi", url: "https://e.org", bas_sn: 0, bit_sn: 5 }).lisans_url).toBeNull();
  });
});
