import { describe, expect, it } from "vitest";
import {
  bekleyenSayisi, enUzunAyniTur, ertesiGun, gecmisYaz, hataCevap, hataEkle, hataSoruMaddesi, haftalikCizgi, hatalarimMi, isinmaKur,
  kalipOrnekMi, kalipSorusu, karisikSonuc, kelimeSorusu, merdivenCevap, merdiveneEkle, merdivenId, merdivenMi, olcu, partnerListesi,
  turKaristir, zayifMaddeler, isinmaSuresi, ISINMA_EN_COK, ISINMA_KISA, ISINMA_SN, type Hatalarim, type Merdiven, type TekrarDosya, type TKelime,
} from "./merdiven.ts";
import { ucAdayMi } from "./kitapYonerge.ts";
import { yedekKur, yedekOku } from "./kitapYol.ts";

const T0 = new Date(2026, 0, 5, 9, 0, 0);
const gun = (n: number, saat = 9) => new Date(2026, 0, 5 + n, saat, 0, 0);

/** küçük deterministik üreteç */
function rng(tohum = 1) { let s = tohum >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

const KEL = (i: number, o: Partial<TKelime> = {}): TKelime => ({
  id: `kel-02-${String(i).padStart(2, "0")}`, de: `Wort${i}`, tr: `anlam ${i}`, tur: i % 2 ? "ad" : "fiil", ...(i % 2 ? { artikel: "das" } : {}),
  ilk: { adim: "kb-02-A-1a", de: `Das ist Wort${i}.`, tr: `Bu kelime ${i}.` },
  baska: [{ adim: "kb-02-A-2", de: `Hier steht Wort${i}.`, tr: `Burada kelime ${i} var.` }],
  bosluk: [
    { i: 0, once: "Das ist ", sonra: ".", cevap: `Wort${i}`, celdirici: ["Haus", "Baum", "Tisch"], tr: `Bu kelime ${i}.` },
    { i: 1, once: "Hier steht ", sonra: ".", cevap: `Wort${i}`, celdirici: ["Haus", "Baum", "Tisch"], tr: `Burada kelime ${i} var.` },
  ],
  kendi: { yonerge_tr: `„Wort${i}“ kelimesiyle kendi hayatından bir cümle kur.`, model: { adim: "kb-02-A-1a", de: `Das ist Wort${i}.`, tr: `Bu kelime ${i}.` } },
  ...o,
});
const DOSYA: TekrarDosya = {
  surum: 1, seviye: "A2", unite: 2,
  kelimeler: Array.from({ length: 8 }, (_, i) => KEL(i + 1)),
  kalip: [
    { adim: "kb-02-A-3b", de: "Konntest du auch gut singen?", tr: "İyi şarkı da söyleyebiliyor muydun?", ornek: [{ adim: "kb-02-A-3b", de: "Konntest du auch gut singen?", tr: "İyi şarkı da söyleyebiliyor muydun?" }] },
    { adim: "ub-02-B-1.2", de: "… beantwortet Fragen.", tr: "… soruları cevaplıyor.", ornek: [{ adim: "ub-02-B-1.1", de: "Eine Lehrerin beantwortet Fragen.", tr: "Bir öğretmen soruları cevaplar." }] },
  ],
  karisik: [],
};

describe("K-6c2 md. 1: merdiven kuralları", () => {
  const id = merdivenId("a2", 2, "kel-02-01");
  const m0 = merdiveneEkle({}, [{ id, tur: "kelime" }], T0);
  it("ders bitince madde 2. basamaktan ertesi güne girer; var olan kayda dokunulmaz", () => {
    expect(m0[id]!.basamak).toBe(2);
    expect(m0[id]!.vade).toBe(ertesiGun(T0).toISOString());
    const ikinci = merdiveneEkle({ [id]: { ...m0[id]!, basamak: 4 } }, [{ id, tur: "kelime" }], T0);
    expect(ikinci[id]!.basamak).toBe(4);
  });
  it("doğru → bir basamak yukarı, aralık uzar (en erken ertesi gün; FSRS zamanı)", () => {
    const k1 = merdivenCevap(m0[id]!, true, "duy_tani", gun(1));
    expect(k1.basamak).toBe(3);
    expect(Date.parse(k1.vade)).toBeGreaterThanOrEqual(ertesiGun(gun(1)).getTime());
    const k2 = merdivenCevap(k1, true, "bosluk_yaz", new Date(k1.vade));
    const k3 = merdivenCevap(k2, true, "baska_sec", new Date(k2.vade));
    const a1 = Date.parse(k1.vade) - gun(1).getTime(), a3 = Date.parse(k3.vade) - Date.parse(k2.vade);
    expect(k3.basamak).toBe(5);
    expect(a3).toBeGreaterThan(a1);
    expect(k3.srs.active.n).toBe(2);   // zamanlama srs.ts kaydında
  });
  it("yanlış → bir basamak aşağı (2'nin altına inmez), ertesi gün yeniden, seri sıfır", () => {
    const k = { ...m0[id]!, basamak: 4 as const, seri: 2 };
    const y = merdivenCevap(k, false, "baska_sec", gun(3, 20));
    expect(y.basamak).toBe(3);
    expect(y.vade).toBe(ertesiGun(gun(3)).toISOString());
    expect(y.seri).toBe(0);
    expect(merdivenCevap(m0[id]!, false, "duy_tani", gun(1)).basamak).toBe(2);
  });
  it("5. basamak yapay zekâsız: model cümleyle karşılaştırma sorusu kurulur, öğrencinin 'benimki uyuyor'u yukarı taşır", () => {
    const s = kelimeSorusu(DOSYA.kelimeler[0]!, 5, DOSYA, rng(), { id });
    expect(s.gorev).toBe("kendi_cumle");
    if (s.gorev === "kendi_cumle") { expect(s.model?.de).toBe("Das ist Wort1."); expect(s.yonerge_tr).toMatch(/kendi hayatından bir cümle kur/); }
    const k = merdivenCevap({ ...m0[id]!, basamak: 5 }, true, "kendi_cumle", gun(2));
    expect(k.basamak).toBe(6);
  });
  it("6. basamak partner konuşmasının hedef listesine girer (en yeni önce)", () => {
    const b = merdivenId("a2", 2, "kel-02-02");
    let m: Merdiven = merdiveneEkle({}, [{ id, tur: "kelime" }, { id: b, tur: "kelime" }], T0);
    m = { ...m, [id]: merdivenCevap({ ...m[id]!, basamak: 5 }, true, "kendi_cumle", gun(2)) };
    m = { ...m, [b]: merdivenCevap({ ...m[b]!, basamak: 5 }, true, "kendi_cumle", gun(4)) };
    expect(partnerListesi(m)).toEqual([b, id]);
    // 6. basamak ısınmada sorulmaz
    expect(isinmaKur({ merdiven: m, hatalar: {}, ucCumle: [], simdi: gun(60) })).toEqual([]);
  });
});

describe("K-6c2: basamağa göre görev (veri aynen)", () => {
  const k = DOSYA.kelimeler[0]!;
  it("2: duy ve dört seçenekten anlamı seç; doğru şık seçeneklerde", () => {
    const s = kelimeSorusu(k, 2, DOSYA, rng(3), { id: "x" });
    expect(s.gorev).toBe("duy_tani");
    if (s.gorev === "duy_tani") { expect(s.secenekler).toHaveLength(4); expect(s.secenekler[s.dogru]).toBe("anlam 1"); expect(s.ses).toBe("das Wort1"); }
  });
  it("3: boşluk ve 4: başka cümle veriden aynen (çeldirici veriden)", () => {
    const s3 = kelimeSorusu(k, 3, DOSYA, rng(), { id: "x" });
    expect(s3).toMatchObject({ gorev: "bosluk_yaz", once: "Das ist ", cevap: "Wort1" });
    const s4 = kelimeSorusu(k, 4, DOSYA, rng(), { id: "x" });
    expect(s4.gorev).toBe("baska_sec");
    if (s4.gorev === "baska_sec") { expect(s4.once).toBe("Hier steht "); expect([...s4.secenekler].sort()).toEqual(["Baum", "Haus", "Tisch", "Wort1"]); }
  });
  it("boşluğu olmayan kelime kitabın cümlesini dinleyip yazar; arka arkaya aynı tür gelmez", () => {
    const yok = KEL(9, { bosluk: [] });
    expect(kelimeSorusu(yok, 3, DOSYA, rng(), { id: "x" }).gorev).toBe("dinle_yaz");
    expect(kelimeSorusu(yok, 4, DOSYA, rng(), { id: "x", sonGorev: "dinle_yaz" }).gorev).toBe("tr_de");
  });
  it("Ek 3: sonraki ünitenin cümlesi yalnız o ünite bitince kullanılır", () => {
    const yok = KEL(9, { bosluk: [], baska: [], sonra: [{ adim: "kb-05-A-1", de: "Wort9 kommt später.", tr: "Kelime 9 sonra gelir.", unite: 5 }] });
    const once = kelimeSorusu(yok, 4, DOSYA, rng(), { id: "x" });
    const sonra = kelimeSorusu(yok, 4, DOSYA, rng(), { id: "x", bitenUniteler: new Set([5]) });
    expect(once.gorev === "dinle_yaz" && once.cumle.de).toBe("Das ist Wort9.");
    expect(sonra.gorev === "dinle_yaz" && sonra.cumle.de).toBe("Wort9 kommt später.");
  });
  it("Ek 5: örneği kalıbın kendisi olan ('…') kalıpta o örnek gösterilmez", () => {
    expect(kalipOrnekMi({ de: "… beantwortet Fragen." })).toBe(false);
    const s = kalipSorusu(DOSYA.kalip[1]!, 2, DOSYA, rng(), { id: "k" });
    expect(s.gorev === "duy_tani" && s.ses).toBe("Eine Lehrerin beantwortet Fragen.");
    const s5 = kalipSorusu(DOSYA.kalip[1]!, 5, DOSYA, rng(), { id: "k" });
    expect(s5.gorev === "kendi_cumle" && s5.model?.de).toBe("Eine Lehrerin beantwortet Fragen.");
  });
});

describe("K-6c2 md. 3: Hatalarım", () => {
  const m = { id: "ub-02-B-1.3#2", adim: "ub-02-B-1.3", cevap: "gute", cumle: "Ich habe gute Noten.", kardes: ["ub-02-B-1.3#3", "ub-02-B-1.3#4"] };
  it("ertesi gün, sonra 3 ve 7 gün; üç kez üst üste doğru → temizlenir", () => {
    let h: Hatalarim = hataEkle({}, m, gun(0));
    expect(h[m.id]!.vade).toBe(new Date(2026, 0, 6).toISOString());
    let r = hataCevap(h, m.id, true, gun(1)); h = r.hatalar;
    expect(h[m.id]!.vade).toBe(new Date(2026, 0, 9).toISOString());
    r = hataCevap(h, m.id, true, gun(4)); h = r.hatalar;
    expect(h[m.id]!.vade).toBe(new Date(2026, 0, 16).toISOString());
    r = hataCevap(h, m.id, true, gun(11));
    expect(r.temiz).toBe(true);
    expect(r.hatalar[m.id]).toBeUndefined();
  });
  it("arada yanlış seriyi sıfırlar, ertesi gün yeniden", () => {
    let h = hataEkle({}, m, gun(0));
    h = hataCevap(h, m.id, true, gun(1)).hatalar;
    h = hataCevap(h, m.id, false, gun(4)).hatalar;
    expect(h[m.id]!.seri).toBe(0);
    expect(h[m.id]!.vade).toBe(new Date(2026, 0, 10).toISOString());
  });
  it("aynı kalıbın başka maddesiyle sorulur (aynı cevap ezberlenmez)", () => {
    const h = hataEkle({}, m, gun(0));
    expect(hataSoruMaddesi(h[m.id]!)).toBe("ub-02-B-1.3#3");
    expect(hataSoruMaddesi({ ...h[m.id]!, seri: 1 })).toBe("ub-02-B-1.3#4");
    expect(hataSoruMaddesi({ ...h[m.id]!, kardes: [] })).toBe(m.id);
  });
});

describe("K-6c2 md. 2: günlük ısınma", () => {
  const cokMadde = (n: number): Merdiven => {
    let mm: Merdiven = merdiveneEkle({}, Array.from({ length: n }, (_, i) => ({ id: merdivenId("a2", 1 + (i % 3), `kel-${i}`), tur: "kelime" as const })), T0);
    mm = Object.fromEntries(Object.entries(mm).map(([k, v], i) => [k, { ...v, basamak: (2 + (i % 4)) as 2 | 3 | 4 | 5 }]));
    return mm;
  };
  it("üst sınır 20, 'Bugün kısa' 5; bekleyen sayısı kalan maddeyi söyler", () => {
    const g = { merdiven: cokMadde(30), hatalar: {}, ucCumle: [], simdi: gun(2) };
    expect(isinmaKur(g)).toHaveLength(ISINMA_EN_COK);
    expect(isinmaKur({ ...g, kisa: true })).toHaveLength(ISINMA_KISA);
    expect(bekleyenSayisi(g)).toBe(30);
  });
  it("kaynaklar karışık: hata, üç cümle ve merdiven ilk turda yan yana; aynı görev türü art arda üçten çok değil", () => {
    let h: Hatalarim = {};
    for (let i = 0; i < 4; i++) h = hataEkle(h, { id: `ub-0${i}#1`, adim: `ub-0${i}`, cevap: "x" }, gun(0));
    const uc = [{ de: "Ich lerne Deutsch.", tr: "Almanca öğreniyorum." }, { de: "Schulabschluss und gute" }, { de: "Wir fahren nach Köln." }];
    const l = isinmaKur({ merdiven: cokMadde(30), hatalar: h, ucCumle: uc, simdi: gun(2) });
    expect(l).toHaveLength(20);
    expect(new Set(l.slice(0, 6).map((x) => x.kaynak))).toEqual(new Set(["merdiven", "hata", "uc"]));
    expect(l.filter((x) => x.kaynak === "uc")).toHaveLength(2);    // satır parçası süzüldü
    expect(enUzunAyniTur(l)).toBeLessThanOrEqual(2);
  });
  it("vadesi gelen çoksa en çok unutulmaya yakın olanlar seçilir; zayıf ünitenin maddesi öne alınır", () => {
    const mm = cokMadde(30);
    const eski = Object.keys(mm)[29]!;
    mm[eski] = { ...mm[eski]!, vade: gun(-10).toISOString() };
    const l = isinmaKur({ merdiven: mm, hatalar: {}, ucCumle: [], simdi: gun(2) });
    expect(l.map((x) => x.id)).toContain(eski);
    const zayif = zayifMaddeler(mm, "a2", [3]);
    const l2 = isinmaKur({ merdiven: mm, hatalar: {}, ucCumle: [], simdi: gun(2), oncelikli: zayif, kisa: true });
    expect(l2.every((x) => zayif.has(x.id) || x.id === eski)).toBe(true);
  });
  it("tekrar dosyası olmayan ünite: ısınma yalnız hatalar ve üç cümleyle çalışır", () => {
    const h = hataEkle({}, { id: "kb-09-A-1#1", adim: "kb-09-A-1", cevap: "ja" }, gun(0));
    const l = isinmaKur({ merdiven: {}, hatalar: h, ucCumle: [{ de: "Ich bin müde." }], simdi: gun(1) });
    expect(l.map((x) => x.kaynak).sort()).toEqual(["hata", "uc"]);
  });
  it("8 dakika: en pahalı karışımda (hepsi 5. basamak ve dinle-yaz) bile ısınma süresi bütçeyi aşmaz", () => {
    const mm = cokMadde(40);
    const pahali = Object.fromEntries(Object.entries(mm).map(([k, v]) => [k, { ...v, basamak: 5 as const }]));
    const l = isinmaKur({ merdiven: pahali, hatalar: {}, ucCumle: [], simdi: gun(2), gorevi: (k) => (k.id.endsWith("0") ? "kendi_cumle" : "dinle_yaz") });
    expect(isinmaSuresi(l)).toBeLessThanOrEqual(ISINMA_SN);
    expect(l.filter((x) => x.gorev === "kendi_cumle").length).toBeLessThanOrEqual(4);
    const tipik = isinmaKur({ merdiven: mm, hatalar: {}, ucCumle: [], simdi: gun(2) });
    console.log(`süre: 20 maddelik tipik ısınma ${tipik.length} madde, ${isinmaSuresi(tipik)} sn; pahalı karışım ${l.length} madde, ${isinmaSuresi(l)} sn`);
    expect(isinmaSuresi(tipik)).toBeLessThanOrEqual(ISINMA_SN);
  });
  it("turKaristir: tek türden yığında bile en çok iki art arda", () => {
    const a = [..."aaaaabbbcc"].map((g) => ({ gorev: g }));
    expect(enUzunAyniTur(turKaristir(a))).toBeLessThanOrEqual(2);
    expect(turKaristir(a)).toHaveLength(10);
  });
});

describe("K-6c2 md. 2 (kabul 2): 14 günlük benzetim, günde bir ders, %80 doğru", () => {
  it("ısınma en çok 20, hiç geri gelmeyen kelime 0, 14. günde kalıcı oran raporlanır", () => {
    const r = rng(42);
    let m: Merdiven = {};
    const sorulan = new Set<string>(), girdi = new Map<string, number>(), gunluk: number[] = [];
    const YENI = 12;
    for (let d = 0; d < 14; d++) {
      const sabah = gun(d, 8);
      const l = isinmaKur({ merdiven: m, hatalar: {}, ucCumle: [], simdi: sabah });
      gunluk.push(l.length);
      for (const x of l) {
        if (x.kaynak !== "merdiven") continue;
        sorulan.add(x.id);
        m = { ...m, [x.id]: merdivenCevap(m[x.id]!, r() < 0.8, x.gorev, new Date(sabah.getTime() + 60_000)) };
      }
      const yeni = Array.from({ length: YENI }, (_, i) => ({ id: merdivenId("a2", 1 + Math.floor(d / 7), `g${d}-${i}`), tur: "kelime" as const }));
      yeni.forEach((y) => girdi.set(y.id, d));
      m = merdiveneEkle(m, yeni, gun(d, 18));
    }
    const o = olcu(m, gun(14, 8));
    const gelmeyen = [...girdi].filter(([id, d]) => d <= 11 && !sorulan.has(id));
    // raporda: günlük madde sayısı ve kalıcı oran
    console.log(`benzetim: günlük ısınma ${gunluk.join(",")} · kalıcı ${o.kalici}/${o.toplam} (%${Math.round((100 * o.kalici) / o.toplam)}) · geri gelmeyen ${gelmeyen.length}`);
    expect(Math.max(...gunluk)).toBeLessThanOrEqual(ISINMA_EN_COK);
    expect(gelmeyen).toHaveLength(0);
    expect(o.kalici).toBeGreaterThan(0);
  });
});

describe("K-6c2 md. 4–5: karışık tekrar, ölçü", () => {
  it("ünite sonu: 'eski konulardan 10/12' ve zayıf üniteler", () => {
    const c = [...Array(6).fill({ unite: 1, dogru: true }), ...Array(4).fill({ unite: 2, dogru: true }), ...Array(2).fill({ unite: 2, dogru: false })];
    expect(karisikSonuc(c)).toEqual({ dogru: 10, toplam: 12, metin: "eski konulardan 10/12", zayif: [2] });
  });
  it("Ben ölçüsü: kalıcı (5+), pekişiyor, unutulmak üzere; haftalık çizgi yedi gün", () => {
    const m = merdiveneEkle({}, [{ id: "a", tur: "kelime" }, { id: "b", tur: "kelime" }, { id: "c", tur: "kelime" }], T0);
    m.a = { ...m.a!, basamak: 5 };
    m.c = { ...m.c!, vade: gun(10).toISOString() };
    expect(olcu(m, gun(3))).toEqual({ kalici: 1, pekisiyor: 1, unutulmak: 1, toplam: 3 });
    let g = gecmisYaz({}, gun(0), 1); g = gecmisYaz(g, gun(3), 4);
    expect(haftalikCizgi(g, gun(5))).toEqual([0, 1, 1, 1, 4, 4, 4]);
  });
});

describe("K-6c2 md. 6: yedek ve geri yükleme", () => {
  it("merdiven ve Hatalarım yedeğe girer, geri yüklemede aynı kalır; bozuk kayıt reddedilir", () => {
    const m = merdiveneEkle({}, [{ id: merdivenId("a2", 2, "kel-02-01"), tur: "kelime" }], T0);
    const h = hataEkle({}, { id: "ub#1", adim: "ub", cevap: "x" }, T0);
    const y = yedekKur([{ key: "tekrar:merdiven", value: m }, { key: "tekrar:hatalar", value: h }, { key: "raf:parola", value: "gizli" }], T0.toISOString());
    expect(Object.keys(y.anahtarlar).sort()).toEqual(["tekrar:hatalar", "tekrar:merdiven"]);
    const r = yedekOku(JSON.stringify(y));
    expect("yedek" in r && r.yedek.anahtarlar["tekrar:merdiven"]).toEqual(m);
    expect(merdivenMi(m)).toBe(true);
    expect(hatalarimMi(h)).toBe(true);
    expect(merdivenMi({ x: { id: "x", basamak: 9 } })).toBe(false);
    const bozuk = { ...y, anahtarlar: { "tekrar:merdiven": [1, 2] } };
    expect("hata" in yedekOku(JSON.stringify(bozuk))).toBe(true);
  });
});

describe("K-6c2 Ek 1: gün sonu adayı yalnız tam cümle", () => {
  it("koşan metnin satır parçası aday olmaz", () => {
    expect(ucAdayMi("Schulabschluss und gute")).toBe(false);
    expect(ucAdayMi("und gute Noten.")).toBe(false);
    expect(ucAdayMi("… beantwortet Fragen.")).toBe(false);
    expect(ucAdayMi("Ich habe gute Noten.")).toBe(true);
    expect(ucAdayMi("„Kommst du mit?“")).toBe(true);
    expect(ucAdayMi("Wann beginnt der Kurs?")).toBe(true);
  });
});
