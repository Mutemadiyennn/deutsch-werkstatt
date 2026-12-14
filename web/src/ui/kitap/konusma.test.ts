import { describe, expect, it, vi } from "vitest";

const cagri = vi.hoisted(() => ({ dizi: [] as unknown[], tek: [] as unknown[] }));
vi.mock("../../services/speech.ts", () => ({
  speakDizi: (l: unknown) => { cagri.dizi.push(l); return Promise.resolve(); },
  speak: (t: unknown) => { cagri.tek.push(t); return Promise.resolve(); }
}));
import { cumleOku } from "./konusma.tsx";
import { okumaSatirlari } from "../../core/konusmaSira.ts";

/* K-106 md. 7: biten madde konuşmaysa speakDizi iki ayrı kim ile; değilse tek speak (cümleler uyduruldu) */
describe("K-106 md. 7: cumleOku", () => {
  it("üç sıralı madde: speakDizi, üç satır, iki farklı kim, etiket yok", async () => {
    const cumle = "a – Wo wohnst du? – In Bonn. – Und du?";
    const adim = { yonerge_tr: "Tamamla.", govde: { tur: "sec", ogeler: [{ no: "1", soru_de: cumle, secenekler: ["x"], dogru: [0] }] } } as never;
    await cumleOku(cumle, okumaSatirlari(adim, 0, cumle));
    const l = cagri.dizi[0] as { de: string; kim: string }[];
    expect(l.map((x) => x.de)).toEqual(["Wo wohnst du?", "In Bonn.", "Und du?"]);
    expect(new Set(l.map((x) => x.kim)).size).toBe(2);
    expect(l.some((x) => x.de.includes("a –"))).toBe(false);
    expect(cagri.tek).toHaveLength(0);
  });
  it("konuşma olmayan cümle tek sesle", async () => {
    await cumleOku("Ich wohne in Bonn.", null);
    expect(cagri.tek).toEqual(["Ich wohne in Bonn."]);
  });
});
