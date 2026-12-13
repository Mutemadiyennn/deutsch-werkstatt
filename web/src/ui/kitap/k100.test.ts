/**
 * K-100: ilk yanlışta doğru cevap gösterilmez. Çekmecede doğrusu, ayrıntı, not ve "Neden?" yerine tek satır ve "Cevabı göster";
 * dokununca aynı çekmecede hepsi açılır. İkinci yanlışta (madde yeniden denendi) cevap baştan açıktır.
 * Bileşen kanca kullandığı için `useState` burada basit bir hücre dizisiyle taklit edilir; çizim, bileşeni işlev olarak çağırmaktır.
 */
import { describe, expect, it, vi } from "vitest";
import type { VNode } from "preact";

let hucreler: unknown[] = [];
let sira = 0;
vi.mock("preact/hooks", async (asil) => ({
  ...(await asil<typeof import("preact/hooks")>()),
  useState: <T,>(ilk: T | (() => T)) => {
    const i = sira++;
    if (!(i in hucreler)) hucreler[i] = typeof ilk === "function" ? (ilk as () => T)() : ilk;
    return [hucreler[i] as T, (x: T | ((o: T) => T)) => { hucreler[i] = typeof x === "function" ? (x as (o: T) => T)(hucreler[i] as T) : x; }];
  },
}));
const { SonucPaneli, cevapGizlenir } = await import("./AdimKabugu.tsx");
type Hukum = import("../../core/kitapOyna.ts").Hukum;

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: unknown): V[] => {
  if (!v || typeof v !== "object") return [];
  const c = (v as V).props?.children;
  return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object");
};
const hepsi = (v: V, f: (x: V) => boolean, acc: V[] = []): V[] => {
  if (f(v)) acc.push(v);
  for (const c of cocuklar(v)) hepsi(c, f, acc);
  // `yardim` ayrı bir özellikte (çekmecenin düğme satırı)
  const y = v.props?.yardim as V | undefined;
  if (y && typeof y === "object") hepsi(y, f, acc);
  return acc;
};
// düğmeler çizilmemiş bileşen olarak durur: kancası `test` özelliğindedir
const test = (v: V, ad: string) => hepsi(v, (x) => x.props?.["data-test"] === ad || x.props?.test === ad);

const yanlis: Hukum = {
  dogru: false, dogrusu: "für", not: "„ü“ eksik: für",
  ayrinti: { tur: "bosluk", once: "Das ist", senin: "fur", dogrular: ["für"], fazla: false, sonra: "dich." },
};
const ciz = (h: Hukum, gizli: boolean) => {
  sira = 0;
  return SonucPaneli({ h, puan: 0, ustUste: 0, onDevam: () => {}, onNeden: async () => ({ durum: "tamam", note_tr: "x" }) as never, onYeniden: () => {}, cevapGizli: gizli }) as V;
};

describe("K-100: ilk yanlışta cevap gizli", () => {
  it("gizli → \"Cevabı göster\" → açık: doğrusu, ayrıntı, not ve \"Neden?\" ancak dokununca", () => {
    hucreler = [];
    const g = ciz(yanlis, true);
    expect(g.props.dogrusu).toBeUndefined();
    expect(g.props.onNeden).toBeUndefined();
    expect(test(g, "cevap-gizli")).toHaveLength(1);
    expect(test(g, "cevabi-goster")).toHaveLength(1);
    expect(test(g, "bir-daha-dene")).toHaveLength(1);
    expect(test(g, "not")).toHaveLength(0);
    expect(hepsi(g, (x) => (x.type as { name?: string })?.name === "SonucAyrinti")).toHaveLength(0);
    expect(g.props.tur).toBe("yanlis");
    // dokununca aynı çekmecede (aynı bileşen, aynı durum) her şey açılır
    (test(g, "cevabi-goster")[0]!.props.onClick as () => void)();
    const a = ciz(yanlis, true);
    expect(a.props.dogrusu).toBeUndefined(); // ayrıntılı hükümde doğrusu ayrıntının içindedir (bugünkü gibi)
    expect(hepsi(a, (x) => (x.type as { name?: string })?.name === "SonucAyrinti")).toHaveLength(1);
    expect(test(a, "not")).toHaveLength(1);
    expect(typeof a.props.onNeden).toBe("function");
    expect(test(a, "cevabi-goster")).toHaveLength(0);
    expect(test(a, "cevap-gizli")).toHaveLength(0);
    expect(test(a, "bir-daha-dene")).toHaveLength(1);
  });
  it("ayrıntısız yanlışta doğrusu satırı da gizli, gösterince gelir", () => {
    hucreler = [];
    const h: Hukum = { dogru: false, dogrusu: "Guten Morgen" };
    expect(ciz(h, true).props.dogrusu).toBeUndefined();
    (test(ciz(h, true), "cevabi-goster")[0]!.props.onClick as () => void)();
    expect(ciz(h, true).props.dogrusu).toBe("Guten Morgen");
  });
  it("ikinci yanlışta (yeniden denendi) cevap baştan açık; sesli tekrar ve konuşmada gizlenmez", () => {
    expect(cevapGizlenir("bosluk", false)).toBe(true);
    expect(cevapGizlenir("sec", false)).toBe(true);
    expect(cevapGizlenir("bosluk", true)).toBe(false);
    for (const t of ["tekrarla", "konus", "partner"]) expect(cevapGizlenir(t, false)).toBe(false);
    hucreler = [];
    const ikinci = ciz({ dogru: false, dogrusu: "Guten Morgen" }, cevapGizlenir("bosluk", true));
    expect(ikinci.props.dogrusu).toBe("Guten Morgen");
    expect(test(ikinci, "cevabi-goster")).toHaveLength(0);
    expect(typeof ikinci.props.onNeden).toBe("function");
  });
  it("doğruda gizleme yok (özellik verilse de)", () => {
    hucreler = [];
    const d = ciz({ dogru: true, cumle: "Guten Morgen" }, true);
    expect(d.props.tur).toBe("dogru");
    expect(test(d, "cevabi-goster")).toHaveLength(0);
    expect(test(d, "cevap-gizli")).toHaveLength(0);
  });
});
