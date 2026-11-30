import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * KAPI toplu t (7263189187): WebKit'te gezgin "Cannot access 'm' before initialization" kaydediyordu. WebKit konuşma olaylarını
 * eşzamanlı yayar: `speechSynthesis.cancel()` süren sözün `end` olayını, `speak()` yeni sözün `start` olayını çağrının içinde gönderir.
 * speak() bu yüzden gözcüyleCal'ın ilerleme dinleyicisini, gözcünün konuşma kimliği (`no`) atanmadan çağırıyordu (TDZ).
 * Sahte motor WebKit gibi davranır; olay işleyicisinin fırlattığı hata tarayıcıdaki gibi yutulup kaydedilir (sayfa hatası).
 */
const hatalar: unknown[] = [];
const ates = (fn?: () => void) => { try { fn?.(); } catch (e) { hatalar.push(e); } };
beforeAll(() => {
  class U { text: string; rate = 1; pitch = 1; voice: any = null; lang = ""; onend?: () => void; onstart?: () => void; onerror?: () => void; onboundary?: () => void; constructor(t: string) { this.text = t; } }
  let suren: U | undefined;
  const ss = {
    speaking: false, getVoices: () => [{ name: "Anna", lang: "de-DE", voiceURI: "Anna" }],
    cancel() { const u = suren; suren = undefined; if (u) ates(u.onend); },
    speak(u: U) { suren = u; ates(u.onstart); setTimeout(() => { if (suren === u) { suren = undefined; ates(u.onend); } }, 50); }
  };
  vi.stubGlobal("window", { speechSynthesis: ss });
  vi.stubGlobal("speechSynthesis", ss);
  vi.stubGlobal("SpeechSynthesisUtterance", U);
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
});
afterAll(() => { vi.unstubAllGlobals(); });

describe("Dinle gözcüsü, WebKit'in eşzamanlı olayları (KAPI toplu t)", () => {
  it("eşzamanlı start olayı ve süren sözün cancel'daki end olayı sayfa hatası vermez; yeni çalma 'bitti'", async () => {
    const { gozcuyleCal } = await import("./speech.ts");
    hatalar.length = 0;
    const ilk = gozcuyleCal("Hallo.", "normal", undefined, undefined, true);
    const ikinci = gozcuyleCal("Guten Tag.", "normal", undefined, undefined, true);   // ilk çalarken: cancel → eski sözün end'i
    expect(await ilk).toBe("durdu");
    expect(await ikinci).toBe("bitti");
    expect(hatalar.map(String)).toEqual([]);
  });
});
