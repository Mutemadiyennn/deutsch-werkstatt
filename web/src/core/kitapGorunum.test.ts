import { describe, expect, it } from "vitest";
import { Adim, Paket } from "./kitapTur.ts";
import { bolumRozeti, cizilenGorunum, enUzunSeri, girdiBaglami, girdiKapali, gorunumSec, kartMaddeleri, kitapTemasi, nefesNoktalari } from "./kitapGorunum.ts";
import { ORNEK_UNITE } from "../ui/kitap/ornekUnite.ts";

describe("K-8a md. 1: görünüm seçimi", () => {
  it("alan varsa alan", () => {
    expect(gorunumSec({ yonerge_tr: "[biçim: liste] Doldur.", gorunum: "tablo" })).toBe("tablo");
  });
  it("alan yoksa yönergedeki işaret", () => {
    expect(gorunumSec({ yonerge_tr: "[biçim: sohbet] Konuşmayı tamamla." })).toBe("sohbet");
    expect(gorunumSec({ yonerge_tr: "[oyun: zar] [biçim: kart] Kartı oku." })).toBe("kart");
  });
  it("ikisi de yoksa null (bugünkü gövde)", () => {
    expect(gorunumSec({ yonerge_tr: "Boşluğu doldur." })).toBeNull();
    expect(gorunumSec({ yonerge_tr: "[oyun: zincir] Sırayla söyle." })).toBeNull();
  });
  it("bilinmeyen alan değeri işareti ezmez", () => {
    expect(gorunumSec({ yonerge_tr: "[biçim: metin] Oku.", gorunum: "yok" })).toBe("metin");
  });
});

describe("K-8a md. 1: şema yalnız ekleme", () => {
  it("eski paket (alansız) geçerli; yeni alanlar isteğe bağlı ve sınırlı", () => {
    expect(Paket.safeParse(ORNEK_UNITE).success).toBe(true);
    const a = ORNEK_UNITE.bolumler[0]!.adimlar[0]!;
    expect(Adim.safeParse({ ...a, gorunum: "sohbet", oyun: "zar" }).success).toBe(true);
    expect(Adim.safeParse({ ...a, gorunum: "balon" }).success).toBe(false);
    expect(Adim.safeParse({ ...a, oyun: "satranc" }).success).toBe(false);
  });
});

describe("K-8a md. 4: tek tip akış", () => {
  it("6'ya kadar nefes yok; 7. ve 13. adımda nefes", () => {
    expect([...nefesNoktalari(Array(6).fill("liste"))]).toEqual([]);
    expect([...nefesNoktalari(Array(13).fill("liste"))]).toEqual([6, 12]);
  });
  it("araya giren başka görünüm ya da null diziyi keser", () => {
    const g = [...Array(5).fill("sohbet"), "liste", ...Array(5).fill("sohbet"), null, ...Array(6).fill("sohbet")];
    expect(nefesNoktalari(g).size).toBe(0);
    expect(enUzunSeri(g)).toBe(6);
  });
});

describe("K-8a md. 2–3: tema, rozet, kart maddeleri", () => {
  it("tema seviyeden", () => { expect(kitapTemasi("A1")).toBe("a1"); expect(kitapTemasi("A2")).toBe("a2"); expect(kitapTemasi("ornek")).toBe("a2"); });
  it("rozet", () => { expect(bolumRozeti("B")).toBe("B"); expect(bolumRozeti("YAZIM")).toBe("Yazım"); expect(bolumRozeti(undefined)).toBeNull(); });
  it("uzun açıklama maddelere bölünür", () => {
    expect(kartMaddeleri("Fiil ikinci yerde durur. Soru kelimesi başa gelir. Özne fiilden sonra gelir.")).toHaveLength(3);
    expect(kartMaddeleri("Bir\nİki")).toEqual(["Bir", "İki"]);
    expect(kartMaddeleri("Tek cümle.")).toEqual(["Tek cümle."]);
    expect(kartMaddeleri(undefined)).toEqual([]);
  });
});

describe("K-8a md. 3: tablo hücresi", () => {
  it("ayraçlı, ayraçsız, tek kelime", async () => {
    const { tabloHucre } = await import("./kitapGorunum.ts");
    expect(tabloHucre("06:00 – Guten")).toEqual({ bas: "06:00", hucre: "Guten" });
    expect(tabloHucre("Karte 2 – Vorname:")).toEqual({ bas: "Karte 2", hucre: "Vorname:" });
    expect(tabloHucre("Tschüs –")).toEqual({ bas: "Tschüs", hucre: "" });
    expect(tabloHucre("du komm")).toEqual({ bas: "du", hucre: "komm" });
    expect(tabloHucre("du")).toEqual({ bas: "", hucre: "du" });
  });
});

describe("K-8a: kılık sahte ünitesi", () => {
  it("şemaya uyar; altı görünümün her biri bir kez", async () => {
    const { ORNEK_KILIK_A1, ORNEK_KILIK_A2 } = await import("../ui/kitap/ornekKilik.ts");
    for (const p of [ORNEK_KILIK_A1, ORNEK_KILIK_A2]) {
      expect(Paket.safeParse(p).success).toBe(true);
      expect(p.bolumler[0]!.adimlar.map((a) => gorunumSec(a)).sort()).toEqual(["kart", "liste", "metin", "resimli", "sohbet", "tablo"]);
    }
    expect(kitapTemasi(ORNEK_KILIK_A1.seviye)).toBe("a1");
  });
});

describe("K-8a md. 5: girdi adımında Türkçe kapalı", () => {
  const a = (kulvar: string, evre: string, medya: boolean, metin_tr = "Lara kendini tanıtıyor: adı Lara.") =>
    ({ kulvar, evre, medya: medya ? { ses: "x.mp3" } : undefined, govde: { tur: "bilgi", metin_tr } });
  it("dinleme ve okuma adımı kapalı; ders yönlendirmesi ve dil adımı açık", () => {
    expect(girdiKapali(a("girdi", "girdi", true))).toBe(true);
    expect(girdiKapali(a("girdi", "kesfet", false))).toBe(true);
    expect(girdiKapali(a("girdi", "giris", true))).toBe(true);
    expect(girdiKapali(a("girdi", "giris", false))).toBe(false);
    expect(girdiKapali(a("dil", "kesfet", true))).toBe(false);
    expect(girdiKapali(a("girdi", "girdi", true, " "))).toBe(false);
    expect(girdiKapali({ kulvar: "girdi", evre: "girdi", govde: { tur: "sec" } })).toBe(false);
  });
  it("bağlam satırı yalnız kısa baş; alıntı ya da uzun cümle vermez", () => {
    expect(girdiBaglami("Lara kendini tanıtıyor: adı Lara Nowak.")).toBe("Lara kendini tanıtıyor");
    expect(girdiBaglami("Walter önce istemiyor („Nein.“), Lara ısrar ediyor.")).toBeNull();
    expect(girdiBaglami("Son olarak hep birlikte bir fotoğraf.")).toBeNull();
    expect(girdiBaglami(undefined)).toBeNull();
  });
});

describe("K-8a md. 1: çizilen görünüm", () => {
  it("işaretli adım kendi görünümüyle; kırpımsız resimli çizilemez; işaretsiz yok", () => {
    expect(cizilenGorunum({ yonerge_tr: "[biçim: kart] Eşleştir." })).toBe("kart");
    expect(cizilenGorunum({ yonerge_tr: "[biçim: resimli] Bak.", kutu: [0, 0, 1, 1] })).toBe("resimli");
    expect(cizilenGorunum({ yonerge_tr: "[biçim: resimli] Bak." })).toBeNull();
    expect(cizilenGorunum({ yonerge_tr: "Dinle." })).toBeNull();
  });
});

describe("K-119 B3: fiil tablosunda zamir satır başı", () => {
  it("yalnız zamir olan satır, öteki satırlar zamirle başlıyorsa satır başı olur", async () => {
    const { tabloSatirlari } = await import("./kitapGorunum.ts");
    const s = tabloSatirlari(["du komm", "Sie komm", "du", "Sie"]);
    expect(s.map((x) => x.bas)).toEqual(["du", "Sie", "du", "Sie"]);
    expect(s[2]).toEqual({ bas: "du", hucre: "" });
  });
  it("zamirli satır başı yoksa tek sözcük hücre kalır", async () => {
    const { tabloSatirlari } = await import("./kitapGorunum.ts");
    expect(tabloSatirlari(["Hallo", "du"])).toEqual([{ bas: "", hucre: "Hallo" }, { bas: "", hucre: "du" }]);
  });
});
