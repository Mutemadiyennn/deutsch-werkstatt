import { describe, expect, it } from "vitest";
import type { Adim, Paket } from "./kitap.ts";
import { adimMetinleri, cumleNormal, paketAdimlari, paketDenetle } from "./kitapDenetle.ts";
import { KITAP_ORNEK, KITAP_ORNEK_SECENEK } from "./kitapOrnek.ts";

/** örnek ünitenin boşluk adımını iki boşluklu tek cümleye çevirir */
function ikiBosluklu(): Paket {
  const p = structuredClone(KITAP_ORNEK);
  const a = paketAdimlari(p).find((x) => x.id === "kb-01-A-2")!;
  a.govde = { tur: "bosluk", ogeler: [{ no: "a", once: "Letzte Woche", kabul: ["habe"] }, { no: "b", once: "ich meine Freundin", sonra: "besucht.", kabul: ["oft"] }], havuz: ["habe", "oft", "bin"] };
  return p;
}
const adim = (p: Paket, id: string): Adim => paketAdimlari(p).find((a) => a.id === id)!;

describe("K-3b: çok boşluklu cümle (kural 8)", () => {
  it("iki boşluklu cümle bütün öğelerin akan metniyle eşleşir; kural 8 bulgusu yok", () => {
    const p = ikiBosluklu();
    const s = { ...KITAP_ORNEK_SECENEK, cumleler: [...KITAP_ORNEK_SECENEK.cumleler.slice(0, 1), { de: "Letzte Woche habe ich meine Freundin oft besucht.", tr: "Geçen hafta kız arkadaşımı sık ziyaret ettim." }] };
    expect(paketDenetle(p, s).filter((b) => b.kural === 8)).toEqual([]);
  });
  it("akan metin öğe sırasıyla ve ilk kabulle kurulur; öğe öğe metinler de durur", () => {
    const m = adimMetinleri(adim(ikiBosluklu(), "kb-01-A-2")).map(cumleNormal);
    expect(m).toContain(cumleNormal("Letzte Woche habe ich meine Freundin oft besucht."));
    expect(m).toContain(cumleNormal("ich meine Freundin oft besucht."));
    expect(m.some((x) => x.includes(cumleNormal("oft besucht Letzte Woche")))).toBe(false);
  });
});

describe("K-3b: havuz bulgusu adım başına tek satır (kural 3)", () => {
  it("üç boşluğun kabulü havuzda yoksa tek bulgu: sayı ve ilk örnek", () => {
    const p = structuredClone(KITAP_ORNEK);
    adim(p, "kb-01-A-2").govde = { tur: "bosluk", ogeler: ["a", "b", "c"].map((no) => ({ no, kabul: [`x${no}`] })), havuz: ["y"] };
    const b = paketDenetle(p).filter((x) => x.kural === 3);
    expect(b).toEqual([{ kural: 3, adim: "kb-01-A-2", ileti: "3 boşluğun kabulü havuzda yok (ilk: a)" }]);
  });
});
