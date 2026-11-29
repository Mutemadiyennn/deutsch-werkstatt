import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { kabulNorm, kabulTekilDenetle, sisenKabuller, tekilSay } from "./kabulTekil.ts";

describe("kabul tekilliği (PM: normalize edilince aynı kabuller tek sayılır)", () => {
  it("noktalama ve büyük/küçük harf farkı tek sayılır; sözcük sırası farkı ayrı", () => {
    expect(kabulNorm("Ist Ihr Vater auch krank?")).toBe(kabulNorm("ist Ihr Vater auch krank"));
    expect(tekilSay(["Ist Ihr Vater auch krank?", "ist Ihr Vater auch krank?", "Ist Ihr Vater auch krank!"])).toBe(1);
    expect(tekilSay(["Wir hätten gern die Rechnung.", "Die Rechnung hätten wir gern.", "Wir hätten gern die Rechnung!"])).toBe(2);
  });
  it("ham ≥ 3 ama tekil < 3 olan madde bulunur; iç içe nesnede de", () => {
    const v = { maddeler: [{ id: "a", accepted: ["X y.", "x y", "X Y!"] }, { id: "b", accepted: ["a b", "b a", "a c"] }, { id: "c", accepted: ["k", "k."] }], ic: { x: [{ accepted: ["Q.", "q", "Q?"] }] } };
    const s = sisenKabuller(v, "f.json");
    expect(s.map((x) => [x.id, x.tekil, x.ham])).toEqual([["a", 1, 3], [".ic.x[0]", 1, 3]]);
  });
  it("dikte ve boşluk sayılmaz (kabuller yazım biçimi, tek doğru cevap)", () => {
    const v = { dikte: [{ id: "d1", de: "Bis ___!", accepted: ["Montag", "montag", "Montag."] }], m: [{ id: "s1", k: "listen_and_respond", audio_de: "Guten Tag.", accepted: ["Guten Tag.", "guten tag", "Guten Tag"] }] };
    expect(sisenKabuller(v, "f.json")).toEqual([]);
  });
  it("gerçek içerikte çalışır ve sayı verir (uyarı; hata değil)", () => {
    const r = kabulTekilDenetle(join(import.meta.dirname, "../v2"));
    expect(r.sisen.length).toBeGreaterThan(0);
    expect(r.uyarilar).toHaveLength(1);
  });
});
