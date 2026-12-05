import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { kitap } from "@dw/shared";
import { DwDB, db, getMeta, useDb } from "../data/db.ts";
import { KITAP_ORNEK } from "../../../packages/shared/src/kitapOrnek.ts";
import { rafDosya, rafIndir, rafJson, rafSil, rafTemizle, rafYaz, rafYer } from "./raf.ts";
import { ilerlemeAnahtari, kitapAdimKaydet, kitapIlerleme, kitapPaketi, paketYolu, uniteDosyalari, uniteDurumu, uniteIndir } from "./kitap.ts";

const ANAHTAR = "sahte-anahtar-0123456789abcdef-0123456789";
const ADRES = "https://raf.ornek.dev";
let n = 0;

/** sahte raf: yol → içerik; isteğe bağlı kesinti ve aralık desteği; çağrılar kaydedilir */
type Sunucu = { dosya: Map<string, Uint8Array | string>; cagri: { yol: string; range: string | null }[]; kes?: (yol: string, deneme: number) => number | null };
function sunucuKur(s: Sunucu) {
  const sayac = new Map<string, number>();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const h = new Headers(init?.headers);
    if (h.get("Authorization") !== `Bearer ${ANAHTAR}`) return new Response("Not found", { status: 404 });
    const yol = url.slice(ADRES.length + 1), range = h.get("Range");
    s.cagri.push({ yol, range });
    const d = s.dosya.get(yol);
    if (d === undefined) return new Response("Not found", { status: 404, headers: { "X-Raf": "1" } });
    if (typeof d === "string") return new Response(d, { status: 200, headers: { "content-type": "application/json", "X-Raf": "1" } });
    const bas = range ? Number(/bytes=(\d+)-/.exec(range)![1]) : 0;
    const govde = d.subarray(bas);
    const deneme = (sayac.get(yol) ?? 0) + 1; sayac.set(yol, deneme);
    const kesim = s.kes?.(yol, deneme) ?? null; // bu kadar bayttan sonra bağlantı kopar
    const PARCA = 1 << 20;
    let i = 0;
    const akis = new ReadableStream<Uint8Array>({
      pull(c) {
        if (kesim !== null && i >= kesim) { c.error(new TypeError("network connection was lost")); return; }
        if (i >= govde.byteLength) { c.close(); return; }
        const son = Math.min(govde.byteLength, i + PARCA, kesim ?? Infinity);
        c.enqueue(govde.slice(i, son)); i = son;
      }
    });
    const bas_ = { "content-type": "audio/mpeg", "content-length": String(govde.byteLength), "X-Raf": "1" };
    return range ? new Response(akis, { status: 206, headers: { ...bas_, "content-range": `bytes ${bas}-${d.byteLength - 1}/${d.byteLength}` } })
      : new Response(akis, { status: 200, headers: bas_ });
  }));
}
const sahteVeri = (bayt: number) => { const v = new Uint8Array(bayt); for (let i = 0; i < bayt; i += 4096) v[i] = (i / 4096) % 251; return v; };
/** büyük dizide hızlı eşitlik: boy + her 4096. bayt + son bayt (toEqual 20 MB'ta çok yavaş) */
const ayni = (a: Uint8Array, b: Uint8Array) => a.byteLength === b.byteLength && a[a.byteLength - 1] === b[b.byteLength - 1] && Array.from({ length: Math.ceil(a.byteLength / 4096) }, (_, k) => k * 4096).every((i) => a[i] === b[i]);
const depoAnahtar = (yol: string) => `raf:depo:${ADRES}/${yol}`;

beforeEach(async () => {
  useDb(new DwDB(`kitap-${n++}`));
  let i = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:test/${i++}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  await rafTemizle();
  await rafYaz({ adres: ADRES, anahtar: ANAHTAR });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("rafJson (K-3 kabul 4)", () => {
  it("bozuk JSON null döner ve hiçbir şey saklanmaz", async () => {
    const s: Sunucu = { dosya: new Map([["a2/u01/paket.json", "{ bozuk"]]), cagri: [] };
    sunucuKur(s);
    expect(await rafJson("a2/u01/paket.json", kitap.Paket)).toBeNull();
    expect(await getMeta(depoAnahtar("a2/u01/paket.json"))).toBeUndefined();
    expect(await db.meta.where("key").startsWith("raf:depo:").count()).toBe(0);
  });
  it("şemaya uymayan paket null döner ve hiçbir şey saklanmaz; geçerli paket saklanır ve çevrimdışı da gelir", async () => {
    const bozuk = { ...KITAP_ORNEK, surum: 2 };
    const s: Sunucu = { dosya: new Map([["a2/u01/paket.json", JSON.stringify(bozuk)], ["a2/u02/paket.json", JSON.stringify({ ...KITAP_ORNEK, unite: 2 })]]), cagri: [] };
    sunucuKur(s);
    expect(await rafJson("a2/u01/paket.json", kitap.Paket)).toBeNull();
    expect(await getMeta(depoAnahtar("a2/u01/paket.json"))).toBeUndefined();
    expect((await rafJson("a2/u02/paket.json", kitap.Paket))?.unite).toBe(2);
    expect(await getMeta(depoAnahtar("a2/u02/paket.json"))).toBeDefined();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    expect((await rafJson("a2/u02/paket.json", kitap.Paket))?.unite).toBe(2);
    expect(await rafJson("a2/u01/paket.json", kitap.Paket)).toBeNull();
  });
});

describe("rafIndir (K-3 kabul 5)", () => {
  it("20 MB dosya iner; ilerleme 0'dan 1'e artarak gider; dosya rafDosya'dan isteksiz gelir", async () => {
    const MB20 = 20 * 1024 * 1024, veri = sahteVeri(MB20);
    const s: Sunucu = { dosya: new Map([["a2/ses/kb-1-02.mp3", veri]]), cagri: [] };
    sunucuKur(s);
    const oran: number[] = [];
    const r = await rafIndir(["a2/ses/kb-1-02.mp3"], (x) => oran.push(x));
    expect(r).toEqual({ tamam: ["a2/ses/kb-1-02.mp3"], hata: [] });
    expect(oran[0]).toBe(0); expect(oran.at(-1)).toBe(1);
    expect(oran.length).toBeGreaterThan(10);
    expect(oran.every((x, i) => i === 0 || x >= oran[i - 1]!)).toBe(true);
    const d = await getMeta<{ veri: ArrayBuffer; tur: string }>(depoAnahtar("a2/ses/kb-1-02.mp3"));
    expect(d!.veri.byteLength).toBe(MB20); expect(ayni(new Uint8Array(d!.veri), veri)).toBe(true); expect(d!.tur).toBe("audio/mpeg");
    const once = s.cagri.length;
    expect(await rafDosya("a2/ses/kb-1-02.mp3")).toMatch(/^blob:/);
    expect(s.cagri.length).toBe(once);
    expect((await rafYer())["a2/ses"]).toBe(MB20);
  });
  it("kesilen indirme Range ile kaldığı yerden yeniden denenir; baytlar eksiksiz", async () => {
    const BOY = 5 * 1024 * 1024, veri = sahteVeri(BOY);
    const s: Sunucu = { dosya: new Map([["a2/video/v01.mp4", veri]]), cagri: [], kes: (_y, deneme) => (deneme === 1 ? 2 * 1024 * 1024 : null) };
    sunucuKur(s);
    const oran: number[] = [];
    const r = await rafIndir(["a2/video/v01.mp4"], (x) => oran.push(x));
    expect(r.tamam).toEqual(["a2/video/v01.mp4"]);
    expect(s.cagri.map((c) => c.range)).toEqual([null, `bytes=${2 * 1024 * 1024}-`]);
    const d = await getMeta<{ veri: ArrayBuffer }>(depoAnahtar("a2/video/v01.mp4"));
    expect(ayni(new Uint8Array(d!.veri), veri)).toBe(true);
    expect(oran.at(-1)).toBe(1);
  });
  it("hep kesilen dosya 3 denemeden sonra hata listesine düşer, saklanmaz; rafta olmayan dosya yeniden denenmez", async () => {
    const s: Sunucu = { dosya: new Map([["a2/ses/x.mp3", sahteVeri(3 * 1024 * 1024)]]), cagri: [], kes: () => 1024 };
    sunucuKur(s);
    const r = await rafIndir(["a2/ses/x.mp3", "a2/ses/yok.mp3"]);
    expect(r).toEqual({ tamam: [], hata: ["a2/ses/x.mp3", "a2/ses/yok.mp3"] });
    expect(s.cagri.filter((c) => c.yol === "a2/ses/x.mp3")).toHaveLength(3);
    expect(s.cagri.filter((c) => c.yol === "a2/ses/yok.mp3")).toHaveLength(1);
    expect(await getMeta(depoAnahtar("a2/ses/x.mp3"))).toBeUndefined();
  });
});

describe("rafSil ve rafYer", () => {
  it("önek başına bayt; rafSil yalnız öneki siler", async () => {
    sunucuKur({ dosya: new Map([["a2/ses/a.mp3", sahteVeri(1000)], ["a2/ses/b.mp3", sahteVeri(500)], ["a2/sayfa/kb/008.webp", sahteVeri(300)]]), cagri: [] });
    await rafIndir(["a2/ses/a.mp3", "a2/ses/b.mp3", "a2/sayfa/kb/008.webp"]);
    expect(await rafYer()).toEqual({ "a2/ses": 1500, "a2/sayfa": 300 });
    expect(await rafYer(["a2/ses/a", "a2/video"])).toEqual({ "a2/ses/a": 1000, "a2/video": 0 });
    await rafSil("a2/ses/");
    expect(await rafYer()).toEqual({ "a2/sayfa": 300 });
    await rafSil("");
    expect(await rafYer()).toEqual({ "a2/sayfa": 300 });
  });
});

describe("kitap servisi (K-3)", () => {
  it("paket yolu ve ilerleme anahtarı", () => {
    expect(paketYolu("A2", 1)).toBe("a2/u01/paket.json"); expect(ilerlemeAnahtari("A2", 12)).toBe("kitap:A2:u12");
  });
  it("kitapPaketi: geçerli paket gelir; ünite numarası tutmayan paket null", async () => {
    sunucuKur({ dosya: new Map([["a2/u01/paket.json", JSON.stringify(KITAP_ORNEK)], ["a2/u03/paket.json", JSON.stringify(KITAP_ORNEK)]]), cagri: [] });
    expect((await kitapPaketi("A2", 1))?.baslik_de).toBe(KITAP_ORNEK.baslik_de);
    expect(await kitapPaketi("A2", 3)).toBeNull();
    expect(await kitapPaketi("A2", 4)).toBeNull();
  });
  it("ünite dosyaları: sayfa görüntüleri ve medya, tekrarsız", () => {
    const d = uniteDosyalari(KITAP_ORNEK);
    expect(d).toEqual(["a2/sayfa/kb/008.webp", "a2/sayfa/kb/009.webp", "a2/sayfa/ub/004.webp", "a2/ses/kb-1-02.mp3", "a2/ses/kb-1-03.mp3",
      "a2/sayfa/kb/010.webp", "a2/sayfa/ub/005.webp", "a2/sayfa/ub/006.webp", "a2/video/v01.mp4", "a2/video/v01.vtt"]);
  });
  it("ünite durumu: yok → indirilmemiş → kısmi → hazır", async () => {
    const dosyalar = uniteDosyalari(KITAP_ORNEK);
    sunucuKur({ dosya: new Map(dosyalar.map((y) => [y, sahteVeri(64)])), cagri: [] });
    expect(await uniteDurumu(null)).toBe("yok");
    expect(await uniteDurumu(KITAP_ORNEK)).toBe("indirilmemis");
    await rafIndir(dosyalar.slice(0, 3));
    expect(await uniteDurumu(KITAP_ORNEK)).toBe("kismi");
    const oran: number[] = [];
    const r = await uniteIndir(KITAP_ORNEK, (x) => oran.push(x));
    expect(r.hata).toEqual([]); expect(oran[0]).toBe(0); expect(oran.at(-1)).toBe(1);
    expect(await uniteDurumu(KITAP_ORNEK)).toBe("hazir");
  });
  it("ilerleme kaydı meta'da kitap:A2:u01 altında; yeniden okununca aynı", async () => {
    expect(await kitapIlerleme("A2", 1)).toEqual({ surum: 1, adimlar: {} });
    await kitapAdimKaydet("A2", 1, "kb-01-A-1a", { tamam: true }, 1000);
    const il = await kitapAdimKaydet("A2", 1, "kb-01-A-2", { tamam: true, oran: 1 }, 2000);
    expect(await getMeta("kitap:A2:u01")).toEqual(il);
    expect(Object.keys((await kitapIlerleme("A2", 1)).adimlar)).toEqual(["kb-01-A-1a", "kb-01-A-2"]);
    expect((await kitapIlerleme("A2", 2)).adimlar).toEqual({});
  });
});
