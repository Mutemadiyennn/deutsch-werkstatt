import { describe, it, expect } from "vitest";
import { birTaneDahaDenetle, listeDisi, listeKokleri, type KapaliMadde } from "./birTaneDaha.ts";
import { ISLEV_KELIMELERI } from "./islevKelime.ts";

const LISTE = ["der Termin", "anrufen", "die Praxis", "morgen", "brauchen", "der Arzt, -¨e", "krank", "machen"];
const GIRDI: KapaliMadde = { tur: "bosluk", once: "Ich", sonra: "morgen die Praxis an.", kabul: ["rufe"] };

describe("bir_tane_daha doğrulayıcısı (K-6a md. 2)", () => {
  it("liste dışı kelime → reddedilir (nedenle)", () => {
    const n = birTaneDahaDenetle(GIRDI, { tur: "bosluk", once: "Wir", sonra: "heute ins Kino.", kabul: ["gehen"] }, LISTE);
    expect(n).toMatch(/kino/);
  });
  it("iki doğru cevaplı madde → reddedilir (sec: iki dizin; bosluk: iki farklı cevap)", () => {
    const sec: KapaliMadde = { tur: "sec", soru_de: "Ich ___ einen Termin.", secenekler: ["brauche", "mache", "braucht"], dogru: [0, 1] };
    expect(birTaneDahaDenetle({ tur: "sec", secenekler: ["a", "b"], dogru: [0] }, sec, LISTE)).toMatch(/EINE/);
    expect(birTaneDahaDenetle(GIRDI, { tur: "bosluk", once: "Ich", sonra: "einen Termin.", kabul: ["brauche", "mache"] }, LISTE)).toMatch(/EINE/);
  });
  it("girdinin aynısı → reddedilir (büyük harf ve noktalama farkı sayılmaz)", () => {
    expect(birTaneDahaDenetle(GIRDI, { tur: "bosluk", once: "ich", sonra: "morgen die Praxis an", kabul: ["Rufe"] }, LISTE)).toMatch(/derselbe/);
  });
  it("geçerli madde: çekim (brauche, Ärzte, kranke), ayrılabilen fiilin kökü (rufe … an), yazım varyantı → null", () => {
    expect(birTaneDahaDenetle(GIRDI, { tur: "bosluk", once: "Der Arzt ist krank. Ich", sonra: "morgen einen Termin.", kabul: ["brauche", "Brauche."] }, LISTE)).toBeNull();
    expect(birTaneDahaDenetle(GIRDI, { tur: "bosluk", once: "Die", sonra: "machen heute keine Termine.", kabul: ["Ärzte"] }, LISTE)).toBeNull();
    expect(listeDisi("Ich rufe die kranke Frau an.", listeKokleri(LISTE))).toEqual(["frau"]);
  });
  it("biçim girdiyle aynı olmalı; seçenekler 2–4 ve farklı", () => {
    expect(birTaneDahaDenetle(GIRDI, { tur: "sec", soru_de: "Ich ___.", secenekler: ["brauche", "mache"], dogru: [0] }, LISTE)).toMatch(/Format/);
    const g: KapaliMadde = { tur: "sec", secenekler: ["a", "b"], dogru: [0] };
    expect(birTaneDahaDenetle(g, { tur: "sec", soru_de: "Ich ___ morgen.", secenekler: ["mache", "Mache"], dogru: [0] }, LISTE)).toMatch(/verschiedene/);
  });
  it("işlev sözcükleri listesi: ≤ 400 biçim, küçük harf, temel sözcükler içinde", () => {
    expect(ISLEV_KELIMELERI.size).toBeLessThanOrEqual(400);
    for (const w of ["der", "die", "und", "nicht", "ich", "ist", "habe", "kann", "mit", "zum"]) expect(ISLEV_KELIMELERI.has(w)).toBe(true);
    expect([...ISLEV_KELIMELERI].every((w) => w === w.toLowerCase())).toBe(true);
  });
});
