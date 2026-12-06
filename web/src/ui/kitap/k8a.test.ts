import { describe, expect, it } from "vitest";
import { centikGecildi } from "./AdimKabugu.tsx";

describe("K-8a md. 6: ilerleme çubuğu çentiği", () => {
  it("yalnız bir adım ileri gidip bölüm sınırına gelince kutlanır", () => {
    expect(centikGecildi([5, 12], 4, 5)).toBe(true);
    expect(centikGecildi([5, 12], 5, 6)).toBe(false);
    expect(centikGecildi([5, 12], null, 5)).toBe(false); // ilk açılış (kaldığı yerden sürme) kutlanmaz
    expect(centikGecildi([5, 12], 7, 5)).toBe(false);  // geri dönüş kutlanmaz
  });
});
