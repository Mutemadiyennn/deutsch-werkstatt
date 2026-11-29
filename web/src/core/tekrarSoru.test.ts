import { describe, it, expect } from "vitest";
import { Lexeme } from "@dw/shared";
import { tekrarSorusu } from "./tekrarSoru.ts";
import { PASSIVE_Q, ACTIVE_Q } from "./garden.ts";
import { review } from "./srs.ts";

const L = (o: Record<string, unknown>) => Lexeme.parse({ tr: "x", pos: "other", ...o });
const termin = L({ id: "lx:Termin", de: "Termin", tr: "randevu", pos: "noun", art: "der", pl: "Termine", examples: [{ id: "e1", de: "Ich habe einen Termin.", tr: "Randevum var." }] });
const sehen = L({ id: "lx:sehen", de: "sehen", tr: "görmek", pos: "verb", tier: "passive", examples: [{ id: "e1", de: "Ich sehe dich.", tr: "Seni görüyorum." }] });
const G = (d: number) => new Date(Date.UTC(2026, 10, 1 + d, 9));
const rng = () => 0.3;

/** tanıtıldığı gün tanıma + üretim doğru (ogrenci_devam.tohumla gibi) */
const tanitildi = (id: string, yollar: ("passive" | "active")[]) => {
  let it = undefined as ReturnType<typeof review> | undefined;
  for (const path of yollar) it = review(it, { itemId: id, kind: "lexeme", path, outcome: "correct", session: "s@1", source: "drill" }, G(0));
  return it!;
};

describe("akışın tekrar adımı (D-1 P0-1): vadesi gelen yolun sorusu", () => {
  it("üretim yolu vadeliyse üretim sorusu, sonuç üretim yoluna", () => {
    const it0 = tanitildi(termin.id, ["passive", "active"]);
    const q = tekrarSorusu(termin, it0, G(30), rng)!;
    expect(q.yol).toBe("active");
    expect(ACTIVE_Q).toContain(q.tip);
    expect(["own_sentence", "photo_say"]).not.toContain(q.tip);
  });
  it("yalnız tanıma yolu varsa (üretimi hiç açılmamış) tanıma sorusu", () => {
    const q = tekrarSorusu(termin, tanitildi(termin.id, ["passive"]), G(30), rng)!;
    expect(q.yol).toBe("passive");
    expect(PASSIVE_Q).toContain(q.tip);
  });
  it("tanıma-yalnız kart (tier: passive) üretim yolu vadeli olsa da dinle-anlam", () => {
    const q = tekrarSorusu(sehen, tanitildi(sehen.id, ["passive", "active"]), G(30), rng)!;
    expect(q).toEqual({ tip: "listen_meaning", yol: "passive" });
  });
  it("akışta 3 şıklık anlam sorusu kurulamıyorsa dinle-anlam dışı tanıma; o da yoksa soru yok (kanıt yazılmaz)", () => {
    const it0 = tanitildi(termin.id, ["passive"]);
    expect(tekrarSorusu(termin, it0, G(30), rng, { anlamYok: true })?.tip).toBe("article");
    expect(tekrarSorusu(sehen, tanitildi(sehen.id, ["passive"]), G(30), rng, { anlamYok: true })).toBeNull();
  });
  it("tohumlu: aynı kart, aynı kayıt, aynı tohum → aynı soru", () => {
    const it0 = tanitildi(termin.id, ["passive"]);
    expect(tekrarSorusu(termin, it0, G(30), () => 0.9)).toEqual(tekrarSorusu(termin, it0, G(30), () => 0.9));
  });
});
