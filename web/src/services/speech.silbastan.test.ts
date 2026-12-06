import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * K-0: "Sil, baştan söyle" kabukta uygulamayı kapatıyordu. Sahte eklenti @capacitor-community/speech-recognition 7.0.1 (iOS)
 * davranışını taklit eder: `stop` motoru durdurup "stopped" yayar ve döner, tanıma GÖREVİ ise bir süre sonra kapanır (ikinci
 * "stopped"). Görev yaşarken gelen `start` gerçek cihazda eski görevin kapanışının yeni oturumu bozduğu (çöküş) durumdur: ihlal sayılır.
 */
type Dinleyici = (d: any) => void;
class SahteEklenti {
  motor = false; gorev = false; acik = 0; enCokAcik = 0; ihlal = 0;
  stopGecikme = 10; gorevGecikme = 60;
  stopHata = false; stopAsili = false; startHata: string | null = null;
  izin = "granted"; izinIstek = "granted";
  sira: string[] = [];
  private olay = new Map<string, Set<Dinleyici>>();
  dinleyiciSayisi() { let n = 0; for (const s of this.olay.values()) n += s.size; return n; }
  yay(ad: string, d: any) { for (const f of [...(this.olay.get(ad) ?? [])]) f(d); }
  gorevBitir() { if (!this.gorev) return; this.gorev = false; this.acik--; this.motor = false; this.sira.push("gorev-bitti"); this.yay("listeningState", { status: "stopped" }); }
  konus(t: string) { this.yay("partialResults", { matches: [t] }); }
  sifirla() { Object.assign(this, { motor: false, gorev: false, acik: 0, enCokAcik: 0, ihlal: 0, stopGecikme: 10, gorevGecikme: 60, stopHata: false, stopAsili: false, startHata: null, izin: "granted", izinIstek: "granted", sira: [] }); this.olay.clear(); }
  api() {
    return {
      checkPermissions: async () => ({ speechRecognition: this.izin }),
      requestPermissions: async () => ({ speechRecognition: this.izinIstek }),
      isListening: async () => ({ listening: this.motor }),
      addListener: async (ad: string, f: Dinleyici) => {
        if (!this.olay.has(ad)) this.olay.set(ad, new Set());
        this.olay.get(ad)!.add(f);
        return { remove: async () => { this.olay.get(ad)?.delete(f); } };
      },
      start: async () => {
        this.sira.push("start");
        if (this.motor) throw new Error("Ongoing speech recognition");
        if (this.gorev) this.ihlal++;
        if (this.startHata) throw new Error(this.startHata);
        this.gorev = true; this.motor = true; this.acik++; this.enCokAcik = Math.max(this.enCokAcik, this.acik);
        this.yay("listeningState", { status: "started" });
      },
      stop: () => {
        this.sira.push("stop");
        if (this.stopAsili) return new Promise<void>(() => {});
        return new Promise<void>((res, rej) => setTimeout(() => {
          if (this.stopHata) { rej(new Error("stop failed")); return; }
          if (this.motor) {
            this.motor = false;
            this.yay("listeningState", { status: "stopped" });
            setTimeout(() => this.gorevBitir(), this.gorevGecikme);
          }
          this.sira.push("stop-cozuldu");
          res();
        }, this.stopGecikme));
      }
    };
  }
}
const E = new SahteEklenti();
const yakalanmayan: unknown[] = [];
const yakala = (e: unknown) => { yakalanmayan.push(e); };
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** koşul sağlanana dek bekler (en çok `ms`) */
async function olunca(f: () => boolean, ms = 2000) { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await bekle(5); }

beforeAll(() => {
  vi.stubGlobal("Capacitor", { isNativePlatform: () => true, isPluginAvailable: (n: string) => n === "SpeechRecognition", Plugins: { SpeechRecognition: E.api() } });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  if (typeof window === "undefined") vi.stubGlobal("window", {});
  process.on("unhandledRejection", yakala);
});
afterAll(() => { process.off("unhandledRejection", yakala); vi.unstubAllGlobals(); });
beforeEach(() => { E.sifirla(); yakalanmayan.length = 0; });
afterEach(async () => { await bekle(20); expect(yakalanmayan, "yakalanmamış hata").toEqual([]); });

/** MicButton'ın kullandığı biçim: ara sonuçlu dinleme */
const dinle = async () => (await import("./speech.ts")).listenOnce("de-DE", 5000, { onAra: () => {} });

describe("K-0 md. 1: durdurma bitmeden yeniden başlatılmaz", () => {
  it("Sil, baştan: ikinci start, durdurmanın çözülmesinden VE görevin kapanmasından sonra", async () => {
    const a = await dinle();
    await olunca(() => E.motor);
    E.konus("Ich hätte");
    a.iptal();
    const b = await dinle();
    expect(await a.result).toEqual([]);
    await olunca(() => E.sira.filter((x) => x === "start").length === 2);
    const s = E.sira, ikinci = s.lastIndexOf("start");
    expect(s.indexOf("stop-cozuldu")).toBeGreaterThan(-1);
    expect(s.indexOf("stop-cozuldu")).toBeLessThan(ikinci);
    expect(s.indexOf("gorev-bitti")).toBeLessThan(ikinci);
    expect(E.ihlal).toBe(0);
    b.iptal(); expect(await b.result).toEqual([]);
  });
  it("durdurma yavaşsa (300 ms) yeni oturum onu bekler; iptal başlamadan geldiyse start hiç çağrılmaz", async () => {
    E.stopGecikme = 300;
    const a = await dinle();
    await olunca(() => E.motor);
    const t0 = Date.now();
    a.iptal();
    const b = await dinle();
    await olunca(() => E.sira.filter((x) => x === "start").length === 2);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(290);
    expect(E.ihlal).toBe(0);
    b.iptal(); await b.result;
    // başlamadan iptal: eklentiye start gitmez
    const n = E.sira.filter((x) => x === "start").length;
    const c = await dinle(); c.iptal();
    expect(await c.result).toEqual([]);
    expect(E.sira.filter((x) => x === "start").length).toBe(n);
  });
});

describe("K-0 md. 2: hata ya da asılı durdurma uygulamayı düşürmez, mikrofon kapalıya döner", () => {
  it("start hata atarsa: sonuç hata, dinleme kapalı, dinleyici 0, sonraki deneme çalışır", async () => {
    const { audioActive } = await import("./speech.ts");
    E.startHata = "Microphone is already in use by another application.";
    const a = await dinle();
    await expect(a.result).rejects.toThrow("already in use");
    expect(audioActive()).toBe(false); expect(E.dinleyiciSayisi()).toBe(0);
    E.startHata = null;
    const b = await dinle();
    await olunca(() => E.motor); expect(E.motor).toBe(true);
    b.iptal(); expect(await b.result).toEqual([]);
    expect(audioActive()).toBe(false);
  });
  it("stop hata atarsa: iptal yine boş sonuçla biter, yakalanmamış hata yok, mikrofon kapalı", async () => {
    const { audioActive } = await import("./speech.ts");
    E.stopHata = true;
    const a = await dinle();
    await olunca(() => E.motor);
    a.iptal();
    expect(await a.result).toEqual([]);
    expect(audioActive()).toBe(false); expect(E.dinleyiciSayisi()).toBe(0);
  });
  it("stop 800 ms'de bitmezse: sonuç sınırlı sürede gelir, mikrofon kapalı", async () => {
    const { audioActive, KAPANIS_MS } = await import("./speech.ts");
    E.stopAsili = true;
    const a = await dinle();
    await olunca(() => E.motor);
    const t0 = Date.now();
    a.iptal();
    expect(await a.result).toEqual([]);
    // kapanış (en çok 800) + son denetim (isListening + stop, en çok 2 × 800)
    expect(Date.now() - t0).toBeLessThan(KAPANIS_MS * 3 + 300);
    expect(audioActive()).toBe(false); expect(E.dinleyiciSayisi()).toBe(0);
  }, 10_000);
});

describe("K-0 md. 3: art arda 20 hızlı basış", () => {
  it("tek anda en çok 1 açık oturum, görev yaşarken start 0", async () => {
    const { audioActive } = await import("./speech.ts");
    let h = await dinle();
    const hepsi = [h.result.catch(() => [])];
    for (let i = 0; i < 20; i++) {
      await bekle(i % 3 === 0 ? 0 : 15);
      h.iptal();
      h = await dinle();
      hepsi.push(h.result.catch(() => []));
    }
    await bekle(100);
    h.iptal();
    await Promise.all(hepsi);
    expect(E.enCokAcik).toBeLessThanOrEqual(1);
    expect(E.ihlal).toBe(0);
    await olunca(() => !E.gorev);
    expect(E.acik).toBe(0); expect(E.dinleyiciSayisi()).toBe(0); expect(audioActive()).toBe(false);
  }, 30_000);
});

describe("K-0 md. 4: izin reddi ve boş tanıma", () => {
  it("izin reddi: 'izin' hatası, start çağrılmaz, dinleyici 0", async () => {
    const { sttHataTuru, audioActive } = await import("./speech.ts");
    E.izin = "denied"; E.izinIstek = "denied";
    const a = await dinle();
    const e = await a.result.then(() => null, (x) => x);
    expect(sttHataTuru(e)).toBe("izin");
    expect(E.sira).not.toContain("start");
    expect(E.dinleyiciSayisi()).toBe(0); expect(audioActive()).toBe(false);
  });
  it("tanıma boş döner (görev metinsiz kapanır): boş sonuç, hata yok", async () => {
    const { audioActive } = await import("./speech.ts");
    const a = await dinle();
    await olunca(() => E.motor);
    E.gorevBitir();
    expect(await a.result).toEqual([]);
    expect(audioActive()).toBe(false); expect(E.dinleyiciSayisi()).toBe(0);
  });
});

describe("K-0 md. 5: ekrandan çıkış", () => {
  it("dinlerken ekran kapanınca (iptal) eklenti dinleyicileri 0'a iner, motor ve görev kapanır", async () => {
    const a = await dinle();
    await olunca(() => E.motor);
    expect(E.dinleyiciSayisi()).toBe(2);
    a.iptal();
    await a.result;
    expect(E.dinleyiciSayisi()).toBe(0);
    expect(E.motor).toBe(false); expect(E.gorev).toBe(false);
  });
});
