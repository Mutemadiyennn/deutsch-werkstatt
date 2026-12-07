/** K-25a istemci servisi: sahte soketle sekiz denetim */
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import type { CanliAnahtar, CanliYanit } from "@dw/shared";
import { CanliTasiyici, PARCA_ORNEK, base64Pcm, pcmBase64, type Calici, type CanliBagimlilik, type CanliHata, type CanliKip, type SoketBenzeri } from "./canliSes.ts";

const KART = { durum_tr: "Fırında ekmek alıyorsun.", rol_de: "Verkäuferin", acilis_de: "Guten Tag! Was darf es sein?" };
const ANAHTAR: CanliAnahtar = { anahtar: "auth_tokens/abc", model: "gemini-3.8-live", ws: "wss://x.test/ws", setup: { model: "models/gemini-3.8-live", sessionResumption: {} }, acilis: "Beginne: Guten Tag!", bitis: "", sinir_sn: 480, pay: { gun: "2026-12-07", oturum: 1, dakika: 0, sinir_dk: 60, kalan_dk: 60 } };

class SahteSoket implements SoketBenzeri {
  readyState = 0; giden: any[] = []; kapandi = false;
  onopen: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code?: number; reason?: string }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  constructor(public url: string) {}
  send(v: string) { this.giden.push(JSON.parse(v)); }
  close() { this.kapandi = true; this.readyState = 3; }
  ac() { this.readyState = 1; this.onopen?.({}); }
  gelen(m: unknown) { this.onmessage?.({ data: JSON.stringify(m) }); }
  kop(code = 1006) { this.readyState = 3; this.onclose?.({ code }); }
}
const ses = (n: number, deger = 1) => pcmBase64(new Int16Array(n).fill(deger));
const bekle = () => new Promise((r) => setTimeout(r, 0));

function kur(over: Partial<CanliBagimlilik> = {}, yanit: CanliYanit = ANAHTAR) {
  const soketler: SahteSoket[] = [];
  let mikHam: ((x: Float32Array, hiz: number) => void) | null = null;
  const calinan: number[][] = []; let bosaltma = 0;
  const calici: Calici = { ekle: (p) => calinan.push([...p.slice(0, 1)]), bosalt: () => { bosaltma++; }, kapat: () => undefined };
  const kipler: CanliKip[] = []; const hatalar: CanliHata[] = []; const bildirilen: number[] = [];
  const anahtarAl = vi.fn(async () => yanit);
  const d: CanliBagimlilik = {
    anahtarAl, bitisBildir: async (s) => { bildirilen.push(s); },
    soketAc: (u) => { const s = new SahteSoket(u); soketler.push(s); return s; },
    mikrofonAc: async (h) => { mikHam = h; return { kapat: () => { mikHam = null; } }; },
    calici: () => calici, ...over
  };
  const t = new CanliTasiyici(d, { kipDegisti: (k) => kipler.push(k), hata: (h) => hatalar.push(h) });
  return { t, soketler, mik: (x: Float32Array, hiz: number) => mikHam?.(x, hiz), calinan, bosaltma: () => bosaltma, kipler, hatalar, bildirilen, anahtarAl };
}
async function bagla(k: ReturnType<typeof kur>) {
  await k.t.baslat(KART);
  const s = k.soketler.at(-1)!; s.ac(); s.gelen({ setupComplete: {} });
  return s;
}

beforeEach(() => vi.useRealTimers());
afterEach(() => vi.useRealTimers());

describe("K-25a SesliKonusma (sahte soket)", () => {
  it("kurulum iletisi: anahtar adreste, ilk ileti setup, kurulunca açılış metni", async () => {
    const k = kur();
    await k.t.baslat(KART);
    const s = k.soketler[0]!;
    expect(s.url).toBe("wss://x.test/ws?access_token=auth_tokens%2Fabc");
    s.ac();
    expect(s.giden).toEqual([{ setup: ANAHTAR.setup }]);
    s.gelen({ setupComplete: {} });
    expect(s.giden[1]).toEqual({ realtimeInput: { text: "Beginne: Guten Tag!" } });
    expect(k.t.kip).toBe("hazir");
    expect(k.kipler).toEqual(["baglaniyor", "hazir"]);
  });

  it("bas-bırak iletileri: activityStart, ses parçaları yalnız basılıyken, activityEnd", async () => {
    const k = kur(); const s = await bagla(k);
    k.mik(new Float32Array(1600).fill(0.1), 16000); // basılı değil: gitmez
    expect(s.giden.filter((m) => m.realtimeInput?.audio).length).toBe(0);
    k.t.basildi();
    k.mik(new Float32Array(1600).fill(0.1), 16000);
    k.t.birakildi();
    k.mik(new Float32Array(1600).fill(0.1), 16000);
    const ri = s.giden.slice(2).map((m) => Object.keys(m.realtimeInput)[0]);
    expect(ri).toEqual(["activityStart", "audio", "audio", "activityEnd"]);
    expect(s.giden.find((m) => m.realtimeInput?.audio).realtimeInput.audio.mimeType).toBe("audio/pcm;rate=16000");
    expect(k.kipler).toEqual(["baglaniyor", "hazir", "dinliyor", "hazir"]);
  });

  it("parça boyu 40 ms: 48 kHz mikrofon 16 kHz'e iner, her parça 640 örnek (1.280 bayt); artan bekler", async () => {
    const k = kur(); const s = await bagla(k);
    k.t.basildi();
    k.mik(new Float32Array(4096).fill(0.5), 48000); // 4096/3 ≈ 1365 örnek → 2 parça, 85 bekler
    k.mik(new Float32Array(4096).fill(0.5), 48000); // toplam ≈ 2730 → 4 parça
    const parcalar = s.giden.filter((m) => m.realtimeInput?.audio).map((m) => base64Pcm(m.realtimeInput.audio.data));
    expect(PARCA_ORNEK).toBe(640);
    expect(parcalar.length).toBe(4);
    for (const p of parcalar) { expect(p.length).toBe(640); expect(p.byteLength).toBe(1280); expect(Math.abs(p[100]! - 0.5 * 0x7fff)).toBeLessThan(2); }
  });

  it("gelen ses sırayla çalınır; yazılar ve ilk ses gecikmesi olay olarak gelir", async () => {
    let saat = 1000;
    const k = kur({ simdi: () => saat });
    const yazilar: string[] = []; let ilk: number | null = -1;
    (k.t as any).o = { ...(k.t as any).o, karsiYazisi: (m: string) => yazilar.push(m), karsiKonusuyor: (b: { ilkSesMs: number | null }) => { ilk = b.ilkSesMs; } };
    const s = await bagla(k);
    saat = 1640;
    s.gelen({ serverContent: { modelTurn: { parts: [{ inlineData: { data: ses(10, 1) } }, { inlineData: { data: ses(10, 2) } }] } } });
    s.gelen({ serverContent: { outputTranscription: { text: "Guten " } } });
    s.gelen({ serverContent: { modelTurn: { parts: [{ inlineData: { data: ses(10, 3) } }] }, outputTranscription: { text: "Tag!" } } });
    expect(k.calinan.map((x) => x[0])).toEqual([1, 2, 3]);
    expect(ilk).toBe(640);
    expect(yazilar.at(-1)).toBe("Guten Tag!");
    expect(k.t.kip).toBe("karsi_konusuyor");
    s.gelen({ serverContent: { generationComplete: true } });
    expect(k.t.kip).toBe("hazir");
  });

  it("kesilince kuyruk boşalır: interrupted ve öğrencinin söze girmesi çalıcıyı boşaltır", async () => {
    const k = kur(); const s = await bagla(k);
    s.gelen({ serverContent: { modelTurn: { parts: [{ inlineData: { data: ses(10) } }] } } });
    s.gelen({ serverContent: { interrupted: true } });
    expect(k.bosaltma()).toBe(1);
    k.t.basildi();
    expect(k.bosaltma()).toBe(2);
  });

  it("yeniden bağlanma: goAway ya da kopmada son tutamakla yeni soket, açılış tekrarlanmaz", async () => {
    const k = kur(); const s1 = await bagla(k);
    s1.gelen({ sessionResumptionUpdate: { newHandle: "h-1", resumable: true } });
    s1.gelen({ goAway: { timeLeft: "5s" } });
    expect(s1.kapandi).toBe(true);
    expect(k.t.kip).toBe("yeniden_baglaniyor");
    const s2 = k.soketler[1]!; s2.ac();
    expect(s2.giden[0]).toEqual({ setup: { ...ANAHTAR.setup, sessionResumption: { handle: "h-1" } } });
    s2.gelen({ setupComplete: {} });
    expect(s2.giden.length).toBe(1); // açılış metni yeniden gitmez
    s2.gelen({ sessionResumptionUpdate: { newHandle: "h-2" } });
    s2.kop();
    const s3 = k.soketler[2]!; s3.ac();
    expect(s3.giden[0].setup.sessionResumption).toEqual({ handle: "h-2" });
    expect(k.anahtarAl).toHaveBeenCalledTimes(1);
    expect(k.hatalar).toEqual([]);
  });

  it("8 dakika sınırı: konuşma kendiliğinden biter, soket ve mikrofon kapanır, süre bildirilir", async () => {
    vi.useFakeTimers();
    let saat = 0;
    const k = kur({ simdi: () => saat });
    const s = await bagla(k);
    s.gelen({ serverContent: { modelTurn: { parts: [{ inlineData: { data: ses(4) } }] } } });
    saat = 479_000; await vi.advanceTimersByTimeAsync(479_000);
    expect(k.t.kip).not.toBe("bitti");
    saat = 480_000; await vi.advanceTimersByTimeAsync(1_000);
    expect(k.t.kip).toBe("bitti");
    expect(s.kapandi).toBe(true);
    expect(k.bildirilen).toEqual([480]);
    k.mik(new Float32Array(1600), 16000);
    expect(s.giden.some((m) => m.realtimeInput?.audio)).toBe(false);
  });

  it("izin reddi: mikrofon açılmazsa anahtar istenmez, izin_yok hatası ve bitti; pay dolunca da düşer", async () => {
    const k = kur({ mikrofonAc: async () => { const e = new Error("Permission denied"); e.name = "NotAllowedError"; throw e; } });
    await k.t.baslat(KART);
    expect(k.anahtarAl).not.toHaveBeenCalled();
    expect(k.soketler.length).toBe(0);
    expect(k.hatalar).toEqual([{ tur: "izin_yok", ham: "NotAllowedError: Permission denied" }]);
    expect(k.t.kip).toBe("bitti");
    const p = kur({}, { yedek: true, neden: "pay_doldu", pay: { ...ANAHTAR.pay, dakika: 60, kalan_dk: 0 } });
    await p.t.baslat(KART); await bekle();
    expect(p.hatalar[0]!.tur).toBe("pay_doldu");
    expect(p.soketler.length).toBe(0);
  });
});
