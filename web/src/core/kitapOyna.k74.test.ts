/**
 * K-74: öğrenci gözü yürüyüşünün oynatıcı bulguları. Tablo ayrıştırma (3) · kart havuzu (2) · dikte sayısı (2) · hedef
 * taşıma (2). Yönerge ayrıştırma, başlık ve gölge yinelemesi denetimleri `ui/kitap/kit/k74.test.ts`'te.
 */
import { describe, expect, it } from "vitest";
import type { Adim } from "./kitapTur.ts";
import { boslukHavuzu, degerlendir, dikteIpucu, etkinBasamak, konusanAyir, tahminAdimi, TAHMIN_NOT } from "./kitapOyna.ts";
import { tabloHucre, tabloSatirlari } from "./kitapGorunum.ts";
import { enYakinHedef, HEDEF_SECENEK } from "../services/ayarlar.ts";

type G = Adim["govde"];
type Bosluk = Extract<G, { tur: "bosluk" }>;
type Dikte = Extract<G, { tur: "dikte" }>;

// kitabın iki sütunlu tablosu: A sütunu selamlar, B sütunu vedalar; iki boş satır sütunu sürdürür
const iki: Bosluk = { tur: "bosluk", ogeler: [
  { no: "1", once: "A: Hallo!, Willkommen!,", kabul: ["Guten Abend", "Guten Morgen"] },
  { no: "2", kabul: ["Guten Abend", "Guten Morgen"] },
  { no: "3", once: "B: Auf Wiedersehen,", kabul: ["Tschüs", "Gute Nacht", "Nacht"] },
  { no: "4", kabul: ["Tschüs", "Gute Nacht", "Nacht"] }
] };
const ayir = (t: string) => tabloHucre(konusanAyir(t).metin);

describe("K-74 md. 1: tablo ayrıştırıcısı", () => {
  it("sütun başlığı (A:, B:) satır başı olur; başlıksız boş satır sütununu sürdürür (2 ve 4 diye numaralanmaz)", () => {
    expect(tabloSatirlari(iki.ogeler.map((o) => o.once), ayir).map((s) => s.bas)).toEqual(["A", "A", "B", "B"]);
  });
  it("hücre içi virgül ve boşluk hücreyi bölmez", () => {
    expect(tabloSatirlari(iki.ogeler.map((o) => o.once), ayir).map((s) => s.hucre)).toEqual(["Hallo!, Willkommen!,", "", "Auf Wiedersehen,", ""]);
    expect(tabloHucre("Auf Wiedersehen,")).toEqual({ bas: "", hucre: "Auf Wiedersehen," });
    expect(tabloHucre("Hallo!, Willkommen!,")).toEqual({ bas: "", hucre: "Hallo!, Willkommen!," });
  });
  it("ayraçlı ve tek kelime başlı eski tablolar değişmez", () => {
    expect(tabloHucre("06:00 – Guten")).toEqual({ bas: "06:00", hucre: "Guten" });
    expect(tabloHucre("du komm")).toEqual({ bas: "du", hucre: "komm" });
    expect(tabloSatirlari(["ich wohn", "du wohn"], ayir)).toEqual([{ bas: "ich", hucre: "wohn" }, { bas: "du", hucre: "wohn" }]);
  });
});

describe("K-74 md. 2: sıra bağımsız kümede kart havuzu", () => {
  it("kümenin bütün cevapları havuzda kart olarak bulunur (yalnız ilk kabul değil)", () => {
    expect(boslukHavuzu(iki, "t")!.sort()).toEqual(["Gute Nacht", "Guten Abend", "Guten Morgen", "Nacht", "Tschüs"]);
  });
  it("her kart bir kez: kümede yerleştirilen kart havuzdan kalkar; kalan kart yetmezse ipucuna iner", () => {
    expect(boslukHavuzu(iki, "t", ["Guten Abend"])!.sort()).toEqual(["Gute Nacht", "Guten Morgen", "Nacht", "Tschüs"]);
    const tek: Bosluk = { tur: "bosluk", ogeler: [{ no: "1", kabul: ["ja", "nein"] }, { no: "2", kabul: ["ja", "nein"] }] };
    expect(boslukHavuzu(tek, "t", ["ja"])).toBeNull();
    expect(etkinBasamak(1, tek, 1, "t", ["ja"])).toBe(2);
  });
});

describe("K-74 md. 3: dikte ipucu", () => {
  const d: Dikte = { tur: "dikte", cumleler: ["Auf Wiedersehen, Herr Schröder.", "Guten Morgen, Frau Fleckenstein.", "Gute Nacht."] };
  it("kelime sayısı o anki cümleden (ilk cümlenin sayısında kalmaz)", () => {
    expect([0, 1, 2].map((i) => dikteIpucu(d, i).kelime)).toEqual([4, 4, 2]);
  });
  it("birden çok cümlede hangi cümlenin istendiği yazılır; tek cümlede yazılmaz", () => {
    expect(dikteIpucu(d, 1).sira).toBe("2 / 3. cümle");
    expect(dikteIpucu({ tur: "dikte", cumleler: ["Gute Nacht."] }, 0)).toEqual({ kelime: 2, sira: null });
  });
});

describe("K-74 md. 8: günlük hedef taşıma", () => {
  it("listede olmayan kayıtlı değer en yakın seçeneğe taşınır (100 → 90, 15 → 30, 200 → 120)", () => {
    expect([100, 15, 200, 70].map(enYakinHedef)).toEqual([90, 30, 120, 60]);
  });
  it("listedeki değer değişmez; eşitlikte büyük olan; bozuk değer varsayılana", () => {
    expect(HEDEF_SECENEK.map((x) => enYakinHedef(x))).toEqual([...HEDEF_SECENEK]);
    expect(enYakinHedef(45)).toBe(60);
    expect(enYakinHedef(Number.NaN)).toBe(60);
  });
});

describe("K-74 md. 10: kitabın tahmin adımı puanlanmaz", () => {
  const sec = (yonerge_tr: string, yonerge_de?: string) => ({ id: "t", kaynak: "ub", evre: "giris", kulvar: "girdi", sure_sn: 45, yonerge_tr,
    ...(yonerge_de ? { yonerge_de } : {}),
    govde: { tur: "sec", ogeler: [{ no: "1", soru_de: "B (der Chefarzt)", secenekler: ["du", "Sie"], dogru: [1] }] } }) as unknown as Adim;
  it("\"Was meinen Sie?\" + \"Tahmin et\": yanlış tahmin \"olmadı\" sayılmaz, doğrusu şimdi söylenmez", () => {
    const a = sec("[biçim: resimli] İş: ilk gün. Tahmin et: dört resimde du mu, Sie mi?", "Du oder Sie? Was meinen Sie?");
    for (const secilen of [[0], [1]]) {
      const h = degerlendir(a, 0, { tur: "sec", secilen });
      expect(h).toEqual({ dogru: null, tahmin: true, not: TAHMIN_NOT });
    }
    expect(tahminAdimi(sec("Dinlemeden tahmin et: her soruda bir cevap seç."))).toBe(true);
  });
  it("bilmece (\"Raten Sie\") ve tahmin demeyen adım puanlanmaya devam eder", () => {
    const bilmece = sec("[oyun: tahmin] Bilmece: metni oku. Burası neresi? Tahmin et.", "Welcher Ort ist das? Lesen Sie. Raten Sie.");
    expect(tahminAdimi(bilmece)).toBe(false);
    expect(degerlendir(bilmece, 0, { tur: "sec", secilen: [0] }).dogru).toBe(false);
    expect(tahminAdimi(sec("Doğru olanı seç.", "Was meinen Sie?"))).toBe(false);
  });
});
