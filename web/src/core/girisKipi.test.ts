/** PM-185 eki 5 md. 5 (P0-9): görev türü → izinli giriş kipi; dikte ("Duyduğunu yaz") mikrofonsuz */
import { describe, expect, it } from "vitest";
import type { Drill } from "@dw/shared";
import { dikteMi, girisKipi } from "../ui/drill.tsx";

const d = (x: Record<string, unknown>) => x as unknown as Drill;
describe("giriş kipi tablosu (P0-9 md. 5)", () => {
  it("dikte yalnız yazı; cevap ver ve Türkçeden Almanca mikrofon + yazı; sıraya koy taş; seçmeli seçenek", () => {
    const dikte = d({ id: "s1", k: "listen_and_respond", audio_de: "Am Wochenende ist die Praxis geschlossen.", situation_tr: "Duyduğunu yaz.", accepted: ["Am Wochenende ist die Praxis geschlossen.", "am wochenende ist die praxis geschlossen"] });
    expect(dikteMi(dikte)).toBe(true); expect(girisKipi(dikte)).toBe("yazi");
    expect(girisKipi(d({ k: "listen_and_respond", audio_de: "Haben Sie Zeit?", accepted: ["Ja, ich habe Zeit."] }))).toBe("ikisi");
    for (const k of ["tr_de", "guided_response", "transform", "gap"]) expect(girisKipi(d({ k, de: "Ich ___ müde.", accepted: ["x"] }))).toBe("ikisi");
    expect(girisKipi(d({ k: "order", accepted: ["a b"] }))).toBe("tas");
    expect(girisKipi(d({ k: "pick", opts: ["a"], ans: 0 }))).toBe("secim");
  });
});
