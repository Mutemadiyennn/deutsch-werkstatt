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

/* K-106 md. 7 (2. oturum): boşluklu madde, okuma satırları, sıralama bitişi; cümleler uyduruldu */
import { BOSLUK_IMI, boslukSiralari, KONUSMA_SESLERI, konusmaSiralamaMi, okumaSatirlari } from "./konusmaSira.ts";
describe("K-106 md. 7: boşluk sırası ve iki sesli okuma", () => {
  it("boşluk kendi sırasının içinde; „–“ ile biten önce kısmından sonra boşluk yeni sıradır", () => {
    const r = boslukSiralari("a – Hallo. Wie geht's? – Gut, danke. –", ", und dir? – Auch gut.");
    expect(r.etiket).toBe("a");
    expect(r.siralar.map((s) => s.metin)).toEqual(["Hallo. Wie geht's?", "Gut, danke.", `${BOSLUK_IMI} , und dir?`, "Auch gut."]);
    expect(r.siralar.map((s) => s.kim)).toEqual([0, 1, 0, 1]);
  });
  it("cümle sonuyla biten önce + „–“ ile başlayan sonra: boşluk bütün bir sıradır", () => {
    const r = boslukSiralari("b – Ich wohne in Bonn.", "– In Köln.");
    expect(r.siralar.map((s) => s.metin)).toEqual(["Ich wohne in Bonn.", BOSLUK_IMI, "In Köln."]);
  });
  it("tek başına „…“ boşluktur, sıra sınırı değildir", () => {
    expect(konusmaSiralari("ein – … – Buch").siralar).toHaveLength(1);
    expect(konusmaSiralari("Das ist … – Nein.").siralar).toHaveLength(1);
    expect(konusmaSiralari("Na ja… – Ach so!").siralar).toHaveLength(2);
  });
  it("biten boşluk maddesi sıra sıra, dönüşümlü iki sesle okunur; etiket okunmaz", () => {
    const adim = { yonerge_tr: "Konuşmaları tamamla.", govde: { tur: "bosluk", ogeler: [{ no: "1", once: "a – Hallo. – Hallo! –", sonra: "? – Gut.", kabul: ["Wie geht's"] }] } } as never;
    const s = okumaSatirlari(adim, 0, "a – Hallo. – Hallo! – Wie geht's? – Gut.", "Wie geht's")!;
    expect(s.map((x) => x.de)).toEqual(["Hallo.", "Hallo!", "Wie geht's?", "Gut."]);
    expect(new Set(s.map((x) => x.kim)).size).toBe(2);
    expect(s[0]!.kim).toBe(KONUSMA_SESLERI[0]); expect(s[1]!.kim).toBe(KONUSMA_SESLERI[1]);
    expect(s.map((x) => x.de).join(" ")).not.toMatch(/\ba –/u);
  });
  it("konuşma değilse null (tek ses, bugünkü gibi)", () => {
    const adim = { yonerge_tr: "Tamamla.", govde: { tur: "bosluk", ogeler: [{ no: "1", once: "Ich", sonra: "aus Bonn.", kabul: ["komme"] }] } } as never;
    expect(okumaSatirlari(adim, 0, "Ich komme aus Bonn.", "komme")).toBeNull();
  });
  it("cümle sıralama: konuşma ise parçalar doğru sırada iki sesle; anlatı sıralaması tek ses", () => {
    const parcalar = ["Gut, danke.", "Hallo! Wie geht's?", "Und dir?"];
    const konusma = { yonerge_de: "Ordnen Sie das Gespräch.", yonerge_tr: "Sırala.", govde: { tur: "sirala", parcalar, dogru: [1, 0, 2] } } as never;
    const s = okumaSatirlari(konusma, 0, "Hallo! Wie geht's? Gut, danke. Und dir?")!;
    expect(s.map((x) => x.de)).toEqual(["Hallo! Wie geht's?", "Gut, danke.", "Und dir?"]);
    expect(s.map((x) => x.kim)).toEqual([KONUSMA_SESLERI[0], KONUSMA_SESLERI[1], KONUSMA_SESLERI[0]]);
    const anlati = { yonerge_de: "Was macht er? Ordnen Sie.", yonerge_tr: "Sırala.", govde: { tur: "sirala", parcalar: ["Er steht auf.", "Er trinkt Tee."], dogru: [0, 1] } } as never;
    expect(okumaSatirlari(anlati, 0, "Er steht auf. Er trinkt Tee.")).toBeNull();
    expect(konusmaSiralamaMi(["eins", "zwei"], "Gespräch")).toBe(false);
  });
});
