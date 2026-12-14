import { describe, expect, it } from "vitest";
import { Paket } from "./kitapTur.ts";
import {
  ACIK_TURLER, TURLER, boslukCumlesi, boslukHavuzu, boslukSecenekleri, degerlendir, destekGuncelle, diyalogMu, dogruCevap, ekranlar, etkinBasamak, ilerle, ilkHarf,
  kullanilanKaliplar, konumGecerli, secimSirasi, konumUyar, ozet, partnerBitebilir, sayfaEtiketi, sonrakiBolum, ucSec, uniteBitti, yeniKonum, type Basamak, type Cevap, type Konum
} from "./kitapOyna.ts";
import { ORNEK_UNITE } from "../ui/kitap/ornekUnite.ts";

const A = ORNEK_UNITE.bolumler[0]!;
const adim = (id: string) => ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar).find((a) => a.id === id)!;
type BoslukG = Extract<ReturnType<typeof adim>["govde"], { tur: "bosluk" }>;

describe("sahte ünite", () => {
  it("şemadan geçer, 11 gövde türünün hepsini taşır, gunler her adımı tam bir kez kapsar", () => {
    expect(Paket.safeParse(ORNEK_UNITE).success).toBe(true);
    const turler = new Set(ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar.map((a) => a.govde.tur)));
    expect([...turler].sort()).toEqual([...TURLER].sort());
    const kimlik = ORNEK_UNITE.bolumler.flatMap((b) => b.adimlar.map((a) => a.id)).sort();
    expect(ORNEK_UNITE.gunler.flatMap((g) => g.adimlar).sort()).toEqual(kimlik);
  });
});

describe("ekran dizisi", () => {
  it("kapalı türlerde öğe başına ekran; ötekiler tek ekran", () => {
    const d = ekranlar(A);
    const say = (id: string) => d.filter((e) => A.adimlar[e.adim]!.id === id).length;
    expect(say("kb-01-A-1a")).toBe(3); // bosluk 3 öğe
    expect(say("kb-01-A-1b")).toBe(2); // sec 2 öğe
    expect(say("kb-01-A-4")).toBe(2);  // dikte 2 cümle
    expect(say("kb-01-A-5")).toBe(2);  // tekrarla 2 satır
    expect(say("kb-01-A-2")).toBe(1);  // esle tek ekran
    expect(say("kb-01-A-7")).toBe(1);
    expect(new Set(d.map((e) => e.anahtar)).size).toBe(d.length);
  });
});

describe("11 gövde türü uçtan uca (sahte ünite, motor)", () => {
  it("her ekranın doğru cevabı kabul edilir; bölümler biter, ünite biter, doğru oranı %100", () => {
    const gorulen = new Set<string>();
    const konumlar: Record<string, Konum> = {};
    for (const b of ORNEK_UNITE.bolumler) {
      const d = ekranlar(b);
      let k = yeniKonum(3);
      while (!k.bitti) {
        const e = d[k.ekran]!; const a = b.adimlar[e.adim]!;
        const h = degerlendir(a, e.oge, dogruCevap(a, e.oge));
        gorulen.add(a.govde.tur);
        expect(h.dogru, `${a.id}#${e.oge}`).toBe(ACIK_TURLER.includes(a.govde.tur) ? null : true);
        k = ilerle(k, d, b.adimlar, h);
      }
      expect(k.ekran).toBe(d.length);
      expect(ozet(k, b).oran).toBe(1);
      konumlar[b.harf] = k;
    }
    expect(gorulen.size).toBe(11);
    expect(uniteBitti(ORNEK_UNITE, konumlar)).toBe(true);
    expect(ozet(konumlar.TEST!, ORNEK_UNITE.bolumler[1]).gecti).toBe(true);
    // tamamlanan cümleler bölüm sonunun adayları
    expect(konumlar.A!.cumleler).toContain("Was möchten Sie trinken?");
    // K-125: sıralama adımının birleşik cevabı aday olmaz (yeni davranış; tarif K-125 "Kural")
    expect(konumlar.A!.cumleler).not.toContain("Ich möchte gern bezahlen.");
  });
  it("kapalı türlerde yanlış cevap yanlış sayılır ve doğrusu gelir", () => {
    const yanlis: [string, Cevap][] = [
      ["kb-01-A-1a", { tur: "bosluk", metin: "habe" }], ["kb-01-A-1b", { tur: "sec", secilen: [1] }],
      ["kb-01-A-2", { tur: "esle", ciftler: [[0, 1], [1, 0], [2, 2], [3, 3]] }], ["kb-01-A-3", { tur: "sirala", sira: [0, 1, 2, 3] }],
      ["ub-01-1.1", { tur: "metinde_isaretle", secilen: ["gehe", "Kuchen"] }], ["kb-01-A-4", { tur: "dikte", metin: "Die Rechnung bitter." }],
      ["kb-01-A-5", { tur: "tekrarla", duyulan: "Ich habe gar keinen Hunger." }]
    ];
    for (const [id, c] of yanlis) { const h = degerlendir(adim(id), 0, c); expect(h.dogru, id).toBe(false); expect(h.dogrusu, id).toBeTruthy(); }
  });
  it("eşdeğer yazım doğru sayılır, yazım notu verilir; ümlautu unutulmuş biçim doğru sayılmaz", () => {
    const a = adim("kb-01-A-1a");
    expect(degerlendir(a, 2, { tur: "bosluk", metin: "möchten" })).toMatchObject({ dogru: true, cumle: "Möchten Sie auch etwas essen?" });
    expect(degerlendir(a, 1, { tur: "bosluk", metin: "hatte" }).dogru).toBe(false);
    expect(degerlendir(adim("kb-01-A-4"), 0, { tur: "dikte", metin: "die rechnung, bitte" }).dogru).toBe(true);
    expect(degerlendir(adim("kb-01-T-2"), 1, { tur: "bosluk", metin: "kostet" }).dogru).toBe(true);
  });
  it("tekrarla: tanıma yoksa puansız; yaz: eksik zorunlu kelime notu", () => {
    expect(degerlendir(adim("kb-01-A-5"), 0, { tur: "tekrarla", duyulan: "" }).dogru).toBeNull();
    expect(degerlendir(adim("ek-01-A-02"), 0, { tur: "yaz", metin: "Ein Kaffee bitte." }).not).toContain("hätte gern");
    expect(degerlendir(adim("ek-01-A-02"), 0, { tur: "yaz", metin: "Ich hätte gern Tee." }).not).toBeUndefined();
  });
});

describe("destek basamağı kuralı (bosluk)", () => {
  const b = (n: number) => n as Basamak;
  it("ilk deneme oranı %80'in altındaysa destek bir basamak artar", () => { expect(destekGuncelle(2, [true, false, false])).toBe(1); expect(destekGuncelle(3, [true, true, true, false, false])).toBe(2); });
  it("%90'ın üstündeyse destek bir basamak azalır", () => { expect(destekGuncelle(1, [true, true, true])).toBe(2); expect(destekGuncelle(2, Array(10).fill(true))).toBe(3); });
  it("%80 ile %90 arası (sınırlar dahil) aynı kalır", () => {
    expect(destekGuncelle(1, [true, true, true, true, false])).toBe(1); // %80
    expect(destekGuncelle(2, [...Array(9).fill(true), false])).toBe(2); // %90
    expect(destekGuncelle(2, [...Array(17).fill(true), false, false, false])).toBe(2); // %85
  });
  it("sınırlar: en çok destek 0, en az 3; boş liste değiştirmez", () => {
    expect(destekGuncelle(0, [false])).toBe(0); expect(destekGuncelle(3, [true])).toBe(3); expect(destekGuncelle(b(2), [])).toBe(2);
  });
  it("bosluk adımının son öğesinde, o adımın ilk denemelerine göre uygulanır; ara öğelerde değişmez", () => {
    const d = ekranlar(A); let k = yeniKonum(2);
    k = ilerle(k, d, A.adimlar, { dogru: null }); // bilgi
    k = ilerle(k, d, A.adimlar, { dogru: false });
    expect(k.basamak).toBe(2);
    k = ilerle(k, d, A.adimlar, { dogru: true });
    expect(k.basamak).toBe(2);
    k = ilerle(k, d, A.adimlar, { dogru: true }); // 2/3 < %80 → destek artar
    expect(k.basamak).toBe(1);
  });
  it("hepsi doğru biten bosluk adımında destek azalır", () => {
    const d = ekranlar(A); let k = yeniKonum(1);
    for (let i = 0; i < 4; i++) k = ilerle(k, d, A.adimlar, { dogru: i === 0 ? null : true });
    expect(k.basamak).toBe(2);
  });
  it("şık ve havuz kurulamıyorsa ipucuna iner; kurulabiliyorsa basamak korunur", () => {
    const tek: BoslukG = { tur: "bosluk", ogeler: [{ no: "1", once: "Ich", sonra: ".", kabul: ["komme"] }] };
    expect(boslukSecenekleri(tek, 0, "t")).toBeNull();
    expect(etkinBasamak(0, tek, 0, "t")).toBe(2);
    expect(etkinBasamak(1, tek, 0, "t")).toBe(2);
    const g = adim("ub-01-1.2").govde as BoslukG;
    expect(etkinBasamak(0, g, 0, "t")).toBe(0);
    expect(etkinBasamak(1, g, 0, "t")).toBe(1);
    const s = boslukSecenekleri(g, 0, "t")!;
    expect(s).toContain("gehen"); expect(s.length).toBeGreaterThanOrEqual(2); expect(new Set(s).size).toBe(s.length);
    expect(boslukSecenekleri(g, 0, "t")).toEqual(s); // aynı tohum aynı sıra
    expect(boslukHavuzu(g, "t")!.sort()).toEqual(["gehen", "hört", "kommt"]);
    expect(ilkHarf("möchten")).toBe("m _ _ _ _ _ _");
  });
});

describe("kaldığı yer", () => {
  it("konum doğrulanır; bölüm kısaldıysa atılır; sondaysa bitti", () => {
    const k = { ...yeniKonum(1), ekran: 5 };
    expect(konumGecerli(k)).toBe(true);
    expect(konumGecerli({ ...k, basamak: 7 })).toBe(false);
    expect(konumUyar(k, 10)).toEqual(k);
    expect(konumUyar(k, 3)).toBeUndefined();
    expect(konumUyar(k, 5)!.bitti).toBe(true);
  });
  it("aynı ekrana ikinci sonuç yazılmaz (ilk deneme sayılır), puan bir kez", () => {
    const d = ekranlar(A); const k = ilerle(yeniKonum(), d, A.adimlar, { dogru: null });
    const geri = { ...k, ekran: 0, bitti: false };
    const k2 = ilerle(geri, d, A.adimlar, { dogru: true });
    expect(k2.sonuc[d[0]!.anahtar]).toBeNull();
    expect(k2.puan).toBe(k.puan);
  });
});

describe("yardımcılar", () => {
  it("diyalog boşluğu, sayfa etiketi, sonraki bölüm, üç cümle, partner", () => {
    expect(diyalogMu(adim("kb-01-A-1a").govde as BoslukG)).toBe(true);
    expect(diyalogMu(adim("ub-01-1.2").govde as BoslukG)).toBe(false);
    expect(sayfaEtiketi({ kaynak: "kb", sayfa: 10 })).toBe("kitapta: s. 10");
    expect(sayfaEtiketi({ kaynak: "ek" })).toBeNull();
    expect(sonrakiBolum(ORNEK_UNITE, "A")).toBe("TEST");
    expect(sonrakiBolum(ORNEK_UNITE, "TEST")).toBeNull();
    // üçü doluyken başka cümleye dokunmak en eski seçimin yerine onu alır (liste hazır seçili açılır; kilitli kalmaz)
    expect(ucSec(["a", "b", "c"], "d")).toEqual(["b", "c", "d"]);
    expect(ucSec(["a", "b", "c"], "b")).toEqual(["a", "c"]);
    expect(ucSec(["a", "b"], "c")).toEqual(["a", "b", "c"]);
    expect(ucSec(["a", "b"], "a")).toEqual(["b"]);
    const p = adim("kb-01-A-7").govde as Extract<ReturnType<typeof adim>["govde"], { tur: "partner" }>;
    expect(partnerBitebilir(p, 2)).toBe(false); expect(partnerBitebilir(p, 3)).toBe(true);
    expect(kullanilanKaliplar(p.hedef_kalip_de, ["Ich hätte gern einen Tee.", "Zahlen, bitte!"]).map((x) => x.kullandi)).toEqual([true, false, true]);
  });
});

describe("K-119 B1–B2: fiil tablosunda kök ile ek", () => {
  it("ek maddesini tanır: kabulde ek ve kök + ek varsa kök döner", async () => {
    const { ekKoku } = await import("./kitapOyna.ts");
    expect(ekKoku({ once: "du wohn", kabul: ["st", "wohnst"] })).toBe("wohn");
    expect(ekKoku({ once: "du f", kabul: ["ährst", "fährst"] })).toBe("f");
  });
  it("ek maddesi olmayanı tanımaz: tek kabul, kökle başlamayan tam kelime", async () => {
    const { ekKoku } = await import("./kitapOyna.ts");
    expect(ekKoku({ once: "du", kabul: ["bist"] })).toBeNull();
    expect(ekKoku({ once: "Ich wohne in", kabul: ["Graz", "Wien"] })).toBeNull();
  });
  it("biten satır bitişik: kök ile ek arasında boşluk yok", () => {
    expect(boslukCumlesi({ once: "du wohn", kabul: ["st", "wohnst"] }, "st")).toBe("du wohnst");
    expect(boslukCumlesi({ once: "Sie wohn", kabul: ["en", "wohnen"] }, "en")).toBe("Sie wohnen");
  });
  it("değerlendirmenin cümlesi de bitişik (sesli okuma bu cümleyi kullanır)", () => {
    const a = { id: "x", baslik_tr: "", yonerge_tr: "", govde: { tur: "bosluk", ogeler: [{ no: "1", once: "du wohn", kabul: ["st", "wohnst"] }] } } as unknown as Parameters<typeof degerlendir>[0];
    expect(degerlendir(a, 0, { tur: "bosluk", metin: "st" }).cumle).toBe("du wohnst");
  });
  it("tam kelime yazılınca kök yinelenmez", async () => {
    const { ekCevabi } = await import("./kitapOyna.ts");
    expect(boslukCumlesi({ once: "du f", kabul: ["ährst", "fährst"] }, "fährst")).toBe("du fährst");
    expect(ekCevabi({ once: "du f", kabul: ["ährst", "fährst"] }, "fährst")).toBe("ährst");
  });
  it("ek maddesi olmayan madde değişmez", () => {
    expect(boslukCumlesi({ once: "Ich wohne in", kabul: ["Graz"] }, "Graz")).toBe("Ich wohne in Graz");
    expect(boslukCumlesi({ once: "du", kabul: ["bist"] }, "bist")).toBe("du bist");
  });
});

describe("bitişik yazım (K-13 Ek 8)", () => {
  it("alan yoksa bugünkü çıktı aynen: araya boşluk, noktalama yapışır", () => {
    expect(boslukCumlesi({ once: "Woher", sonra: "du?" }, "kommst")).toBe("Woher kommst du?");
    expect(boslukCumlesi({ once: "Ich komme aus", sonra: "." }, "Izmir")).toBe("Ich komme aus Izmir.");
    expect(boslukCumlesi({}, "ja")).toBe("ja");
  });
  it("once: cevap öncekinin son sözcüğüne yapışır", () => {
    expect(boslukCumlesi({ once: "Woher du komm", sonra: "?", bitisik: "once" }, "st")).toBe("Woher du kommst?");
    expect(boslukCumlesi({ once: "du komm ", sonra: "aus Polen", bitisik: "once" }, "st")).toBe("du kommst aus Polen");
  });
  it("sonra: cevap sonrakinin ilk sözcüğüne yapışır", () => {
    expect(boslukCumlesi({ once: "Wir gehen", sonra: "kaufen.", bitisik: "sonra" }, "ein")).toBe("Wir gehen einkaufen.");
    expect(boslukCumlesi({ once: "Ich bin", sonra: " lich.", bitisik: "sonra" }, "glück")).toBe("Ich bin glücklich.");
  });
  it("iki: iki yana da yapışır", () => {
    expect(boslukCumlesi({ once: "das Nachbar", sonra: "haus", bitisik: "iki" }, "schafts")).toBe("das Nachbarschaftshaus");
  });
  it("değerlendirme cümlesi alanı uygular", () => {
    const a = { id: "x", baslik_tr: "", yonerge_tr: "", govde: { tur: "bosluk", ogeler: [{ no: "1", once: "Woher du komm", sonra: "?", kabul: ["st"], bitisik: "once" }] } } as unknown as Parameters<typeof degerlendir>[0];
    const h = degerlendir(a, 0, { tur: "bosluk", metin: "st" });
    expect(h.dogru).toBe(true);
    expect(h.cumle).toBe("Woher du kommst?");
  });
});

describe("seçim şıklarının sırası (K-13: iki şıklı soru da karışır)", () => {
  it("aynı tohum aynı sıra: öğrenci ekrana dönünce şıklar yer değiştirmez", () => {
    for (const t of ["u1:a:0", "u1:b:3", "x"]) expect(secimSirasi(["im Kino", "im Park"], t)).toEqual(secimSirasi(["im Kino", "im Park"], t));
  });
  it("iki şıklı soruda doğru (ilk yazılan) şık tohumların %40–60'ında ilk sırada; ikisi de görünür", () => {
    let ilk = 0;
    for (let i = 0; i < 400; i++) {
      const s = secimSirasi(["Ich heiße Ana.", "Ich bin Ana."], `kb-01-A-${i}:0`);
      expect([...s].sort()).toEqual([0, 1]);
      if (s[0] === 0) ilk++;
    }
    expect(ilk / 400).toBeGreaterThanOrEqual(0.4);
    expect(ilk / 400).toBeLessThanOrEqual(0.6);
  });
  it("aynı adımın ardışık sorularında hep aynı konum çıkmaz", () => {
    const konum = [0, 1, 2, 3, 4, 5].map((o) => secimSirasi(["a", "b"], `adim-7:${o}`)[0]);
    expect(new Set(konum).size).toBe(2);
  });
  it("richtig/falsch ve ja/nein kitaptaki olağan sırada durur (paket hangi sırayla yazarsa yazsın)", () => {
    expect(secimSirasi(["falsch", "richtig"], "t")).toEqual([1, 0]);
    expect(secimSirasi(["richtig", "falsch"], "t")).toEqual([0, 1]);
    expect(secimSirasi(["Nein", "Ja"], "t")).toEqual([1, 0]);
    expect(secimSirasi(["ja", "nein"], "t")).toEqual([0, 1]);
  });
  it("üç ve üstü şık karışır, tek şık yerinde kalır", () => {
    const s = secimSirasi(["a", "b", "c", "d"], "t:1");
    expect([...s].sort()).toEqual([0, 1, 2, 3]);
    expect(secimSirasi(["a"], "t")).toEqual([0]);
  });
});
