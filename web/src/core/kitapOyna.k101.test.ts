/**
 * K-101: oynatıcı kusurları 2. Md. 2: "Etiket:" yalnız sohbette konuşandır (form alanı, kısaltma, nesne adı boşluğun önünde
 * kalır) · md. 6: alfabe satırı harf harf karşılaştırılır (tanıma „ABCDEFG“ yazar) · md. 5: kelime avı sürerken tek yönerge avınkidir.
 */
import { describe, expect, it } from "vitest";
import type { Adim } from "./kitapTur.ts";
import { diyalogMu, harfOrani, konusanAyir, tekrarOrani, TEKRAR_ESIK } from "./kitapOyna.ts";
import { tabloHucre, tabloSatirlari } from "./kitapGorunum.ts";
import { avAdimi, avYonergesi } from "../ui/kitap/oyun/IzgaraOyun.tsx";
import { yonergeMetni } from "./kitapYonerge.ts";

type Bosluk = Extract<Adim["govde"], { tur: "bosluk" }>;
const ALFABE = "a be ce de e ef ge";

describe("K-101 md. 2: sohbet dışında etiket konuşan değil", () => {
  it("tek sözcüklü etiket, kısaltma ve yemek adı metinde kalır", () => {
    for (const t of ["Regal: ein /", "MM:", "Einfamilienhaus:", "Jiăozi:"]) {
      expect(konusanAyir(t, false)).toEqual({ kim: null, metin: t });
    }
  });
  it("sohbet adımı değişmez: diyalog doğru, konuşan ayrılır", () => {
    const g: Bosluk = { tur: "bosluk", ogeler: [
      { no: "1", once: "Tarvo: Ich komme aus", kabul: ["Riga"] },
      { no: "2", once: "Wendelin: Und ich wohne in", kabul: ["Graz"] }
    ] };
    expect(diyalogMu(g)).toBe(true);
    expect(konusanAyir("Tarvo: Ich komme aus")).toEqual({ kim: "Tarvo", metin: "Ich komme aus" });
    expect(konusanAyir("Tarvo: Ich komme aus", true).kim).toBe("Tarvo");
  });
  it("tabloda iki sözcüklü etiket hücrede kalır, satır başı olur", () => {
    const satir = tabloSatirlari(["Grafik A: > 50 km:", "25–50 km:"], (t) => tabloHucre(konusanAyir(t, false).metin));
    expect(satir[0]).toEqual({ bas: "Grafik A:", hucre: "> 50 km:" });
    expect(satir[1]).toEqual({ bas: "", hucre: "25–50 km:" });
    expect(tabloHucre("Regal: ein /")).toEqual({ bas: "Regal:", hucre: "ein /" });
    expect(tabloHucre("Nachname:")).toEqual({ bas: "", hucre: "Nachname:" });
  });
});

describe("K-101 md. 6: alfabe satırı harf harf", () => {
  it("bitişik „ABCDEFG“ ve harf adlarıyla söylenen satır doğru", () => {
    expect(tekrarOrani(ALFABE, "ABCDEFG")).toBe(1);
    expect(tekrarOrani(ALFABE, "a be ce de e ef ge")).toBe(1);
  });
  it("aralıklı „A B C D E F G“ doğru", () => {
    expect(tekrarOrani(ALFABE, "A B C D E F G")).toBe(1);
    expect(tekrarOrani("ha i jot ka el em en o pe ku er es te u vau we ix ypsilon zett", "HIJKLMNOPQRSTUVWXYZ")).toBe(1);
  });
  it("bir harf farklıysa harf karşılaştırması bağışlamaz", () => {
    expect(harfOrani(ALFABE, "ABCDEFX")).toBeNull();
    expect(tekrarOrani(ALFABE, "ABCDEFX")).toBeLessThan(TEKRAR_ESIK);
  });
  it("harf adı olmayan hedefte davranış değişmez", () => {
    expect(harfOrani("Guten Morgen", "GUTENMORGEN")).toBeNull();
    expect(tekrarOrani("Guten Morgen", "Guten Morgen")).toBe(1);
    expect(tekrarOrani("Guten Morgen", "Gute Nacht")).toBeLessThan(TEKRAR_ESIK);
  });
});

describe("K-101 md. 5: kelime avında tek yönerge", () => {
  const a = { id: "t", yonerge_tr: "[oyun: kelime avı] Oyun: bir kelime seç ve aklına gelenleri yaz.", yonerge_de: "Notieren Sie fünf Wörter." };
  it("av sürerken üstteki yönerge avınkidir; kitabın Almanca yazma görevi gizlenir", () => {
    const v = avAdimi(a, 7);
    expect(yonergeMetni(v)).toBe(avYonergesi(7));
    expect(v.yonerge_de).toBeUndefined();
  });
  it("yönergenin başındaki oyun notu korunur (oyun seçimi değişmez); asıl adım değişmez", () => {
    expect(avAdimi(a, 3).yonerge_tr.startsWith("[oyun: kelime avı] ")).toBe(true);
    expect(a.yonerge_de).toBe("Notieren Sie fünf Wörter.");
  });
});
