import { describe, expect, it } from "vitest";
import { alintilar, esleSiradaki, kirpimSigdir, mekanBul } from "./kitapOyna.ts";

describe("K-4 düzeltme: sunum yardımcıları", () => {
  it("alıntılar: „…“ ve \"…\" içindeki Almanca, tekrarsız", () => {
    expect(alintilar("İstediğini söylerken „Ich hätte gern …“ dersin; garson da „Gern!“ der. „Gern!“")).toEqual(["Ich hätte gern …", "Gern!"]);
    expect(alintilar("Alıntı yok.")).toEqual([]);
    expect(alintilar(undefined)).toEqual([]);
  });
  it("mekân: durum metninden; bilinmiyorsa yok", () => {
    expect(mekanBul("Bir kafedesin; bir şey içmek istiyorsun.")).toBe("kafe");
    expect(mekanBul("Doktora gidiyorsun.", "Hasta")).toBe("praxis");
    expect(mekanBul("Fırında ekmek alıyorsun.")).toBe("baeckerei");
    expect(mekanBul("Ofiste toplantı var.")).toBe("buero");
    expect(mekanBul("Komşun kapıyı çalıyor.")).toBe("haus");
    expect(mekanBul("Parkta yürüyorsun.")).toBeUndefined();
  });
  it("eşleştirme sırası: kitap sırası, tercih eşleşmemişse tercih", () => {
    expect(esleSiradaki(4, [])).toBe(0);
    expect(esleSiradaki(4, [0, 1])).toBe(2);
    expect(esleSiradaki(4, [0], 3)).toBe(3);
    expect(esleSiradaki(4, [0, 3], 3)).toBe(1);
    expect(esleSiradaki(2, [0, 1])).toBeNull();
  });
  it("kırpım: geniş kutu tam genişliğe, uzun kutu tam yüksekliğe sığar; kutu ortada", () => {
    const g = kirpimSigdir([0.06, 0.1, 0.88, 0.22], 398, 320, 1.414);
    expect(Math.round(g.kutu.en)).toBe(398);
    expect(g.kutu.boy).toBeLessThanOrEqual(320);
    expect(Math.round(g.kutu.ust * 2 + g.kutu.boy)).toBe(320);
    const u = kirpimSigdir([0.52, 0.12, 0.42, 0.6], 398, 300, 1.414);
    expect(Math.round(u.kutu.boy)).toBe(300);
    expect(u.kutu.en).toBeLessThan(398);
    // kutunun sayfadaki sol üst köşesi spot ışığının köşesine düşer
    expect(Math.round(u.sol + 0.52 * u.sayfaEn)).toBe(Math.round(u.kutu.sol));
    expect(Math.round(u.ust + 0.12 * u.sayfaBoy)).toBe(Math.round(u.kutu.ust));
  });
});
