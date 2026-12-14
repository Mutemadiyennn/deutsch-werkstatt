/**
 * K-5 saf mantık: yönergenin yapım notu, üç cümle adayı, harita kartları ve durumları, ünite ekranının gün satırları,
 * Bugün'ün ünitesi, ilerleme yedeğinin kurulması ve denetimi. Sahte veriler bu depo için yazıldı; hiçbir kitaptan değildir.
 */
import { describe, expect, it } from "vitest";
import type { KitapDizin } from "@dw/shared";
import { KITAP_ORNEK } from "../../../packages/shared/src/kitapOrnek.ts";
import { ucAdayMi, yonergeAyir, yonergeMetni } from "./kitapYonerge.ts";
import {
  anaEylem, bugunUnitesi, gunSatirlari, hatKartlari, hatSatirlari, ilerlemeYuzde, kartDurumu, rolAdi, uniteAnahtari, uniteEvresi,
  yedekAnahtariMi, yedekEski, yedekKur, yedekOku
} from "./kitapYol.ts";
import { adimKaydet, bosIlerleme, gunAdimlari, kaldigiAdim, type KitapIlerleme } from "./kitap.ts";
import { ilerle, ekranlar, yeniKonum } from "./kitapOyna.ts";

describe("K-5 md. 0a: yonergeAyir", () => {
  it("baştaki biçim ve oyun notu metinden ayrılır; işaret atılmaz", () => {
    expect(yonergeAyir("[biçim: tablo] Tabloyu doldur.")).toEqual({ metin: "Tabloyu doldur.", bicim: "tablo" });
    expect(yonergeAyir("[oyun: zincir] Sırayla bir cümle söyle.")).toEqual({ metin: "Sırayla bir cümle söyle.", oyun: "zincir" });
    expect(yonergeAyir("[biçim: sohbet] [oyun: kelime avı] Kelimeleri bul.")).toEqual({ metin: "Kelimeleri bul.", bicim: "sohbet", oyun: "kelime_avi" });
    expect(yonergeAyir("[oyun: resimde bul] Farkları bul.").oyun).toBe("resimde_bul");
    expect(yonergeAyir("[oyun: hafıza] Eşleri bul.").oyun).toBe("hafiza");
    expect(yonergeAyir("[oyun: kart oyunu] Kart çek.").oyun).toBe("kart");
    expect(yonergeAyir("[oyun: şarkı] Dinle.").oyun).toBe("sarki");
  });
  it("metnin içindeki köşeli parantez kalır; notsuz yönerge aynen döner", () => {
    expect(yonergeAyir("[biçim: liste] Ses: qu, [kv] diye okunur. Dinle.")).toEqual({ metin: "Ses: qu, [kv] diye okunur. Dinle.", bicim: "liste" });
    expect(yonergeAyir("Dinle ve tekrar et.")).toEqual({ metin: "Dinle ve tekrar et." });
  });
  it("şema alanı (gorunum, oyun) nottan önce gelir; bilinmeyen not da metinden atılır", () => {
    expect(yonergeAyir("[biçim: tablo] Doldur.", { gorunum: "kart", oyun: "zar" })).toEqual({ metin: "Doldur.", bicim: "kart", oyun: "zar" });
    expect(yonergeAyir("[not: yapım] Dinle.").metin).toBe("Dinle.");
    expect(yonergeMetni({ yonerge_tr: "[biçim: metin] Oku." })).toBe("Oku.");
  });
});

describe("K-5 md. 0c: üç cümle adayı", () => {
  it("bulmaca öğesi (→, _, tek harf dizisi) aday olmaz; düz cümle olur", () => {
    expect(ucAdayMi("Ich wohne in Köln.")).toBe(true);
    expect(ucAdayMi("a → b")).toBe(false);
    // K-97: ölçü, fiyat, kısaltma cümle değildir; kısa selam ve rakamlı tam cümle aday kalır
    for (const x of ["3 Zi.", "75 qm", "130 €", "2 ZKB", "EG"]) expect(ucAdayMi(x)).toBe(false);
    for (const x of ["Guten Morgen", "Die Wohnung hat 3 Zimmer.", "Ich bin 30 Jahre alt."]) expect(ucAdayMi(x)).toBe(true);
    // tek sözcük ve yankı satırı cümle değildir; iki sözcüklü selam ve iki ayrı cümle aday kalır
    for (const x of ["Hallo.", "Tschüs!", "sieben", "Tee! Schwarzer Tee!", "Brot! Frisches Brot!", "Herr Falkner. Guten Tag, Herr Falkner!"]) expect(ucAdayMi(x), x).toBe(false);
    for (const x of ["Guten Abend!", "Hallo! Wie geht's?", "Danke. Das ist nett."]) expect(ucAdayMi(x), x).toBe(true);
    expect(ucAdayMi("H_us")).toBe(false);
    expect(ucAdayMi("H a u s")).toBe(false);
    expect(ucAdayMi("K-ü-c-h-e")).toBe(false);
    expect(ucAdayMi("Ich bin a. b.")).toBe(true);
    expect(ucAdayMi("  ")).toBe(false);
  });
  it("ilerle bulmaca cümlesini adaylara yazmaz", () => {
    const b = { adimlar: [{ id: "kb-01-A-1", kaynak: "kb" as const, sayfa: 1, evre: "alistir" as const, kulvar: "dil" as const, sure_sn: 30, yonerge_tr: "Sırala.",
      govde: { tur: "sirala" as const, parcalar: ["H", "a", "u", "s"], dogru: [0, 1, 2, 3] } }] };
    const k = ilerle(yeniKonum(), ekranlar(b), b.adimlar, { dogru: true, dogrusu: "H a u s", cumle: "H a u s" });
    expect(k.cumleler).toEqual([]);
    // K-125: sıralama adımının birleşik cevabı tam cümle olsa da aday olmaz (yeni davranış; tarif K-125 "Kural")
    const k2 = ilerle(yeniKonum(), ekranlar(b), b.adimlar, { dogru: true, dogrusu: "Das Haus ist groß.", cumle: "Das Haus ist groß." });
    expect(k2.cumleler).toEqual([]);
  });
});

const DIZIN: KitapDizin = { surum: 1, uniteler: [
  { seviye: "A1", unite: 1, baslik_de: "Probe eins", paket: true, gunler: [{ gun: 1, rol: "A", adim: 2, dakika: 5 }], adim: 10, dakika: 50, dosya: 4, mb: 2.5, ozet: { bolum: 2, kelime: 3, hedef: 2 } },
  { seviye: "A1", unite: 2, baslik_de: "Probe zwei", paket: true, adim: 10, dakika: 40, dosya: 2, mb: 1 },
  { seviye: "A1", unite: 3, baslik_de: "Probe drei", paket: false },
  { seviye: "A2", unite: 1, baslik_de: "Probe A2", paket: true, adim: 8, dakika: 30, dosya: 1, mb: 0.4 }
] };

describe("K-5 harita kartları", () => {
  it("iki hat: A1 14, A2 20 kart; dizinde olmayan ünite yakında", () => {
    const a1 = hatKartlari(DIZIN, "A1", new Map(), new Map()), a2 = hatKartlari(DIZIN, "A2", new Map(), new Map());
    expect([a1.length, a2.length]).toEqual([14, 20]);
    expect(a1.map((k) => k.durum).slice(0, 4)).toEqual(["indir", "indir", "yakinda", "yakinda"]);
    expect(a2[0]!.durum).toBe("indir");
    expect(a2.slice(1).every((k) => k.durum === "yakinda")).toBe(true);
    expect(hatKartlari(null, "A1", new Map(), new Map()).every((k) => k.durum === "yakinda")).toBe(true);
    expect(hatSatirlari(DIZIN, "A1").map((u) => u.unite)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  });
  it("durumlar: yakında, indir, iniyor, hazır, sürüyor, bitti", () => {
    expect(kartDurumu(false, "hazir", 50)).toBe("yakinda");
    expect(kartDurumu(true, "indirilmemis", 0)).toBe("indir");
    expect(kartDurumu(true, "kismi", 0)).toBe("indir");
    expect(kartDurumu(true, "iniyor", 0)).toBe("iniyor");
    expect(kartDurumu(true, "hazir", 0)).toBe("hazir");
    expect(kartDurumu(true, "indirilmemis", 30)).toBe("suruyor");
    expect(kartDurumu(true, "iniyor", 30)).toBe("iniyor");
    expect(kartDurumu(true, "hazir", 100)).toBe("bitti");
    const k = hatKartlari(DIZIN, "A1", new Map([[uniteAnahtari("A1", 1), 40]]), new Map([[uniteAnahtari("A1", 2), "iniyor"]]), new Map([[uniteAnahtari("A1", 2), 0.25]]));
    expect([k[0]!.durum, k[0]!.yuzde, k[1]!.durum, k[1]!.oran]).toEqual(["suruyor", 40, "iniyor", 0.25]);
  });
  it("paketsiz yüzde: tamam adım / dizindeki adım", () => {
    const il: KitapIlerleme = { surum: 1, adimlar: { a: { tamam: true, deneme: 1, sure_sn: 1, ilk: 0, son: 0 }, b: { tamam: false, deneme: 1, sure_sn: 1, ilk: 0, son: 0 }, c: { tamam: true, deneme: 1, sure_sn: 1, ilk: 0, son: 0 } } };
    expect(ilerlemeYuzde(il, 10)).toBe(20);
    expect(ilerlemeYuzde(undefined, 10)).toBe(0);
    expect(ilerlemeYuzde(il, 0)).toBe(0);
    expect(uniteEvresi(0)).toBe("baslamadi"); expect(uniteEvresi(1)).toBe("suruyor"); expect(uniteEvresi(100)).toBe("bitti");
  });
  it("Bugün'ün ünitesi: sürmekte olan önce, yoksa ilk bitmemiş; hepsi bitmişse null", () => {
    expect(bugunUnitesi(DIZIN, "A1", new Map())?.unite).toBe(1);
    expect(bugunUnitesi(DIZIN, "A1", new Map([["A1:1", 100]]))?.unite).toBe(2);
    expect(bugunUnitesi(DIZIN, "A1", new Map([["A1:2", 30]]))?.unite).toBe(2);
    expect(bugunUnitesi(DIZIN, "A1", new Map([["A1:1", 100], ["A1:2", 100]]))).toBeNull();
    expect(bugunUnitesi(null, "A2", new Map())).toBeNull();
  });
});

describe("K-5 ünite ekranı", () => {
  it("rol adı öğrenciye", () => {
    expect(rolAdi("HIKAYE + A")).toBe("Foto-hikâye + A bölümü");
    expect(rolAdi("dil bilgisi + ses + yazım")).toBe("Dil bilgisi + ses + yazım");
    expect(rolAdi("TEST + ODAK")).toBe("Test + odak");
    expect(rolAdi("B")).toBe("B bölümü");
  });
  it("gün satırları: yüzde, bitti; test günü geçilemediyse satırda yazar; ana eylem Başla → Sürdür → Yeniden aç", () => {
    const p = structuredClone(KITAP_ORNEK);
    let il = bosIlerleme();
    expect(anaEylem(p, il)).toEqual({ metin: "Başla", gun: 1 });
    for (const a of gunAdimlari(p, 1)) il = adimKaydet(il, a.id, { tamam: true }, 1);
    const g = gunSatirlari(p, il);
    expect(g.length).toBe(7);
    expect([g[0]!.bitti, g[0]!.yuzde, g[1]!.bitti, g[0]!.sira, g[6]!.sira]).toEqual([true, 100, false, 1, 7]);
    expect(anaEylem(p, il)).toEqual({ metin: "Sürdür", gun: 2 });
    for (const gun of p.gunler) for (const a of gunAdimlari(p, gun.gun)) il = adimKaydet(il, a.id, { tamam: true, puan: 0 }, 2);
    expect(kaldigiAdim(p, il)).toBeNull();
    expect(anaEylem(p, il).metin).toBe("Yeniden aç");
    // test bölümü varsa ve puan eşiğin altındaysa test gününde yazılır
    const t = structuredClone(KITAP_ORNEK);
    const tb = t.bolumler[1]!;
    tb.harf = "TEST"; tb.test = { gecme_esigi: 5, toplam: 10 };
    for (const a of tb.adimlar) a.puan = 5;
    let il2 = bosIlerleme();
    for (const gun of t.gunler) for (const a of gunAdimlari(t, gun.gun)) il2 = adimKaydet(il2, a.id, { tamam: true, puan: 0 }, 3);
    const satir = gunSatirlari(t, il2).find((x) => x.rol === "test")!;
    expect(satir.testGecilemedi).toEqual({ puan: 0, toplam: 10, esik: 5 });
  });
});

describe("K-5 md. 7: yedek", () => {
  const girdiler = [
    { key: "kitap:A1:u01", value: { surum: 1, adimlar: { "kb-01-A-1a": { tamam: true, deneme: 1, sure_sn: 3, ilk: 1, son: 1 } } } },
    { key: "kitap-oyna:A1:u01:gun1", value: { surum: 1, ekran: 2 } },
    { key: "xp", value: { toplam: 30 } }, { key: "m1:gun:3", value: "2026-12-01" },
    { key: "raf", value: { adres: "x", anahtar: "gizli" } }, { key: "raf:depo:https://x/a.mp3", value: { veri: 1 } },
    { key: "kitap:dizin:son", value: {} }, { key: "kitap:yedek:son", value: "2026-12-01" }, { key: "hakkimda", value: { ad: "x" } }
  ];
  it("yalnız ilerleme anahtarları girer (raf ayarı, raf dosyaları, dizin, kişisel bilgi girmez)", () => {
    const y = yedekKur(girdiler, "2026-12-06T10:00:00.000Z");
    expect(Object.keys(y.anahtarlar)).toEqual(["kitap-oyna:A1:u01:gun1", "kitap:A1:u01", "m1:gun:3", "xp"]);
    expect(yedekAnahtariMi("raf")).toBe(false);
    expect(JSON.stringify(y)).not.toContain("gizli");
  });
  it("geri okuma: geçerli yedek döner; bozuk, yabancı ya da yabancı anahtarlı dosya reddedilir", () => {
    const y = yedekKur(girdiler, "2026-12-06T10:00:00.000Z");
    expect(yedekOku(JSON.stringify(y))).toEqual({ yedek: y });
    expect("hata" in yedekOku("{ bozuk")).toBe(true);
    expect("hata" in yedekOku(JSON.stringify({ tur: "baska", surum: 1 }))).toBe(true);
    expect("hata" in yedekOku(JSON.stringify({ ...y, anahtarlar: { ...y.anahtarlar, raf: { adres: "x" } } }))).toBe(true);
    expect("hata" in yedekOku(JSON.stringify({ ...y, anahtarlar: { "kitap:A1:u01": { surum: 2 } } }))).toBe(true);
    expect("hata" in yedekOku(JSON.stringify({ ...y, tarih: "dün" }))).toBe(true);
  });
  it("hatırlatma: 7 günden eski yedek ya da hiç yedek yokken ilerleme varsa", () => {
    const t = Date.parse("2026-12-10T00:00:00Z");
    expect(yedekEski("2026-12-05T00:00:00Z", t, true)).toBe(false);
    expect(yedekEski("2026-12-01T00:00:00Z", t, true)).toBe(true);
    expect(yedekEski(undefined, t, false)).toBe(false);
    expect(yedekEski(undefined, t, true)).toBe(true);
  });
});
