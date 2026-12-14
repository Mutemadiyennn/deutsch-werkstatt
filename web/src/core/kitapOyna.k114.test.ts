// K-114 md. 1: günlük ve resmî saat biçimini ayıran adımda öteki biçim doğru sayılmaz (cümleler bu test için yazıldı)
import { describe, expect, it } from "vitest";
import type { Adim } from "./kitapTur.ts";
import { cumleDevami, degerlendir, enUzunParca, isaretSatirlari, kabulEder, mekanBul, tekilSatirlar, UZUN_ISARET_METNI, UZUN_PARCA, yazimAyiranAdim } from "./kitapOyna.ts";

const bosluk = (ogeler: { once: string; kabul: string[] }[]): Adim =>
  ({ id: "t-k114", tur: "bosluk", yonerge_tr: "Saati yaz.", govde: { tur: "bosluk", ogeler: ogeler.map((o) => ({ ...o, sonra: "." })) } }) as unknown as Adim;

// ayıran adım: aynı saat bir satırda günlük, öbüründe resmî biçimle isteniyor
const AYIRAN = bosluk([
  { once: "Der Film beginnt um", kabul: ["halb sieben"] },
  { once: "Im Fahrplan steht:", kabul: ["sechs Uhr dreißig"] }
]);
// ayırmayan adım: tek biçim
const AYIRMAYAN = bosluk([{ once: "Wir treffen uns um", kabul: ["halb zehn"] }]);

describe("K-114 md. 1 saat biçimini ayıran adım", () => {
  it("adımın iki eşdeğer ama farklı yazımı varsa adım ayıran sayılır; tek biçimli adım sayılmaz", () => {
    expect(yazimAyiranAdim([["halb sieben"], ["sechs Uhr dreißig"]])).toBe(true);
    expect(yazimAyiranAdim([["halb zehn"]])).toBe(false);
    expect(yazimAyiranAdim([["Viertel nach acht"], ["zwanzig Uhr fünfzehn"]])).toBe(false);
    // aynı maddenin seçenekleri adımı ayıran yapmaz
    expect(yazimAyiranAdim([["30 €", "30 Euro"], ["halb zehn"]])).toBe(false);
  });
  it("ayıran adımda günlük satıra resmî biçim yanlış", () => {
    expect(degerlendir(AYIRAN, 0, { tur: "bosluk", metin: "sechs Uhr dreißig" }).dogru).toBe(false);
  });
  it("ayıran adımda resmî satıra günlük biçim yanlış", () => {
    expect(degerlendir(AYIRAN, 1, { tur: "bosluk", metin: "halb sieben" }).dogru).toBe(false);
  });
  it("ayıran adımda aynı biçim doğru (büyük harf ve boşluk farkı önemsiz)", () => {
    expect(degerlendir(AYIRAN, 0, { tur: "bosluk", metin: "Halb sieben " }).dogru).toBe(true);
    expect(degerlendir(AYIRAN, 1, { tur: "bosluk", metin: "sechs Uhr dreißig" }).dogru).toBe(true);
  });
  it("ayırmayan adımda „9:30“ ile „halb zehn“ hâlâ eşdeğer", () => {
    expect(degerlendir(AYIRMAYAN, 0, { tur: "bosluk", metin: "9:30" }).dogru).toBe(true);
    expect(kabulEder(["halb zehn"], "9:30").ok).toBe(true);
    expect(kabulEder(["halb zehn"], "9:30", true).ok).toBe(false);
  });
});

// K-114 md. 2: partner kartının yer etiketi yalnız metin o yeri söylüyorsa (rol metinleri bu test için yazıldı)
describe("K-114 md. 2 yer etiketi", () => {
  it("otel, kurs ve dergi sahnesinde etiket yok", () => {
    expect(mekanBul("Bir otele telefon edip oda ayırtıyorsun.", "Resepsiyon: tarih ve oda sorar.")).toBeUndefined();
    expect(mekanBul("Kursta tatil için ev ayırtmayı anlatıyorsunuz.", "Kursiyer: geçen yaz bir tatil evini internetten ayırttın.")).toBeUndefined();
    expect(mekanBul("Kursta hafta sonu planlarını soruyorsunuz.", "Kursiyer: hava kötüyse evde kalırsın.")).toBeUndefined();
    expect(mekanBul("Dergide iki kişi şehirdeki hayatı anlatıyor.", "Okur: öğrenci olduğun için ortak evde oturursun.")).toBeUndefined();
    expect(mekanBul("Kursta şirket gezisini konuşuyorsunuz.", "Kursiyer: geçen ay bir fabrikayı gezdin.")).toBeUndefined();
  });
  it("„evde“, „komşu“, „Wohnung“ ve ev arkadaşı ev sahnesidir", () => {
    expect(mekanBul("Akşam evdesin; kapı çalıyor.")).toBe("haus");
    expect(mekanBul("Komşunla merdivende konuşuyorsun.")).toBe("haus");
    expect(mekanBul("Wohnung: neue Küche")).toBe("haus");
    expect(mekanBul("Ev arkadaşınla akşam yemeğini planlıyorsun.")).toBe("haus");
  });
  it("Türkçe harfle başlayan sözcük de eşleşir; sözcük ortasında eşleşme yok", () => {
    expect(mekanBul("Bir şirkette iş görüşmesi yapıyorsun.")).toBe("buero");
    expect(mekanBul("Sevdeyle parkta yürüyorsun.")).toBeUndefined();
  });
});

// K-114 md. 4: bir cümlenin boşlukları ayrı maddeyken cümle alt alta yinelenmez (cümleler bu test için yazıldı)
describe("K-114 md. 4 aynı cümlenin satırları", () => {
  const O = ["a – Hier wohnt", "a – Hier wohnt meine", "b – Dort", "b – Dort steht", "b – Dort steht ein", "Ohne Etikett"];
  it("sonraki madde öncekinin metnini aynı etiketle sürdürüyorsa devamdır", () => {
    expect(cumleDevami(O)).toEqual([false, true, false, true, true, false]);
    expect(cumleDevami(["b –", "b – Woher kommst du? – Ich"])).toEqual([false, true]);
  });
  it("o anki madde cümledeyse yalnız o; biten cümle sonuncusuyla; sonraki cümle ilkiyle (aynı cümleden en çok bir satır)", () => {
    const d = cumleDevami(O);
    expect(tekilSatirlar(d, 0)).toEqual([0, 2, 5]);
    expect(tekilSatirlar(d, 3)).toEqual([1, 3, 5]);
    expect(tekilSatirlar(d, 5)).toEqual([1, 4, 5]);
  });
  it("aynı etiketli ama ayrı cümle (küçük konuşmanın satırları) ve büyük harfli konuşan devam sayılmaz", () => {
    expect(cumleDevami(["c – Wie heißt du?", "c – Ich heiße"])).toEqual([false, false]);
    expect(cumleDevami(["A – Guten Tag.", "A – Guten Tag. Wie geht's?"])).toEqual([false, false]);
    expect(tekilSatirlar([false, false, false], 1)).toEqual([0, 1, 2]);
  });
});

// K-114 md. 5 ve md. 8 (2. oturum; metinler bu test için yazıldı)

describe("K-114 md. 5 boşluk cümlesinde uzun sözcük", () => {
  it("en uzun parça bitişik noktalamayla sayılır", () => {
    expect(enUzunParca("Wir haben morgen ein Bewerbungsgespräch.", "")).toBe(19);
    expect(enUzunParca("Ich gehe", "nach Hause.")).toBe(6);
  });
  it("kısa sözcüklü cümle uzun kurala girmez, uzun sözcüklü girer", () => {
    expect(enUzunParca("Ich gehe heute", "ins Kino.") >= UZUN_PARCA).toBe(false);
    expect(enUzunParca("Das ist eine", "Krankenversicherung.") >= UZUN_PARCA).toBe(true);
  });
});

describe("K-114 md. 8 uzun işaretle metninde soru – cevap satırları", () => {
  const satirSay = (m: string) => new Set(isaretSatirlari(m.split(/(\s+)/))).size;
  const ilkSatir = (m: string, k: number) => { const p = m.split(/(\s+)/), s = isaretSatirlari(p); return p.filter((_, i) => s[i] === k).join("").trim(); };
  const uc = "Siehst du den Hund von nebenan? – Ja, ich sehe den Hund. Und? Wie ist die Suppe? – Die Gemüsesuppe ist sehr gut. Guten Tag. Ich nehme gern den Bürostuhl. – Gern, der Bürostuhl kostet zwanzig Euro.";
  it("üç kısa konuşma üç satır; her satır sorusuyla başlar, cevabıyla biter", () => {
    expect(uc.length).toBeGreaterThan(UZUN_ISARET_METNI);
    expect(satirSay(uc)).toBe(3);
    expect(ilkSatir(uc, 0)).toBe("Siehst du den Hund von nebenan? – Ja, ich sehe den Hund.");
    expect(ilkSatir(uc, 1)).toBe("Und? Wie ist die Suppe? – Die Gemüsesuppe ist sehr gut.");
    expect(ilkSatir(uc, 2)).toBe("Guten Tag. Ich nehme gern den Bürostuhl. – Gern, der Bürostuhl kostet zwanzig Euro.");
  });
  it("konuşmasız metin ve cümle içindeki tire tek satır; parça sayısı korunur", () => {
    const m = "Heute ist Montag. Ich gehe zur Arbeit – wie jeden Tag. Am Abend koche ich.";
    expect(satirSay(m)).toBe(1);
    expect(isaretSatirlari(m.split(/(\s+)/)).length).toBe(m.split(/(\s+)/).length);
  });
});
