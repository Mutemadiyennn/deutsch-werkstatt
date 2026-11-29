/**
 * D-2a P1-1 (#326 rapor-08-30): gün sınavındaki `listen_and_respond` maddelerinin çoğu dikte (kabul = sesin kendisi, yönerge
 * "Duyduğunu yaz.") ama ekran başlığı sabit "Dinle ve cevap ver"di; soru sesine cevap veren öğrenci reddediliyordu.
 * Başlık maddenin gerçekten istediğinden gelir: dikteyse "Dinle ve yaz", değilse "Dinle ve cevap ver".
 */
import { describe, expect, it } from "vitest";
import type { Drill } from "@dw/shared";
import { loadContent } from "../../../content/tools/load.ts";
import { dikteMi, dinleBasligi } from "./dinle.ts";

type LR = Extract<Drill, { k: "listen_and_respond" }>;
const c = loadContent();
const hepsi: LR[] = [];
const yuru = (o: unknown): void => {
  if (Array.isArray(o)) { o.forEach(yuru); return; }
  if (o && typeof o === "object") { const x = o as Record<string, unknown>; if (x.k === "listen_and_respond" && typeof x.audio_de === "string") hepsi.push(x as unknown as LR); Object.values(x).forEach(yuru); }
};
yuru([c.m1.map((x) => x.data), c.temel.map((t) => t.data)]);
const bul = (id: string) => hepsi.find((d) => d.id === id)!;

describe("dinle maddesinin başlığı istediğini söyler (D-2a P1-1)", () => {
  it("21. gün sınavı: ses bir soru, kabul sesin kendisi → dikte, başlık 'Dinle ve yaz'", () => {
    const d = bul("m1:21:s1");
    expect(d.accepted[0]).toBe(d.audio_de);
    expect(dikteMi(d)).toBe(true);
    expect(dinleBasligi(d)).toBe("Dinle ve yaz");
  });
  it("ses soruyor, kabul bir cevap → 'Dinle ve cevap ver'", () => {
    const d = bul("r0:11:d30");
    expect(dikteMi(d)).toBe(false);
    expect(dinleBasligi(d)).toBe("Dinle ve cevap ver");
  });
  it("gerçek içerikte başlık ile yönerge çelişmez: 'Duyduğunu yaz' diyen her madde 'Dinle ve yaz' başlığıyla", () => {
    expect(hepsi.length).toBeGreaterThan(200);
    const celiski = hepsi.filter((d) => /duyduğunu yaz/i.test(d.situation_tr ?? "") && dinleBasligi(d) !== "Dinle ve yaz").map((d) => `${d.id}: ${d.situation_tr} → ${dinleBasligi(d)}`);
    expect(celiski).toEqual([]);
  });
  it("noktalama ve büyük harf farkı dikteyi bozmaz", () => {
    expect(dikteMi({ k: "listen_and_respond", id: "x", audio_de: "Was kostet der Kuchen?", accepted: ["was kostet der kuchen"] } as unknown as LR)).toBe(true);
  });
});
