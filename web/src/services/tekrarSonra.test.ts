/**
 * K-6c6: ısınma, kartın sonraki ünitelerdeki cümlelerini rafın ayrı dosyasından (`kitap/tekrar-sonra/<sv>-uNN.json`) okur.
 * Cümle ve boşluk yalnız öğrenci o üniteyi bitirdiyse (seviye + numara) kullanılır. Sahte raf ve sahte cümleler bu depo için
 * yazıldı; hiçbir kitaptan değildir.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KITAP_DIZIN_YOLU, type KitapDizin } from "@dw/shared";
import { DwDB, setMeta, useDb } from "../data/db.ts";
import { rafTemizle, rafYaz } from "./raf.ts";
import { dizinBellekSil } from "./kitapYol.ts";
import { ilerlemeAnahtari } from "./kitap.ts";
import { bitenUniteler, dersBittiPaket, isinmaSorulari, merdivenOku, tekrarSonraYolu } from "./tekrar.ts";
import { MERDIVEN_ANAHTAR, merdiveneEkle, type IsinmaMaddesi, type TekrarDosya, type TKelime } from "../core/merdiven.ts";

const ANAHTAR = "sahte-anahtar-0123456789abcdef-0123456789";
const ADRES = "https://raf.ornek.dev";
let n = 0;

const DIZIN: KitapDizin = { surum: 1, uniteler: [
  { seviye: "A1", unite: 1, baslik_de: "Probe eins", paket: true, adim: 2, dakika: 20, dosya: 0, mb: 0.1, tekrar: true },
  { seviye: "A1", unite: 2, baslik_de: "Probe zwei", paket: true, adim: 2, dakika: 20, dosya: 0, mb: 0.1 },
  { seviye: "A2", unite: 1, baslik_de: "Probe A2", paket: true, adim: 2, dakika: 20, dosya: 0, mb: 0.1 },
] } as KitapDizin;

const KEL = (o: Partial<TKelime> = {}): TKelime => ({
  id: "kel-01-01", de: "Zug", tr: "tren", tur: "isim", artikel: "der",
  ilk: { adim: "kb-01-A-1", de: "Der Zug kommt.", tr: "Tren geliyor." }, baska: [], bosluk: [], ...o,
});
const DOSYA = (k: TKelime): TekrarDosya => ({ surum: 1, seviye: "A1", unite: 1, kelimeler: [k, KEL({ id: "kel-01-02", de: "Haus", tr: "ev", artikel: "das" })], kalip: [], karisik: [] });
const SONRA = {
  surum: 1, seviye: "A1", unite: 1, sonraki: ["a1-u02", "a2-u01"],
  kelimeler: [{
    id: "kel-01-01", de: "Zug",
    sonra: [
      { adim: "kb-02-A-1", de: "Der Zug fährt um acht.", tr: "Tren sekizde kalkıyor.", unite: 2 },
      { adim: "kb-01-B-1", de: "Mein Zug hat Verspätung.", tr: "Trenim gecikti.", unite: 1, seviye: "A2" },
    ],
    bosluk: [{ i: 0, once: "Der ", cevap: "Zug", sonra: " fährt um acht.", celdirici: ["Bus", "Hof", "Weg"], tr: "Tren sekizde kalkıyor." }],
  }],
};

type Sunucu = { json: Map<string, unknown>; cagri: string[] };
function sunucuKur(s: Sunucu) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const yol = url.slice(ADRES.length + 1);
    s.cagri.push(yol);
    if (s.json.has(yol)) return new Response(JSON.stringify(s.json.get(yol)), { status: 200, headers: { "content-type": "application/json", "X-Raf": "1" } });
    return new Response("Not found", { status: 404, headers: { "X-Raf": "1" } });
  }));
}
/** boşluksuz sonraki-cümle dosyası (4. basamak dinle-yaz kalır) */
const SONRA_CUMLE = { ...SONRA, kelimeler: SONRA.kelimeler.map(({ bosluk: _b, ...k }) => k) };
const sunucu = (k: TKelime, sonra: object | null = SONRA_CUMLE): Sunucu => ({
  json: new Map<string, unknown>([[KITAP_DIZIN_YOLU, DIZIN], ["kitap/tekrar/a1-u01.json", DOSYA(k)], ...(sonra ? [[tekrarSonraYolu("a1", 1), sonra] as [string, unknown]] : [])]),
  cagri: [],
});
const bitir = (seviye: "A1" | "A2", unite: number) =>
  setMeta(ilerlemeAnahtari(seviye, unite), { surum: 1, adimlar: { x1: { tamam: true, deneme: 1, sure_sn: 5, ilk: 1, son: 1 }, x2: { tamam: true, deneme: 1, sure_sn: 5, ilk: 1, son: 1 } } });
const madde = (basamak: 3 | 4): IsinmaMaddesi => ({ kaynak: "merdiven", id: "a1:u01:kel-01-01", basamak, gorev: "dinle_yaz" });
async function merdiven(basamak: 3 | 4) {
  const m = merdiveneEkle({}, [{ id: "a1:u01:kel-01-01", tur: "kelime" }], new Date(2026, 0, 1));
  m["a1:u01:kel-01-01"]!.basamak = basamak;
  await setMeta(MERDIVEN_ANAHTAR, m);
}
/** 4. basamakta (boşluk yok, `sonGorev` yok) soru dinle-yaz: hangi cümlelerin geldiğini çok rng ile toplar */
async function gelenCumleler(): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const [s] = await isinmaSorulari([madde(4)], () => (i + 0.5) / 12);
    if (s?.soru.gorev === "dinle_yaz") out.add(s.soru.cumle.de);
  }
  return out;
}

beforeEach(async () => {
  useDb(new DwDB(`tekrar-sonra-${n++}`));
  dizinBellekSil();
  await rafTemizle();
  await rafYaz({ adres: ADRES, anahtar: ANAHTAR });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("K-6c6: sonraki ünitelerin cümleleri ısınmada", () => {
  it("dosya yok (404): sessizce yok sayılır, soru kartın kendi cümlesiyle", async () => {
    const s = sunucu(KEL(), null); sunucuKur(s);
    await bitir("A1", 2); await merdiven(4);
    expect([...await gelenCumleler()]).toEqual(["Der Zug kommt."]);
    expect(s.cagri).toContain(tekrarSonraYolu("a1", 1));
  });

  it("ünite bitmemiş: sonraki ünitenin cümlesi gelmez ve dosya hiç istenmez", async () => {
    const s = sunucu(KEL()); sunucuKur(s);
    await bitir("A1", 1); await merdiven(4);
    expect([...await gelenCumleler()]).toEqual(["Der Zug kommt."]);
    expect(s.cagri).not.toContain(tekrarSonraYolu("a1", 1));
  });

  it("ünite bitmiş: o ünitenin cümlesi 4. basamakta sorulur", async () => {
    const s = sunucu(KEL()); sunucuKur(s);
    await bitir("A1", 2); await merdiven(4);
    expect(await bitenUniteler()).toEqual(new Set(["a1:2"]));
    expect(await gelenCumleler()).toContain("Der Zug fährt um acht.");
  });

  it("seviye karışmaz: A1 ders 1 bitti diye A2 ünite 1'in cümlesi açılmaz; A2 ünite 1 bitince açılır", async () => {
    sunucuKur(sunucu(KEL()));
    await bitir("A1", 1); await merdiven(4);
    const once = await gelenCumleler();
    expect(once.has("Mein Zug hat Verspätung.")).toBe(false);
    await bitir("A2", 1); dizinBellekSil();
    const sonra = await gelenCumleler();
    expect(sonra.has("Mein Zug hat Verspätung.")).toBe(true);
    expect(sonra.has("Der Zug fährt um acht.")).toBe(false);
  });

  it("boşluk maddesi: ünite bitince 3. basamakta yazma, 4. basamakta seçme sorusu olur; bitmeden gelmez", async () => {
    // kartın kendi boşluğu yok: ünite bitmeden 3. basamak dinle-yaz
    sunucuKur(sunucu(KEL(), SONRA));
    await merdiven(3);
    const [kapali] = await isinmaSorulari([madde(3)], () => 0.5);
    expect(kapali?.soru.gorev).toBe("dinle_yaz");
    await bitir("A1", 2); dizinBellekSil();
    const [uc] = await isinmaSorulari([madde(3)], () => 0.5);
    expect(uc?.soru.gorev === "bosluk_yaz" && [uc.soru.once, uc.soru.cevap]).toEqual(["Der ", "Zug"]);
    await merdiven(4);
    const [dort] = await isinmaSorulari([madde(4)], () => 0.5);
    expect(dort?.soru.gorev).toBe("baska_sec");
    if (dort?.soru.gorev === "baska_sec") {
      expect(dort.soru.sonra).toBe(" fährt um acht.");
      expect(dort.soru.secenekler[dort.soru.dogru]).toBe("Zug");
      expect(dort.soru.secenekler).toHaveLength(4);
    }
  });

  it("rafta `ilk`i olmayan kart ders bitişini bozmaz: kitapta geçen kart merdivene girer", async () => {
    const ilksiz = { ...KEL({ id: "kel-01-09", de: "sein", tr: "olmak" }), ilk: undefined } as unknown as TKelime;
    const d = { ...DOSYA(KEL()), kelimeler: [ilksiz, KEL()] };
    sunucuKur({ json: new Map<string, unknown>([[KITAP_DIZIN_YOLU, DIZIN], ["kitap/tekrar/a1-u01.json", d]]), cagri: [] });
    expect(await dersBittiPaket("A1", 1, ["kb-01-A-1"], [])).toBe(1);
    expect(Object.keys(await merdivenOku())).toEqual(["a1:u01:kel-01-01"]);
  });
});
