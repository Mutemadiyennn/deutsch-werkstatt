/**
 * K-6b3 düzeltme üslubu (sunucu yönergesi roleplay_turn.v4): partner rolünü bozmaz (reply_de'de düzeltme yok), öğrencinin son
 * sözüne en çok bir not yazar: dogal · anlasilmadi (iki seçenek, tahmin yok) · turkce; emin değilse null. Alan isteğe bağlıdır.
 */
import { describe, expect, it } from "vitest";
import { duzeltmeSuz, schemaOf, TEMPLATES } from "../src/ai/tasks.ts";

const vars = { partner_de: "Kellnerin", scene_tr: "Kafede sipariş", goals_de: ["Ich hätte gern …"], level: 2, history: [{ r: "learner", de: "Ich will Kaffee" }], stuck: 0 };

describe("roleplay_turn.v4 düzeltme üslubu", () => {
  const sys = TEMPLATES.roleplay_turn.system(vars);
  it("yönerge dört durumu ve rolün bozulmamasını söyler", () => {
    expect(TEMPLATES.roleplay_turn.version).toBe("roleplay_turn.v4");
    expect(sys).toContain("In reply_de bist du NUR diese Figur, KEIN Lehrer");
    expect(sys).toContain('"tur": "dogal"');
    expect(sys).toContain('"tur": "anlasilmadi"');
    expect(sys).toContain('"ikinci_de"');
    expect(sys).toContain('"tur": "turkce"');
    expect(sys).toMatch(/nicht sicher: duzeltme = null/);
    expect(sys).toMatch(/höchstens EINE/);
    expect(sys).not.toMatch(/English|Englisch erklär/);
  });
  it("model şeması alanı taşır (isteğe bağlı, null olabilir)", () => {
    const j = JSON.stringify(schemaOf("roleplay_turn"));
    expect(j).toContain("duzeltme");
    expect(j).toContain("anlasilmadi");
  });
  it("süzgeç: tek seçenekli ya da aynı iki seçenekli 'anlaşılmadı' düşer; diğerlerinde ikinci seçenek atılır", () => {
    expect(duzeltmeSuz(null)).toBeNull();
    expect(duzeltmeSuz({ tur: "anlasilmadi", de: "Ich möchte zahlen." })).toBeNull();
    expect(duzeltmeSuz({ tur: "anlasilmadi", de: "Ich möchte zahlen.", ikinci_de: "ich möchte zahlen" })).toBeNull();
    expect(duzeltmeSuz({ tur: "anlasilmadi", de: "Ich möchte zahlen.", ikinci_de: "Ich möchte bestellen." })).toEqual({ tur: "anlasilmadi", de: "Ich möchte zahlen.", ikinci_de: "Ich möchte bestellen." });
    expect(duzeltmeSuz({ tur: "dogal", de: "Ich hätte gern einen Kaffee.", ikinci_de: "x" })).toEqual({ tur: "dogal", de: "Ich hätte gern einen Kaffee." });
    expect(duzeltmeSuz({ tur: "turkce", de: " " })).toBeNull();
  });
});
