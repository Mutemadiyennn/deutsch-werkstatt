/** Tanımada yazım farkı (sahibinin telefon görüntüsü, 12.12): aynı okunan kelime yanlış sayılmaz. Sahte cümleler bu depo için yazıldı. */
import { describe, expect, it } from "vitest";
import { denemeKarari, sesNormal, tanindiMi } from "./rolProva.ts";

describe("tanıma yazım farkı", () => {
  it("adın başka yazımı doğru sayılır", () => {
    expect(tanindiMi("So Lili, hier.", "So Lilly hier")).toBe(true);
    expect(denemeKarari(0, "So Lilly hier", "So Lili, hier.")).toBe("gecti");
    expect(tanindiMi("Ich heiße Mia.", "ich heisse Mya")).toBe(true);
  });
  it("başka kelime yine yanlış", () => {
    expect(tanindiMi("So Lili, hier.", "So Lena dort")).toBe(false);
  });
  it("normalleştirme", () => {
    expect(["lilly", "straße", "philipp", "theater"].map(sesNormal)).toEqual(["lili", "strase", "filip", "teater"]);
  });
});
