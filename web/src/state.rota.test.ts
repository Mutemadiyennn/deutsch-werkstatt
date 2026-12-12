/** K-62: ana dal ile Köy dalı birleşince iki tarafın rotaları birlikte çalışır (Köy mekânı ve konuşması · Ayarlar "diğer" · canlı deneme) */
import { describe, expect, it } from "vitest";
import { parseHash, sekme } from "./state.ts";

describe("birleşik rota listesi", () => {
  it("Köy'ün mekân ve konuşma adresleri açılır ve Köy sekmesinde kalır", () => {
    expect(parseHash("#/koy/m/firin")).toEqual({ name: "koyMekan", id: "firin" });
    expect(parseHash("#/koy/k/k1")).toEqual({ name: "koyKonusma", id: "k1" });
    expect(parseHash("#/koy/s/k1")).toEqual({ name: "koyKonusma", id: "k1", serbest: true });
    expect(parseHash("#/koy/m").name).toBe("koy");
    expect(sekme("koyMekan")).toBe("koy");
    expect(sekme("koyKonusma")).toBe("koy");
  });
  it("Ayarlar'ın 'diğer' bölümü ve canlı deneme Ben sekmesinde kalır", () => {
    expect(parseHash("#/ben/ayarlar/diger")).toEqual({ name: "profile", bolum: "diger" });
    expect(parseHash("#/ben/ayarlar/raf")).toEqual({ name: "profile", bolum: "raf" });
    expect(parseHash("#/ben/ayarlar")).toEqual({ name: "profile" });
    expect(parseHash("#/canli-deneme")).toEqual({ name: "canliDeneme" });
    expect(sekme("canliDeneme")).toBe("ben");
    expect(sekme("profile")).toBe("ben");
  });
});
