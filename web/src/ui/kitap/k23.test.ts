/**
 * K-23 (Y-kuralları y4): öğrencinin önceki adımda yazdığı metin yazma alanının üstünde. Saf motor (kartın metni, düzeltme adımı,
 * alanın ilk değeri, kayıt anahtarı), kayıt kapısı (`meta`; boş metin yazılmaz) ve kitin kartı (kendi metni / "Örnek").
 */
import { beforeEach, describe, expect, it } from "vitest";
import type { VNode } from "preact";
import { paketAdimlari, paketDenetle, kitap } from "@dw/shared";
import { db } from "../../data/db.ts";
import { duzeltmeAdimi, oncekiYazi, yaziAnahtari, yaziBaslangic } from "../../core/kitapOyna.ts";
import { yaziKaydet, yaziOku } from "./oturum.ts";
import { OncekiYaziGorunum } from "./kit/kagit.tsx";
import { ORNEK_YAZI } from "./ornekYazi.ts";
import { ORNEK_UNITE } from "./ornekUnite.ts";

const adimlar = paketAdimlari(ORNEK_YAZI);
const yaz = (id: string) => { const g = adimlar.find((a) => a.id === id)!.govde; if (g.tur !== "yaz") throw new Error(id); return g; };
const MODEL = yaz("ek-06-A-1").model_de;
type V = VNode<Record<string, unknown>>;
const metinler = (v: unknown): string[] => {
  if (typeof v === "string") return [v];
  if (!v || typeof v !== "object") return [];
  if (Array.isArray(v)) return v.flatMap(metinler);
  const n = v as V;
  if (typeof n.type === "function") return []; // kit parçası (Simge, AlmancaMetin): kendi testleri var
  return metinler(n.props?.children);
};

beforeEach(async () => { await db.meta.clear(); });

describe("K-23: kartın metni", () => {
  it("alan yoksa kart yok (bugünkü düzen)", () => {
    const g = yaz("ek-06-A-1");
    expect(g.onceki).toBeUndefined();
    expect(oncekiYazi(g, adimlar, "Ich war im Kino.")).toBeNull();
    const eski = paketAdimlari(ORNEK_UNITE).find((a) => a.govde.tur === "yaz")!.govde as Extract<kitap.Govde, { tur: "yaz" }>;
    expect(oncekiYazi(eski, paketAdimlari(ORNEK_UNITE), null)).toBeNull();
  });
  it("alan var, öğrencinin metni var: kendi metni (Örnek değil)", () => {
    expect(oncekiYazi(yaz("ek-06-A-2"), adimlar, "  Am Samstag ich war im Kino.  ")).toEqual({ adimId: "ek-06-A-1", metin: "Am Samstag ich war im Kino.", ornek: false });
  });
  it("alan var, öğrenci yazmamış (kayıt yok ya da boş): o adımın modeli, Örnek", () => {
    for (const k of [null, undefined, "", "   "]) expect(oncekiYazi(yaz("ek-06-A-3"), adimlar, k)).toEqual({ adimId: "ek-06-A-1", metin: MODEL, ornek: true });
  });
  it("gösterilen adım pakette yoksa ya da yazma değilse kart yok", () => {
    expect(oncekiYazi({ ...yaz("ek-06-A-2"), onceki: "ek-06-A-9" }, adimlar, "x")).toBeNull();
    expect(oncekiYazi({ ...yaz("ek-06-A-2"), onceki: "kb-01-A-1a" }, paketAdimlari(ORNEK_UNITE), "x")).toBeNull();
  });
  it("sahte ünite şemadan ve önceki yazı kuralından geçer", () => {
    expect(kitap.Paket.safeParse(ORNEK_YAZI).success).toBe(true);
    expect(paketDenetle(ORNEK_YAZI).filter((b) => b.kural === 1)).toEqual([]);
  });
});

describe("K-23: düzeltme adımı ve alanın ilk değeri", () => {
  it("düzeltme isteyen yönerge tanınır; ötekiler değil", () => {
    for (const y of ["Metnini düzelt.", "Mesajını yeniden yaz.", "Metnini gözden geçir ve iyileştir."]) expect(duzeltmeAdimi(y)).toBe(true);
    for (const y of ["Hafta sonunu üç cümleyle anlat.", "Metnine bak ve arkadaşının sorularına cevap ver.", "Dinle ve yaz."]) expect(duzeltmeAdimi(y)).toBe(false);
  });
  it("düzeltmede alan öğrencinin metniyle dolu; model alana konmaz; düzeltme değilse boş", () => {
    const kendi = oncekiYazi(yaz("ek-06-A-2"), adimlar, "Ich war im Kino.");
    const ornek = oncekiYazi(yaz("ek-06-A-2"), adimlar, null);
    expect(yaziBaslangic(kendi, true)).toBe("Ich war im Kino.");
    expect(yaziBaslangic(ornek, true)).toBe("");
    expect(yaziBaslangic(kendi, false)).toBe("");
    expect(yaziBaslangic(null, true)).toBe("");
  });
});

describe("K-23: kayıt", () => {
  it("anahtar seviye, ünite ve adım başına; bölüm konumundan ayrı", () => {
    expect(yaziAnahtari("A2", 6, "ek-06-A-1")).toBe("kitap-yazi:A2:u06:ek-06-A-1");
    expect(yaziAnahtari("ornek", 12, "kb-12-B-3")).toBe("kitap-yazi:ornek:u12:kb-12-B-3");
  });
  it("yazılan metin okunur; boş metin yazılmaz (önceki kayıt silinmez); kayıt yoksa boş döner", async () => {
    const a = yaziAnahtari("ornek", 6, "ek-06-A-1");
    expect(await yaziOku(a)).toBeUndefined();
    await yaziKaydet(a, "Am Samstag war ich im Kino.");
    expect(await yaziOku(a)).toBe("Am Samstag war ich im Kino.");
    await yaziKaydet(a, "   ");
    expect(await yaziOku(a)).toBe("Am Samstag war ich im Kino.");
    await db.meta.put({ key: a, value: 42 } as never);
    expect(await yaziOku(a)).toBeUndefined();
  });
});

describe("K-23: kitin kartı", () => {
  it("kendi metni: 'Senin metnin', tikli, dinle düğmesi; model: 'Örnek', tiksiz", () => {
    const k = OncekiYaziGorunum({ metin: "Ich war im Kino.", ornek: false, onDinle: () => {} }) as V;
    expect(k.props["data-test"]).toBe("onceki-yazi");
    expect(k.props["data-ornek"]).toBe("0");
    const km = metinler(k);
    expect(km).toContain("Senin metnin"); expect(km).not.toContain("Örnek");
    const o = OncekiYaziGorunum({ metin: MODEL, ornek: true }) as V;
    expect(String(o.props.class)).toContain("ornek");
    expect(o.props["data-ornek"]).toBe("1");
    expect(metinler(o)).toContain("Örnek");
  });
  it("sığmayan metin dokunulur (açılır, aria-expanded); sığan metin düğme değildir", () => {
    const govde = (v: V) => (v.props.children as V[]).find((c) => c && (c.props as Record<string, unknown>)?.["data-test"] === "onceki-metin")!;
    const sigan = govde(OncekiYaziGorunum({ metin: MODEL, ornek: true, onAc: () => {} }) as V);
    expect(sigan.props.role).toBeUndefined();
    let acildi = false;
    const tasan = govde(OncekiYaziGorunum({ metin: MODEL, ornek: true, tasar: true, onAc: () => { acildi = true; } }) as V);
    expect(tasan.props.role).toBe("button"); expect(tasan.props["data-tasar"]).toBe("1"); expect(tasan.props["aria-expanded"]).toBe(false);
    (tasan.props.onClick as () => void)(); expect(acildi).toBe(true);
    const acik = govde(OncekiYaziGorunum({ metin: MODEL, ornek: true, tasar: true, acik: true, onAc: () => {} }) as V);
    expect(acik.props["aria-expanded"]).toBe(true); expect(acik.props["data-tasar"]).toBeUndefined();
  });
});
