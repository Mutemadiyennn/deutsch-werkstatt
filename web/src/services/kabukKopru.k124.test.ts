import { afterEach, describe, expect, it, vi } from "vitest";

const durum = vi.hoisted(() => ({ sayi: 12, bekleyen: 7, bitti: false }));
vi.mock("./tekrar.ts", () => ({ isinmaDurumu: vi.fn(async () => ({ ...durum })) }));

import { rozetYenile } from "./kabukKopru.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const kabuk = (Plugins: Record<string, unknown>) => { (globalThis as any).Capacitor = { isNativePlatform: () => true, Plugins }; };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
afterEach(() => { delete (globalThis as any).Capacitor; vi.unstubAllGlobals(); });

describe("K-124: uygulama rozeti kitap yolunu sayar", () => {
  it("kitap yolu açıkken rozet bugünkü ısınmada bekleyen sayıyı yazar", async () => {
    const B = { set: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) };
    kabuk({ Badge: B });
    Object.assign(durum, { bekleyen: 7, bitti: false });
    expect(await rozetYenile(new Date("2026-12-07T12:00:00Z"), true)).toBe(7);
    expect(B.set).toHaveBeenLastCalledWith({ count: 7 });
  });
  it("ısınma bugün bittiyse rozet 0 (temizlenir)", async () => {
    const B = { set: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) };
    kabuk({ Badge: B });
    Object.assign(durum, { bekleyen: 7, bitti: true });
    expect(await rozetYenile(new Date("2026-12-07T12:00:00Z"), true)).toBe(0);
    expect(B.clear).toHaveBeenCalledTimes(1);
  });
});
