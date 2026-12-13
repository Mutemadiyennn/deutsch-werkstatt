/** Tanımada yazım farkı (sahibinin telefon görüntüsü, 12.12): aynı okunan kelime yanlış sayılmaz. Sahte cümleler bu depo için yazıldı. */
import { describe, expect, it } from "vitest";
import { denemeKarari, sesNormal, tanindiMi } from "./rolProva.ts";

describe("tanıma yazım farkı", () => {
  it("adın başka yazımı doğru sayılır", () => {
    expect(tanindiMi("Gut, Josi, danke.", "gut Jossy danke")).toBe(true);
    expect(denemeKarari(0, "gut Jossy danke", "Gut, Josi, danke.")).toBe("gecti");
    expect(tanindiMi("Ich heiße Mia.", "ich heisse Mya")).toBe(true);
  });
  it("başka kelime yine yanlış", () => {
    expect(tanindiMi("Gut, Josi, danke.", "gut Ella bitte")).toBe(false);
  });
  it("normalleştirme", () => {
    expect(["jossy", "straße", "philipp", "theater"].map(sesNormal)).toEqual(["josi", "strase", "filip", "teater"]);
  });
});
