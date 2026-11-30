import { describe, expect, it, vi } from "vitest";

const depo = new Map<string, unknown>();
vi.mock("../data/db.ts", () => ({
  getMeta: async (k: string) => depo.get(k),
  setMeta: async (k: string, v: unknown) => { await new Promise((r) => setTimeout(r, 1)); depo.set(k, v); }
}));
const { atifEkle, gosterilenAtiflar } = await import("./atifKayit.ts");

describe("gösterilen eserlerin atfı (PM #351 bakışı md. 1)", () => {
  it("aynı anda gösterilen iki eserin ikisi de kalır, aynısı bir kez yazılır", async () => {
    const a = { yazar: "Ali Örnek", lisans: "Pexels Lisansı", sayfa: "https://www.pexels.com/photo/1", tur: "foto" as const };
    const v = { yazar: "Eser, CC BY 4.0.", lisans: "CC BY 4.0", sayfa: "https://example.org/v", tur: "video" as const };
    await Promise.all([atifEkle(a), atifEkle(v), atifEkle({ ...a })]);
    expect(await gosterilenAtiflar()).toEqual([a, v]);
  });
});
