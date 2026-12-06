import { describe, expect, it, vi } from "vitest";
import type { VNode } from "preact";
import { AnaEylem, BoslukCumle, BoslukYeri, Cip, IsaretKelime, Karo, PuanHapi, SayiKutusu, Secenek, Secenekler, SeriRozeti, UstSira, Yuva } from "./parcalar.tsx";

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };
const hepsi = (v: V, f: (x: V) => boolean, acc: V[] = []): V[] => { if (f(v)) acc.push(v); for (const c of cocuklar(v)) hepsi(c, f, acc); return acc; };
const sinif = (v: V) => String(v.props.class ?? "");

describe("kit parçaları durumlarını çizer", () => {
  it("AnaEylem: boşken soluk ve aynı yazı, dokunuş yok sayılır; hazırken çağırır; doğruda yeşil", () => {
    const f = vi.fn();
    const bos = AnaEylem({ hazir: false, onClick: f }) as V;
    expect(sinif(bos)).toContain("bos");
    expect(bos.props).toMatchObject({ "aria-disabled": true, "data-hazir": "0", children: "Kontrol et" });
    (bos.props.onClick as () => void)();
    expect(f).not.toHaveBeenCalled();
    const hazir = AnaEylem({ onClick: f }) as V;
    (hazir.props.onClick as () => void)();
    expect(f).toHaveBeenCalledOnce();
    expect(sinif(AnaEylem({ metin: "Devam", tur: "dogru", onClick: f }) as V)).toContain("dogru");
  });
  it("AnaEylem: uzun yazı 15 px'e iner (tek satır)", () => {
    const v = AnaEylem({ metin: "Türkçesini göster ve yeniden dinle, sonra devam et", onClick: () => {}, genislik: 200 }) as V;
    expect((v.props.style as Record<string, string>).fontSize).toBe("15px");
  });
  it("UstSira: ilerleme yüzdesi, geçilen çentik altın, doğruda yeşil çubuk, seri artınca dolu rozet", () => {
    const v = UstSira({ ilerleme: 0.4, centikler: [0.3, 0.64], seri: 4, seriArtti: true, dogru: true, onKapat: () => {} }) as V;
    const cubuk = hepsi(v, (x) => x.props.role === "progressbar")[0]!;
    expect(cubuk.props["aria-valuenow"]).toBe(40);
    const c = hepsi(v, (x) => sinif(x).startsWith("kit-centik"));
    expect(c.map(sinif)).toEqual(["kit-centik gecildi", "kit-centik"]);
    expect(hepsi(v, (x) => sinif(x) === "kit-cubuk-dolu dogru")).toHaveLength(1);
    const kapat = hepsi(v, (x) => x.type === "button")[0]!;
    expect(kapat.props["aria-label"]).toBe("Dersi kapat");
  });
  it("SeriRozeti: ad 'Seri N', artınca 'artti'", () => {
    const v = SeriRozeti({ seri: 6, artti: true }) as V;
    expect(v.props["aria-label"]).toBe("Seri 6");
    expect(sinif(v)).toContain("artti");
  });
  it("Karo: soluk (yerinde kesik boşluk) düğme değil, dokunulmaz; seçili aria-pressed", () => {
    const f = vi.fn();
    const s = Karo({ metin: "N", durum: "soluk", onClick: f }) as V;
    expect(s.type).toBe("span");
    expect(s.props["aria-hidden"]).toBe("true");
    expect(s.props.onClick).toBeUndefined();
    expect((Karo({ metin: "N", durum: "secili", onClick: f }) as V).props["aria-pressed"]).toBe(true);
    const e = Karo({ metin: "O", egim: -3, onClick: f }) as V;
    expect((e.props.style as Record<string, string>).transform).toBe("rotate(-3deg)");
  });
  it("Yuva: boş, dolu, doğru, yanlış durumları", () => {
    expect(sinif(Yuva({}) as V)).toContain("bos");
    expect((Yuva({}) as V).props["aria-label"]).toBe("Boş yer");
    expect(sinif(Yuva({ metin: "T" }) as V)).toContain("dolu");
    expect(sinif(Yuva({ metin: "T", durum: "dogru" }) as V)).toContain("dogru");
    expect(sinif(Yuva({ metin: "T", durum: "yanlis" }) as V)).toContain("yanlis");
  });
  it("Cip: doğru çipte tik simgesi; dokunulabilir çip düğme ve 44 px sınıfı", () => {
    const d = Cip({ metin: "die Uhr", tur: "dogru", de: true }) as V;
    expect(d.type).toBe("span");
    expect(sinif(d)).toContain("dogru");
    const b = Cip({ metin: "möchte", tur: "secili", onClick: () => {} }) as V;
    expect(b.type).toBe("button");
    expect(b.props["aria-pressed"]).toBe(true);
  });
  it("PuanHapi ve SayiKutusu", () => {
    const p = PuanHapi({ puan: 15 }) as V;
    expect(cocuklar(p).length + (p.props.children as unknown[]).length).toBeGreaterThan(0);
    expect((p.props.children as unknown[]).filter((x) => typeof x === "string" || typeof x === "number").join("")).toBe("15 puan");
    expect(sinif(SayiKutusu({ deger: "%92", etiket: "ilk denemede", renk: "wiese" }) as V)).toContain("wiese");
  });
  it("Karo ve Yuva: ekran kancaları (data-*) düğmeye geçer; soluk karo düğme değildir; dolu yuvanın adı geri alma söyler", () => {
    const k = Karo({ metin: "heute", veri: { "data-parca": 3 } }) as V;
    expect(k.type).toBe("button");
    expect(k.props["data-parca"]).toBe(3);
    const s = Karo({ metin: "heute", durum: "soluk", veri: { "data-parca": 3 } }) as V;
    expect(s.type).toBe("span");
    expect(s.props["data-parca"]).toBeUndefined();
    const y = Yuva({ metin: "heute", etiket: "geri al", veri: { "data-yuva": 0 } }) as V;
    expect(sinif(y)).toContain("dolu");
    expect(y.props).toMatchObject({ "data-yuva": 0, "aria-label": "heute, geri al" });
    expect(Yuva({ durum: "aktif" }).props["aria-label"]).toBe("Boş yer");
  });
  it("IsaretKelime: seçili dolu ve basılı; kontrolden sonra kapalı, eksik hedef basılı değil; kanca sınıfı ve data-* geçer", () => {
    const v = IsaretKelime({ metin: "gehe", durum: "secili", kanca: "kt-kelime", veri: { "data-kelime": "gehe" } }) as V;
    expect(sinif(v)).toContain("secili");
    expect(sinif(v)).toContain("kt-kelime");
    expect(v.props).toMatchObject({ "aria-pressed": true, "data-kelime": "gehe", disabled: false });
    const e = IsaretKelime({ metin: "trinken", durum: "eksik", kapali: true }) as V;
    expect(e.props).toMatchObject({ "aria-pressed": false, disabled: true });
  });
  it("Secenek: Almanca lang=de, Türkçe karşılık lang=tr; seçili, doğru (tikli), yanlış; kontrolden sonra kapalı; kanca `opt` ve data-* geçer", () => {
    const f = vi.fn();
    const v = Secenek({ metin: "möchte", veri: { "data-secenek": "möchte" }, onClick: f }) as V;
    expect(v.type).toBe("button");
    expect(sinif(v)).toContain("kit-secenek");
    expect(sinif(v)).toContain("opt");
    expect(v.props).toMatchObject({ lang: "de", disabled: false, "data-secenek": "möchte" });
    (v.props.onClick as () => void)();
    expect(f).toHaveBeenCalledOnce();
    expect(Secenek({ metin: "Arzt", de: false }).props.lang).toBe("tr");
    const s = Secenek({ metin: "möchte", durum: "secili", basili: true }) as V;
    expect(sinif(s)).toContain("secili");
    expect(s.props["aria-pressed"]).toBe(true);
    const d = Secenek({ metin: "möchte", durum: "dogru", kapali: true }) as V;
    expect(sinif(d)).toContain("dogru");
    expect(d.props.disabled).toBe(true);
    expect(hepsi(d, (x) => x.props.ad === "tik")).toHaveLength(1);
    expect(sinif(Secenek({ metin: "mag", durum: "yanlis", kapali: true }) as V)).toContain("yanlis");
    const k = Secenek({ metin: "mag", kapali: true }) as V;
    expect(sinif(k)).toMatch(/normal kapali/);
    expect(sinif(Secenek({ metin: "mag", salla: true, yeni: true }) as V)).toMatch(/yeni salla/);
  });
  it("Secenekler: grup rolü ve adı; ızgara, sık ve kanca sınıfı", () => {
    const v = Secenekler({ children: null, izgara: true, sik: true, etiket: "Türkçe karşılıklar", kanca: "kt-esle-sag-kume", test: "basamak-sec" }) as V;
    expect(v.props).toMatchObject({ role: "group", "aria-label": "Türkçe karşılıklar", "data-sik": "1", "data-test": "basamak-sec" });
    expect(sinif(v)).toContain("izgara");
    expect(sinif(v)).toContain("sik");
    expect(sinif(v)).toContain("kt-esle-sag-kume");
    expect((Secenekler({ children: null }) as V).props["data-sik"]).toBeUndefined();
  });
  it("Cip: eşleştirmede Türkçe ek, kapalı (çözüldü) ve data-*; Karo kanca sınıfı", () => {
    const c = Cip({ metin: "der Arzt", de: true, tur: "dogru", ek: "doktor", kapali: true, kanca: "kt-cift", veri: { "data-sol": 2 }, onClick: () => {} }) as V;
    expect(c.type).toBe("button");
    expect(c.props).toMatchObject({ disabled: true, "data-sol": 2 });
    expect(sinif(c)).toContain("kt-cift");
    expect(hepsi(c, (x) => sinif(x) === "kit-cip-ek")[0]!.props.lang).toBe("tr");
    expect(sinif(Karo({ metin: "heute", kanca: "kt-tas" }) as V)).toContain("kt-tas");
    expect(sinif(Karo({ metin: "heute", durum: "soluk", kanca: "kt-tas" }) as V)).toContain("kt-tas");
  });
});

describe("bitişik boşluk (K-13 Ek 8)", () => {
  const duz = (v: V | string | null | undefined): string => (v == null ? "" : typeof v !== "object" ? String(v) : sinif(v).includes("kit-bosluk-yer") ? "[]" : (Array.isArray(v.props.children) ? v.props.children.flat(9) : [v.props.children]).map((c) => duz(c as V)).join(""));
  const kutu = (b?: "once" | "sonra" | "iki") => BoslukYeri({ bitisik: b }) as V;
  it("BoslukYeri: yapıştığı yanda boşluk payı yok (sınıf), alan yoksa sınıf yok", () => {
    expect(sinif(kutu())).not.toMatch(/yap-/);
    expect(sinif(kutu("once"))).toContain("yap-sol");
    expect(sinif(kutu("sonra"))).toContain("yap-sag");
    expect(sinif(kutu("iki"))).toMatch(/yap-sol yap-sag/);
  });
  it("BoslukCumle: alan yoksa bugünkü düzen (önce, boşluk, kutu, boşluk, sonra)", () => {
    expect(duz(BoslukCumle({ once: "Woher", sonra: "du?", children: kutu() }) as V)).toBe("Woher [] du?");
  });
  it("BoslukCumle: once/sonra/iki yapışan sözcük kutuyla bölünmez tek parça", () => {
    const o = BoslukCumle({ once: "Woher du komm", sonra: "?", bitisik: "once", children: kutu("once") }) as V;
    expect(duz(o)).toBe("Woher du komm[]?");
    expect(duz(hepsi(o, (x) => sinif(x) === "kit-bitisik")[0]!)).toBe("komm[]");
    const s = BoslukCumle({ once: "Wir gehen", sonra: "kaufen heute.", bitisik: "sonra", children: kutu("sonra") }) as V;
    expect(duz(s)).toBe("Wir gehen []kaufen heute.");
    expect(duz(hepsi(s, (x) => sinif(x) === "kit-bitisik")[0]!)).toBe("[]kaufen");
    expect(duz(BoslukCumle({ once: "das Nachbar", sonra: "haus", bitisik: "iki", children: kutu("iki") }) as V)).toBe("das Nachbar[]haus");
  });
});
