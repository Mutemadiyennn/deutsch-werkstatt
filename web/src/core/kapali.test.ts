/**
 * PM P0-6 (gerçek telefon): "Sıraya koy" — istem "pazartesiden cumaya kadar", öğrenci "bis Montag von Freitag" dizdi; uygulama
 * "denetleyemedi" paneli ve "Benimki de aynı anlamda" gösterdi. Kök: drillVerdict sıraya koyda da serbest üretim yoluna giriyordu;
 * aynı sözcükler başka sırada olunca anahtar kümesi aynı kalıyor, sonuç "unchecked" oluyordu. Kapalı uçlu maddede bu yol yok.
 */
import { describe, expect, it } from "vitest";
import type { Drill } from "@dw/shared";
import { drillVerdict, kapaliMi } from "../ui/drill.tsx";
import { verdict } from "./answer.ts";

const d = (x: Record<string, unknown>) => x as unknown as Drill;
const order = d({ id: "o", k: "order", tr: "pazartesiden cumaya kadar", de: "von Montag bis Freitag", accepted: ["von Montag bis Freitag"] });

describe("kapalı uçlu görev 'denetleyemedi'ye düşmez (P0-6)", () => {
  it("sıraya koy: aynı taşlar yanlış sırada → yanlış, 'sıra yanlış' notu", () => {
    const v = drillVerdict(order, "bis Montag von Freitag");
    expect(v.kind).toBe("wrong"); expect(v.note).toBe("Sözcükler doğru, sıra yanlış."); expect(v.best).toBe("von Montag bis Freitag");
  });
  it("tür listesi: sıraya koy, boşluk, seçmeli, dikte kapalı; Türkçeden Almancaya, cevap ver, dönüştür serbest", () => {
    expect(kapaliMi(order)).toBe(true);
    expect(kapaliMi(d({ k: "gap", de: "Ich ___ müde.", accepted: ["bin"] }))).toBe(true);
    expect(kapaliMi(d({ k: "pick", opts: ["a"], ans: 0 }))).toBe(true);
    expect(kapaliMi(d({ k: "listen_and_respond", audio_de: "Haben Sie Zeit?", accepted: ["Haben Sie Zeit?"] }))).toBe(true);
    expect(kapaliMi(d({ k: "listen_and_respond", audio_de: "Haben Sie Zeit?", accepted: ["Ja, ich habe Zeit."] }))).toBe(false);
    for (const k of ["tr_de", "guided_response", "transform"]) expect(kapaliMi(d({ k, accepted: ["x"] }))).toBe(false);
  });
  it("dikte: duyulanın sözcükleri başka sırada → yanlış", () => {
    expect(drillVerdict(d({ id: "l", k: "listen_and_respond", audio_de: "Haben Sie am Montag Zeit?", situation_tr: "Duyduğunu yaz.", accepted: ["Haben Sie am Montag Zeit?"] }), "Sie haben am Montag Zeit?").kind).toBe("wrong");
  });
  it("serbest üretim (Türkçeden Almancaya) eskisi gibi: kurallar tanımazsa 'denetleyemedi' olabilir", () => {
    expect(drillVerdict(d({ id: "t", k: "tr_de", tr: "pazartesiden cumaya kadar", accepted: ["von Montag bis Freitag"] }), "bis Montag von Freitag").kind).toBe("unchecked");
  });
  it("senaryo oynatıcısı: taşlarla kurulan cevap (kapali) yapay zekâya gitmez, yanlış", async () => {
    let soruldu = 0;
    const ai = async () => { soruldu++; return { ok: true, reason_tr: "" }; };
    const v = await verdict(["von Montag bis Freitag"], "bis Montag von Freitag", "pazartesiden cumaya kadar", ai, true);
    expect(v.kind).toBe("wrong"); expect(soruldu).toBe(0);
    expect((await verdict(["von Montag bis Freitag"], "bis Montag von Freitag", "p", undefined, false)).kind).toBe("unchecked");
  });
});
