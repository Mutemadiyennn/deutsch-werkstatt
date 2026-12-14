import { describe, expect, it } from "vitest";
import { adYazimi, degerlendir, kabulEder } from "./kitapOyna.ts";
import type { Adim } from "./kitapTur.ts";

describe("kişi adının yazımı cümleyi yanlış yapmaz", () => {
  const K = ["Mein Name ist Jorinde Falkner."];
  it("ad yuvasında tek harf: doğru sayılır, not adın yazımını söyler", () => {
    expect(kabulEder(K, "Mein Name ist Jorinda Falkner").ok).toBe(false);
    expect(adYazimi(K, "Mein Name ist Jorinda Falkner")).toEqual({ best: K[0], not: "Bu ad şöyle yazılır: Jorinde" });
    expect(adYazimi(K, "mein name ist jorinde falkne")?.not).toBe("Bu ad şöyle yazılır: Falkner");
    expect(adYazimi(K, "Mein Name ist Jorinde Flakner.")?.not).toBe("Bu ad şöyle yazılır: Falkner");
    expect(adYazimi(["Ich heiße Wibke."], "Ich heiße Wibcke")?.not).toBe("Bu ad şöyle yazılır: Wibke");
    expect(adYazimi(["Guten Tag, Frau Brandner!"], "Guten Tag, Frau Brantner")?.not).toBe("Bu ad şöyle yazılır: Brandner");
    expect(adYazimi(["Hallo! Ich bin Tilda Brandner."], "Hallo! Ich bin Tilda Brander.")?.not).toBe("Bu ad şöyle yazılır: Brandner");
  });
  it("ad nasıl yazılırsa yazılsın: iki harf, ilk harf, kısa ad, yarım yazılmış soyadı, iki addaki fark", () => {
    expect(adYazimi(K, "Mein Name ist Jorinda Falknar")?.not).toBe("Bu ad şöyle yazılır: Jorinde, Falkner");
    expect(adYazimi(K, "Mein Name ist Jarinda Falkner")?.not).toBe("Bu ad şöyle yazılır: Jorinde");
    expect(adYazimi(K, "Mein Name ist Korinde Falkner")?.not).toBe("Bu ad şöyle yazılır: Jorinde");
    expect(adYazimi(["Ich heiße Ida."], "Ich heiße Ide")?.not).toBe("Bu ad şöyle yazılır: Ida");
    expect(adYazimi(["Guten Morgen, Frau Brandnerhuber."], "Guten Morgen Frau Brand")).toEqual({ best: "Guten Morgen, Frau Brandnerhuber.", not: "Bu ad şöyle yazılır: Brandnerhuber" });
    expect(adYazimi(["Guten Morgen, Frau Brandnerhuber."], "guten morgen frau prantnahuba")?.not).toBe("Bu ad şöyle yazılır: Brandnerhuber");
  });
  it("ad yuvası boş, tek harf ya da rakam: kural işlemez; adın dışındaki yanlış yine yanlış", () => {
    expect(adYazimi(["Guten Morgen, Frau Brandnerhuber."], "Guten Morgen Frau")).toBeNull();
    expect(adYazimi(["Guten Morgen, Frau Brandnerhuber."], "Guten Morgen Frau B")).toBeNull();
    expect(adYazimi(["Guten Morgen, Frau Brandnerhuber."], "Guten Morgen Frau 12")).toBeNull();
    expect(adYazimi(["Guten Morgen, Frau Brandnerhuber."], "Guten Abend Frau Brand")).toBeNull();
    expect(adYazimi(["Guten Morgen, Frau Brandnerhuber."], "Gute Morgen Frau Brand")).toBeNull();
  });
  it("ad olmayan sözcük, fiil ve artikel sonu, eksik sözcük: yanlış kalır", () => {
    expect(adYazimi(K, "Mein Nama ist Jorinde Falkner")).toBeNull();
    expect(adYazimi(K, "Mein Name bist Jorinda Falkner")).toBeNull();
    expect(adYazimi(K, "Name ist Jorinda Falkner")).toBeNull();
    expect(adYazimi(["Ich bin Lehrer."], "Ich bin Lehrar")).toBeNull();
    expect(adYazimi(["Das ist Kaffee."], "Das ist Kaffe")).toBeNull();
    expect(adYazimi(["Ich habe einen Hund."], "Ich habe einem Hund")).toBeNull();
    expect(adYazimi(["Frau Brandner kommt aus Wien."], "Frau Brandner kommt aus Wein")).toBeNull();
  });
  it("zamir, iyelik ve hitap ad değildir: sen/siz ayrımı ve sözcük yanlışı yanlış kalır", () => {
    expect(adYazimi(["Wie heißen Sie eigentlich?"], "Wie heißen du eigentlich?")).toBeNull();
    expect(adYazimi(["Wie heißt Ihr Hund?"], "Wie heißt dein Hund?")).toBeNull();
    expect(adYazimi(["Hier ist Ihr Kaffee."], "Hier ist dein Kaffee.")).toBeNull();
    expect(adYazimi(["Hier ist Ihr Kaffee."], "Hier ist Ihr Tee.")).toBeNull();
    expect(adYazimi(["Das ist Ihre Tasche."], "Das ist Ihre Brille.")).toBeNull();
    expect(adYazimi(["Das ist Ihre Tasche."], "Das ist Ihr Tasche.")).toBeNull();
    expect(adYazimi(["Das ist Frau Brandner."], "Das ist Herr Brandner.")).toBeNull();
    expect(adYazimi(["Ich heiße Wibke."], "Ich heiße Sie")).toBeNull();
    expect(adYazimi(["Das ist Frau Brandner."], "Das ist Frau Brander.")?.not).toBe("Bu ad şöyle yazılır: Brandner");
  });
  it("tam doğru cevapta not üretmez", () => {
    expect(adYazimi(K, "Mein Name ist Jorinde Falkner.")).toBeNull();
  });
  it("diktede de ad yazımı cümleyi yanlış yapmaz; not adın yazımını söyler", () => {
    const adim = { id: "d-1", govde: { tur: "dikte", cumleler: ["Guten Morgen, Frau Brandnerhuber."] } } as unknown as Adim;
    const h = degerlendir(adim, 0, { tur: "dikte", metin: "Guten Morgen Frau Brand" });
    expect(h.dogru).toBe(true); expect(h.not).toBe("Bu ad şöyle yazılır: Brandnerhuber");
    expect(degerlendir(adim, 0, { tur: "dikte", metin: "Guten Abend Frau Brand" }).dogru).toBe(false);
  });
});
