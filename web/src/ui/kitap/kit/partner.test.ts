import { describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { KalipOdulu, KayitDalgasi, PartnerRaporu, PartnerSahnesi, enIyiCumle, partnerKimlik, yeniKaliplar } from "./partner.tsx";
import { Yuz } from "./sahne.tsx";
import { kullanilanKaliplar } from "../../../core/kitapOyna.ts";

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };
const hepsi = (v: V, f: (x: V) => boolean, acc: V[] = []): V[] => { if (f(v)) acc.push(v); for (const c of cocuklar(v)) hepsi(c, f, acc); return acc; };
const test = (v: V, t: string) => hepsi(v, (x) => x.props["data-test"] === t);

describe("K-6b2 partner: rolden yüz ve kısa ad", () => {
  it("rolün başındaki sözcük kalıcı karakteri seçer; bilinmeyen rolde Brezi", () => {
    expect(partnerKimlik("Doktor").kim).toBe("ch:weber");
    expect(partnerKimlik("Resepsiyon: tarih ve oda sorar, fiyatı söyler.").kim).toBe("ch:huber");
    expect(partnerKimlik("Satıcı ol: ilandaki bilgiyle cevap ver.").kim).toBe("ch:stadler");
    expect(partnerKimlik("İş arkadaşı: yardım öner.").kim).toBe("ch:lechner");
    expect(partnerKimlik("Garson").kim).toBe("brezi");
    expect(partnerKimlik("").kim).toBe("brezi");
  });
  it("yalnız baş kısma bakar: yönergede geçen 'doktor' karşıdakini doktor yapmaz", () => {
    expect(partnerKimlik("Sigorta çalışanı ol: ev doktoru sorulursa söyle.").kim).toBe("ch:schneider");
  });
  it("görünen ad kısa: yönerge ad olmaz, 'ol' atılır, parantezdeki ad alınır", () => {
    expect(partnerKimlik("Satıcı ol: ilandaki bilgiyle cevap ver.").ad).toBe("Satıcı");
    expect(partnerKimlik("Partner (Deniz): kendi cevabını söyler.").ad).toBe("Deniz");
    expect(partnerKimlik("Garson").ad).toBe("Garson");
    expect(partnerKimlik("Satıcı tezgâhını bilir: Birnen var.").ad).toBe("Satıcı");
    expect(partnerKimlik("Sigorta çalışanı ol (Bayan Kara): kurs salı başlıyor.").ad).toBe("Sigorta çalışanı ol".replace(" ol", ""));
    expect(partnerKimlik("Sende: sigorta bilgisi.").ad).toBe("Konuşma partnerin");
    expect(partnerKimlik("İş arkadaşı Frau Demir: yardım ister.").kim).toBe("ch:aksoy");
    const uzun = partnerKimlik("Öğrencinin seçtiği kişiyi bilmez ve yalnız evet hayır cevaplarına dayanır");
    expect(uzun.ad).toBe("Konuşma partnerin");
    for (const r of ["Satıcı ol: x", "Partner (Deniz): y", "Önce öğretmen (Sie): adını sorar"]) expect(partnerKimlik(r).ad.length).toBeLessThanOrEqual(26);
  });
  it("Brezi partner olunca yüz halkasında Brezi çizilir (gri simge yok)", () => {
    const v = Yuz({ kim: "brezi", rol: "partner", boy: 44, ad: "Garson" }) as V;
    expect(v.props["data-yuz"]).toBe("brezi");
  });
});

describe("K-6b2 partner: kalıp tiki, en iyi cümle", () => {
  const k = ["Ich hätte gern …", "Was kostet …?", "Zahlen, bitte."];
  it("her söz yalnız ilk kez kullandığı kalıbı sayar", () => {
    const y = yeniKaliplar(k, ["Hallo.", "Ich hätte gern einen Tee.", "Ich hätte gern noch Wasser. Was kostet das?"], kullanilanKaliplar);
    expect(y.map((x) => x.length)).toEqual([0, 1, 1]);
    expect(y[2]).toEqual(["Was kostet …?"]);
  });
  it("en iyi cümle: en çok kalıp, eşitlikte uzun; kalıpsız kısa söz kutlanmaz", () => {
    const s = ["Hallo.", "Ich hätte gern einen Tee.", "Ich hätte gern Wasser, was kostet das?"];
    const say = s.map((x) => kullanilanKaliplar(k, [x]).filter((y) => y.kullandi).length);
    expect(say).toEqual([0, 1, 2]);
    expect(enIyiCumle(s, say)).toBe("Ich hätte gern Wasser, was kostet das?");
    expect(enIyiCumle(["Ich hätte gern Tee.", "Ich hätte gern einen Tee."], [1, 1])).toBe("Ich hätte gern einen Tee.");
    expect(enIyiCumle(["Ja.", "Nein."], [0, 0])).toBeNull();
    expect(enIyiCumle([], [])).toBeNull();
  });
  it("tik yalnız yeni kalıpta; puan yalnız son sözde uçar", () => {
    expect(KalipOdulu({ yeni: 0 })).toBeNull();
    const v = KalipOdulu({ yeni: 1, uc: true }) as V;
    expect(test(v, "puan-ucus").length).toBe(1);
    expect(test(KalipOdulu({ yeni: 1 }) as V, "puan-ucus").length).toBe(0);
  });
  it("kayıt dalgası metinden türer (aynı tohum aynı dalga)", () => {
    const a = KayitDalgasi({ tohum: "x" }) as V, b = KayitDalgasi({ tohum: "x" }) as V;
    expect(cocuklar(a).length).toBe(17);
    expect(JSON.stringify(cocuklar(a).map((c) => c.props.style))).toBe(JSON.stringify(cocuklar(b).map((c) => c.props.style)));
  });
});

describe("K-6b2 partner: sahne bandı ve rapor", () => {
  it("sahne bandı: yüz, ad, yer, tur; pay bilinmiyorsa halka yok", () => {
    const v = PartnerSahnesi({ kim: "brezi", ad: "Garson", mekan: "kafe", tur: 2, pay: null }) as V;
    expect(test(v, "partner-tur").length).toBe(1);
    expect(JSON.stringify(cocuklar(test(v, "partner-tur")[0]!).length === 0 ? test(v, "partner-tur")[0]!.props.children : "")).toContain("3");
    expect(hepsi(v, (x) => String(x.props.class ?? "").includes("kit-partner-ad")).length).toBe(1);
  });
  it("rapor: en iyi cümle + üç kart; düzeltme yoksa ve yerelde açıklama satırı", () => {
    const v = PartnerRaporu({ enIyi: "Ich hätte gern einen Tee.", iyi: "Kibar başladın.", duzeltmeler: [{ said: "Ich will Tee", better: "Ich hätte gern Tee.", why_tr: "Kibar istek." }], dene: { de: "Zahlen, bitte.", tr: "Bu kalıbı kullan." }, yerel: false }) as V;
    for (const t of ["en-iyi-cumle", "rapor-iyi", "rapor-denir", "rapor-dene", "duzeltme"]) expect(test(v, t).length).toBe(1);
    const bos = PartnerRaporu({ enIyi: null, iyi: "x", duzeltmeler: [], dene: { tr: "y" }, yerel: true }) as V;
    expect(test(bos, "en-iyi-cumle").length).toBe(0);
    expect(JSON.stringify(test(bos, "rapor-denir")[0]!.props.children)).toContain("çevrimiçi olunca");
  });
});
