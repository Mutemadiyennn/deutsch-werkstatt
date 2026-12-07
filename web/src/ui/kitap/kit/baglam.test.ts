import { describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { BoslukYeri } from "./parcalar.tsx";
import { bosCocuk } from "../govdeler.tsx";
import { ListeMaddesi, MaddeCercevesi, SiraBalonu, SohbetKutusu, SohbetSatiri, Tablo, TabloCercevesi, TabloHucre, TabloSatiri } from "./baglam.tsx";

type V = VNode<Record<string, unknown>>;
const sinif = (v: V) => String(v.props.class ?? "");
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };

describe("bağlam ailesi durumlarını çizer", () => {
  it("SohbetKutusu: kayan kap, konuşma rolü, test kimliği", () => {
    const v = SohbetKutusu({ children: "x" }) as V;
    expect(sinif(v)).toBe("kit kit-baglam kit-sohbet");
    expect(v.props).toMatchObject({ role: "log", "data-test": "gorunum-sohbet" });
  });
  it("SohbetSatiri: o anki satır işaretli ve gövdenin maddesini taşır; geçmiş satır Almanca", () => {
    const simdi = SohbetSatiri({ kim: "Frau Weber", rol: "karsi", durum: "simdi", children: "madde" }) as V;
    expect(sinif(simdi)).toBe("kit-sohbet-satir simdi");
    expect(simdi.props).toMatchObject({ "data-simdi": "1", "data-durum": "simdi" });
    const gecmis = SohbetSatiri({ kim: null, rol: "anlatici", durum: "cozuldu", de: "Hallo!" }) as V;
    expect(gecmis.props["data-simdi"]).toBeUndefined();
    const kol = cocuklar(gecmis)[1]!;
    expect(cocuklar(kol).map(sinif)).toEqual(["kit-sohbet-balon"]); // ad yok: konuşan bilinmiyor
    const gecmisYazi = cocuklar(cocuklar(kol)[0]!)[0]!;
    expect(gecmisYazi.props).toMatchObject({ class: "kit-sohbet-gecmis", lang: "de", children: "Hallo!" });
  });
  it("SiraBalonu: öğrencinin boş balonu sağda, kendi test kimliğiyle", () => {
    const v = SiraBalonu({}) as V;
    expect(v.props["data-test"]).toBe("sira-balon");
    expect(sinif(v)).toContain("ben");
  });
  it("ListeMaddesi: çözülünce tik, o anki maddede gövde, sonrakinde soluk Almanca", () => {
    for (const durum of ["cozuldu", "simdi", "sonra"] as const) {
      const v = ListeMaddesi({ no: "2", durum, metin: "Ich … hier.", children: "madde" }) as V;
      expect(sinif(v)).toBe(`kit-madde ${durum}`);
      expect(v.props["data-durum"]).toBe(durum);
      const [no, ic] = cocuklar(v);
      expect(no!.props.children === "2").toBe(durum !== "cozuldu");
      expect(durum === "simdi" ? sinif(ic!) : ic!.props.metin).toBe(durum === "simdi" ? "kit-madde-ic" : "Ich … hier.");
    }
  });
  it("MaddeCercevesi ve TabloCercevesi: eski çerçeve kancası ve test kimliği", () => {
    expect(sinif(MaddeCercevesi({ children: "x" }) as V)).toContain("kt-cerceve");
    expect((MaddeCercevesi({ children: "x" }) as V).props["data-test"]).toBe("gorunum-liste");
    const t = TabloCercevesi({ children: "x" }) as V;
    expect(sinif(t)).toBe("kit kit-tablo-cerceve kt-cerceve");
    expect(t.props["data-test"]).toBe("gorunum-tablo");
  });
  it("Tablo: sütun başlığı yalnız sütun varsa; sütun sayısı belirteçte", () => {
    const tek = Tablo({ children: "x" }) as V;
    expect(tek.props["data-sutun"]).toBe("tek");
    expect(cocuklar(tek).filter((c) => sinif(c).includes("kit-tbaslik"))).toHaveLength(0);
    const coklu = Tablo({ children: "x", sutunlar: ["richtig", "falsch"] }) as V;
    expect(coklu.props["data-sutun"]).toBe("coklu");
    expect((coklu.props.style as Record<string, string>)["--kit-sutun"]).toBe("2");
    expect(cocuklar(cocuklar(coklu)[0]!).filter((c) => c.props.lang === "de").map((c) => c.props.children)).toEqual(["richtig", "falsch"]);
  });
  it("Tablo: satır başları cümleyse (richtig / falsch) kancası var; yalnız çok sütunlu tabloda", () => {
    expect((Tablo({ children: "x", sutunlar: ["richtig", "falsch"], uzunBas: true }) as V).props["data-bas"]).toBe("uzun");
    expect((Tablo({ children: "x", sutunlar: ["richtig", "falsch"] }) as V).props["data-bas"]).toBeUndefined();
    expect((Tablo({ children: "x", uzunBas: true }) as V).props["data-bas"]).toBeUndefined();
  });
  it("TabloSatiri ve TabloHucre: satır başı isteğe bağlı; işaretli hücrede tik; o anki hücre sütunlara yayılır", () => {
    const s = TabloSatiri({ durum: "simdi", bas: null, children: "h" }) as V;
    expect(s.props).toMatchObject({ role: "row", "data-simdi": "1" });
    expect(cocuklar(s).filter((c) => c.props.role === "rowheader")).toHaveLength(0);
    expect(cocuklar(TabloSatiri({ durum: "cozuldu", bas: "du", children: "h" }) as V)[0]!.props.children).toBe("du");
    const isaret = TabloHucre({ isaret: true }) as V;
    expect(sinif(isaret)).toBe("kit-thucre isaret");
    const yayil = TabloHucre({ simdi: true, yayil: 3, children: "m" }) as V;
    expect(sinif(yayil)).toBe("kit-thucre simdi");
    expect(yayil.props.style).toEqual({ gridColumn: "span 3" });
  });
  it("BoslukYeri: boş (kesik), seçili (mavi çip, henüz doğru değil), doğru, yanlış; Almanca ve test kimliği", () => {
    const bos = BoslukYeri({}) as V;
    expect(sinif(bos)).toBe("kit-bosluk-yer bos");
    expect(bos.props).toMatchObject({ lang: "de", "data-test": "bosluk", "aria-label": "Boş yer" });
    expect(sinif(BoslukYeri({ metin: "kommst" }) as V)).toBe("kit-bosluk-yer secili");
    for (const durum of ["dogru", "yanlis"] as const) expect((BoslukYeri({ metin: "x", durum }) as V).props["data-durum"]).toBe(durum);
    expect((BoslukYeri({ test: "soru-bosluk" }) as V).props["data-test"]).toBe("soru-bosluk");
  });
  it("bosCocuk: içi boş sahne çerçeve çizmez (kalıpsız yazma adımı)", () => {
    expect(bosCocuk([false, null, [undefined, ""]])).toBe(true);
    expect(bosCocuk([false, "x"])).toBe(false);
    expect(bosCocuk({ type: "div", props: {} } as unknown as V)).toBe(false);
  });
});
