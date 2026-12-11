import { afterEach, describe, expect, it, vi } from "vitest";
import { haptic, setHaptics, WEB_DESEN } from "./haptics.ts";

afterEach(() => { delete (globalThis as any).Capacitor; setHaptics(true); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("K-16 A: titreşim desenleri", () => {
  it("kabukta: doğru, yanlış, çentik, kutlama ayrı desen", () => {
    vi.useFakeTimers();
    const H = { notification: vi.fn(), impact: vi.fn(), selectionStart: vi.fn(), selectionChanged: vi.fn(), selectionEnd: vi.fn() };
    (globalThis as any).Capacitor = { Plugins: { Haptics: H } };
    haptic("success"); expect(H.notification).toHaveBeenLastCalledWith({ type: "SUCCESS" });
    haptic("error"); expect(H.notification).toHaveBeenLastCalledWith({ type: "ERROR" });
    haptic("centik"); expect(H.impact).toHaveBeenLastCalledWith({ style: "LIGHT" });
    H.impact.mockClear(); H.notification.mockClear();
    haptic("kutlama");
    expect(H.notification).toHaveBeenCalledWith({ type: "SUCCESS" });
    vi.advanceTimersByTime(400);
    expect(H.impact.mock.calls.map((c) => c[0].style)).toEqual(["MEDIUM", "HEAVY"]);
  });
  it("web yedeği: navigator.vibrate desenleri ayrı; kapalıyken hiç titremez", () => {
    const v = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate: v });
    haptic("centik"); haptic("kutlama");
    expect(v.mock.calls.map((c) => (c as unknown[])[0])).toEqual([WEB_DESEN.centik, WEB_DESEN.kutlama]);
    expect(new Set(Object.values(WEB_DESEN).map((d) => JSON.stringify(d))).size).toBe(5);
    setHaptics(false); haptic("success"); expect(v).toHaveBeenCalledTimes(2);
  });
  it("eklenti hata atarsa sessiz", () => {
    (globalThis as any).Capacitor = { Plugins: { Haptics: { notification: () => { throw new Error("x"); } } } };
    expect(() => haptic("success")).not.toThrow();
  });
});
