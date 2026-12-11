import { describe, expect, it, beforeEach } from "vitest";
import type { VNode } from "preact";
import { Profile, defaultProfile } from "@dw/shared";
import { boyutYazi, hedefYaz, HEDEF_SECENEK, partnerAtamasi, partnerSesi, partnerSesiYaz, PARTNER_SES_ANAHTAR, payGorunumu, yedekCumlesi } from "./ayarlar.ts";
import { hatirlatmaPlani } from "./hatirlatma.ts";
import { hoparlorYavasMi, setBaslangicHizi } from "./speech.ts";
import { parseHash, yeniAdres } from "../state.ts";
import { Anahtar, Bolumlu } from "../ui/kitap/kit/ayar.tsx";

type V = VNode<Record<string, unknown>>;
const cocuklar = (v: V): V[] => { const c = v.props.children; return (Array.isArray(c) ? c.flat(9) : [c]).filter((x): x is V => !!x && typeof x === "object"); };
/** profil kaydı: JSON'a yazılıp şemayla geri okunur (IndexedDB'deki kayıt gibi) */
const kaydetOku = (p: Profile): Profile => Profile.parse(JSON.parse(JSON.stringify(p)));
const taban = (): Profile => Profile.parse(defaultProfile());

// düğüm ortamında localStorage yok: bellekte bir depo (tarayıcıdaki gibi dizgi saklar)
if (typeof globalThis.localStorage === "undefined") {
  const m = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() };
}

describe("K-14c Ayarlar: her ayar kalıcı ve etkili", () => {
  beforeEach(() => { localStorage.clear(); });

  it("günlük hedef: 30/60/90/120 şemadan geçer, kayıtta kalır; Bugün halkası ve haftalık plan aynı dakikayı okur", () => {
    for (const dk of HEDEF_SECENEK) {
      const p = kaydetOku(hedefYaz(taban(), dk));
      expect(p.focus.dailyGoalMin).toBe(dk);          // DurumCubugu: e.day.goalMin ?? profile.focus.dailyGoalMin; motor updateFocusConfig ile aynı sayıyı alır
      expect(p.focus.weekly.minPerDay).toBe(dk);
    }
    const once = taban(); hedefYaz(once, 90);
    expect(once.focus.dailyGoalMin).not.toBe(90);        // kopya üstünde: art arda kayıtlar birbirini silmez
  });

  it("hatırlatma: kapalıyken bildirim yok; açıkken seçilen saatte, günde tek", () => {
    const simdi = new Date(2026, 0, 5, 8, 0);
    expect(hatirlatmaPlani(simdi, { acik: false, saat: "20:30" }, false)).toEqual([]);
    const plan = hatirlatmaPlani(simdi, { acik: true, saat: "20:30" }, false);
    expect(plan).toHaveLength(7);
    expect(plan.every((b) => b.schedule.at.getHours() === 20 && b.schedule.at.getMinutes() === 30)).toBe(true);
  });

  it("konuşma hızı: kayıtta kalır; Yavaş seçilince ilk dinleme yavaş, Normal'de değil", () => {
    const p = taban(); p.listening.startSpeed = "normal";
    expect(kaydetOku(p).listening.startSpeed).toBe("normal");
    setBaslangicHizi("slow");
    expect(hoparlorYavasMi("Guten Morgen, wie geht es Ihnen?")).toBe(true);
    setBaslangicHizi("normal");
    expect(hoparlorYavasMi("Guten Morgen, wie geht es Ihnen?")).toBe(false);
  });

  it("partnerin sesi: kalıcı (yeniden okununca aynı) ve partner seçilen cinsten Almanca sesle konuşur", () => {
    expect(partnerSesi()).toBe("kadin");
    partnerSesiYaz("erkek");
    expect(localStorage.getItem(PARTNER_SES_ANAHTAR)).toBe("erkek");
    expect(partnerSesi()).toBe("erkek");
    const sesler = [{ name: "Anna", lang: "de-DE" }, { name: "Markus", lang: "de-DE" }, { name: "Yelda", lang: "tr-TR" }];
    expect(partnerAtamasi(sesler).ses?.name).toBe("Markus");
    expect(partnerAtamasi(sesler, "kadin").ses?.name).toBe("Anna");
  });

  it("tema: kayıtta kalır; bölümlü seçim yalnız farklı dilimde kaydeder, seçili dilim işaretli", () => {
    const p = taban(); p.ui.theme = "dark";
    expect(kaydetOku(p).ui.theme).toBe("dark");
    const secilen: string[] = [];
    const v = Bolumlu({ etiket: "Tema", secenekler: [{ deger: "light", ad: "Açık" }, { deger: "dark", ad: "Koyu" }], secili: "dark", onSec: (d) => secilen.push(d) }) as V;
    const [acik, koyu] = cocuklar(v);
    expect(koyu!.props["aria-checked"]).toBe(true);
    expect(acik!.props["aria-checked"]).toBe(false);
    (koyu!.props.onClick as (e: unknown) => void)({ currentTarget: { dataset: {} } });
    expect(secilen).toEqual([]);
    const yer = { dataset: {} as Record<string, string> };
    (acik!.props.onClick as (e: unknown) => void)({ currentTarget: yer });
    expect(secilen).toEqual(["light"]);
    expect(yer.dataset.dokunuldu).toBe("1");
    secilen.length = 0;
    const sw = Anahtar({ acik: true, etiket: "Hatırlatma açık", onDegis: (a) => secilen.push(String(a)) }) as V;
    (sw.props.onClick as () => void)();
    expect(secilen).toEqual(["false"]);
  });

  it("ilerleme yedeği: son yedeğin cümlesi; 7 günden eski ya da hiç yoksa uyarı tonunda", () => {
    const simdi = new Date(2026, 11, 7, 15, 0).getTime();
    expect(yedekCumlesi(undefined, simdi)).toEqual({ metin: "Henüz yedek almadın", eski: true });
    expect(yedekCumlesi(new Date(2026, 11, 7, 9, 0).toISOString(), simdi)).toEqual({ metin: "Son yedek bugün", eski: false });
    expect(yedekCumlesi(new Date(2026, 11, 6, 23, 0).toISOString(), simdi)).toEqual({ metin: "Son yedek dün", eski: false });
    expect(yedekCumlesi(new Date(2026, 10, 29, 12, 0).toISOString(), simdi)).toEqual({ metin: "Son yedek 8 gün önce", eski: true });
    expect(boyutYazi(312 * 1_048_576)).toBe("312 MB");
    expect(payGorunumu(62, true)).toEqual({ metin: "%62 kaldı", yuzde: 62, az: false });
    expect(payGorunumu(null, false).metin).toBe("Kapalı");
  });

  it("adresler: eski ayarların yolları aynen (bayrak kapalıyken eski ekran), yeni 'diğer' yolu ayrı", () => {
    expect(parseHash("#/ben/ayarlar")).toEqual({ name: "profile" });
    expect(parseHash("#/ben/ayarlar/raf")).toEqual({ name: "profile", bolum: "raf" });
    expect(parseHash("#/ben/ayarlar/diger")).toEqual({ name: "profile", bolum: "diger" });
    expect(parseHash("#/profile")).toEqual({ name: "profile" });
  });

  it("eski #/profile adresi: kitap yolunda raf ve hesabın olduğu 'diğer' ekranına, bayrak kapalıyken eskisi gibi", () => {
    expect(yeniAdres("#/profile", true)).toBe("#/ben/ayarlar/diger");
    expect(yeniAdres("#/profile/", true)).toBe("#/ben/ayarlar/diger");
    expect(yeniAdres("#/profile", false)).toBe("#/ben/ayarlar");
    expect(yeniAdres("#/profile")).toBe("#/ben/ayarlar");
    expect(yeniAdres("#/learn", true)).toBe("#/koy");
    expect(yeniAdres("#/ben/ayarlar", true)).toBeNull();
  });
});
