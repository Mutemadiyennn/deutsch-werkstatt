import { describe, it, expect } from "vitest";
import { Lexeme } from "@dw/shared";
import { tekrarSorusu, type TekrarKapisi } from "./tekrarSoru.ts";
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

describe("#353 P0-1: soru türü planlayıcının bilgi kapısından geçer", () => {
  const tisch = L({ id: "lx:Tisch", de: "Tisch", tr: "masa", pos: "noun", art: "der", pl: "Tische",
    collocations: [{ de: "am Tisch sitzen", tr: "masada oturmak" }],
    forms: [{ de: "Ich sitze am ___.", answer: "Tisch", tr: "Masada oturuyorum." }, { de: "Die ___ sind neu.", answer: "Tische", tr: "Masalar yeni." }],
    examples: [{ id: "e1", de: "Der Tisch ist groß.", tr: "Masa büyük." }] });
  const acik: TekrarKapisi = { bicim: () => true, esdizim: () => true };
  it("kapıdan geçen boşluk biçimi varsa boşluk sorulabilir ve yalnız geçen biçimler döner", () => {
    const it0 = tanitildi(tisch.id, ["passive", "active"]);
    const tipler = new Set<string>(), bicim = new Set<string>();
    for (const r of [0, 0.4, 0.8]) { const q = tekrarSorusu(tisch, it0, G(30), () => r, { kapi: { ...acik, bicim: (_l, _t, fi) => fi === 1 } })!; tipler.add(q.tip); if (q.bicimler) bicim.add(JSON.stringify(q.bicimler)); }
    expect(tipler.has("gap")).toBe(true);
    expect([...bicim]).toEqual(["[1]"]);
  });
  it("kapıdan geçen boşluk cümlesi yoksa boşluk hiç sorulmaz: üretim cümlesiz TR→DE (kapı verilmezse de)", () => {
    const it0 = tanitildi(tisch.id, ["passive", "active"]);
    for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
      for (const o of [{ kapi: { ...acik, bicim: () => false } }, {}]) {
        const q = tekrarSorusu(tisch, { ...it0, lastQ: "tr_de" }, G(30), () => r, o)!;
        expect(q.yol).toBe("active"); expect(["gap", "sep_perfekt"]).not.toContain(q.tip); expect(q.bicimler).toBeUndefined();
      }
    }
  });
  it("eşdizim kapıdan geçmiyorsa eşdizim sorusu gelmez", () => {
    const it0 = tanitildi(tisch.id, ["passive"]);
    for (const r of [0, 0.4, 0.8, 0.99]) expect(tekrarSorusu(tisch, it0, G(30), () => r, { kapi: { ...acik, esdizim: () => false } })!.tip).not.toBe("colloc");
    const t = new Set([0, 0.4, 0.8, 0.99].map((r) => tekrarSorusu(tisch, it0, G(30), () => r, { kapi: acik })!.tip));
    expect(t.has("colloc")).toBe(true);
  });
});
