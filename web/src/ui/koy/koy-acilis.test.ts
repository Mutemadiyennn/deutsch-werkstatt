/**
 * K-84: Köy'e doğrudan açılışta veri gelmese de ekran 2 sn içinde kullanılır. Bekleme satırı (`Loading`) açılış kapısını tutar; dizin
 * hemen inerse satır, sonraki karede koşan etkiler kurulmadan kalkar. Bırakma yerleşim etkisinin temizliğinde olmalı, yoksa perde
 * 10 sn'lik üst sınıra dek ekranı örter. Burada sonraki kare hiç gelmez: kanca çağrılır, yerleşim etkileri koşar, parça kalkar.
 */
import { describe, expect, it, vi } from "vitest";

type Etki = () => void | (() => void);
const yerlesim: Etki[] = [];
const sonrakiKare: Etki[] = [];
vi.mock("preact/hooks", async (asil) => ({
  ...(await asil<typeof import("preact/hooks")>()),
  useRef: <T,>(v: T) => ({ current: v }),
  useLayoutEffect: (f: Etki) => { yerlesim.push(f); },
  useEffect: (f: Etki) => { sonrakiKare.push(f); },
}));
const { acilis } = await import("../../core/acilis.ts");
const { useAcilisBekle } = await import("../components.tsx");
const { koyIzgaraHazir, KOY_SABIR_MS } = await import("../../screens/Koy.tsx");

describe("K-84 Köy: veri gelmese de ekran 2 sn içinde hazır", () => {
  it("bekleme satırı sonraki kare gelmeden kalkarsa da açılış kapısı bırakılır; plan gelmezse ızgara sabır süresinde görünür", async () => {
    acilis.basla();
    useAcilisBekle(true, "yukleniyor");                       // satır çizildi: kapı tutuldu
    expect(acilis.tutanlar()).toEqual(["yukleniyor"]);
    const temizlik = yerlesim.splice(0).map((f) => f());      // aynı çizimde yerleşim etkileri
    temizlik.forEach((t) => { if (typeof t === "function") t(); }); // dizin indi, satır kalktı; sonraki kare etkileri hiç koşmadı
    expect(acilis.tutanlar()).toEqual([]);
    await new Promise((r) => setTimeout(r, 60));               // iki kare
    expect(acilis.acik()).toBe(true);
    expect(koyIzgaraHazir({ plan: false, err: false, yok: false, sabir: false })).toBe(false);
    expect(koyIzgaraHazir({ plan: false, err: false, yok: false, sabir: true })).toBe(true);
    expect(KOY_SABIR_MS).toBeLessThan(2000);
  });
});
