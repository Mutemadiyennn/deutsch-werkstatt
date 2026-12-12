import { describe, expect, it } from "vitest";
import { TEKRAR_ESIK, tekrarOrani } from "./kitapOyna.ts";

/* K-94: soyadını doğru söyleyen öğrenci, cihaz adı başka yazdığı için yanlış sayılıyordu. */
describe("K-94 dinle ve tekrar et: tanınmayan ad cümleyi yanlış saydırmaz", () => {
  const gecer = (h: string, d: string) => tekrarOrani(h, d) >= TEKRAR_ESIK;
  it("soyadı başka yazılsa da cümle geçer", () => {
    expect(gecer("Ich bin Anna Lienert.", "ich bin Anna Linhardt")).toBe(true);
    expect(gecer("Ich heiße Angelika Moser.", "ich heiße Angelika Mosa")).toBe(true);
    expect(gecer("Guten Abend, Frau Lienert.", "guten Abend Frau Leonard")).toBe(true);
    expect(gecer("Mein Name ist Karl Huber.", "mein Name ist Carl Hoover")).toBe(true);
    expect(gecer("Ich heiße Eva Baumann. Und wie heißen Sie?", "ich heiße Eva Bowman und wie heißen Sie")).toBe(true);
  });
  it("adın dışındaki sözcükler yine sayılır: yanlış cümle geçmez", () => {
    expect(gecer("Ich bin Anna Lienert.", "du bist Anna Linhardt")).toBe(false);
    expect(gecer("Guten Abend, Frau Lienert.", "gute Nacht Frau Lienert")).toBe(false);
    expect(gecer("Und wie heißen Sie?", "und wie")).toBe(false);
  });
  it("ad söylenmeden bırakılan cümle geçmez (sözcük sayısı birden fazla eksik)", () => {
    expect(gecer("Ich bin Anna Lienert.", "ich bin")).toBe(false);
  });
  it("adsız cümlede kural değişmez", () => {
    expect(tekrarOrani("Wie geht es dir?", "wie geht es dir")).toBe(1);
    expect(gecer("Das Brot ist frisch.", "das ist frisch")).toBe(false);
  });
});
