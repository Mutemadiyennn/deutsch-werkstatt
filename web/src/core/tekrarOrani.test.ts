import { describe, expect, it } from "vitest";
import { TEKRAR_ESIK, tekrarOrani } from "./kitapOyna.ts";

/* K-94: soyadını doğru söyleyen öğrenci, cihaz adı başka yazdığı için yanlış sayılıyordu. (Adlar uydurmadır.) */
describe("K-94 dinle ve tekrar et: tanınmayan ad cümleyi yanlış saydırmaz", () => {
  const gecer = (h: string, d: string) => tekrarOrani(h, d) >= TEKRAR_ESIK;
  it("soyadı başka yazılsa da cümle geçer", () => {
    expect(gecer("Ich bin Enno Quast.", "ich bin Enno Kwast")).toBe(true);
    expect(gecer("Ich heiße Selma Wendrich.", "ich heiße Selma Wendrik")).toBe(true);
    expect(gecer("Guten Abend, Frau Brinkhoff.", "guten Abend Frau Brinkmann")).toBe(true);
    expect(gecer("Mein Name ist Falko Oltmann.", "mein Name ist Falco Oldman")).toBe(true);
    expect(gecer("Ich heiße Imke Uhlig. Und wie heißen Sie?", "ich heiße Imke Ulrich und wie heißen Sie")).toBe(true);
  });
  it("adın dışındaki sözcükler yine sayılır: yanlış cümle geçmez", () => {
    expect(gecer("Ich bin Enno Quast.", "du bist Enno Kwast")).toBe(false);
    expect(gecer("Guten Abend, Frau Brinkhoff.", "gute Nacht Frau Brinkhoff")).toBe(false);
    expect(gecer("Und wie heißen Sie?", "und wie")).toBe(false);
  });
  it("ad söylenmeden bırakılan cümle geçmez", () => {
    expect(gecer("Ich bin Enno Quast.", "ich bin")).toBe(false);
    expect(gecer("Ich heiße Enno.", "ich heiße")).toBe(false);
  });
  it("ad olmayan büyük harfli sözcük başka sözcükle değişirse geçmez", () => {
    expect(gecer("Das ist Kaffee.", "das ist Tee")).toBe(false);
    expect(gecer("Ich bin Lehrer.", "ich bin Arzt")).toBe(false);
    expect(gecer("Ich heiße Enno.", "ich heiße Malin")).toBe(false);
  });
  it("Sie ve Ihr ad sayılmaz: du/Sie yanlışı geçmez", () => {
    expect(gecer("Wie ist Ihr Name?", "wie ist dein Name")).toBe(false);
    expect(gecer("Sind Sie Frau Brinkhoff?", "sind du Frau Brinkhoff")).toBe(false);
  });
  it("bir duyulan sözcük iki adı bağışlatmaz", () => {
    expect(gecer("Das ist Svea Tessmer.", "das ist Sofa")).toBe(false);
  });
  it("adsız cümlede kural değişmez", () => {
    expect(tekrarOrani("Wie geht es dir?", "wie geht es dir")).toBe(1);
    expect(gecer("Das Brot ist frisch.", "das ist frisch")).toBe(false);
  });
});
