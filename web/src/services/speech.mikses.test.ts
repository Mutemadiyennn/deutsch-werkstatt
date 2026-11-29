import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * PM P0-8 (gerçek telefon, Kabuk 1.6): "Dinle ve cevap ver"de mikrofon bir kez kullanılınca sonraki sorularda ses çıkmıyordu.
 * Eklenti (@capacitor-community/speech-recognition 7.0.1, iOS) `partialResults:false` iken ilk sonuçta `start`'ı çözer ama ses motoru
 * çalışmaya, AVAudioSession `playAndRecord` + mikrofon girişi açık kalmaya devam eder; TTS eklentisi `category`'yi iOS'ta yok sayar.
 * Sahte eklenti bunu taklit eder: `start` çözülünce `dinliyor` true kalır, yalnız `stop` kapatır. Konuşma anında tanıma açık olmamalı.
 */
let dinliyor = false;
const konusmada: boolean[] = [];
const sira: string[] = [];
beforeAll(() => {
  const tts = {
    getSupportedVoices: async () => ({ voices: [{ name: "Anna", lang: "de-DE", voiceURI: "com.apple.voice.premium.de-DE.Anna", localService: true, default: false }] }),
    speak: async () => { sira.push("speak"); konusmada.push(dinliyor); },
    stop: async () => {}
  };
  const SpeechRecognition = {
    checkPermissions: async () => ({ speechRecognition: "granted" }),
    isListening: async () => ({ listening: dinliyor }),
    stop: async () => { sira.push("stop"); dinliyor = false; },
    start: async () => { sira.push("start"); dinliyor = true; return { matches: ["Guten Morgen"] }; }
  };
  vi.stubGlobal("Capacitor", { isNativePlatform: () => true, isPluginAvailable: (n: string) => n === "TextToSpeech" || n === "SpeechRecognition", Plugins: { TextToSpeech: tts, SpeechRecognition } });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  if (typeof window === "undefined") vi.stubGlobal("window", {});
});
afterAll(() => { vi.unstubAllGlobals(); });

describe("P0-8: mikrofondan sonra seslendirme", () => {
  it("mikrofon → dinle → mikrofon → dinle: her konuşmada tanıma kapalı; sonuç gelince tanıma durdurulur", async () => {
    const { yerelSesleriYukle, listenOnce, speak, sttYolu } = await import("./speech.ts");
    await yerelSesleriYukle();
    expect(sttYolu()).toBe("yerel");
    for (let i = 0; i < 2; i++) {
      expect(await listenOnce("de-DE", 5000).result).toEqual(["Guten Morgen"]);
      expect(dinliyor, `${i + 1}. tanımadan sonra motor kapalı`).toBe(false);
      await speak("Wie geht es Ihnen?", "de", "normal", true);
    }
    expect(konusmada).toEqual([false, false]);
    expect(sira.filter((x) => x !== "speak")).toEqual(["start", "stop", "start", "stop"]);
  });
  it("tanıma başka yoldan açık kaldıysa konuşmadan önce kapatılır", async () => {
    const { speak } = await import("./speech.ts");
    dinliyor = true; konusmada.length = 0;
    await speak("Hallo", "de", "normal", true);
    expect(konusmada).toEqual([false]);
  });
});
