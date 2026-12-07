/** K-23: `yaz.onceki` şemada isteğe bağlı; denetleyici paketteki daha önceki bir `yaz` adımını göstermesini ister. */
import { describe, expect, it } from "vitest";
import { Paket, type Adim } from "./kitap.ts";
import { paketAdimlari, paketDenetle } from "./kitapDenetle.ts";
import { KITAP_ORNEK } from "./kitapOrnek.ts";

const kopya = (): Paket => structuredClone(KITAP_ORNEK);
const yazAdimi = (p: Paket): Adim => paketAdimlari(p).find((a) => a.govde.tur === "yaz")!;
const oncekiBulgu = (p: Paket) => paketDenetle(p).filter((b) => b.ileti.startsWith("önceki yazı"));
/** sahte ünitenin yazma adımının arkasına ona dayanan ikinci yazma adımı (aynı bölüm, aynı gün) */
function ikinciYaz(p: Paket, onceki: string): Adim {
  const ilk = yazAdimi(p);
  const bo = p.bolumler.find((b) => b.adimlar.includes(ilk))!;
  const yeni: Adim = { id: "ek-01-B-99", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 60, yonerge_tr: "Metnini düzelt.",
    govde: { tur: "yaz", model_de: "Hallo! Wir treffen uns um acht Uhr am Bahnhof.", onceki } };
  bo.adimlar.splice(bo.adimlar.indexOf(ilk) + 1, 0, yeni);
  p.gunler.find((g) => g.adimlar.includes(ilk.id))!.adimlar.push(yeni.id);
  return yeni;
}

describe("K-23: yaz.onceki", () => {
  it("şema: alan isteğe bağlı; varsa adım kimliği biçiminde olmalı", () => {
    const p = kopya();
    expect(Paket.safeParse(p).success).toBe(true);
    const g = yazAdimi(p).govde as { onceki?: string };
    g.onceki = "kb-01-A-1a"; expect(Paket.safeParse(p).success).toBe(true);
    g.onceki = "bir adım"; expect(Paket.safeParse(p).success).toBe(false);
  });
  it("daha önceki yazma adımını gösteren alan bulgusuz geçer", () => {
    const p = kopya();
    ikinciYaz(p, yazAdimi(p).id);
    expect(Paket.safeParse(p).success).toBe(true);
    expect(oncekiBulgu(p)).toEqual([]);
  });
  it("pakette olmayan, sonra gelen ya da yazma olmayan adım kural 1 bulgusudur", () => {
    const yok = kopya(); ikinciYaz(yok, "ub-01-9.9");
    expect(oncekiBulgu(yok).map((b) => [b.kural, b.adim])).toEqual([[1, "ek-01-B-99"]]);
    const kendi = kopya(); ikinciYaz(kendi, "ek-01-B-99");
    expect(oncekiBulgu(kendi)[0]?.ileti).toContain("önce gelmiyor");
    const tur = kopya(); ikinciYaz(tur, "kb-01-A-1a");
    expect(oncekiBulgu(tur)[0]?.ileti).toContain("yazma adımı değil");
  });
});
