import { describe, expect, it } from "vitest";
import { Profile, YAVAS_ORANLARI, YAVAS_VARSAYILAN, defaultProfile, yavasTasi } from "./user.ts";

describe("K-46b md. 4: Yavaş hızı seçenekleri ve eski kaydın taşınması", () => {
  it("seçenekler 0,85 · 0,75 · 0,6; varsayılan 0,75", () => {
    expect([...YAVAS_ORANLARI]).toEqual([0.85, 0.75, 0.6]);
    expect(YAVAS_VARSAYILAN).toBe(0.75);
    expect(defaultProfile().listening.slowRate).toBe(0.75);
  });
  it("eski değer en yakın yeni seçeneğe taşınır; yeni değer ve sayı olmayan değer dokunulmaz", () => {
    expect([0.6, 0.5, 0.4].map(yavasTasi)).toEqual([0.6, 0.6, 0.6]);
    expect([0.9, 0.8, 0.7].map(yavasTasi)).toEqual([0.85, 0.85, 0.75]);
    expect(YAVAS_ORANLARI.map(yavasTasi)).toEqual([0.85, 0.75, 0.6]);
    expect(yavasTasi("0.5")).toBe("0.5");
  });
  it("profil şeması eski kaydı okurken taşır (bozuk kayıt sayılmaz)", () => {
    const p = defaultProfile();
    const eski = { ...p, listening: { ...p.listening, slowRate: 0.4 } };
    const r = Profile.safeParse(eski);
    expect(r.success).toBe(true);
    expect(r.success && r.data.listening.slowRate).toBe(0.6);
    expect(Profile.safeParse({ ...p, listening: { ...p.listening, slowRate: "hızlı" } }).success).toBe(false);
  });
});
