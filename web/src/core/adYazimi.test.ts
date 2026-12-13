import { describe, expect, it } from "vitest";
import { adYazimi, kabulEder } from "./kitapOyna.ts";

describe("kişi adında tek harflik yazım farkı cümleyi yanlış yapmaz", () => {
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
  it("iki harf, ilk harf, kısa ad ve iki addaki fark: kural dışı kalmaz ya da tek tek ölçülür", () => {
    expect(adYazimi(K, "Mein Name ist Jorinda Falknar")?.not).toBe("Bu ad şöyle yazılır: Jorinde, Falkner");
    expect(adYazimi(K, "Mein Name ist Jarinda Falkner")).toBeNull();
    expect(adYazimi(K, "Mein Name ist Korinde Falkner")).toBeNull();
    expect(adYazimi(["Ich heiße Ida."], "Ich heiße Ide")).toBeNull();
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
  it("tam doğru cevapta not üretmez", () => {
    expect(adYazimi(K, "Mein Name ist Jorinde Falkner.")).toBeNull();
  });
});
