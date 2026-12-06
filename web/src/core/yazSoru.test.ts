import { describe, expect, it } from "vitest";
import { kalipKullanildi, soruOrnekleri, yazMetni } from "./yazSoru.ts";
import { kitap } from "@dw/shared";
const { Govde } = kitap;

describe("soruOrnekleri", () => {
  it("cümle sayısı soru sayısına eşitse sırayla", () => {
    expect(soruOrnekleri("Ich heiße Deniz. Ich komme aus Izmir.", ["Wie heißt du?", "Woher kommst du?"])).toEqual(["Ich heiße Deniz.", "Ich komme aus Izmir."]);
  });
  it("sayı farklıysa ortak köke göre", () => {
    const m = "Ich habe zwei Kinder. Mein Lieblingswort ist Schmetterling. Am Wochenende koche ich gern.";
    expect(soruOrnekleri(m, ["Was ist dein Lieblingswort?", "Wie viele Kinder hast du?"])).toEqual(["Mein Lieblingswort ist Schmetterling.", "Ich habe zwei Kinder."]);
  });
  it("ortak kök yoksa aynı sıradaki cümle, o da yoksa boş", () => {
    expect(soruOrnekleri("Ja. Nein. Vielleicht.", ["Kommst du?", "Bleibst du?"])).toEqual(["Ja.", "Nein."]);
    expect(soruOrnekleri("Ja.", ["Kommst du?", "Bleibst du?"])).toEqual(["Ja.", ""]);
  });
});

describe("yazMetni ve kalipKullanildi", () => {
  it("boş cevap atlanır, her cevap ayrı satır", () => {
    expect(yazMetni([" Ich heiße Mia. ", "", "Ich wohne in Graz."])).toBe("Ich heiße Mia.\nIch wohne in Graz.");
  });
  it("kalıbın üç noktadan önceki kısmı aranır", () => {
    expect(kalipKullanildi("Ich heiße …", "ich  heiße Mia")).toBe(true);
    expect(kalipKullanildi("Ich wohne in …", "Ich heiße Mia")).toBe(false);
    expect(kalipKullanildi("Zahlen, bitte.", "Zahlen, bitte.")).toBe(true);
  });
});

describe("şema: yaz.sorular_de isteğe bağlı", () => {
  it("alanlı ve alansız yaz gövdesi geçerli; boş soru geçersiz", () => {
    expect(Govde.safeParse({ tur: "yaz", model_de: "Ich heiße Mia." }).success).toBe(true);
    expect(Govde.safeParse({ tur: "yaz", model_de: "Ich heiße Mia.", sorular_de: ["Wie heißt du?"] }).success).toBe(true);
    expect(Govde.safeParse({ tur: "yaz", model_de: "Ich heiße Mia.", sorular_de: [""] }).success).toBe(false);
  });
});
