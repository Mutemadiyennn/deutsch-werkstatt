import { describe, it, expect } from "vitest";
import { rafYanit, RAF_KOKENLER, YANLIS_GECIKME_MS } from "../src/raf.ts";

const ANAHTAR = "dogru-anahtar-0123456789abcdef-0123456789";
const env = { MEDYA_ANAHTARI: ANAHTAR };
const dosya = () => Promise.resolve(new Response("JPEG", { status: 200, headers: { "Content-Type": "image/jpeg", "Set-Cookie": "x=1" } }));
const istek = (o: { yontem?: string; anahtar?: string; koken?: string } = {}) => new Request("https://raf.example/foto/abc.jpg", {
  method: o.yontem ?? "GET", headers: { ...(o.anahtar ? { Authorization: `Bearer ${o.anahtar}` } : {}), ...(o.koken ? { Origin: o.koken } : {}) } });

describe("kapalı medya rafı Function'ı (D-112, #58 B12)", () => {
  it("doğru anahtar: dosya, özel önbellek, izinli kökene CORS, çerez yok", async () => {
    const r = await rafYanit(istek({ anahtar: ANAHTAR, koken: RAF_KOKENLER[0] }), env, dosya, async () => {});
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("JPEG");
    expect(r.headers.get("Cache-Control")).toMatch(/^private/);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe(RAF_KOKENLER[0]);
    expect(r.headers.get("Set-Cookie")).toBeNull();
  });
  it("anahtar yok ya da yanlış: 404 ve sabit gecikme (parola taraması); dosyaya hiç bakılmaz", async () => {
    for (const a of [undefined, "yanlis-anahtar-0123456789abcdef", ANAHTAR + "x"]) {
      const bekledi: number[] = []; let okundu = false;
      const r = await rafYanit(istek({ anahtar: a }), env, () => { okundu = true; return dosya(); }, async (ms) => { bekledi.push(ms); });
      expect(r.status).toBe(404); expect(bekledi).toEqual([YANLIS_GECIKME_MS]); expect(okundu).toBe(false);
    }
  });
  it("panele yapıştırılan anahtardaki boşluk/satır sonu kırpılır", async () => {
    expect((await rafYanit(istek({ anahtar: ANAHTAR }), { MEDYA_ANAHTARI: ` ${ANAHTAR}\n` }, dosya, async () => {})).status).toBe(200);
  });
  it("doğru parola, dosya yok: 404 + X-Raf: 1 (parola hatasından ayrılır)", async () => {
    const r = await rafYanit(istek({ anahtar: ANAHTAR }), env, async () => new Response("x", { status: 404 }), async () => {});
    expect(r.status).toBe(404); expect(r.headers.get("X-Raf")).toBe("1");
  });
  it("rafta anahtar tanımsız ya da kısaysa hiçbir dosya verilmez: 503 + X-Raf: anahtar-yok (Rafı sına ayırt etsin; PM 7019082199)", async () => {
    for (const e of [{}, { MEDYA_ANAHTARI: "kisa" }, { MEDYA_ANAHTARI: "a".repeat(31) }]) {
      const r = await rafYanit(istek({ anahtar: "kisa" }), e, dosya, async () => {});
      expect(r.status).toBe(503); expect(r.headers.get("X-Raf")).toBe("anahtar-yok"); expect(await r.text()).toBe("");
    }
  });
  it("ön uçuş: izinli kökene CORS, başka kökene başlık yok; yalnızca GET/HEAD", async () => {
    const ok = await rafYanit(istek({ yontem: "OPTIONS", koken: RAF_KOKENLER[0] }), env, dosya);
    expect(ok.status).toBe(204); expect(ok.headers.get("Access-Control-Allow-Headers")).toBe("Authorization, Range");
    expect(ok.headers.get("Vary")).toBe("Origin");
    const yabanci = await rafYanit(istek({ yontem: "OPTIONS", koken: "https://kotu.example" }), env, dosya);
    expect(yabanci.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(yabanci.headers.get("Vary")).toBe("Origin");
    expect((await rafYanit(istek({ yontem: "POST", anahtar: ANAHTAR }), env, dosya, async () => {})).status).toBe(404);
  });
  it("dosya yoksa 404 (anahtar doğru olsa da içerik sızmaz)", async () => {
    const r = await rafYanit(istek({ anahtar: ANAHTAR }), env, () => Promise.resolve(new Response("x", { status: 404 })), async () => {});
    expect(r.status).toBe(404);
  });
  it("aralık (206) ve koşullu istek (304) olduğu gibi geçer; yönlendirme 404; Vary korunur, izinsiz kökende de Origin", async () => {
    const r206 = await rafYanit(istek({ anahtar: ANAHTAR }), env, () => Promise.resolve(new Response("JP", { status: 206, headers: { "Content-Range": "bytes 0-1/4", Vary: "Accept-Encoding" } })), async () => {});
    expect(r206.status).toBe(206); expect(await r206.text()).toBe("JP"); expect(r206.headers.get("Content-Range")).toBe("bytes 0-1/4");
    expect(r206.headers.get("Vary")).toBe("Accept-Encoding, Origin");
    const r304 = await rafYanit(istek({ anahtar: ANAHTAR }), env, () => Promise.resolve(new Response(null, { status: 304, headers: { ETag: '"e1"' } })), async () => {});
    expect(r304.status).toBe(304); expect(r304.headers.get("ETag")).toBe('"e1"');
    const r302 = await rafYanit(istek({ anahtar: ANAHTAR }), env, () => Promise.resolve(new Response(null, { status: 302, headers: { Location: "/x" } })), async () => {});
    expect(r302.status).toBe(404); expect(r302.headers.get("Location")).toBeNull();
  });
});

describe("yayın damgası (K-69): yalnız GET /surum.txt anahtarsız", () => {
  const damga = () => Promise.resolve(new Response("abc1234 2026-12-12T16:40:00Z\n", { status: 200, headers: { "Content-Type": "text/plain" } }));
  const adresle = (yol: string, o: { yontem?: string; anahtar?: string; koken?: string } = {}) => new Request(`https://raf.example${yol}`, {
    method: o.yontem ?? "GET", headers: { ...(o.anahtar ? { Authorization: `Bearer ${o.anahtar}` } : {}), ...(o.koken ? { Origin: o.koken } : {}) } });
  it("damga anahtarsız gelir: 200, önbelleksiz, gecikmesiz, izinli kökene CORS", async () => {
    const bekledi: number[] = [];
    const r = await rafYanit(adresle("/surum.txt", { koken: RAF_KOKENLER[0] }), env, damga, async (ms) => { bekledi.push(ms); });
    expect(r.status).toBe(200); expect(await r.text()).toBe("abc1234 2026-12-12T16:40:00Z\n");
    expect(r.headers.get("Cache-Control")).toBe("no-store"); expect(bekledi).toEqual([]);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe(RAF_KOKENLER[0]); expect(r.headers.get("Set-Cookie")).toBeNull();
    // damga dosyası rafta yoksa içerik sızmaz: 404
    expect((await rafYanit(adresle("/surum.txt"), env, async () => new Response("x", { status: 404 }), async () => {})).status).toBe(404);
  });
  it("benzer adlar, sorgu ekli istek ve GET dışı yöntem anahtarsız 404 (dosyaya bakılmaz)", async () => {
    for (const [yol, yontem] of [["/surum.txt/", "GET"], ["/a1/surum.txt", "GET"], ["/SURUM.TXT", "GET"], ["/surum.txt?x=1", "GET"], ["/surum.txt%00", "GET"], ["//surum.txt", "GET"], ["/surum.txt", "HEAD"], ["/surum.txt", "POST"]] as const) {
      let okundu = false;
      const r = await rafYanit(adresle(yol, { yontem }), env, () => { okundu = true; return damga(); }, async () => {});
      expect(r.status, `${yontem} ${yol}`).toBe(404); expect(okundu, `${yontem} ${yol}`).toBe(false);
    }
  });
  it("anahtarlı davranış aynı: öteki dosya özel ve kalıcı önbellekle, damga yine önbelleksiz", async () => {
    const r = await rafYanit(adresle("/foto/abc.jpg", { anahtar: ANAHTAR }), env, dosya, async () => {});
    expect(r.status).toBe(200); expect(r.headers.get("Cache-Control")).toBe("private, max-age=31536000, immutable"); expect(r.headers.get("X-Raf")).toBe("1");
    // uygulama damgayı yalnız bu işareti görünce ister (işaretsiz rafta surum.txt isteği 404 olup konsola düşerdi)
    expect(r.headers.get("X-Raf-Damga")).toBe("1");
    const k = await rafYanit(adresle("/foto/abc.jpg", { anahtar: ANAHTAR, koken: RAF_KOKENLER[0] }), env, dosya, async () => {});
    expect(k.headers.get("Access-Control-Expose-Headers")).toBe("X-Raf, X-Raf-Damga");
    const yok = await rafYanit(adresle("/foto/yok.jpg", { anahtar: ANAHTAR }), env, async () => new Response("x", { status: 404 }), async () => {});
    expect(yok.status).toBe(404); expect(yok.headers.get("X-Raf")).toBe("1"); expect(yok.headers.get("X-Raf-Damga")).toBe("1");
    // anahtarsız (yanlış) istekte işaret yok
    expect((await rafYanit(adresle("/foto/abc.jpg"), env, dosya, async () => {})).headers.get("X-Raf-Damga")).toBeNull();
    const alt = await rafYanit(adresle("/a1/surum.txt", { anahtar: ANAHTAR }), env, damga, async () => {});
    expect(alt.status).toBe(200); expect(alt.headers.get("Cache-Control")).toMatch(/^private/);
    const d = await rafYanit(adresle("/surum.txt", { anahtar: ANAHTAR }), env, damga, async () => {});
    expect(d.status).toBe(200); expect(d.headers.get("Cache-Control")).toBe("no-store");
  });
  it("kapalı kal aynı: raf anahtarı tanımsız ya da kısaysa damga da verilmez (503 anahtar-yok)", async () => {
    for (const e of [{}, { MEDYA_ANAHTARI: "kisa" }]) {
      let okundu = false;
      const r = await rafYanit(adresle("/surum.txt"), e, () => { okundu = true; return damga(); }, async () => {});
      expect(r.status).toBe(503); expect(r.headers.get("X-Raf")).toBe("anahtar-yok"); expect(okundu).toBe(false);
    }
  });
});
