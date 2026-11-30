import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { SURUM_DESEN, surumCoz, surumOku } from "./surum.ts";

const yanit = (govde: unknown, ok = true) => (async () => ({ ok, json: async () => govde })) as unknown as typeof fetch;

describe("uygulama sürümü (Ayarlar altı)", () => {
  it("yayın adı yalnız biçimi doğruysa ve damga çalışan derlemeyle aynıysa", () => {
    expect(surumCoz({ build: "abc1", surum: "v2-20261130-2", files: [] }, "abc1")).toEqual({ surum: "v2-20261130-2", damga: "abc1" });
    expect(surumCoz({ build: "yeni9", surum: "v2-20261130-3" }, "abc1").surum).toBeNull(); // sunucuda daha yeni yayın
    expect(surumCoz({ build: "abc1", surum: "2026-11-30" }, "abc1").surum).toBeNull();
    expect(surumCoz({ build: "abc1" }, "abc1")).toEqual({ surum: null, damga: "abc1" });
    expect(surumCoz(null, "abc1")).toEqual({ surum: null, damga: "abc1" });
    expect(SURUM_DESEN.test("v2-20261130-12")).toBe(true);
  });
  it("okunamazsa hata atmaz, damga kalır", async () => {
    expect(await surumOku("abc1", yanit({ build: "abc1", surum: "v2-20261130-1" }))).toEqual({ surum: "v2-20261130-1", damga: "abc1" });
    expect(await surumOku("abc1", yanit({}, false))).toEqual({ surum: null, damga: "abc1" });
    expect(await surumOku("abc1", (async () => { throw new Error("çevrimdışı"); }) as unknown as typeof fetch)).toEqual({ surum: null, damga: "abc1" });
  });
});

/** Öğrenciye görünen metinde yol ayracı "›" ya da düz cümle; "→" yok (M1). İzinli: SesDeneme (geliştirici ekranı), auth (yönetici metni),
 * Tanılama günlüğü (`taniYaz`: konuşan → ses eşlemesi; tanı satırı, öğretim metni değil). */
describe("öğrenci metninde ok işareti yok", () => {
  const IZINLI = new Set(["SesDeneme.tsx", "auth.ts"]);
  const kok = join(__dirname, "..");
  const dosyalar = (d: string): string[] => readdirSync(d).flatMap((f) => {
    const y = join(d, f);
    return statSync(y).isDirectory() ? dosyalar(y) : /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !IZINLI.has(f) ? [y] : [];
  });
  // yorumlar atılır: blok, JSX ve satır yorumu (adres içindeki "//" kalır)
  const yorumsuz = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
  it("screens/, ui/ ve services/ altında yorum dışı metinde → yok", () => {
    const bulgu = ["screens", "ui", "services"].flatMap((k) => dosyalar(join(kok, k)))
      .flatMap((y) => yorumsuz(readFileSync(y, "utf8")).split("\n").filter((l) => l.includes("→") && !l.includes("taniYaz(")).map((l) => `${y.slice(kok.length + 1)}: ${l.trim().slice(0, 80)}`));
    expect(bulgu).toEqual([]);
  });
});
