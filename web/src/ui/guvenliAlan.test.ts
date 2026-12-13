/**
 * K-93: güvenli alan (çentik ve ev çubuğu) yalnız `styles.css`'teki `--safe-top` / `--safe-bottom` değişkenlerinden okunur.
 * Bir ekran `env(safe-area-inset-…)`'i doğrudan okursa (a) `.app` payıyla birlikte üstte iki kez sayılır, (b) testler göremez
 * (Playwright'ta env() 0 döner; testler güvenli alanı değişkenle taklit eder). İzinli iki biçim: değişkenin tanımı ve
 * `var(--safe-top, env(…))` yedeği.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("..", import.meta.url));

function cssDosyalari(dizin: string): string[] {
  return readdirSync(dizin).flatMap((ad) => {
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) return ad === "node_modules" ? [] : cssDosyalari(yol);
    return ad.endsWith(".css") ? [yol] : [];
  });
}

/** bir CSS metninde izinsiz `env(safe-area-inset` geçişleri: "dosya:satır" listesi */
function izinsizGecisler(dosya: string, metin: string): string[] {
  const bulgu: string[] = [];
  const tanimDosyasi = dosya === "styles.css";
  metin.split("\n").forEach((satir, i) => {
    const re = /env\(\s*safe-area-inset/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(satir))) {
      const once = satir.slice(0, m.index);
      const yedek = /var\(\s*--safe-(top|bottom)\s*,\s*$/.test(once);
      const tanim = tanimDosyasi && /--safe-(top|bottom)\s*:\s*$/.test(once);
      if (!yedek && !tanim) bulgu.push(`${dosya}:${i + 1}`);
    }
  });
  return bulgu;
}

describe("güvenli alan yalnız değişkenden okunur (K-93)", () => {
  it("izin denetimi: tanım ve yedek geçer, doğrudan okuma düşer", () => {
    expect(izinsizGecisler("styles.css", ":root { --safe-top: env(safe-area-inset-top, 0px); --safe-bottom: env(safe-area-inset-bottom, 0px); }")).toEqual([]);
    expect(izinsizGecisler("a.css", ".x { padding-top: calc(var(--safe-top, env(safe-area-inset-top, 0)) + 4px); }")).toEqual([]);
    expect(izinsizGecisler("a.css", ".x { --safe-top: env(safe-area-inset-top); }")).toEqual(["a.css:1"]);
    expect(izinsizGecisler("a.css", ".x {}\n.y { padding: calc(env(safe-area-inset-top, 0px) + 16px) 0 calc(env(safe-area-inset-bottom, 0px) + 8px); }"))
      .toEqual(["a.css:2", "a.css:2"]);
  });

  it("web/src altındaki hiçbir stil dosyası güvenli alanı doğrudan okumaz", () => {
    const dosyalar = cssDosyalari(SRC);
    expect(dosyalar.length).toBeGreaterThan(5);
    expect(dosyalar.some((d) => relative(SRC, d) === "styles.css")).toBe(true);
    const bulgu = dosyalar.flatMap((d) => izinsizGecisler(relative(SRC, d).split("\\").join("/"), readFileSync(d, "utf8")));
    expect(bulgu, `env(safe-area-inset…) yerine var(--safe-top) / var(--safe-bottom) kullan: ${bulgu.join(", ")}`).toEqual([]);
  });
});
