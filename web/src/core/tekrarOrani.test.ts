import { describe, expect, it } from "vitest";
import { TEKRAR_ESIK, tekrarOrani } from "./kitapOyna.ts";

/* K-94: soyadını doğru söyleyen öğrenci, cihaz adı başka yazdığı için yanlış sayılıyordu. (Adlar uydurmadır.) */
describe("K-94 dinle ve tekrar et: tanınmayan ad cümleyi yanlış saydırmaz", () => {
  const gecer = (h: string, d: string) => tekrarOrani(h, d) >= TEKRAR_ESIK;
  it("soyadı başka yazılsa da cümle geçer", () => {
    expect(gecer("Ich bin Jonas Keller.", "ich bin Jonas Köhler")).toBe(true);
    expect(gecer("Ich heiße Mareike Brandt.", "ich heiße Mareike Brand")).toBe(true);
    expect(gecer("Guten Abend, Frau Berger.", "guten Abend Frau Bergmann")).toBe(true);
    expect(gecer("Mein Name ist Kurt Hauser.", "mein Name ist Curt Hoser")).toBe(true);
    expect(gecer("Ich heiße Ida Lorenz. Und wie heißen Sie?", "ich heiße Ida Lawrence und wie heißen Sie")).toBe(true);
  });
  it("adın dışındaki sözcükler yine sayılır: yanlış cümle geçmez", () => {
    expect(gecer("Ich bin Jonas Keller.", "du bist Jonas Köhler")).toBe(false);
    expect(gecer("Guten Abend, Frau Berger.", "gute Nacht Frau Berger")).toBe(false);
    expect(gecer("Und wie heißen Sie?", "und wie")).toBe(false);
  });
  it("ad söylenmeden bırakılan cümle geçmez", () => {
    expect(gecer("Ich bin Jonas Keller.", "ich bin")).toBe(false);
    expect(gecer("Ich heiße Jonas.", "ich heiße")).toBe(false);
  });
  it("ad olmayan büyük harfli sözcük başka sözcükle değişirse geçmez", () => {
    expect(gecer("Das ist Kaffee.", "das ist Tee")).toBe(false);
    expect(gecer("Ich bin Lehrer.", "ich bin Arzt")).toBe(false);
    expect(gecer("Ich heiße Jonas.", "ich heiße Thomas")).toBe(false);
  });
  it("Sie ve Ihr ad sayılmaz: du/Sie yanlışı geçmez", () => {
    expect(gecer("Wie ist Ihr Name?", "wie ist dein Name")).toBe(false);
    expect(gecer("Sind Sie Frau Berger?", "sind du Frau Berger")).toBe(false);
  });
  it("bir duyulan sözcük iki adı bağışlatmaz", () => {
    expect(gecer("Das ist Karla Keller.", "das ist Kino")).toBe(false);
  });
  it("adsız cümlede kural değişmez", () => {
    expect(tekrarOrani("Wie geht es dir?", "wie geht es dir")).toBe(1);
    expect(gecer("Das Brot ist frisch.", "das ist frisch")).toBe(false);
  });
});
