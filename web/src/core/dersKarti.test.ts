import { describe, expect, it } from "vitest";
import { dersBasligi, dersSayfalari, satirParcalari } from "./dersKarti.ts";

const DERS = "„Ich heiße Lara Nowak.“ – „Mein Name ist Walter Baumann.“ – „Ich bin Lili.“ Ne fark ediyorsun?\nKural: üç kalıp aynı şeyi söyler; fiil (heiße, ist, bin) hep ikinci yerde durur.\nBiçimler: „ich heiße … · mein Name ist … · ich bin …“\nTürkçede „Adım Lara.“ deriz, fiil yoktur; Almancada cümle fiilsiz olmaz: Ich heiße Lara.\nSık hata: Ich bin heiße … ya da Mein Name heißt … demek; her kalıpta tek fiil var.\nNe zaman: biri „Wie heißen Sie?“ diye sorunca; kursta, işte, doktorda kendini böyle tanıtırsın.";

describe("Ders kartı (K-13 Ek md. 5)", () => {
  it("yönerge 'Ders:' ile başlıyorsa başlık, değilse null", () => {
    expect(dersBasligi("[biçim: kart] Ders: Kendini tanıtırken üç kalıp")).toBe("Kendini tanıtırken üç kalıp");
    expect(dersBasligi("Ders: Soru sözcükleri")).toBe("Soru sözcükleri");
    expect(dersBasligi("[biçim: kart] Kuralı oku.")).toBeNull();
    expect(dersBasligi("Dersten sonra yaz.")).toBeNull();
  });
  it("her satır bir sayfa; biçimler kural sayfasına karo olur", () => {
    const s = dersSayfalari(DERS);
    expect(s.map((x) => x.tur)).toEqual(["ornek", "kural", "karsilastir", "hata", "zaman"]);
    expect(s[0]!.ornekler).toEqual(["Ich heiße Lara Nowak.", "Mein Name ist Walter Baumann.", "Ich bin Lili."]);
    expect(s[0]!.metin).toBe("Ne fark ediyorsun?");
    expect(s[1]!.metin).toMatch(/^Üç kalıp/);
    expect(s[1]!.bicimler).toEqual(["ich heiße …", "mein Name ist …", "ich bin …"]);
    expect(s[3]!.metin).toMatch(/^Ich bin heiße/);
    expect(dersSayfalari("Ne zaman: işte ve doktorda.")[0]!.metin).toBe("İşte ve doktorda.");
  });
  it("etiketsiz tek satır not olur; biçim satırı tek başına kural sayfasıdır", () => {
    expect(dersSayfalari("Bu bir açıklama.").map((x) => x.tur)).toEqual(["not"]);
    const b = dersSayfalari("Biçimler: „du kommst · Sie kommen“");
    expect(b[0]!.tur).toBe("kural"); expect(b[0]!.bicimler).toEqual(["du kommst", "Sie kommen"]);
  });
  it("satır içi Almanca parçalar ayrılır", () => {
    expect(satirParcalari("biri „Wie heißen Sie?“ diye sorunca")).toEqual([{ de: false, t: "biri " }, { de: true, t: "Wie heißen Sie?" }, { de: false, t: " diye sorunca" }]);
    expect(satirParcalari("düz metin")).toEqual([{ de: false, t: "düz metin" }]);
  });
});

import { yonergeBol } from "./kitapYonerge.ts";
describe("uzun yönerge (K-13 Ek md. 4d)", () => {
  it("kısa ya da tek cümleli yönerge olduğu gibi başlık", () => {
    expect(yonergeBol("Soruları tek tek cevapla.")).toEqual({ baslik: "Soruları tek tek cevapla.", devam: null });
    expect(yonergeBol("a".repeat(90))).toEqual({ baslik: "a".repeat(90), devam: null });
  });
  it("uzun paragrafta ilk cümle başlık, gerisi düz yazı", () => {
    const y = yonergeBol("Ünite yönlendirmesi. Bu ünitenin sonunda kendini tanıtabilecek, du ya da Sie demeyi konuşabileceksin. A1'den hatırla: Perfekt.");
    expect(y.baslik).toBe("Ünite yönlendirmesi.");
    expect(y.devam).toMatch(/^Bu ünitenin sonunda/);
  });
});
