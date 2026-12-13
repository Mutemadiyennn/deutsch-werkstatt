/** K-90: sayfanın güvenlik kuralı (CSP `connect-src`) canlı sesin soket adresini kapsar.
 *  Sahibinin telefonunda (12 Aralık) canlı konuşma "The operation is insecure." ile açılmadı: kural yalnız `https:` diyordu,
 *  WebKit `wss:` adresini kapsam dışı sayıp soket kurucusunda SecurityError fırlatıyor. Sahte soketli testler bunu göremez. */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const oku = (yol: string) => readFileSync(fileURLToPath(new URL(yol, import.meta.url)), "utf8");

describe("CSP connect-src ↔ canlı ses soketi", () => {
  const sayfa = oku("../../index.html");
  const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(sayfa)?.[1] ?? "";
  const baglan = (csp.split(";").map((x) => x.trim()).find((x) => x.startsWith("connect-src ")) ?? "").split(/\s+/).slice(1);
  const sunucu = oku("../../../worker/src/ai/canli.ts");
  const soketler = [...sunucu.matchAll(/"(wss?:\/\/[^"]+)"/g)].map((m) => m[1]!);

  it("sunucunun verdiği soket adresi bulunur ve güvenlidir (wss)", () => {
    expect(soketler.length).toBeGreaterThan(0);
    for (const u of soketler) expect(u.startsWith("wss://")).toBe(true);
  });

  it("her soket adresinin kökeni connect-src içinde yazılıdır (`https:` WebKit'te `wss:` adresini kapsamaz)", () => {
    expect(baglan.length).toBeGreaterThan(0);
    for (const u of soketler) {
      const koken = `wss://${new URL(u).host}`;
      expect(baglan.includes(koken) || baglan.includes("wss:"), `${koken} connect-src içinde yok: ${baglan.join(" ")}`).toBe(true);
    }
  });
});
