/** K-25b partner ekranında canlı konuşma (birim, 6): yazıdan balon · tik sayımı · 8 dakikada rapor · canlı → yazılı · yazılı → hazır ·
 *  geçişte balonlar kalır. Taşıyıcı K-25a'nın `CanliTasiyici`'sıdır (sahte soketle); ekranın kullandığı saf parçalar `kit/partner.tsx`. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { CANLI_KART_SINIRI, CanliRolKarti, type CanliAnahtar } from "@dw/shared";
import { CanliTasiyici, type CanliHata, type CanliHataTur, type CanliKip, type SoketBenzeri } from "../../../services/canliSes.ts";
import { canliKart, canliSonrasi, canliYaz, haziraDuser, partnerKipYazisi, yeniKaliplar } from "./partner.tsx";
import { kullanilanKaliplar } from "../../../core/kitapOyna.ts";

type Satir = { r: "partner" | "learner"; de: string };
const ACILIS = "Guten Tag! Was darf es sein?";
const KALIPLAR = ["Ich hätte gern …", "Was kostet …?"];
const ANAHTAR: CanliAnahtar = { anahtar: "auth_tokens/k", model: "gemini-3.8-live", ws: "wss://x.test/ws", setup: { model: "m", sessionResumption: {} }, acilis: "Beginne.", bitis: "", sinir_sn: 480, pay: { gun: "2026-12-07", oturum: 1, dakika: 0, sinir_dk: 60, kalan_dk: 60 } };

class Soket implements SoketBenzeri {
  readyState = 0; giden: unknown[] = [];
  onopen: ((e: unknown) => void) | null = null; onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code?: number; reason?: string }) => void) | null = null; onerror: ((e: unknown) => void) | null = null;
  send(v: string) { this.giden.push(JSON.parse(v)); }
  close() { this.readyState = 3; }
  ac() { this.readyState = 1; this.onopen?.({}); }
  gelen(m: unknown) { this.onmessage?.({ data: JSON.stringify(m) }); }
  kop() { this.readyState = 3; this.onclose?.({ code: 1006 }); }
}
const SES = btoa("\u0001\u0000\u0001\u0000");

/** Ekranın yaptığını taklit eder: olaylar `canliYaz` ile balona düşer; bitti/hata `canliSonrasi` ile karara döner */
async function ekran() {
  let gecmis: Satir[] = [{ r: "partner", de: ACILIS }];
  const yeni = { learner: false, partner: false };
  const karar: ("rapor" | "yazili")[] = []; const kipler: CanliKip[] = []; let hata: CanliHata | null = null;
  const soketler: Soket[] = [];
  const t = new CanliTasiyici({
    anahtarAl: async () => ANAHTAR, bitisBildir: async () => undefined,
    soketAc: () => { const s = new Soket(); soketler.push(s); return s; },
    mikrofonAc: async () => ({ kapat: () => undefined }), calici: () => ({ ekle: () => undefined, bosalt: () => undefined, kapat: () => undefined })
  }, {
    kipDegisti: (k) => { kipler.push(k); if (k === "bitti" && !karar.length) karar.push(canliSonrasi(hata?.tur ?? null)); },
    hata: (h) => { hata = h; if (!karar.length) karar.push(canliSonrasi(h.tur)); },
    karsiYazisi: (m) => { const y = yeni.partner; yeni.partner = false; gecmis = canliYaz(gecmis, "partner", m, y); },
    ogrenciYazisi: (m) => { const y = yeni.learner; yeni.learner = false; gecmis = canliYaz(gecmis, "learner", m, y); }
  });
  await t.baslat(canliKart({ durum_tr: "Fırındasın.", rol_partner_tr: "Satıcı", rol_ogrenci_tr: "Müşteri", hedef_kalip_de: KALIPLAR, acilis_de: ACILIS }, "ch:stadler"));
  const s = soketler[0]!; s.ac(); s.gelen({ setupComplete: {} });
  const karsi = (...parca: string[]) => { for (const p of parca) s.gelen({ serverContent: { modelTurn: { parts: [{ inlineData: { data: SES } }] }, outputTranscription: { text: p } } }); s.gelen({ serverContent: { generationComplete: true } }); };
  const ogrenci = (...parca: string[]) => { yeni.learner = true; t.basildi(); for (const p of parca) s.gelen({ serverContent: { inputTranscription: { text: p } } }); yeni.partner = true; t.birakildi(); };
  return { t, s, karsi, ogrenci, gecmis: () => gecmis, karar, kipler, ekle: (x: Satir) => { gecmis = [...gecmis, x]; } };
}

afterEach(() => vi.useRealTimers());

describe("K-25b partner: canlı konuşma", () => {
  it("yazıdan balon: açılış balonu güncellenir, öğrencinin ve karşıdakinin her turu yeni balon, parça parça gelen yazı tek balonda büyür", async () => {
    const e = await ekran();
    e.karsi("Guten Tag! ", "Was darf es sein?");
    expect(e.gecmis()).toEqual([{ r: "partner", de: "Guten Tag! Was darf es sein?" }]);
    e.ogrenci("Ich hätte ", "gern zwei Brezen.");
    e.karsi("Gern. ", "Sonst noch etwas?");
    expect(e.gecmis()).toEqual([{ r: "partner", de: ACILIS }, { r: "learner", de: "Ich hätte gern zwei Brezen." }, { r: "partner", de: "Gern. Sonst noch etwas?" }]);
    // boş yazı balon açmaz; aynı yazı yeni dizi üretmez
    const g = e.gecmis();
    expect(canliYaz(g, "partner", "  ", true)).toBe(g);
    expect(canliYaz(g, "partner", "Gern. Sonst noch etwas?", false)).toBe(g);
    await e.t.bitir();
  });

  it("tik sayımı: hedef kalıplar öğrencinin gelen yazısından yerelde sayılır (ek çağrı yok)", async () => {
    const e = await ekran();
    e.karsi(ACILIS);
    e.ogrenci("Ich hätte gern zwei Brezen.");
    e.karsi("Gern.");
    e.ogrenci("Was kostet das?");
    const ogr = e.gecmis().filter((x) => x.r === "learner").map((x) => x.de);
    expect(kullanilanKaliplar(KALIPLAR, ogr).map((k) => k.kullandi)).toEqual([true, true]);
    expect(yeniKaliplar(KALIPLAR, ogr, kullanilanKaliplar).map((x) => x.length)).toEqual([1, 1]);
    // giden iletilerde metin görevi yok: yalnız setup, açılış metni, bas-bırak
    expect(e.s.giden.filter((x) => JSON.stringify(x).includes("roleplay"))).toEqual([]);
    await e.t.bitir();
  });

  it("8 dakikada rapor: süre dolunca taşıyıcı kapanır, hata yok → rapor ekranı", async () => {
    vi.useFakeTimers();
    const e = await ekran();
    e.karsi(ACILIS); e.ogrenci("Ich hätte gern Brot."); e.karsi("Gern.");
    await vi.advanceTimersByTimeAsync(479_000);
    expect(e.karar).toEqual([]);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(e.kipler.at(-1)).toBe("bitti");
    expect(e.karar).toEqual(["rapor"]);
  });

  it("canlı → yazılı: her düşüş nedeni yazılı partnere iner ve ekranda tek durum cümlesi olur", () => {
    const nedenler: CanliHataTur[] = ["izin_yok", "baglanti_yok", "pay_doldu", "ilk_ses_gelmedi", "kesildi", "sunucu"];
    for (const n of nedenler) {
      expect(canliSonrasi(n)).toBe("yazili");
      expect(partnerKipYazisi("yazili", "bitti", n)).toMatch(/yazılı partnerle sürüyoruz\.$/u);
    }
    expect(partnerKipYazisi("yazili", null, null)).toBeNull(); // canlı hiç açılmadıysa bugünkü ekran
    expect(partnerKipYazisi("canli", "dinliyor", null)).toBe("Canlı ses"); // anlık hâl mikrofonun altında (tek yer)
    // rol kartı sınırı aşmaz, öğrencinin adı gitmez
    const k = canliKart({ durum_tr: "x".repeat(900), rol_partner_tr: "y".repeat(900), rol_ogrenci_tr: "Müşteri", hedef_kalip_de: Array(9).fill("Ich hätte gern …"), acilis_de: ACILIS }, "ch:stadler", "Frau");
    expect(JSON.stringify(k).length).toBeLessThanOrEqual(CANLI_KART_SINIRI);
    expect(CanliRolKarti.safeParse(k).success).toBe(true);
    expect(k.hedef_kaliplar).toHaveLength(6);
  });

  it("yazılı → hazır: pay dolunca yazılı partner hazır konuşmaya düşer; başka sonuçta yazılı kalır", () => {
    expect(haziraDuser({ durum: "hazir" })).toBe(true);
    for (const d of ["tamam", "cevrimdisi", "hata"]) expect(haziraDuser({ durum: d })).toBe(false);
    expect(partnerKipYazisi("hazir", null, "pay_doldu")).toBeNull(); // hazır konuşmanın notu ekranda zaten var (tek yer)
  });

  it("geçişte balonlar kalır: konuşmanın ortasında bağlantı koparsa o ana kadarki balonlar durur, yazılı tur onların sonuna eklenir", async () => {
    const e = await ekran();
    e.karsi(ACILIS); e.ogrenci("Ich hätte gern zwei Brezen."); e.karsi("Gern. Sonst noch etwas?");
    const once = e.gecmis();
    e.s.kop(); // sürdürme tutamağı yok → kesildi
    expect(e.karar).toEqual(["yazili"]);
    expect(e.gecmis()).toBe(once);
    e.ekle({ r: "learner", de: "Nein, danke." });
    expect(e.gecmis().map((x) => x.de)).toEqual([ACILIS, "Ich hätte gern zwei Brezen.", "Gern. Sonst noch etwas?", "Nein, danke."]);
  });
});
