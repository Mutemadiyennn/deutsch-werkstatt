/**
 * K-19b saf mantık: rol dosyası şeması, günün sahnesi, beş turun görünümü, uzun satırın bölünmesi, %70 tanıma, deneme kararı,
 * kendi bilgisi, ünite sonu kalıp sayımı, konuşma sayaçları, ses günlüğü sınırı. Sahte veriler bu depo için yazıldı; hiçbir kitaptan değildir.
 */
import { describe, expect, it } from "vitest";
import {
  RolDosya, almancaVarMi, cumlelereBol, denemeKarari, gunSahneleri, gununSahnesi, haftaGunleri, kalipSay, kisisellestir, konusmaEkle, konusmaOzeti,
  komsuKisalt, ogrenciRolu, ogrenciSiraSayisi, ornekCumleleri, parcaGorunumu, rolDosyaYolu, satirGorunumu, sesBudama, soyleyen, sureMetni, tanimaOrani, tanindiMi, turSiralari, yildiz,
  type RolDosyaT, type RolSahneT
} from "./rolProva.ts";

const sahne = (id: string, ek: Partial<RolSahneT> = {}): RolSahneT => ({
  id, adim: `adim-${id}`, gun: 1, ses: "ses/ornek.mp3", parca: null, durum_tr: "Mira ile Jonas kafede tanışıyor.",
  roller: ["Mira", "Jonas"],
  satirlar: [
    { kim: "Mira", de: "Hallo, ich bin Mira. Und du?", tr: "Merhaba, ben Mira. Ya sen?", ipucu_tr: "Selam ver, adını söyle, onunkini sor." },
    { kim: "Jonas", de: "Ich heiße Jonas.", tr: "Benim adım Jonas.", ipucu_tr: "Adını söyle." },
    { kim: "Mira", de: "Woher kommst du?", tr: "Nerelisin?", ipucu_tr: "Nereli olduğunu sor." },
    { kim: "Jonas", de: "Ich komme aus Graz.", tr: "Graz'lıyım.", ipucu_tr: "Nereli olduğunu söyle." }
  ],
  kisisel: [{ satir: 1, alan: "ad", de: "Ich heiße {ad}.", ipucu_tr: "Kendi adını söyle." }],
  sure_sn: 120,
  ...ek
});
const dosya = (ek: Partial<RolDosyaT> = {}): RolDosyaT => ({
  surum: 1, seviye: "A1", unite: 3, baslik_de: "Ornek", sahneler: [sahne("a1-u03-kb-03-A-1"), sahne("a1-u03-kb-03-B-2"), sahne("a1-u03-kb-03-C-1")],
  gunler: { "1": "a1-u03-kb-03-A-1", "2": "a1-u03-kb-03-A-1", "3": "a1-u03-kb-03-A-1", "4": "a1-u03-kb-03-A-1", "5": "a1-u03-kb-03-B-2" },
  kendi_bilgisi_gunler: [2, 3, 4], unite_sonu: [], ...ek
});

describe("rol dosyası", () => {
  it("yol seviye ve iki haneli ünite", () => {
    expect(rolDosyaYolu("A1", 3)).toBe("kitap/rol/a1-u03.json");
    expect(rolDosyaYolu("A2", 12)).toBe("kitap/rol/a2-u12.json");
  });
  it("şema geçerli dosyayı alır, bozuk dosyayı reddeder", () => {
    expect(RolDosya.safeParse(dosya()).success).toBe(true);
    expect(RolDosya.safeParse({ ...dosya(), surum: 2 }).success).toBe(false);
    expect(RolDosya.safeParse({ ...dosya(), sahneler: [{ id: "x" }] }).success).toBe(false);
  });
});

describe("günün sahnesi", () => {
  it("sahnesiz ünitede kart yok", () => {
    expect(gununSahnesi(dosya({ sahneler: [], gunler: {}, kendi_bilgisi_gunler: [] }), 1)).toBeNull();
    expect(gununSahnesi(null, 1)).toBeNull();
  });
  it("kendi bilgisi gününde aynı sahne art arda ikiden çok gelmez; oynanmamış sahne seçilir", () => {
    const m = gunSahneleri(dosya());
    expect(m.get(1)!.sahne.id).toBe("a1-u03-kb-03-A-1");
    expect(m.get(2)!.sahne.id).toBe("a1-u03-kb-03-A-1");
    expect(m.get(3)!.sahne.id).toBe("a1-u03-kb-03-C-1"); // B-2 haftanın planında var, C-1 hiç oynanmadı
    expect(m.get(3)!.kendiBilgisi).toBe(true);
    expect(m.get(4)!.sahne.id).toBe("a1-u03-kb-03-A-1");
    expect(m.get(5)!.kendiBilgisi).toBe(false);
  });
  it("kendi bilgisi olmayan günde (kitabın kendi diyaloğu) tekrar serbesttir", () => {
    const m = gunSahneleri(dosya({ kendi_bilgisi_gunler: [] }));
    expect([1, 2, 3, 4].map((g) => m.get(g)!.sahne.id)).toEqual(Array(4).fill("a1-u03-kb-03-A-1"));
  });
  it("belirleyici", () => { expect([...gunSahneleri(dosya()).entries()]).toEqual([...gunSahneleri(dosya()).entries()]); });
});

describe("beş tur", () => {
  const s = sahne("a1-u03-kb-03-A-1");
  it("öğrenci rolü: kişisel satırı olan rol; 4. turda rol değişir", () => {
    expect(ogrenciRolu(s, 3)).toBe("Jonas");
    expect(ogrenciRolu(s, 4)).toBe("Mira");
    expect(ogrenciRolu(s, 5)).toBe("Jonas");
    expect(ogrenciRolu({ ...s, kisisel: [] }, 3)).toBe("Jonas");
  });
  it("kim söyler", () => {
    expect(soyleyen(s, s.satirlar[0]!, 1)).toBe("kayit");
    expect(soyleyen(s, s.satirlar[0]!, 2)).toBe("birlikte");
    expect(soyleyen(s, s.satirlar[0]!, 3)).toBe("karsi");
    expect(soyleyen(s, s.satirlar[1]!, 3)).toBe("ogrenci");
    expect(soyleyen(s, s.satirlar[0]!, 4)).toBe("ogrenci");
    expect(soyleyen(s, { ...s.satirlar[0]!, kim: "beide" }, 3)).toBe("ogrenci");
  });
  it("destek her turda azalır; metinsiz turda Almanca yok", () => {
    const x = s.satirlar[0]!;
    expect(satirGorunumu(x, 1, "kayit")).toEqual({ tur: "gizli" });
    expect(satirGorunumu(x, 2, "birlikte")).toEqual({ tur: "tam", de: x.de });
    expect(satirGorunumu(x, 3, "karsi")).toEqual({ tur: "tam", de: x.de });
    expect(satirGorunumu(x, 4, "ogrenci")).toEqual({ tur: "bas", de: "Hallo, ich", kalan: [3, 4, 3, 2] });
    expect(satirGorunumu(x, 4, "karsi").tur).toBe("tam");
    for (const kim of ["ogrenci", "karsi"] as const) expect(almancaVarMi(satirGorunumu(x, 5, kim))).toBe(false);
    expect(satirGorunumu(s.satirlar[1]!, 5, "ogrenci", s.kisisel[0])).toEqual({ tur: "ipucu", ipucu: "Kendi adını söyle." });
  });
  it("tur sıraları: 1. tur tek kayıt; kendi bilgisi gününde satır doldurulur", () => {
    expect(turSiralari(s, 1)).toHaveLength(1);
    const t3 = turSiralari(s, 3, true, { ad: "Deniz" });
    expect(t3.map((x) => x.kim)).toEqual(["karsi", "ogrenci", "karsi", "ogrenci"]);
    expect(t3[1]!.de).toBe("Ich heiße Deniz.");
    expect(turSiralari(s, 3, true, {})[1]).toMatchObject({ de: "Ich heiße ….", kisisel: true }); // bilgi yoksa öğrenci kendi bilgisini söyler
    expect(tanindiMi(turSiralari(s, 3, true, {})[1]!.de, "ich heiße deniz")).toBe(true);
    expect(turSiralari(s, 3, false, { ad: "Deniz" })[1]!.de).toBe("Ich heiße Jonas.");
    expect(ogrenciSiraSayisi(turSiralari(s, 2))).toBe(4);
    expect(ogrenciSiraSayisi(t3)).toBe(2);
  });
});

describe("uzun satır cümle cümle", () => {
  it("15 kelime ve altı bölünmez", () => {
    expect(cumlelereBol("Guten Tag. Ich bin neu hier.")).toEqual(["Guten Tag. Ich bin neu hier."]);
  });
  it("uzun satır cümle sonundan bölünür, kısa parça komşusuna eklenir", () => {
    const uzun = "Also gut. Ich wohne seit zwei Jahren in Linz und arbeite dort im Hotel. Na ja. Am Wochenende fahre ich oft mit dem Rad an die Donau. Puh.";
    const p = cumlelereBol(uzun);
    expect(p).toEqual([
      "Also gut. Ich wohne seit zwei Jahren in Linz und arbeite dort im Hotel.",
      "Na ja. Am Wochenende fahre ich oft mit dem Rad an die Donau. Puh."
    ]);
    expect(p.join(" ")).toBe(uzun);
  });
  it("tırnak içindeki ünlem küçük harfle sürerse bölünmez; uzun satır öğrencide ayrı sıralar olur", () => {
    const de = "Du hast „Hallo!“ vergessen und jetzt sagst du gar nichts mehr zu mir. Komm, wir fangen noch einmal ganz von vorne an.";
    expect(cumlelereBol(de)).toEqual(["Du hast „Hallo!“ vergessen und jetzt sagst du gar nichts mehr zu mir.", "Komm, wir fangen noch einmal ganz von vorne an."]);
    const s = sahne("x", { kisisel: [], satirlar: [{ kim: "Jonas", de, tr: "t", ipucu_tr: "i" }, ...sahne("y").satirlar.slice(0, 3)] });
    const t = turSiralari(s, 3);
    expect(t.filter((x) => x.satir === 0).map((x) => [x.parca, x.parcalar])).toEqual([[0, 2], [1, 2]]);
  });
});

describe("tanıma öğrenciyi cezalandırmaz", () => {
  it("%70 eşiği; sıra, büyük harf, noktalama, dolgu sözü önemsiz", () => {
    expect(tanimaOrani("Ich komme aus Graz.", "ich komme aus graz")).toBe(1);
    expect(tanindiMi("Ich wohne in der Stadt", "wohne in der stadt")).toBe(true); // 4/5 = %80
    expect(tanindiMi("Ich wohne in der Stadt", "ich wohne")).toBe(false);
    expect(tanimaOrani("Ähm … Ich bin Jonas.", "ich bin jonas")).toBe(1);
    expect(tanindiMi("Ich bin 34 Jahre alt.", "ich bin drei vier jahre alt")).toBe(true);
    expect(tanindiMi("Ja, ja, ja!", "ja")).toBe(false); // her kelime bir kez sayılır
  });
  it("tutmazsa bir kez daha; ikinci denemeden sonra ya da boş/izinsiz kendin karar ver", () => {
    expect(denemeKarari(1, "ich komme aus graz", "Ich komme aus Graz.")).toBe("gecti");
    expect(denemeKarari(1, "hallo", "Ich komme aus Graz.")).toBe("bir_daha");
    expect(denemeKarari(2, "hallo", "Ich komme aus Graz.")).toBe("kendin_karar");
    expect(denemeKarari(1, "", "Ich komme aus Graz.")).toBe("kendin_karar");
    expect(denemeKarari(1, null, "Ich komme aus Graz.")).toBe("kendin_karar");
  });
});

describe("K-93: uzun satırın parça görünümü ve tanıma toleransı", () => {
  const UZUN = "Guten Morgen. Ich bin heute leider etwas spät dran. Der Bus ist nicht gekommen und ich musste lange warten. "
    + "Dann bin ich zu Fuß gegangen, weil es nicht weit ist. Jetzt bin ich endlich hier im Büro. Wo ist denn mein Kaffee?";
  it("parcaGorunumu: kısa satır, ilk parça, ortadaki parça, uzun söylenmiş kısım baştan kısalır", () => {
    expect(parcaGorunumu("Guten Tag. Ich bin neu hier.", 0)).toEqual({ simdi: "Guten Tag. Ich bin neu hier.", soylenen: "", kalan: 0 });
    const p = cumlelereBol(UZUN);
    expect(p.length).toBeGreaterThanOrEqual(4);
    expect(parcaGorunumu(UZUN, 0)).toEqual({ simdi: p[0], soylenen: "", kalan: p.length - 1 });
    expect(parcaGorunumu(UZUN, 1)).toEqual({ simdi: p[1], soylenen: p[0], kalan: p.length - 2 });
    const son = parcaGorunumu(UZUN, p.length - 1);
    expect(son.simdi).toBe(p[p.length - 1]);
    expect(son.kalan).toBe(0);
    expect(son.soylenen.startsWith("… ")).toBe(true);
    expect(son.soylenen.length).toBeLessThanOrEqual(100);
    expect(p.slice(0, -1).join(" ").endsWith(son.soylenen.slice(2))).toBe(true);
    for (let i = 0; i < p.length; i++) expect(parcaGorunumu(UZUN, i).simdi.split(/\s+/).length).toBeLessThanOrEqual(15);
  });
  it("komşu balon kısalır: önceki satırın sonu, sıradakinin başı", () => {
    expect(komsuKisalt("Hallo, wie geht es dir?", "son")).toBe("Hallo, wie geht es dir?");
    expect(komsuKisalt(UZUN, "bas", 4)).toBe("Guten Morgen. Ich bin …");
    expect(komsuKisalt(UZUN, "son", 3)).toBe("… denn mein Kaffee?");
  });
  it("bir harf farkı (dört harf ve üstü) ve rol adında iki harf farkı tanınır; kısa kelimede tolerans yok", () => {
    expect(tanimaOrani("So Talin, hier.", "so taline hier")).toBe(1);
    expect(tanindiMi("So Talin, hier.", "so taline hier")).toBe(true);
    expect(tanimaOrani("Hallo Krösel.", "hallo kroesel")).toBe(0.5);
    expect(tanimaOrani("Hallo Krösel.", "hallo kroesel", ["Krösel", "Talin"])).toBe(1);
    expect(tanindiMi("Guten Tag, Herr Krösel", "guten tag herr kroesel")).toBe(true);
    expect(denemeKarari(1, "hallo kroesel", "Hallo Krösel.", ["Herr Krösel", "Talin"])).toBe("gecti");
    expect(tanimaOrani("Ich bin da.", "ich bin du")).toBeCloseTo(2 / 3);
    expect(tanimaOrani("Ich wohne hier.", "ich wohnt hier")).toBe(1);
    expect(tanimaOrani("Ja, ja, ja!", "ja")).toBeCloseTo(1 / 3); // her duyulan kelime bir kez sayılır
  });
});

describe("kendi bilgisi", () => {
  it("yer tutucular doldurulur; eksikse null", () => {
    expect(kisisellestir({ satir: 0, alan: "ulke", de: "Ich komme aus {ulke}.", ipucu_tr: "" }, { ulke: "der Türkei" })).toBe("Ich komme aus der Türkei.");
    expect(kisisellestir({ satir: 0, alan: "dil", de: "Ich spreche {diller}.", ipucu_tr: "" }, { dil: "Türkisch und Deutsch" })).toBe("Ich spreche Türkisch und Deutsch.");
    expect(kisisellestir({ satir: 0, alan: "ad", de: "Ich bin {ad}.", ipucu_tr: "" }, { ad: "  " })).toBeNull();
  });
});

describe("ünite sonu", () => {
  it("kalıp sayımı ve üç Raute", () => {
    const k = ["Guten Morgen", "Wie geht es Ihnen", "Auf Wiedersehen", "Bis morgen"];
    const t = kalipSay(k, "guten morgen frau berg wie geht es ihnen gut danke auf wiedersehen");
    expect(t).toEqual([true, true, true, false]);
    expect(yildiz(3, 4)).toBe(3);
    expect(yildiz(2, 4)).toBe(2);
    expect(yildiz(1, 4)).toBe(1);
    expect(yildiz(0, 4)).toBe(0);
    expect(yildiz(0, 0)).toBe(0);
  });
  it("örnek cümle cümle", () => {
    expect(ornekCumleleri("Guten Morgen, Frau Berg. Hallo, Tim! Bis morgen.")).toEqual(["Guten Morgen, Frau Berg.", "Hallo, Tim!", "Bis morgen."]);
  });
});

describe("konuşma sayaçları", () => {
  it("gün, hafta (pazartesi başlar), metinsiz toplam", () => {
    let k = konusmaEkle({}, "2026-03-02", { ms: 90_000, satir: 12, metinsiz: 3 }); // pazartesi
    k = konusmaEkle(k, "2026-03-04", { ms: 30_000, satir: 4 });
    k = konusmaEkle(k, "2026-03-04", { ms: 15_000, satir: 1, metinsiz: 2 });
    k = konusmaEkle(k, "2026-03-01", { ms: 60_000, metinsiz: 1 }); // önceki hafta
    const o = konusmaOzeti(k, new Date(2026, 2, 4, 21, 0));
    expect(o).toEqual({ bugunMs: 45_000, bugunSatir: 5, haftaMs: 135_000, metinsizToplam: 6 });
    expect(haftaGunleri(new Date(2026, 2, 8))[0]).toBe("2026-03-02"); // pazar → o haftanın pazartesisi
  });
  it("bozuk değer sayılmaz; süre metni tahminsiz", () => {
    const k = konusmaEkle({}, "2026-03-02", { ms: Number.NaN, satir: -3 });
    expect(k["2026-03-02"]).toEqual({ ms: 0, satir: 0, metinsiz: 0 });
    expect(sureMetni(0)).toBe("0 saniye");
    expect(sureMetni(42_400)).toBe("42 saniye");
    expect(sureMetni(150_000)).toBe("3 dakika");
  });
});

describe("ses günlüğü sınırı", () => {
  const MB = 1024 * 1024;
  const k = (id: string, hedef: string, at: number, boyut = 40 * MB) => ({ id, hedef, at, boyut });
  it("sınırın altında silme yok", () => {
    expect(sesBudama([k("a", "h1", 1)], k("b", "h1", 2))).toEqual({ sil: [], sigmaz: false });
  });
  it("dolunca en eski ara kayıt silinir; ilk ve son korunur", () => {
    const var_ = [k("a1", "h1", 1), k("a2", "h1", 2), k("a3", "h1", 3), k("b1", "h2", 4)];
    const r = sesBudama(var_, k("a4", "h1", 5)); // 200 MB → a2 silinince 160, a3 silinince 120
    expect(r).toEqual({ sil: ["a2", "a3"], sigmaz: false });
  });
  it("ara kayıt yetmezse yeni kayıt atlanır, eskilere dokunulmaz", () => {
    const var_ = [k("a1", "h1", 1, 70 * MB), k("b1", "h2", 2, 70 * MB)];
    expect(sesBudama(var_, k("c1", "h3", 3, 20 * MB))).toEqual({ sil: [], sigmaz: true });
  });
});
