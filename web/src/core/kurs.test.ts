import { describe, expect, it } from "vitest";
import { gunKilitli } from "./gun.ts";
import { ayarOku, bugunHat, gunlerMetni, isoGun, kursGunuAcik, seciliUnite, uniteGunleri, type KursUnite } from "./kurs.ts";

const KURS: KursUnite[] = [{ unite: 2, hafta: 10, ilk: 64, son: 70, konu_tr: "Çalışmak ve öğrenmek" }];
// 2026-11-30 pazartesi, 2026-12-01 salı (yerel saat; öğlen: saat dilimi kaymasın)
const PZT = new Date(2026, 10, 30, 12), SAL = new Date(2026, 11, 1, 12), PAZ = new Date(2026, 10, 29, 12);

describe("kurs kipi (K-02)", () => {
  it("bozuk kayıt boş ayara döner; günler 1–7, tekrarsız, sıralı", () => {
    expect(ayarOku(undefined)).toEqual({ unite: null, gunler: [] });
    expect(ayarOku({ unite: "2", gunler: "x" })).toEqual({ unite: null, gunler: [] });
    expect(ayarOku({ unite: 2, gunler: [3, 1, 3, 0, 8, 2.5] })).toEqual({ unite: 2, gunler: [1, 3] });
  });
  it("ISO hafta günü: pazartesi 1, pazar 7", () => {
    expect(isoGun(PZT)).toBe(1); expect(isoGun(SAL)).toBe(2); expect(isoGun(PAZ)).toBe(7);
  });
  it("seçili ünite pakette yoksa seçili sayılmaz", () => {
    expect(seciliUnite({ unite: 2, gunler: [] }, KURS)?.ilk).toBe(64);
    expect(seciliUnite({ unite: 3, gunler: [1] }, KURS)).toBeNull();
    expect(seciliUnite({ unite: null, gunler: [1] }, KURS)).toBeNull();
  });
  it("ünitenin günleri A1 sırasından bağımsız açık; dışındaki günler değil", () => {
    const a = { unite: 2, gunler: [] };
    expect(uniteGunleri(KURS[0]!)).toEqual([64, 65, 66, 67, 68, 69, 70]);
    expect(kursGunuAcik(64, a, KURS)).toBe(true);
    expect(kursGunuAcik(70, a, KURS)).toBe(true);
    expect(kursGunuAcik(63, a, KURS)).toBe(false);
    expect(kursGunuAcik(71, a, KURS)).toBe(false);
    expect(kursGunuAcik(64, { unite: null, gunler: [] }, KURS)).toBe(false);
  });
  it("kurs günü kuralı: kurs gününde kurs, öbür günlerde temel; elle seçim önce gelir", () => {
    const a = { unite: 2, gunler: [1, 3] };
    expect(bugunHat(a, KURS, PZT)).toBe("kurs");
    expect(bugunHat(a, KURS, SAL)).toBe("temel");
    expect(bugunHat(a, KURS, SAL, "kurs")).toBe("kurs");
    expect(bugunHat(a, KURS, PZT, "temel")).toBe("temel");
  });
  it("ünite yoksa her zaman temel (elle seçim de kursa götürmez)", () => {
    expect(bugunHat({ unite: null, gunler: [1] }, KURS, PZT, "kurs")).toBe("temel");
    expect(bugunHat({ unite: 2, gunler: [1] }, [], PZT)).toBe("temel");
  });
  it("gün adları", () => {
    expect(gunlerMetni([1])).toBe("Pazartesi");
    expect(gunlerMetni([1, 3, 5])).toBe("Pazartesi, Çarşamba ve Cuma");
    expect(gunlerMetni([1, 3], true)).toBe("Pzt, Çar");
  });
  it("ünite bittiyse kurs gününde de temel; elle 'kurs' seçimi de bitmiş üniteye götürmez (inceleme #298 P1-1)", () => {
    const a = { unite: 2, gunler: [1] };
    expect(bugunHat(a, KURS, PZT, null, true)).toBe("temel");
    expect(bugunHat(a, KURS, PZT, "kurs", true)).toBe("temel");
    expect(bugunHat(a, KURS, PZT, null, false)).toBe("kurs");
  });
  it("kurs günlerini bitirmek A1 kilidini açmaz (inceleme #298 P2-7)", () => {
    const days = [...Array.from({ length: 56 }, (_, i) => i + 1), 64, 65, 66, 67, 68, 69, 70, 71];
    const bitenler = new Set([1, 64, 65, 66, 67, 68, 69, 70]);
    expect(gunKilitli(2, days, bitenler)).toBe(false);
    expect(gunKilitli(3, days, bitenler)).toBe(true);
    expect(gunKilitli(71, days, bitenler)).toBe(true);
    expect(kursGunuAcik(71, { unite: 2, gunler: [] }, KURS)).toBe(false);
  });
});
