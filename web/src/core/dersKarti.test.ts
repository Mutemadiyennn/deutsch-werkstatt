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
  it("iki cümleli orta uzunlukta yönergede ilk cümle başlık (başlık tek satır)", () => {
    expect(yonergeBol("Sesletim: dinle ve tekrar et. Kısa hâliyle uzun hâli aynı vurguyla söylenir.")).toEqual({ baslik: "Sesletim: dinle ve tekrar et.", devam: "Kısa hâliyle uzun hâli aynı vurguyla söylenir." });
    expect(yonergeBol("Dinle. Sonra yaz.")).toEqual({ baslik: "Dinle. Sonra yaz.", devam: null });
  });
  it("uzun paragrafta ilk cümle başlık, gerisi düz yazı", () => {
    const y = yonergeBol("Ünite yönlendirmesi. Bu ünitenin sonunda kendini tanıtabilecek, du ya da Sie demeyi konuşabileceksin. A1'den hatırla: Perfekt.");
    expect(y.baslik).toBe("Ünite yönlendirmesi.");
    expect(y.devam).toMatch(/^Bu ünitenin sonunda/);
  });
});

describe("hedef 16 vurguları (yarım 9)", () => {
  it("biçim satırında yalnız alıntıların içi karo olur (Türkçe ara söz karoya düşmez)", async () => {
    const { dersSayfalari: ds } = await import("./dersKarti.ts");
    const s = ds("Kural: du yakınına, Sie tanımadığına.\nBiçimler: „du kommst · Sie kommen“; özel olanlar: „du bist · Sie sind“");
    expect(s[0]!.bicimler).toEqual(["du kommst", "Sie kommen", "du bist", "Sie sind"]);
    expect(ds("Biçimler: Gartenstraße 12 / 80331 München; ülke kodları D, A, CH, FL.")[0]!.bicimler).toHaveLength(2);
    expect(ds("Biçimler: saate göre „Guten Morgen · Guten Tag“; samimi „Hallo · Tschüs“")[0]!.bicimler).toEqual(["Guten Morgen", "Guten Tag", "Hallo", "Tschüs"]);
    expect(ds("Biçimler: J „yot“ · V „fau“")[0]!.bicimler).toEqual(["J yot", "V fau"]); // harf adı satırı eski düzende
  });
  it("fiil ekleri: ortak kök ≥ 3 harf, ek 1–3 harf; kökü değişen ve tek biçim vurgulanmaz", async () => {
    const { fiilEkleri } = await import("./dersKarti.ts");
    const e = fiilEkleri(["du kommst", "Sie kommen", "du sprichst", "Sie sprechen", "du heißt", "Sie heißen", "du bist", "Sie sind", "ich heiße …"]);
    expect(e.get("kommst")).toEqual({ kok: "komm", ek: "st" });
    expect(e.get("kommen")).toEqual({ kok: "komm", ek: "en" });
    expect(e.get("heißt")).toEqual({ kok: "heiß", ek: "t" });
    expect(e.has("sprichst")).toBe(false);
    expect(e.has("bist")).toBe(false);
  });
  it("vurgu parçaları: ek ve zamir işaretli, birleşince cümlenin kendisi; büyük harfle başlayan fiil de bulunur", async () => {
    const { fiilEkleri, dersZamirleri, vurguParcalari } = await import("./dersKarti.ts");
    const b = ["du heißt", "Sie heißen", "du kommst", "Sie kommen"];
    const p = vurguParcalari("Wie heißt du?", fiilEkleri(b), dersZamirleri(b));
    expect(p).toEqual([{ t: "Wie heiß" }, { t: "t", tur: "ek" }, { t: " " }, { t: "du", tur: "zamir" }, { t: "?" }]);
    const q = vurguParcalari("Kommen Sie aus der Türkei?", fiilEkleri(b), dersZamirleri(b));
    expect(q.map((x) => x.t).join("")).toBe("Kommen Sie aus der Türkei?");
    expect(q.filter((x) => x.tur).map((x) => x.t)).toEqual(["en", "Sie"]);
    expect(vurguParcalari("Ich wohne hier.", new Map())).toEqual([{ t: "Ich wohne hier." }]);
  });
  it("zamirin yanındaki başka fiil de zamirin ekiyle vurgulanır (hedef 16: Wie heiß·t du? · Wie heiß·en Sie?)", async () => {
    const { fiilEkleri, dersZamirleri, zamirEkleri, vurguParcalari } = await import("./dersKarti.ts");
    const b = ["du kommst", "Sie kommen", "du wohnst", "Sie wohnen"];
    const v = (c: string) => vurguParcalari(c, fiilEkleri(b), dersZamirleri(b), zamirEkleri(b)).filter((x) => x.tur).map((x) => `${x.tur}:${x.t}`);
    expect(zamirEkleri(b).get("du")).toEqual(new Set(["st"]));
    expect(v("Wie heißt du?")).toEqual(["ek:t", "zamir:du"]);
    expect(v("Wie heißen Sie?")).toEqual(["ek:en", "zamir:Sie"]);
    expect(v("Arbeitest du hier?")).toEqual(["ek:st", "zamir:du"]);
    expect(v("Das ist gut.")).toEqual([]); // zamir yok: vurgu yok
    expect(v("Bist du müde?")).toEqual(["zamir:du"]); // düzensiz fiil vurgulanmaz
  });
});
