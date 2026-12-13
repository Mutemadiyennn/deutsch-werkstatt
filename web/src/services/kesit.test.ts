import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const raf = vi.hoisted(() => ({ rafJson: vi.fn(), rafVeri: vi.fn() }));
const efekt = vi.hoisted(() => ({ sesBaglami: vi.fn() }));
vi.mock("./raf.ts", () => raf);
vi.mock("./efekt.ts", () => efekt);
import { kesitBaglami, kesitCal, kesitCaliyor, kesitDur, kesitSayaci, kesitYolu, KESIT_DIZINI, KESIT_YAVAS } from "./kesit.ts";

/** Sahte ses bağlamı: çözme sayılır, `start` çağrıları kaydedilir, kaynak 30 ms sonra biter */
class SahteBaglam {
  state = "running"; currentTime = 5; destination = {}; cozme = 0; cozHata = false;
  baslatilan: { ne: number; bas: number; sure: number; hiz: number }[] = [];
  resume = vi.fn(async () => { /* durum değişmez: kilit açılmamış */ });
  decodeAudioData(_ham: ArrayBuffer, ok: (b: unknown) => void, hata: (e: unknown) => void) {
    this.cozme++;
    if (this.cozHata) hata(new Error("EncodingError"));
    else ok({ duration: 60, sampleRate: 100, length: 6000, numberOfChannels: 1, getChannelData: () => new Float32Array(6000).fill(0.5) });
  }
  createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }; }
  createBufferSource() {
    const b = this;
    const s = { buffer: null as unknown, playbackRate: { value: 1 }, onended: null as null | (() => void), connect() {}, stop() {},
      start(ne: number, bas: number, sure: number) { b.baslatilan.push({ ne, bas, sure, hiz: s.playbackRate.value }); setTimeout(() => s.onended?.(), 30); } };
    return s;
  }
}
/** Sahte ses öğesi (yavaş okuma yolu) */
class SahteSes {
  static son: SahteSes | null = null; static ret = false;
  src = ""; preload = ""; playbackRate = 1; preservesPitch = false; duraklatildi = false;
  private d = new Map<string, () => void>();
  constructor() { SahteSes.son = this; }
  addEventListener(ad: string, f: () => void) { this.d.set(ad, f); }
  pause() { this.duraklatildi = true; }
  play() { if (SahteSes.ret) return Promise.reject(new Error("NotAllowedError")); setTimeout(() => this.d.get("ended")?.(), 30); return Promise.resolve(); }
}
const DOSYA = { kesitler: {
  "guten morgen": [{ dosya: "a2/ses/x.mp3", bas: 12.5, bit: 14 }], "wie gehts": [{ dosya: "a2/ses/x.mp3", bas: 20, bit: 21 }],
  "uzun": [{ dosya: "a2/ses/x.mp3", bas: 70, bit: 72 }], "kommst du": [{ dosya: "a2/ses/y.mp3", bas: 1, bit: 2, son: "?" }]
} };
/** Rafın kesit dizini: yalnız A2 ünite 2 ve 3'ün dosyası var */
const DIZIN = { paketler: { "a2:02": { dosya: "kitap/ses/kesit-a2-u02.json" }, "a2:03": { dosya: "kitap/ses/kesit-a2-u03.json" } } };
/** `rafJson`: dizin istenince dizin, kesit dosyası istenince `kesit` */
const rafYonlendir = (kesit: unknown) => raf.rafJson.mockImplementation(async (yol: string) => (yol === KESIT_DIZINI ? DIZIN : kesit));
let ac: SahteBaglam;
const yukle = async (u = 2, seviye = "A2") => { kesitBaglami({ seviye, unite: u }); for (let i = 0; i < 6; i++) await Promise.resolve(); };
const cal = async (metin: string, o: Parameters<typeof kesitCal>[1] = {}, ms = 300) => { const p = kesitCal(metin, o); await vi.advanceTimersByTimeAsync(ms); return p; };

describe("K-27c: kesit çalar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    ac = new SahteBaglam(); efekt.sesBaglami.mockReset().mockReturnValue(ac);
    (globalThis as unknown as { Audio: unknown }).Audio = SahteSes; SahteSes.son = null; SahteSes.ret = false;
    URL.createObjectURL = vi.fn(() => "blob:wav"); URL.revokeObjectURL = vi.fn();
    raf.rafJson.mockReset(); rafYonlendir(DOSYA); raf.rafVeri.mockReset().mockImplementation(async () => new ArrayBuffer(8));
    kesitBaglami(null);
  });
  afterEach(() => { kesitDur(); vi.unstubAllGlobals(); vi.useRealTimers(); });

  it("dosya yolu ünitenin kesit dosyasıdır", () => {
    expect(kesitYolu("A2", 2)).toBe("kitap/ses/kesit-a2-u02.json");
    expect(kesitYolu("A1", 11)).toBe("kitap/ses/kesit-a1-u11.json");
  });
  it("aralık çözülmüş kayıttan, tam başlangıç ve süreyle çalınır; kayıt bir kez çözülür", async () => {
    await yukle();
    const once = kesitSayaci().kesit;
    expect(await cal("Guten Morgen! Wie geht's?")).toBe(true);
    expect(raf.rafVeri).toHaveBeenCalledWith("a2/ses/x.mp3");
    expect(ac.baslatilan.map((x) => [x.bas, x.sure, x.hiz])).toEqual([[12.5, 1.5, 1], [20, 1, 1]]);
    expect(ac.cozme).toBe(1);
    expect(kesitCaliyor()).toBe(false);
    expect(kesitSayaci().kesit).toBe(once + 1);
  });
  it("yavaş: aralığın kendisi ses öğesiyle, perde korunarak ve 0,75 hızla", async () => {
    await yukle();
    expect(await cal("Guten Morgen!", { hiz: KESIT_YAVAS })).toBe(true);
    expect(SahteSes.son!.playbackRate).toBe(0.75);
    expect(SahteSes.son!.preservesPitch).toBe(true);
    expect(SahteSes.son!.src).toBe("blob:wav");
    expect(ac.baslatilan).toEqual([]);
  });
  it("yavaş: ses öğesi çalamazsa tampondan yavaş çalar (sessiz kalmaz)", async () => {
    await yukle();
    SahteSes.ret = true;
    expect(await cal("Guten Morgen!", { hiz: KESIT_YAVAS })).toBe(true);
    expect(ac.baslatilan.map((x) => [x.bas, x.hiz])).toEqual([[12.5, 0.85]]);
  });
  it("bağlam yok, cümle kayıtta yok, kesit dosyası yok: cihaz sesi (false), hiçbir şey çalınmaz", async () => {
    expect(await kesitCal("Guten Morgen!")).toBe(false);
    await yukle();
    expect(await kesitCal("Gute Nacht!")).toBe(false);
    kesitBaglami(null); raf.rafJson.mockResolvedValue(null);
    await yukle();
    expect(await kesitCal("Guten Morgen!")).toBe(false);
    expect(ac.baslatilan).toEqual([]);
  });
  it("ses bağlamı yok ya da dokunuşla açılmamış: cihaz sesi (sessiz çalma olmaz)", async () => {
    await yukle();
    efekt.sesBaglami.mockReturnValue(null);
    expect(await kesitCal("Guten Morgen!")).toBe(false);
    ac.state = "suspended"; efekt.sesBaglami.mockReturnValue(ac);
    expect(await cal("Guten Morgen!", {}, 500)).toBe(false);
    expect(ac.resume).toHaveBeenCalled();
    expect(ac.baslatilan).toEqual([]);
  });
  it("ses dosyası cihazda yok, geç geliyor ya da çözülemiyor: cihaz sesi", async () => {
    await yukle();
    raf.rafVeri.mockResolvedValue(null);
    expect(await cal("Guten Morgen!")).toBe(false);
    raf.rafVeri.mockReturnValue(new Promise(() => { /* hiç gelmez */ }));
    expect(await cal("Guten Morgen!", {}, 4100)).toBe(false);
    raf.rafVeri.mockImplementation(async () => new ArrayBuffer(8)); ac.cozHata = true;
    expect(await cal("Guten Morgen!")).toBe(false);
    expect(ac.baslatilan).toEqual([]);
  });
  it("aralık kaydın süresini aşıyorsa çalınmaz", async () => {
    await yukle();
    expect(await cal("Uzun.")).toBe(false);
  });
  it("soru cümlesi yalnız soru olarak söylenmiş kayıttan çalınır", async () => {
    await yukle();
    expect(await cal("Kommst du?")).toBe(true);
    expect(await cal("Kommst du.")).toBe(false);
  });
  it("durdurulunca çalma kesilir ve cihaz sesiyle yeniden okunmaz", async () => {
    await yukle();
    let iptal = false;
    const p = kesitCal("Guten Morgen! Wie geht's?", { iptal: () => iptal });
    await vi.advanceTimersByTimeAsync(5);
    expect(kesitCaliyor()).toBe(true);
    iptal = true; kesitDur();
    expect(await p).toBe(true);
    expect(kesitCaliyor()).toBe(false);
    expect(ac.baslatilan.length).toBe(1);
  });
  it("ünite değişince eski dosya kullanılmaz", async () => {
    await yukle();
    rafYonlendir({ kesitler: {} });
    await yukle(3);
    expect(await kesitCal("Guten Morgen!")).toBe(false);
    expect(raf.rafJson).toHaveBeenLastCalledWith("kitap/ses/kesit-a2-u03.json", expect.anything());
  });
  it("dizinde olmayan ünitenin kesit dosyası istenmez (404 konsola düşmez); cihaz sesi", async () => {
    await yukle(2, "A1");
    expect(raf.rafJson).not.toHaveBeenCalledWith("kitap/ses/kesit-a1-u02.json", expect.anything());
    expect(await kesitCal("Guten Morgen!")).toBe(false);
    await yukle(9);
    expect(raf.rafJson).not.toHaveBeenCalledWith("kitap/ses/kesit-a2-u09.json", expect.anything());
    expect(ac.baslatilan).toEqual([]);
  });
  it("yavaşta durdurulan çalma tampondan yeniden çalınmaz (iki ses üst üste gelmez)", async () => {
    await yukle();
    const p = kesitCal("Guten Morgen! Wie geht's?", { hiz: KESIT_YAVAS });
    await vi.advanceTimersByTimeAsync(5);
    expect(kesitCaliyor()).toBe(true);
    // yeni konuşma ya da durdur: iptal henüz doğru olmasa da durdurma hata sayılmaz
    kesitDur();
    await vi.advanceTimersByTimeAsync(300);
    expect(await p).toBe(true);
    expect(SahteSes.son!.duraklatildi).toBe(true);
    expect(ac.baslatilan).toEqual([]);
    expect(kesitCaliyor()).toBe(false);
  });
  it("kayıt çözülürken durdurulursa hiç çalınmaz", async () => {
    await yukle();
    let ver: (b: ArrayBuffer) => void = () => {};
    raf.rafVeri.mockReturnValue(new Promise<ArrayBuffer>((r) => { ver = r; }));
    let iptal = false;
    const p = kesitCal("Guten Morgen!", { iptal: () => iptal });
    await vi.advanceTimersByTimeAsync(5);
    iptal = true; kesitDur(); ver(new ArrayBuffer(8));
    await vi.advanceTimersByTimeAsync(300);
    expect(await p).toBe(true);
    expect(ac.baslatilan).toEqual([]);
  });
});

describe("madde etiketi sesli okunmaz", () => {
  it("baştaki harf etiketi atılır; cümle ve sesli harf dizisi değişmez", async () => {
    const { sesMetni } = await import("./speech.ts");
    expect(sesMetni("b – Guten Morgen, Frau Falkner. Woher kommen Sie?")).toBe("Guten Morgen, Frau Falkner. Woher kommen Sie?");
    expect(sesMetni("a - Hallo!")).toBe("Hallo!");
    expect(sesMetni("b2 – „Ach so!“")).toBe("„Ach so!“");
    expect(sesMetni("a – e – i – o – u")).toBe("a – e – i – o – u");
    expect(sesMetni("Ich komme – aus Wien.")).toBe("Ich komme – aus Wien.");
    expect(sesMetni("a – b")).toBe("a – b");
  });
});
