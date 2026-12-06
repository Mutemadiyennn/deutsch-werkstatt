import { describe, expect, it } from "vitest";
import { aile, LEARNING_ROUTES, parseHash, tamEkran } from "../../state.ts";

describe("kitap dersi adresi", () => {
  it("#/kitap/<seviye>/<unite>/<bolum>[/<destek>]; tam ekran ve öğrenme ekranı", () => {
    expect(parseHash("#/kitap/A2/3/B")).toEqual({ name: "kitap", seviye: "A2", unite: 3, bolum: "B" });
    expect(parseHash("#/kitap/ornek/1/TEST/0")).toEqual({ name: "kitap", seviye: "ornek", unite: 1, bolum: "TEST", destek: 0 });
    expect(parseHash("#/kitap/A2/1/A/9")).toEqual({ name: "kitap", seviye: "A2", unite: 1, bolum: "A" });
    expect(parseHash("#/kitap")).toEqual({ name: "kitap", seviye: "A2", unite: 1, bolum: "A" });
    expect(aile("kitap")).toBe("kitap"); expect(tamEkran("kitap")).toBe(true);
    expect(LEARNING_ROUTES.has("kitap")).toBe(true);
  });
});
