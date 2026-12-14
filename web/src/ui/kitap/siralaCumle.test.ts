import { describe, expect, it } from "vitest";
import { siralaCumleMi } from "./govdeler.tsx";

describe("K-118: sıralama parçaları cümleyse liste görünümü", () => {
  it("cümle parçaları: en az üç sözcük ya da 18 harf", () => {
    expect(siralaCumleMi(["Hallo! Wie heißt du?", "Ich bin neu hier.", "Aha!"])).toBe(true);
    expect(siralaCumleMi(["Entschuldigung, bitte!", "Ja?"])).toBe(true);
  });
  it("kelime ve harf parçaları kutu kalıbında kalır", () => {
    expect(siralaCumleMi(["Ich", "komme", "aus", "Wien", "."])).toBe(false);
    expect(siralaCumleMi(["H", "a", "u", "s"])).toBe(false);
    expect(siralaCumleMi(["Guten Tag", "Frau", "Falkner"])).toBe(false);
    expect(siralaCumleMi([])).toBe(false);
  });
});
