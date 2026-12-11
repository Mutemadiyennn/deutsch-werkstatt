/**
 * K-48 açılış kapısı ve uygulamanın adı. Kapı: tutan kalmayınca iki kare sonra açılır; arada başka parça tutarsa açılmaz;
 * kabuk başlamadan açılmaz; bir kez açılır, sonra tutmak etkisizdir; üst sınırla zorla açılır. Ad: yedek dosyaları yeni adla iner,
 * eski adlı ve eski biçimli ilerleme yedeği içe alınır (içe alırken dosya adına bakılmaz).
 */
import { describe, expect, it } from "vitest";
import { acilisKapisiKur, UYGULAMA_ADI, yedekDosyaAdi } from "./acilis.ts";
import { yedekOku } from "./kitapYol.ts";

/** elle ilerletilen kare: `ilerle()` bekleyen bütün kare işlevlerini bir kez çalıştırır */
function elleKare() {
  let bekleyen: (() => void)[] = [];
  return { kare: (f: () => void) => { bekleyen.push(f); }, ilerle: () => { const b = bekleyen; bekleyen = []; b.forEach((f) => f()); } };
}

describe("açılış kapısı (K-48)", () => {
  it("tutan kalmayınca iki kare sonra bir kez açılır", () => {
    const k = elleKare(); const kapi = acilisKapisiKur(k.kare); let acildi = 0;
    kapi.acilinca(() => acildi++);
    const b1 = kapi.tut("kabuk"); kapi.basla();
    expect(kapi.acik()).toBe(false);
    b1();
    k.ilerle(); expect(kapi.acik()).toBe(false);
    k.ilerle(); expect(kapi.acik()).toBe(true);
    expect(acildi).toBe(1);
    b1(); k.ilerle(); k.ilerle(); expect(acildi).toBe(1);
  });
  it("bırakan parçanın yerine aynı turda gelen parça tutarsa perde arada kalkmaz", () => {
    const k = elleKare(); const kapi = acilisKapisiKur(k.kare);
    kapi.basla();
    const kabuk = kapi.tut("kabuk");
    kabuk(); const kart = kapi.tut("kart");
    k.ilerle(); k.ilerle(); expect(kapi.acik()).toBe(false);
    expect(kapi.tutanlar()).toEqual(["kart"]);
    kart(); k.ilerle(); k.ilerle(); expect(kapi.acik()).toBe(true);
  });
  it("kabuk başlamadan açılmaz; açıldıktan sonra tutmak etkisiz; zorla açılır", () => {
    const k = elleKare(); const kapi = acilisKapisiKur(k.kare);
    kapi.tut("x")(); k.ilerle(); k.ilerle();
    expect(kapi.acik()).toBe(false);
    const kalici = kapi.tut("takilan");
    kapi.basla(); k.ilerle(); k.ilerle(); expect(kapi.acik()).toBe(false);
    kapi.zorla(); expect(kapi.acik()).toBe(true);
    kalici();
    const sonra = kapi.tut("sonraki ekran"); expect(kapi.tutanlar()).toEqual([]); sonra();
    let n = 0; kapi.acilinca(() => n++); expect(n).toBe(1);
  });
});

describe("uygulamanın adı (K-48 md. 8)", () => {
  it("yedek dosyaları yeni adla iner; eski adlı, eski biçimli ilerleme yedeği içe alınır", () => {
    expect(UYGULAMA_ADI).toBe("Alps Deutsch");
    expect(yedekDosyaAdi("ilerleme", "2026-12-11T08:00:00Z")).toBe("alps-deutsch-ilerleme-2026-12-11.json");
    expect(yedekDosyaAdi("yedek", "2026-12-11T08:00:00Z")).toBe("alps-deutsch-yedek-2026-12-11.json");
    // "deutsch-werkstatt-ilerleme-2026-12-06.json" adıyla inmiş eski dosyanın içeriği (biçim alanları değişmedi)
    const eski = JSON.stringify({ tur: "dw-ilerleme", surum: 1, tarih: "2026-12-06T10:00:00Z", anahtarlar: { "kitap:A1:u01": { surum: 1, adimlar: {} }, xp: { toplam: 40, gunler: {} } } });
    const r = yedekOku(eski);
    expect("yedek" in r).toBe(true);
    expect(Object.keys((r as { yedek: { anahtarlar: object } }).yedek.anahtarlar).sort()).toEqual(["kitap:A1:u01", "xp"]);
  });
});
