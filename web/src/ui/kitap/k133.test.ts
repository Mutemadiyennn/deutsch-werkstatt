import { describe, expect, it, vi } from "vitest";

const cagri = vi.hoisted(() => ({ dizi: [] as unknown[] }));
vi.mock("../../services/speech.ts", async (asil) => ({
  ...(await asil<typeof import("../../services/speech.ts")>()),
  speakDizi: (l: unknown) => { cagri.dizi.push(l); return Promise.resolve(); }
}));
import { ikiSesleOku } from "./govdeler.tsx";
import { okumaSatirlari, konusmaSiralari } from "../../core/konusmaSira.ts";
import { konusanAyir } from "../../core/kitapOyna.ts";

/* K-133: tekrar adımında konuşmalı satır (cümleler bu test için yazıldı) */
const tekrar = (satirlar: string[]) => ({ yonerge_tr: "Dinle ve tekrarla.", govde: { tur: "tekrarla", satirlar } }) as never;
const DORT = "Wer möchte Tee? – Ich! Mit Zucker, bitte. – Und du? – Nein, danke.";

describe("K-133 tekrar adımında konuşmalı satır", () => {
  it("dört sıralı satır dört sıraya ayrılır; tek sıralı satır ayrılmaz", () => {
    expect(konusmaSiralari(konusanAyir(DORT).metin).siralar).toHaveLength(4);
    expect(konusmaSiralari(konusanAyir("Ich trinke gern Tee.").metin).siralar).toHaveLength(1);
  });
  it("kayıtsız konuşmalı satır speakDizi ile okunur: dört satır, iki ayrı kim, dönüşümlü", async () => {
    const okuma = okumaSatirlari(tekrar([DORT]), 0, konusanAyir(DORT).metin);
    expect(okuma).not.toBeNull();
    await ikiSesleOku(okuma!);
    const l = cagri.dizi[0] as { de: string; kim: string }[];
    expect(l.map((x) => x.de)).toEqual(["Wer möchte Tee?", "Ich! Mit Zucker, bitte.", "Und du?", "Nein, danke."]);
    expect(new Set(l.map((x) => x.kim)).size).toBe(2);
    expect(l[0]!.kim).not.toBe(l[1]!.kim);
    expect(l[0]!.kim).toBe(l[2]!.kim);
  });
  it("tek sıralı satırda iki sesli okuma yok (kabuk bugünkü gibi okur)", () => {
    expect(okumaSatirlari(tekrar(["Ich trinke gern Tee."]), 0, "Ich trinke gern Tee.")).toBeNull();
  });
});
