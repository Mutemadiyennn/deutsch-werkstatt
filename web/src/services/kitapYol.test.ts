/**
 * K-5 servis: dizin (hazır, yakında, çevrimdışı son kopya), ünite indirme (yarıda kesme ve sürdürme, kota, indirilmeden
 * çevrimiçi oynama), ilerleme yedeği (dışa aktar → temizle → geri yükle; bozuk dosyada veri değişmez). Sahte raf ve sahte
 * ünite bu depo için yazıldı; hiçbir kitaptan değildir.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KITAP_DIZIN_YOLU, type KitapDizin } from "@dw/shared";
import { DwDB, db, getMeta, setMeta, useDb } from "../data/db.ts";
import { KITAP_ORNEK } from "../../../packages/shared/src/kitapOrnek.ts";
import { rafDosya, rafTemizle, rafYaz } from "./raf.ts";
import { kitapAdimKaydet, kitapIlerleme, kitapPaketi, uniteDosyalari } from "./kitap.ts";
import {
  dizinBellekSil, indirmeDurumlari, indirmeHali, indirmeSifirla, kitapDizini, uniteDosyaDurumu, uniteYuzdeleri, uniteyiIndir, yedekDisaAktar, yedekGeriYukle
} from "./kitapYol.ts";
import { hatKartlari, yedekOku } from "../core/kitapYol.ts";
import { gunAdimlari, kaldigiAdim, uniteYuzde } from "../core/kitap.ts";

const ANAHTAR = "sahte-anahtar-0123456789abcdef-0123456789";
const ADRES = "https://raf.ornek.dev";
let n = 0;
const A1 = { ...structuredClone(KITAP_ORNEK), seviye: "A1" as const, unite: 1 };
const DIZIN: KitapDizin = { surum: 1, uniteler: [
  { seviye: "A1", unite: 1, baslik_de: "Probe eins", paket: true, adim: 10, dakika: 20, dosya: uniteDosyalari(A1).length, mb: 0.1 },
  { seviye: "A1", unite: 2, baslik_de: "Probe zwei", paket: false },
  { seviye: "A2", unite: 1, baslik_de: "Probe A2", paket: true, adim: 10, dakika: 20, dosya: 3, mb: 0.1 }
] };
type Sunucu = { json: Map<string, unknown>; cagri: string[]; kopuk?: (yol: string) => boolean; cevrimdisi?: boolean };
function sunucuKur(s: Sunucu) {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (s.cevrimdisi) throw new TypeError("offline");
    const h = new Headers(init?.headers);
    if (h.get("Authorization") !== `Bearer ${ANAHTAR}`) return new Response("Not found", { status: 404 });
    const yol = url.slice(ADRES.length + 1);
    s.cagri.push(yol);
    if (s.kopuk?.(yol)) throw new TypeError("network connection was lost");
    if (s.json.has(yol)) return new Response(JSON.stringify(s.json.get(yol)), { status: 200, headers: { "content-type": "application/json", "X-Raf": "1" } });
    if (/\.(mp3|webp|mp4|vtt)$/.test(yol)) return new Response(new Uint8Array(2048), { status: 200, headers: { "content-type": "application/octet-stream", "content-length": "2048", "X-Raf": "1" } });
    return new Response("Not found", { status: 404, headers: { "X-Raf": "1" } });
  }));
}
const sunucu = (ek: Partial<Sunucu> = {}): Sunucu => ({ json: new Map<string, unknown>([[KITAP_DIZIN_YOLU, DIZIN], ["a1/u01/paket.json", A1]]), cagri: [], ...ek });

beforeEach(async () => {
  useDb(new DwDB(`kitapyol-${n++}`));
  let i = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:test/${i++}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  dizinBellekSil(); indirmeSifirla();
  await rafTemizle();
  await rafYaz({ adres: ADRES, anahtar: ANAHTAR });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("K-5 md. 2: dizin", () => {
  it("hazır ve yakında: dizindeki paketli ünite kart olur, olmayan yakında; tek istek", async () => {
    const s = sunucu(); sunucuKur(s);
    const r = await kitapDizini();
    expect(r.kaynak).toBe("ag");
    const k = hatKartlari(r.dizin, "A1", await uniteYuzdeleri(r.dizin), await indirmeDurumlari(r.dizin));
    expect(k.map((x) => x.durum).slice(0, 3)).toEqual(["indir", "yakinda", "yakinda"]);
    await kitapDizini();
    expect(s.cagri.filter((y) => y === KITAP_DIZIN_YOLU)).toHaveLength(1);
    expect(s.cagri.some((y) => y.endsWith("paket.json"))).toBe(false);
  });
  it("çevrimdışı: son kopya döner; hiç kopya yoksa dizin null", async () => {
    const s = sunucu(); sunucuKur(s);
    await kitapDizini();
    dizinBellekSil(); s.cevrimdisi = true;
    const r = await kitapDizini();
    expect(r.dizin?.uniteler.length).toBe(3);
    useDb(new DwDB(`kitapyol-bos-${n++}`)); dizinBellekSil();
    await rafYaz({ adres: ADRES, anahtar: ANAHTAR });
    expect((await kitapDizini()).dizin).toBeNull();
  });
  it("bozuk dizin kabul edilmez", async () => {
    sunucuKur(sunucu({ json: new Map([[KITAP_DIZIN_YOLU, { surum: 2 }]]) }));
    expect((await kitapDizini()).dizin).toBeNull();
  });
});

describe("K-5 md. 5: indirme", () => {
  it("yarıda kesilir, kaldığı dosyadan sürer: ikinci turda inen dosya yeniden istenmez", async () => {
    const dosyalar = uniteDosyalari(A1);
    const kopan = dosyalar[2]!;
    let kes = true;
    const s = sunucu({ kopuk: (y) => kes && y === kopan }); sunucuKur(s);
    const h1 = await uniteyiIndir("A1", 1);
    expect(h1).toEqual({ durum: "kesildi", eksik: 1, toplam: dosyalar.length });
    expect(indirmeHali("A1", 1)?.durum).toBe("kesildi");
    expect((await indirmeDurumlari((await kitapDizini()).dizin)).get("A1:1")).toBe("kismi");
    kes = false; s.cagri.length = 0;
    const h2 = await uniteyiIndir("A1", 1);
    expect(h2).toEqual({ durum: "hazir" });
    expect(s.cagri.filter((y) => !y.endsWith(".json"))).toEqual([kopan]);
    expect(await uniteDosyaDurumu(A1)).toBe("hazir");
    expect((await indirmeDurumlari((await kitapDizini()).dizin)).get("A1:1")).toBe("hazir");
  });
  it("kota dolarsa: durum kota, ilerleme ve inen dosyalar kaybolmaz", async () => {
    sunucuKur(sunucu());
    await kitapAdimKaydet("A1", 1, "kb-01-A-1a", { tamam: true });
    const put = db.meta.put.bind(db.meta);
    let yazilan = 0;
    vi.spyOn(db.meta, "put").mockImplementation(((o: { key: string; value: unknown }) => {
      if (o.key.startsWith("raf:depo:") && !o.key.endsWith(".json") && ++yazilan > 2) return Promise.reject(new DOMException("dolu", "QuotaExceededError"));
      return put(o);
    }) as typeof db.meta.put);
    const h = await uniteyiIndir("A1", 1);
    expect(h.durum).toBe("kota");
    expect(h.durum === "kota" && h.eksik).toBe(uniteDosyalari(A1).length - 2);
    vi.restoreAllMocks();
    expect((await kitapIlerleme("A1", 1)).adimlar["kb-01-A-1a"]?.tamam).toBe(true);
    expect(await uniteDosyaDurumu(A1)).toBe("kismi");
  });
  it("indirilmeden çevrimiçi oynar: paket ve tek dosya istekle gelir; durum indirilmemiş kalır", async () => {
    const s = sunucu(); sunucuKur(s);
    const p = await kitapPaketi("A1", 1);
    expect(p?.baslik_de).toBe(KITAP_ORNEK.baslik_de);
    expect(await rafDosya("a2/ses/kb-1-02.mp3")).toMatch(/^blob:/);
    const kalan = uniteDosyalari(A1).filter((y) => y !== "a2/ses/kb-1-02.mp3");
    expect(kalan.length).toBeGreaterThan(0);
    expect(await uniteDosyaDurumu(p!)).toBe("kismi");
  });
  it("raf bağlı değilse indirme raf-yok döner", async () => {
    await rafYaz(null);
    expect(await uniteyiIndir("A2", 1)).toEqual({ durum: "raf-yok" });
  });
});

describe("K-5 md. 7: yedek", () => {
  it("dışa aktar → temizle → geri yükle: aynı yüzde ve aynı kaldığı adım", async () => {
    const ids = gunAdimlari(A1, 1).map((a) => a.id);
    for (const id of ids) await kitapAdimKaydet("A1", 1, id, { tamam: true, oran: 1 });
    await setMeta("kitap-oyna:A1:u01:gun2", { surum: 1, ekran: 1, sonuc: {}, puan: 10, basamak: 1, cumleler: [], bitti: false });
    await setMeta("xp", { toplam: 40, gunler: {} });
    await setMeta("raf:depo:https://raf.ornek.dev/x.mp3", { veri: new ArrayBuffer(4) });
    const once = await kitapIlerleme("A1", 1);
    const { metin, yedek } = await yedekDisaAktar(new Date("2026-12-06T10:00:00Z"));
    expect(metin).not.toContain(ANAHTAR);
    expect(Object.keys(yedek.anahtarlar).sort()).toEqual(["kitap-oyna:A1:u01:gun2", "kitap:A1:u01", "xp"]);
    // temizle (yeni cihaz)
    useDb(new DwDB(`kitapyol-yeni-${n++}`));
    expect(uniteYuzde(A1, await kitapIlerleme("A1", 1))).toBe(0);
    const r = yedekOku(metin);
    expect("yedek" in r).toBe(true);
    await yedekGeriYukle((r as { yedek: typeof yedek }).yedek);
    const sonra = await kitapIlerleme("A1", 1);
    expect(uniteYuzde(A1, sonra)).toBe(uniteYuzde(A1, once));
    expect(kaldigiAdim(A1, sonra)?.adim.id).toBe(kaldigiAdim(A1, once)?.adim.id);
    expect(await getMeta("xp")).toEqual({ toplam: 40, gunler: {} });
  });
  it("bozuk dosyada veri değişmez; geri yükleme eski ilerleme anahtarlarını siler, öbürlerine dokunmaz", async () => {
    await kitapAdimKaydet("A1", 1, "kb-01-A-1a", { tamam: true });
    await setMeta("ayar:tema", "koyu");
    const once = await db.meta.toArray();
    for (const bozuk of ["{", JSON.stringify({ tur: "dw-ilerleme", surum: 1, tarih: "2026-12-06", anahtarlar: { raf: { anahtar: "x" } } }), JSON.stringify({ tur: "dw-ilerleme", surum: 1, tarih: "2026-12-06", anahtarlar: { "kitap:A1:u01": null } })]) {
      expect("hata" in yedekOku(bozuk)).toBe(true);
    }
    expect(await db.meta.toArray()).toEqual(once);
    await yedekGeriYukle({ tur: "dw-ilerleme", surum: 1, tarih: "2026-12-06T00:00:00Z", anahtarlar: { "kitap:A2:u01": { surum: 1, adimlar: {} } } });
    expect(await getMeta("kitap:A1:u01")).toBeUndefined();
    expect(await getMeta("kitap:A2:u01")).toEqual({ surum: 1, adimlar: {} });
    expect(await getMeta("ayar:tema")).toBe("koyu");
    expect((await import("../data/db.ts")).getMeta("raf")).toBeDefined();
  });
});

describe("K-5: art arda adım kaydı", () => {
  it("aynı anda biten adımların hiçbiri kaybolmaz (kayıt sırası)", async () => {
    const ids = gunAdimlari(A1, 1).concat(gunAdimlari(A1, 2)).map((a) => a.id);
    await Promise.all(ids.map((id) => kitapAdimKaydet("A1", 1, id, { tamam: true })));
    const il = await kitapIlerleme("A1", 1);
    expect(ids.filter((id) => il.adimlar[id]?.tamam)).toEqual(ids);
  });
});

describe("K-5: dizin belleği", () => {
  it("raf sonradan bağlanınca dizin yeniden sorulur (raf yokken alınan boş sonuç bellekte kalmaz)", async () => {
    await rafYaz(null);
    expect((await kitapDizini()).raf).toBe(false);
    sunucuKur(sunucu());
    await rafYaz({ adres: ADRES, anahtar: ANAHTAR });
    const r = await kitapDizini();
    expect([r.raf, r.kaynak, r.dizin?.uniteler.length]).toEqual([true, "ag", 3]);
  });
});
