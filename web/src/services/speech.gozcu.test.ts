import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * PM P0-8 / inceleme #335 P1-1, P1-2 (PM kararı): Dinle düğmesinin gözcüsü. Sabit 8 sn yok; sınır = beklenen süre × 2 + 4 sn,
 * ilerledikçe yenilenir; "çalınamadı" yalnız hiç ilerleme olayı gelmezse. Bitiş gelmezse düğme sıfırlanır; eski gözcü yeni çalmayı durdurmaz.
 * Sahte eklenti: her parçanın bitişini `gecikme` ms sonra bildirir; `asili` iken hiç bildirmez.
 */
let asili = false, gecikme = 0, durdu = 0, gercekci = 0;
const cagri: { text: string; rate: number }[] = [];
beforeAll(() => {
  const tts = {
    getSupportedVoices: async () => ({ voices: [{ name: "Anna", lang: "de-DE", voiceURI: "com.apple.voice.premium.de-DE.Anna", localService: true, default: false }] }),
    speak: (o: { text: string; rate: number }) => { cagri.push(o); return asili ? new Promise<void>(() => {}) : new Promise<void>((r) => setTimeout(r, gercekci ? (o.text.length * 70 * gercekci) / Math.min(1, o.rate) : gecikme)); },
    stop: async () => { durdu++; }
  };
  vi.stubGlobal("Capacitor", { isNativePlatform: () => true, isPluginAvailable: (n: string) => n === "TextToSpeech", Plugins: { TextToSpeech: tts } });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  if (typeof window === "undefined") vi.stubGlobal("window", {});
});
afterAll(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const UZUN = "Am Samstag gehen wir auf den Markt. Dort kaufen wir Äpfel, Brot und Käse. Danach trinken wir einen Kaffee im Café am Platz, und am Nachmittag besuchen wir die Oma.";

describe("Dinle gözcüsü (P0-8, #335 P1-1/P1-2)", () => {
  it("sınır sabit değil: beklenen süre × 2 + 4 sn; ilk dinlemede başlangıç Yavaş ise yavaş hızla hesaplanır", async () => {
    const { beklenenSureMs, yerelSesleriYukle, setBaslangicHizi, MS_HARF, RATE } = await import("./speech.ts");
    await yerelSesleriYukle();
    expect(beklenenSureMs("Hallo.")).toBeCloseTo((2 * 6 * MS_HARF) / RATE.normal + 4000, 3);
    expect(beklenenSureMs(UZUN)).toBeGreaterThan(8000 * 2);
    setBaslangicHizi("slow");
    expect(beklenenSureMs(UZUN, "normal")).toBeGreaterThan(beklenenSureMs(UZUN, "fast") * 1.5);
    expect(beklenenSureMs(UZUN, "normal")).toBe(beklenenSureMs(UZUN, "slow"));
    setBaslangicHizi("normal");
  });
  it("uzun okuma metni, ilk dinlemede yavaş: 8 sn'yi çok aşan gerçek çalma kesilmez, 'çalınamadı' yok", async () => {
    vi.useFakeTimers();
    const { gozcuyleCal, setBaslangicHizi } = await import("./speech.ts");
    setBaslangicHizi("slow"); asili = false; gecikme = 2500; cagri.length = 0; durdu = 0;
    const s = gozcuyleCal(UZUN, "normal");
    await vi.advanceTimersByTimeAsync(120_000);
    expect(await s).toBe("bitti");
    expect(cagri.length).toBeGreaterThan(5);          // yavaş: parça parça
    expect(cagri.length * 2500).toBeGreaterThan(8000); // eski sabit sınır bunu keserdi
    expect(durdu).toBe(0);
    setBaslangicHizi("normal"); vi.useRealTimers();
  });
  it("ilerleme sınırı yeniler: her parça sınırdan kısa ama toplam sınırdan uzun → kesilmez", async () => {
    vi.useFakeTimers();
    const { gozcuyleCal, setBaslangicHizi } = await import("./speech.ts");
    setBaslangicHizi("normal"); asili = false; gecikme = 700; cagri.length = 0; durdu = 0;
    // parça 700 ms + durak 350 ms < 1500 ms sınır; toplam ≈ 20 sn
    const s = gozcuyleCal(UZUN + " x", "slow", undefined, 1500);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await s).toBe("bitti"); expect(durdu).toBe(0);
    vi.useRealTimers();
  });
  it("bitiş hiç gelmezse: düğme sıfırlanır, sonuç 'calinamadi' (gözcü sınırı ya da parça güvenliği hangisi önce dolarsa)", async () => {
    vi.useFakeTimers();
    const { gozcuyleCal, beklenenSureMs, audioActive } = await import("./speech.ts");
    asili = true; cagri.length = 0; durdu = 0;
    let sonuc: string | undefined;
    void gozcuyleCal("Guten Morgen.", "normal").then((x) => { sonuc = x; });
    await vi.advanceTimersByTimeAsync(500); expect(sonuc).toBeUndefined(); expect(audioActive()).toBe(true);
    await vi.advanceTimersByTimeAsync(beklenenSureMs("Guten Morgen.", "normal"));
    expect(sonuc).toBe("calinamadi"); expect(audioActive()).toBe(false);
    // uzun metinde gözcü sınırı parça güvenliğinden önce dolar: durdurulur
    sonuc = undefined; durdu = 0;
    void gozcuyleCal("Guten Morgen.", "normal", undefined, 1000).then((x) => { sonuc = x; });
    await vi.advanceTimersByTimeAsync(1100);
    expect(sonuc).toBe("calinamadi"); expect(durdu).toBe(1);
    asili = false; vi.useRealTimers();
  });
  it("ilerleme geldikten sonra takılırsa: sınırda yalnız sıfırlanır ('sifirlandi', uyarı yok)", async () => {
    vi.useFakeTimers();
    const { gozcuyleCal } = await import("./speech.ts");
    // ilk parça biter (ilerleme), ikincisi asılı kalır
    asili = false; gecikme = 100; cagri.length = 0; durdu = 0;
    const s = gozcuyleCal("Ich hätte gern einen Termin am Montag.", "slow", undefined, 2000);
    await vi.advanceTimersByTimeAsync(150); asili = true;
    await vi.advanceTimersByTimeAsync(40_000);
    expect(await s).toBe("sifirlandi"); expect(durdu).toBe(1);
    asili = false; vi.useRealTimers();
  });
  it("eski gözcü yeni çalmayı durdurmaz: ilk çalma asılıyken durdurulup yenisi başlar", async () => {
    vi.useFakeTimers();
    const { gozcuyleCal, stopSpeaking } = await import("./speech.ts");
    asili = true; durdu = 0;
    const ilk = gozcuyleCal("Guten Morgen.", "normal", undefined, 1000);
    await vi.advanceTimersByTimeAsync(10);
    stopSpeaking(); const d0 = durdu;
    asili = false; gecikme = 2000;
    const ikinci = gozcuyleCal("Guten Abend.", "normal", undefined, 10_000);
    await vi.advanceTimersByTimeAsync(1500);   // ilk gözcünün sınırı geçti
    expect(durdu).toBe(d0);                       // yeni çalma durdurulmadı
    expect(await ilk).toBe("durdu");
    await vi.advanceTimersByTimeAsync(6000);
    expect(await ikinci).toBe("bitti");
    vi.useRealTimers();
  });
  it("inceleme #335 3. tur: içerikteki en uzun 5 okuma metni × her hız; eklenti modelden 1,5 kat yavaş okusa da 'çalınamadı' yok; hiçbir çağrı modelde 20 sn'yi geçmez", async () => {
    vi.useFakeTimers();
    const { gozcuyleCal, setBaslangicHizi, setYavasOran, yerelSesleriYukle, sesYolu } = await import("./speech.ts");
    vi.useRealTimers(); await yerelSesleriYukle(); vi.useFakeTimers(); expect(sesYolu()).toBe("yerel");
    const kok = join(import.meta.dirname, "../../../content/v2/m1");
    const metinler = readdirSync(kok).filter((f) => /^gun-\d+\.json$/.test(f))
      .map((f) => ({ f, t: (JSON.parse(readFileSync(join(kok, f), "utf8")).okuma_yazma?.metin_de ?? "") as string }))
      .filter((x) => x.t).sort((a, b) => b.t.length - a.t.length).slice(0, 5);
    expect(metinler[0]!.t.length).toBeGreaterThanOrEqual(992);
    asili = false; gercekci = 1.5;
    const tablo: string[] = [];
    const durumlar: [string, () => void, "normal" | "slow" | "natural" | "fast"][] = [
      ["normal", () => { setBaslangicHizi("normal"); }, "normal"], ["doğal", () => {}, "natural"], ["hızlı", () => {}, "fast"],
      ["yavaş 0,6", () => setYavasOran(0.6), "slow"], ["yavaş 0,5", () => setYavasOran(0.5), "slow"], ["yavaş 0,4", () => setYavasOran(0.4), "slow"],
      ["ilk dinleme, başlangıç Yavaş (0,4)", () => { setYavasOran(0.4); setBaslangicHizi("slow"); }, "normal"]
    ];
    for (const m of metinler) for (const [ad, kur, hiz] of durumlar) {
      kur(); cagri.length = 0; durdu = 0;
      const t = ad.startsWith("ilk") ? `${m.t} ` : m.t;   // başlangıç Yavaş: oturumda ilk kez çalınan metin
      let sonuc: string | undefined; void gozcuyleCal(t, hiz).then((x) => { sonuc = x; });
      let gecen = 0; while (sonuc === undefined && gecen < 900_000) { await vi.advanceTimersByTimeAsync(1000); gecen += 1000; }
      const enUzun = Math.max(...cagri.map((c) => (c.text.length * 70) / Math.min(1, c.rate)));   // modelin süresi (eklenti ×1,5 yavaşken gerçek süre bunun 1,5 katı)
      tablo.push(`| ${m.f} | ${m.t.length} | ${ad} | ${cagri.length} | ${(enUzun / 1000).toFixed(1)} | ${(gecen / 1000).toFixed(0)} | ${sonuc} |`);
      expect(sonuc, `${m.f} ${ad}`).toBe("bitti");
      expect(enUzun, `${m.f} ${ad}: tek çağrı`).toBeLessThanOrEqual(20_000);
      setBaslangicHizi("normal"); setYavasOran(0.5);
    }
    gercekci = 0; vi.useRealTimers();
    if (process.env.GOZCU_TABLO) (await import("node:fs")).writeFileSync(process.env.GOZCU_TABLO, ["| dosya | harf | hız | çağrı | en uzun çağrı, model (sn) | toplam, eklenti ×1,5 (sn) | sonuç |", "|---|---|---|---|---|---|---|", ...tablo].join("\n") + "\n");
  }, 120_000);
});
