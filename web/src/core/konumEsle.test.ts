import { describe, expect, it } from "vitest";
import { adimBitisi, ekranlar, ilerle, konumEsle, siradakiEkran, yeniKonum, type Konum } from "./kitapOyna.ts";
import { ORNEK_UNITE } from "../ui/kitap/ornekUnite.ts";

/* K-94: gün bitmişken paket güncellenip güne adım eklenirse oturum "bitti" ekranında kalıyor, eklenen adımlar hiç oynanamıyor,
   gün yüzde 100'e varmıyor ve "Sürdür" hep aynı günü gösteriyordu. */
const HEPSI = ORNEK_UNITE.bolumler[0]!.adimlar;
/** paketin eski hâli: 2., 5. ve sondan bir önceki adım henüz yok */
const EKSIK = new Set([HEPSI[1]!.id, HEPSI[4]!.id, HEPSI[HEPSI.length - 2]!.id]);
const ESKI = HEPSI.filter((a) => !EKSIK.has(a.id));
const oyna = (adimlar: typeof HEPSI, k: Konum, kac = Infinity) => {
  const d = ekranlar({ adimlar }); const gecilen: string[] = []; const biten: string[] = [];
  for (let n = 0; n < kac && !k.bitti; n++) {
    const once = k.ekran; gecilen.push(d[once]!.anahtar);
    k = ilerle(k, d, adimlar, { dogru: true });
    const b = adimBitisi(k, d, adimlar, once); if (b) biten.push(b.id);
  }
  return { k, gecilen, biten };
};

describe("K-94 kayıtlı konum paketin bugünkü hâline oturur", () => {
  it("olağan akış değişmez: ekranlar sırayla geçilir, sonunda biter", () => {
    const d = ekranlar({ adimlar: HEPSI });
    const { k, gecilen } = oyna(HEPSI, yeniKonum());
    expect(gecilen).toEqual(d.map((x) => x.anahtar));
    expect(k.bitti).toBe(true);
    expect(konumEsle(k, d)).toEqual(k);
  });
  it("bitmiş güne üç adım eklenince: oturum yalnız o üç adımı oynatır, üçü de tamamlanır, sonra biter", () => {
    const eski = oyna(ESKI, yeniKonum()).k;
    expect(eski.bitti).toBe(true);
    const d = ekranlar({ adimlar: HEPSI });
    const k = konumEsle(eski, d)!;
    expect(k.bitti).toBe(false);
    expect(d[k.ekran]!.anahtar.startsWith(`${HEPSI[1]!.id}#`)).toBe(true);
    const son = oyna(HEPSI, k);
    expect(son.k.bitti).toBe(true);
    expect(new Set(son.gecilen.map((a) => a.split("#")[0]))).toEqual(EKSIK);
    expect(new Set(son.biten)).toEqual(EKSIK);
    expect(son.k.puan).toBeGreaterThan(eski.puan);
  });
  it("gün ortasında araya adım eklenince: oynanmış ekran yeniden gelmez, eklenenler atlanmaz", () => {
    const yari = oyna(ESKI, yeniKonum(), 4).k;
    const d = ekranlar({ adimlar: HEPSI });
    const k = konumEsle(yari, d)!;
    expect(d[k.ekran]!.anahtar in k.sonuc).toBe(false);
    const son = oyna(HEPSI, k);
    expect(son.k.bitti).toBe(true);
    expect(son.gecilen.some((a) => a in yari.sonuc)).toBe(false);
    expect(Object.keys(son.k.sonuc).length).toBe(d.length);
  });
  it("paketten adım çıkınca kayıt atılmaz; kalan ekranlar oynandıysa gün bitmiştir", () => {
    const tam = oyna(HEPSI, yeniKonum()).k;
    const k = konumEsle(tam, ekranlar({ adimlar: ESKI }))!;
    expect(k.bitti).toBe(true);
    expect(k.puan).toBe(tam.puan);
  });
  it("geçersiz kayıt atılır; sıradaki ekran baştan aranır", () => {
    const d = ekranlar({ adimlar: HEPSI });
    expect(konumEsle(undefined, d)).toBeUndefined();
    expect(konumEsle({ ...yeniKonum(), ekran: -1 }, d)).toBeUndefined();
    expect(siradakiEkran(d, {})).toBe(0);
    expect(siradakiEkran(d, { [d[0]!.anahtar]: null })).toBe(1);
  });
  it("yeniden oynanan ekranda sıra düz ilerler (quiz \"Yeniden oyna\"): oynanmış ekranlar atlanmaz", () => {
    const d = ekranlar({ adimlar: HEPSI });
    const k = oyna(HEPSI, yeniKonum(), 3).k;
    const geri = ilerle({ ...k, ekran: 0 }, d, HEPSI, { dogru: true });
    expect(geri.ekran).toBe(1);
    expect(geri.puan).toBe(k.puan);
  });
  it("\"Bir daha dene\" ile verilen ikinci cevap: kayda yanlış geçer, düzeltme puanı en az, cümle listeye girer", () => {
    const d = ekranlar({ adimlar: HEPSI });
    const k = ilerle(yeniKonum(), d, HEPSI, { dogru: true, dogrusu: "x", cumle: "Ich heiße Jonas Keller.", duzeltildi: true, ilkOran: 0, ilkYanlis: true });
    expect(k.sonuc[d[0]!.anahtar]).toBe(false);
    expect(k.puan).toBe(1);
    expect(k.ekran).toBe(1);
    const y = ilerle(yeniKonum(), d, HEPSI, { dogru: false, dogrusu: "x", ilkYanlis: true });
    expect(y.sonuc[d[0]!.anahtar]).toBe(false);
    expect(y.puan).toBe(0);
  });
});
