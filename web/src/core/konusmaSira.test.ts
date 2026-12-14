import { describe, expect, it } from "vitest";
import { konusmaMi, konusmaSiralari } from "./konusmaSira.ts";

/* K-106 md. 7: konuşmalar bu test için uyduruldu; hiçbir kitaptan alınmadı */
describe("K-106 md. 7: tek satıra inmiş konuşma sıralara bölünür", () => {
  it("cümle sonundan sonraki „ – “ sıradır; sıralar dönüşümlü; baştaki harf etikettir", () => {
    const r = konusmaSiralari("a – Wie geht's? – Gut, danke. – Und dir? – Auch gut!");
    expect(r.etiket).toBe("a");
    expect(r.siralar).toEqual([
      { kim: 0, metin: "Wie geht's?" }, { kim: 1, metin: "Gut, danke." }, { kim: 0, metin: "Und dir?" }, { kim: 1, metin: "Auch gut!" }
    ]);
    expect(r.siralar.map((s) => s.metin).join(" ")).not.toContain("a –");
  });
  it("boşluklu madde de bölünür; boşluk yerinde kalır", () => {
    const r = konusmaSiralari("Woher ___ du? – Aus Spanien. – Und wo wohnst du jetzt? – In Bonn.");
    expect(r.etiket).toBeNull();
    expect(r.siralar.map((s) => s.metin)).toEqual(["Woher ___ du?", "Aus Spanien.", "Und wo wohnst du jetzt?", "In Bonn."]);
    expect(konusmaMi("Woher ___ du? – Aus Spanien.")).toBe(true);
  });
  it("cümle sonu işareti olmadan gelen ayraç sıra değildir", () => {
    expect(konusmaSiralari("zehn – zwanzig – dreißig").siralar).toHaveLength(1);
    expect(konusmaSiralari("Guten Tag – Hallo").siralar).toHaveLength(1);
    expect(konusmaMi("Ich komme aus Polen.")).toBe(false);
    expect(konusmaSiralari("A – Ich bin hier. – Gut.").etiket).toBeNull();
  });
  it("kapanan tırnaktan sonraki ayraç da sıradır", () => {
    expect(konusmaSiralari("„Hallo!“ – „Hallo, wie geht's?“").siralar.map((s) => s.kim)).toEqual([0, 1]);
  });
});
