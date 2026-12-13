import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { DwDB, useDb, getMeta, setMeta, exportAll } from "../data/db.ts";
import { recordError } from "../ui/ErrorBoundary.tsx";
import { rafAdres, rafYaz, rafOku, rafSina, rafDosya, rafTemizle, PAROLA_EN_AZ, rafDamgaCoz, rafDamgaOku, rafDamgaSon, RAF_DAMGA, RAF_DAMGA_META } from "./raf.ts";
import { ANAHTAR_EN_AZ } from "../../../worker/src/raf.ts";

const ANAHTAR = "sahte-anahtar-0123456789abcdef-0123456789";
let n = 0;
/** basit önbellek (Cache Storage) taklidi */
function sahteOnbellek() {
  const depolar = new Map<string, Map<string, Response>>();
  return {
    depolar,
    open: async (ad: string) => {
      if (!depolar.has(ad)) depolar.set(ad, new Map());
      const d = depolar.get(ad)!;
      return { match: async (u: string) => d.get(u)?.clone(), put: async (u: string, r: Response) => { d.set(u, r); } };
    },
    delete: async (ad: string) => depolar.delete(ad)
  };
}

describe("kapalı medya rafı, uygulama tarafı (D-112, #58 B12)", () => {
  let cagri: { url: string; yetki: string | null }[];
  let onb: ReturnType<typeof sahteOnbellek>;
  beforeEach(async () => {
    useDb(new DwDB(`raf-${n++}`));
    cagri = []; onb = sahteOnbellek();
    vi.stubGlobal("caches", onb);
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      const yetki = new Headers(init?.headers).get("Authorization");
      cagri.push({ url, yetki });
      const ok = yetki === `Bearer ${ANAHTAR}`;
      // gerçek koruma gibi: başarıda X-Raf işareti, yanlış parolada gecikmeli 404
      if (!ok) await new Promise((r) => setTimeout(r, 950));
      return new Response(ok ? "veri" : "Not found", { status: ok ? 200 : 404, headers: ok ? { "X-Raf": "1" } : {} });
    }));
    let i = 0;
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:test/${i++}`);
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    await rafTemizle();
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("adres: yalnızca https, uygulamanın kendi kökeni değil, şemasız ya da sorgulu adres reddedilir (inceleme #98 P1-1)", () => {
    expect(rafAdres("https://raf.ornek.dev/", "https://app.ornek")).toBe("https://raf.ornek.dev");
    expect(rafAdres("raf.ornek.dev", "https://app.ornek")).toBeNull();
    expect(rafAdres("http://raf.ornek.dev", "https://app.ornek")).toBeNull();
    expect(rafAdres("https://app.ornek/raf", "https://app.ornek")).toBeNull();
    expect(rafAdres("https://raf.ornek.dev/?k=1", "https://app.ornek")).toBeNull();
    expect(rafAdres("https://u:p@raf.ornek.dev", "https://app.ornek")).toBeNull();
    expect(rafAdres("javascript:alert(1)", "https://app.ornek")).toBeNull();
  });
  it("geçersiz adres kaydedilmez ve hiçbir istek gitmez", async () => {
    expect(await rafYaz({ adres: "raf.ornek.dev", anahtar: ANAHTAR })).toBe(false);
    expect(await getMeta("raf")).toBeUndefined();
    expect(await rafSina({ adres: "raf.ornek.dev", anahtar: ANAHTAR })).toBe("adres-gecersiz");
    expect(cagri).toEqual([]);
  });
  it("sına: doğru anahtar bağlandı, yanlış anahtar 'anahtar yanlış'; anahtar yalnızca rafa gider", async () => {
    await rafYaz({ adres: "https://raf.ornek.dev/", anahtar: ANAHTAR });
    expect(await rafOku()).toEqual({ adres: "https://raf.ornek.dev", anahtar: ANAHTAR });
    expect(await rafSina()).toBe("bagli");
    expect(await rafSina({ adres: "https://raf.ornek.dev", anahtar: "yanlis" })).toBe("anahtar-yanlis");
    expect(cagri.every((c) => c.url.startsWith("https://raf.ornek.dev/"))).toBe(true);
  });
  it("istemcinin parola alt sınırı rafınkiyle aynı (kısa parola girerken söylenir; PM 7020257764)", () => {
    expect(PAROLA_EN_AZ).toBe(ANAHTAR_EN_AZ);
  });
  it("sına: üç durum ayrı (PM 7019082199): parola tanımsız (503), koruma yok (işaretsiz 200 ya da hızlı 404), ulaşılamıyor", async () => {
    const yanit = (r: Response) => vi.stubGlobal("fetch", vi.fn(async () => r));
    const a = { adres: "https://raf.ornek.dev", anahtar: ANAHTAR };
    yanit(new Response(null, { status: 503, headers: { "X-Raf": "anahtar-yok" } })); expect(await rafSina(a)).toBe("anahtar-tanimsiz");
    yanit(new Response("ok", { status: 200 })); expect(await rafSina(a)).toBe("koruma-yok");
    yanit(new Response("Not found", { status: 404 })); expect(await rafSina(a)).toBe("koruma-yok");
    yanit(new Response("Not found", { status: 404, headers: { "X-Raf": "1" } })); expect(await rafSina(a)).toBe("dosya-yok");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); })); expect(await rafSina(a)).toBe("ulasilamiyor");
  });
  it("rafDosya: anahtarla çeker, önbelleğe koyar, aynı dosyada aynı yerel adresi verir; raf yoksa null", async () => {
    expect(await rafDosya("foto/a.jpg")).toBeNull();
    await rafYaz({ adres: "https://raf.ornek.dev", anahtar: ANAHTAR });
    const u = await rafDosya("foto/a.jpg");
    expect(u).toMatch(/^blob:/);
    expect(await rafDosya("/foto/a.jpg")).toBe(u);
    expect(cagri.filter((c) => c.url.endsWith("foto/a.jpg"))).toHaveLength(1);
    // kapalı önbellek IndexedDB'de (WebKit'te yeniden yüklemede de kalır; KAPI-İŞ 7123119259), Cache Storage'a yazılmaz
    expect((await getMeta<{ veri: ArrayBuffer }>("raf:depo:https://raf.ornek.dev/foto/a.jpg"))?.veri.byteLength).toBe(4);
    expect(onb.depolar.get("dw2-kapali")?.size ?? 0).toBe(0);
  });
  it("Sil: ayar, kapalı önbellek ve yerel adresler gider", async () => {
    await rafYaz({ adres: "https://raf.ornek.dev", anahtar: ANAHTAR });
    await rafDosya("foto/a.jpg");
    await onb.open("dw2-kapali");   // eski sürümün Cache Storage'ı da temizlikte gider
    await rafYaz(null);
    expect(await rafOku()).toBeNull();
    expect(await getMeta("raf:depo:https://raf.ornek.dev/foto/a.jpg")).toBeUndefined();
    expect(onb.depolar.has("dw2-kapali")).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test/0");
    expect(await rafDosya("foto/a.jpg")).toBeNull();
  });
  it("yanlış anahtarla dosya: null (çağıran açık yedeği gösterir), önbelleğe girmez", async () => {
    await rafYaz({ adres: "https://raf.ornek.dev", anahtar: "yanlis-anahtar" });
    expect(await rafDosya("foto/b.jpg")).toBeNull();
    expect(await getMeta("raf:depo:https://raf.ornek.dev/foto/b.jpg")).toBeUndefined();
  });
});

describe("rafın yayın damgası (K-69)", () => {
  beforeEach(() => { useDb(new DwDB(`raf-damga-${n++}`)); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it("damga çözülür; bozuk, boş ya da kimliksiz metin null", () => {
    expect(rafDamgaCoz("abc1234 2026-12-12T16:40:05Z\n")).toBe("abc1234 · 12.12 16:40 UTC");
    for (const x of ["", "abc1234", "zzz1234 2026-12-12T16:40Z", "abc1234 2026-12-12 16:40", "<html>", null, 5]) expect(rafDamgaCoz(x)).toBeNull();
  });
  it("raf yoksa istek gitmez ve satır çıkmaz; korumanın işareti yoksa istek gitmez; işaretle okunur, saklanır; ağ yoksa son bilinen; bozuk cevapta da son bilinen", async () => {
    let cevap: () => Promise<Response> = async () => new Response("def5678 2026-12-12T17:05:00Z", { status: 200 });
    const f = vi.fn(async (_u: unknown) => cevap()); vi.stubGlobal("fetch", f);
    expect(await rafDamgaOku()).toBeNull(); expect(f).not.toHaveBeenCalled();
    await rafYaz({ adres: "https://raf.example", anahtar: ANAHTAR });
    // eski koruma ya da sahte raf: işaret yok → damga istenmez (rafta dosya yoksa 404 konsola düşerdi)
    cevap = async () => new Response("ok", { status: 200, headers: { "X-Raf": "1" } });
    expect(await rafSina()).toBe("bagli");
    expect(await rafDamgaOku()).toBeNull();
    expect(f.mock.calls.map((c) => String(c[0])).filter((u) => u.endsWith(RAF_DAMGA))).toEqual([]);
    // yeni koruma: doğrulanmış cevap işaretli → damga istenir; işaret kalıcı (yeniden açılışta da bilinir)
    cevap = async () => new Response("ok", { status: 200, headers: { "X-Raf": "1", "X-Raf-Damga": "1" } });
    expect(await rafSina()).toBe("bagli");
    await vi.waitFor(async () => expect(await getMeta("raf:damga-var")).toBe(true));
    cevap = async () => new Response("def5678 2026-12-12T17:05:00Z", { status: 200 });
    f.mockClear();
    expect(await rafDamgaOku()).toBe("def5678 · 12.12 17:05 UTC");
    expect(String((f.mock.calls[0] as unknown[])[0])).toBe(`https://raf.example/${RAF_DAMGA}`);
    expect(await getMeta(RAF_DAMGA_META)).toBe("def5678 · 12.12 17:05 UTC");
    cevap = async () => { throw new TypeError("Load failed"); };
    expect(await rafDamgaOku()).toBe("def5678 · 12.12 17:05 UTC");
    cevap = async () => new Response("<html>bozuk</html>", { status: 200 });
    expect(await rafDamgaOku()).toBe("def5678 · 12.12 17:05 UTC");
    expect(await rafDamgaSon()).toBe("def5678 · 12.12 17:05 UTC");
    // raf silinince (ya da değişince) eski rafın damgası kalmaz
    await rafYaz(null);
    expect(await rafDamgaSon()).toBeNull(); expect(await rafDamgaOku()).toBeNull();
    expect(await getMeta("raf:damga-var")).toBeUndefined();
  });
  it("yedek dosyası ve hata kaydı damgayı taşır (adres ve anahtar değil)", async () => {
    await rafYaz({ adres: "https://raf.example", anahtar: ANAHTAR });
    await setMeta(RAF_DAMGA_META, "def5678 · 12.12 17:05 UTC");
    const y = await exportAll();
    expect(y.raf).toBe("def5678 · 12.12 17:05 UTC");
    expect(JSON.stringify(y)).not.toContain("raf.example"); expect(JSON.stringify(y)).not.toContain(ANAHTAR);
    recordError("sınama", new Error("x"));
    await vi.waitFor(async () => expect((await getMeta<{ raf?: string }>("lastError"))?.raf).toBe("def5678 · 12.12 17:05 UTC"));
  });
});
