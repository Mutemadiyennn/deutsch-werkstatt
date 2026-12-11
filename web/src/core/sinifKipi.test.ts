/**
 * K-26 sınıf kipi saf mantık: numara çıkarımı, kitap sırası, ek adımın listede olmaması, cevap metni (boşluk, seçim,
 * eşleştirme), açık görevde hazır örnek, kelime eşleşmesi (en çok 8). Sahte veriler bu depo için yazıldı; kitaptan değildir.
 */
import { describe, expect, it } from "vitest";
import { KITAP_ORNEK } from "../../../packages/shared/src/kitapOrnek.ts";
import type { Adim, KitapBolumT, Paket } from "./kitapTur.ts";
import { adimKelimeleri, bolumMaddeleri, cevapVerisi, gorevMetni, kartSirasi, komsular, numara } from "./sinifKipi.ts";

const adim = (id: string, govde: Adim["govde"], ek: Partial<Adim> = {}): Adim => ({
  id, kaynak: id.slice(0, 2) as Adim["kaynak"], evre: "alistir", kulvar: "dil", sure_sn: 60, yonerge_tr: "Doğru olanı seç.", govde, ...ek
});
const bilgi = { tur: "bilgi" } as const;

describe("K-26 sınıf kipi", () => {
  it("numara: ders kitabı, alıştırma kitabı ve özel ad", () => {
    expect(numara("kb-02-C-1d", "C")).toBe("1d");
    expect(numara("ub-02-C-2.1", "C")).toBe("2.1");
    expect(numara("ub-01-1.1", "A")).toBe("1.1");
    expect(numara("ub-02-A-W", "A")).toBe("W");
    expect(numara("ub-02-TEST-1.2", "TEST")).toBe("1.2");
    expect(numara("ub-02-TEST", "TEST")).toBe("TEST");
    expect(numara("kb-03-TEST-1", "A")).toBe("TEST 1");
  });

  it("kitap sırası: iki öbek, sayfa sonra paket sırası; kart sırası önce ders kitabı", () => {
    const b: Pick<KitapBolumT, "harf" | "adimlar"> = { harf: "C", adimlar: [
      adim("ub-02-C-2.1", bilgi, { sayfa: 22 }), adim("kb-02-C-2a", bilgi, { sayfa: 21 }), adim("kb-02-C-1a", bilgi, { sayfa: 20 }),
      adim("ub-02-C-1", bilgi, { sayfa: 21 }), adim("kb-02-C-1b", bilgi, { sayfa: 20 })
    ] };
    const m = bolumMaddeleri(b);
    expect(m.kb.map((x) => x.numara)).toEqual(["1a", "1b", "2a"]);
    expect(m.ub.map((x) => x.numara)).toEqual(["1", "2.1"]);
    expect(kartSirasi(b).map((x) => x.id)).toEqual(["kb-02-C-1a", "kb-02-C-1b", "kb-02-C-2a", "ub-02-C-1", "ub-02-C-2.1"]);
    expect(komsular(b, "kb-02-C-2a").sonraki?.id).toBe("ub-02-C-1");
    expect(komsular(b, "kb-02-C-1a").onceki).toBeNull();
  });

  it("ek adımlar listede yok", () => {
    const a = KITAP_ORNEK.bolumler[0]!;
    const m = bolumMaddeleri(a);
    const hepsi = [...m.kb, ...m.ub].map((x) => x.id);
    expect(hepsi.some((x) => x.startsWith("ek-"))).toBe(false);
    expect(hepsi).toHaveLength(a.adimlar.filter((x) => x.kaynak !== "ek").length);
  });

  it("cevap: boşlukta tam cümle, cevap kalın (bitişik yanda boşluksuz)", () => {
    const v = cevapVerisi(adim("kb-01-A-2", { tur: "bosluk", ogeler: [
      { no: "a", once: "Ich fahre mit dem", sonra: "nach Hause.", kabul: ["Zug", "Bus"] },
      { no: "b", once: "Das ist", sonra: "s Auto.", kabul: ["Anna"], bitisik: "sonra" }
    ] }));
    expect(v.tur).toBe("anahtar");
    if (v.tur === "yok") return;
    expect(v.satirlar[0]!.parcalar).toEqual([{ t: "Ich fahre mit dem " }, { t: "Zug", kalin: true }, { t: " nach Hause." }]);
    expect(v.satirlar[1]!.parcalar.map((p) => p.t).join("")).toBe("Das ist Annas Auto.");
    expect(v.satirlar[1]!.no).toBe("b");
  });

  it("cevap: seçimde doğru şık, eşleştirmede çiftler", () => {
    const s = cevapVerisi(adim("kb-01-A-1b", { tur: "sec", ogeler: [{ no: "1", soru_de: "Wo ist Lena?", secenekler: ["im Zug", "im Café"], dogru: [1] }] }));
    expect(s.tur !== "yok" && s.satirlar[0]!.parcalar).toEqual([{ t: "Wo ist Lena? → " }, { t: "im Café", kalin: true }]);
    const e = cevapVerisi(adim("kb-01-A-3", { tur: "esle", sol: ["der Zug", "das Taxi"], sag: ["taksi", "tren"], ciftler: [[0, 1], [1, 0]] }));
    expect(e.tur !== "yok" && e.satirlar.map((x) => x.parcalar.map((p) => p.t).join(""))).toEqual(["der Zug → tren", "das Taxi → taksi"]);
  });

  it("açık görevde hazır örnek: yazmada model, partnerde açılış ve kalıplar; her satır dinlenir; bilgide cevap yok", () => {
    const y = cevapVerisi(adim("ub-01-2.1", { tur: "yaz", model_de: "Liebe Mia,\nich komme morgen." }));
    expect(y.tur).toBe("ornek");
    expect(y.tur !== "yok" && y.satirlar.map((x) => x.parcalar[0]!.t)).toEqual(["Liebe Mia,", "ich komme morgen."]);
    const p = cevapVerisi(adim("kb-01-A-4", { tur: "partner", durum_tr: "x", rol_ogrenci_tr: "x", rol_partner_tr: "x", acilis_de: "Guten Tag!", hedef_kalip_de: ["Ich möchte …"], en_az_tur: 2 }));
    expect(p.tur !== "yok" && p.satirlar.map((x) => [x.parcalar[0]!.t, x.dinlenir])).toEqual([["Guten Tag!", true], ["Ich möchte …", true]]);
    expect(cevapVerisi(adim("kb-01-A-1a", bilgi)).tur).toBe("yok");
  });

  it("kelimeler: geçiş listesinde ya da metinde tam kelime, liste sırasıyla, en çok 8", () => {
    const k = (id: string, de: string, gecis: string[] = []) => ({ id, de, tr: id, adres: "1,A,1", gecis });
    const p: Pick<Paket, "kelimeler"> = { kelimeler: [
      k("k1", "Zug"), k("k2", "Bahnhof", ["kb-01-A-9"]), k("k3", "Zugang"), k("k4", "fahren"),
      ...Array.from({ length: 10 }, (_, i) => k(`x${i}`, `Wort${i}`, ["kb-01-A-9"]))
    ] };
    const a = adim("kb-01-A-9", { tur: "sec", ogeler: [{ no: "1", soru_de: "Wann fährt der Zug?", secenekler: ["Ich fahren", "jetzt"], dogru: [1] }] });
    const s = adimKelimeleri(p, a);
    expect(s).toHaveLength(8);
    expect(s.slice(0, 3).map((x) => x.id)).toEqual(["k1", "k2", "k4"]);
    expect(s.some((x) => x.id === "k3")).toBe(false);
  });

  it("görev metninde yapım notu yok", () => {
    expect(gorevMetni(adim("kb-01-A-5", bilgi, { yonerge_tr: "[biçim: tablo] [oyun: zar] Tabloyu doldur." }))).toBe("Tabloyu doldur.");
  });
});
