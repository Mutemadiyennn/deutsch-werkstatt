import { describe, it, expect } from "vitest";
import type { LearnerItem } from "@dw/shared";
import { haftaAdi, haftaCumlesi, haftaGunleri, haftaNo, haftaSatiri, haftaSayilari, noktalar, soyledi, tanidi, taninanKelime, yanlistanSonraGun } from "./ben.ts";
import { hizliGecis, review } from "./srs.ts";
import POLICY from "../policy.json" with { type: "json" };

const oge = (id: string, p: Partial<LearnerItem> & { pOk?: number; pN?: number; ilk?: string; son?: string; uretim?: string[] } = {}): LearnerItem => ({
  itemId: id, kind: "lexeme", inBank: false, gaps: [], u: 0, durable: p.durable ?? false,
  passive: { s: 0, n: p.pN ?? p.pOk ?? 0, ok: p.pOk ?? 0, last: p.son },
  active: { s: 0, n: 0, ok: 0, sessions: (p.uretim ?? []).map((t, i) => `s${i}@${Date.parse(t)}`) },
  firstAt: p.ilk ? { passive: p.ilk } : undefined
});
const GUN1 = "2026-11-20T10:00:00", GUN2 = "2026-11-21T10:00:00";

describe("Ben: noktalar kanıttan (PM-084 md. 5.2, OD-4/OD-8)", () => {
  it("hafta: 1–7 → 1, 8 → 2; gün aralığı", () => {
    expect(haftaNo(1)).toBe(1); expect(haftaNo(7)).toBe(1); expect(haftaNo(8)).toBe(2);
    expect(haftaGunleri(2)).toEqual([8, 9, 10, 11, 12, 13, 14]);
  });
  it("tanıma: tek günde iki doğru yetmez (gün kuralı); iki ayrı günde dolar", () => {
    expect(tanidi(oge("a", { pOk: 3, ilk: GUN1, son: GUN1 }))).toBe(false);
    expect(tanidi(oge("a", { pOk: 1, ilk: GUN1, son: GUN2 }))).toBe(false);
    expect(tanidi(oge("a", { pOk: 2, ilk: GUN1, son: GUN2 }))).toBe(true);
    expect(tanidi(oge("a", { pOk: 2, pN: 10, ilk: GUN1, son: GUN2 }))).toBe(false);   // doğruluk %20 (OD-4: ≥ %90)
    expect(tanidi(oge("a", { uretim: [GUN1, GUN2] }))).toBe(true);
    expect(tanidi(undefined)).toBe(false);
  });
  it("söyleyebiliyorum yalnız iki ayrı GÜNDE doğru üretimle; aynı gün iki oturum (durable) yetmez", () => {
    expect(soyledi(oge("a", { pOk: 5, ilk: GUN1, son: GUN2 }))).toBe(false);
    expect(soyledi(oge("a", { durable: true, uretim: ["2026-11-20T08:00:00", "2026-11-20T15:00:00"] }))).toBe(false);
    expect(soyledi(oge("a", { uretim: [GUN1, GUN2] }))).toBe(true);
  });
  it("nokta, günün kartlarının oranı eşiği geçince dolar; üçüncü nokta kanıt yokken dolmaz; kart yoksa boş", () => {
    const m = new Map([
      ["k1", oge("k1", { pOk: 2, ilk: GUN1, son: GUN2 })], ["k2", oge("k2", { pOk: 2, ilk: GUN1, son: GUN2 })],
      ["k3", oge("k3", { pOk: 2, ilk: GUN1, son: GUN2 })], ["k4", oge("k4", { pOk: 2, ilk: GUN1, son: GUN2 })], ["k5", oge("k5", { pOk: 1, ilk: GUN1, son: GUN1 })]
    ]);
    expect(noktalar(["k1", "k2", "k3", "k4", "k5"], m, 0.8)).toEqual([true, false, false]);
    expect(noktalar(["k1", "k2", "k3", "k5", "yok"], m, 0.8)).toEqual([false, false, false]);
    const d = new Map([...m].map(([k, v]) => [k, { ...v, active: { ...v.active, sessions: [`a@${Date.parse(GUN1)}`, `b@${Date.parse(GUN2)}`] } }]));
    expect(noktalar(["k1", "k2", "k3", "k4", "k5"], d, 0.8)).toEqual([true, true, false]);
    expect(noktalar([], d, 0.8)).toEqual([false, false, false]);
  });
  it("bu hafta: yalnız sıfır olmayan sayılar; hepsi sıfırsa tek dürüst cümle", () => {
    const items = new Map([["k1", oge("k1", { uretim: [GUN1, GUN2] })], ["k2", oge("k2", { durable: true })]]);
    const s = haftaSayilari({ kartlar: ["k1", "k2", "k1"], items, bitenGun: 2, medya: ["m1", "m2"], medyaBitti: new Set(["m2", "baska"]) });
    expect(s).toEqual({ kalici: 1, gun: 2, kayit: 1 });
    expect(haftaCumlesi(s)).toBe("1 kelime kalıcı oldu. 2 günü bitirdin. 1 kaydı dinledin.");
    expect(haftaCumlesi({ kalici: 0, gun: 1, kayit: 0 })).toBe("1 günü bitirdin.");
    expect(haftaCumlesi({ kalici: 0, gun: 0, kayit: 0 })).toBe("İlk günün bitince burada göreceksin.");
    expect(haftaCumlesi({ kalici: 0, gun: 0, kayit: 0 })).not.toMatch(/\b0\b/);
    expect(haftaCumlesi({ kalici: 0, gun: 0, kayit: 0 }, 2)).toBe("Bu haftanın ilk günü bitince burada göreceksin.");
  });
  it("alt satır ve kelime haritası sayısı", () => {
    expect(haftaSatiri("A1", 1)).toBe("A1 yolunun 1. haftasındasın.");
    expect(haftaSatiri(null, 3)).toBe("Yolun 3. haftasındasın.");
    expect(taninanKelime([oge("a", { pOk: 1 }), oge("b"), { ...oge("c", { pOk: 2 }), kind: "pattern" }])).toBe(1);
  });
});

/** PM-202: kartın tanıma geçmişi gerçek `review` ile (gün, doğru mu); her değerlendirme ayrı an */
function gecmis(...g: [string, boolean][]): LearnerItem {
  let it: LearnerItem | undefined;
  g.forEach(([gun, ok], i) => { it = review(it, { itemId: "lx:p", path: "passive", outcome: ok ? "correct" : "wrong", session: `s@${Date.parse(gun) + i}` }, new Date(Date.parse(`${gun}T08:00:00`) + i * 60_000)); });
  return it!;
}
const G = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;

describe("PM-202 (#354 PM kararı, D-133): 'anlıyorum' = son yanlıştan sonra ≥ dogru_gun_min ayrı günde doğru", () => {
  it("policy: dogru_gun_min 2; pencere anahtarı yok; nokta_oran aynen", () => {
    expect(POLICY.ben.dogru_gun_min).toBe(2);
    expect("pencere" in POLICY.ben).toBe(false);
    expect(POLICY.ben.nokta_oran).toBe(0.8);
  });
  it("hiç yanlış yok: 2 ayrı günde 2 doğru dolar; tek günde kaç doğru olursa olsun dolmaz", () => {
    expect(tanidi(gecmis([G(1), true], [G(1), true], [G(1), true]))).toBe(false);
    expect(tanidi(gecmis([G(1), true], [G(2), true]))).toBe(true);
  });
  it("ilk gün yanlış, sonra iki ayrı günde doğru: dolar (ömür boyu oran düşük olsa da)", () => {
    const it = gecmis([G(1), false], [G(1), false], [G(1), true], [G(2), true]);
    expect(it.passive.ok / it.passive.n).toBeLessThan(0.9);
    expect(tanidi(it)).toBe(true);
    // yanlışla aynı gün sonraki doğru + ertesi gün doğru = 2 ayrı gün
    expect(tanidi(gecmis([G(1), true], [G(2), false], [G(2), true], [G(3), true]))).toBe(true);
  });
  it("son yanlıştan sonra yalnız tek günde doğru: dolmaz; son değerlendirme yanlış: dolmaz", () => {
    expect(tanidi(gecmis([G(1), true], [G(2), true], [G(3), false], [G(3), true], [G(3), true]))).toBe(false);
    expect(tanidi(gecmis([G(1), true], [G(2), true], [G(3), true], [G(4), false]))).toBe(false);
  });
  it("hiç doğru bilinmeyen kart asla dolmaz", () => {
    const g: [string, boolean][] = Array.from({ length: 12 }, (_, i) => [G(1 + i), false]);
    const it = gecmis(...g);
    expect(yanlistanSonraGun(it.passive.son!)).toBe(0);
    expect(tanidi(it, 0)).toBe(false);
    expect(tanidi(it)).toBe(false);
  });
  it("iz yalnız gereken kadar: son yanlış + gün başına bir doğru, en çok dogru_gun_min gün", () => {
    const it = gecmis([G(1), true], [G(2), false], [G(3), true], [G(3), true], [G(4), true], [G(5), true]);
    expect(it.passive.son!.map((x) => `${x.at.slice(8, 10)}${x.ok ? "+" : "-"}`)).toEqual(["02-", "04+", "05+"]);
    expect(gecmis([G(1), true], [G(2), true], [G(3), true]).passive.son!.length).toBe(2);
  });
  it("eski kayıt (iz yok): eski kural (≥ %90, ilk ve son ayrı gün); iz başlayınca yeni kural, öncesindeki yanlış izden önce kalır", () => {
    expect(tanidi(oge("a", { pOk: 9, pN: 10, ilk: GUN1, son: GUN2 }))).toBe(true);
    expect(tanidi(oge("a", { pOk: 8, pN: 10, ilk: GUN1, son: GUN2 }))).toBe(false);
    let it = oge("a", { pOk: 8, pN: 10, ilk: GUN1, son: GUN2 });
    it = review(it, { itemId: "a", path: "passive", outcome: "correct", session: "x" }, new Date(`${G(3)}T08:00:00`));
    expect(tanidi(it)).toBe(false);   // izde tek gün
    it = review(it, { itemId: "a", path: "passive", outcome: "correct", session: "x" }, new Date(`${G(4)}T08:00:00`));
    expect(tanidi(it)).toBe(true);
  });
});

describe("#354 P2-1: eski kurala göre 'anlıyorum' olan kart güncelleme günü sönmez (sonEski bayrağı)", () => {
  const r = (it: LearnerItem, ok: boolean, gun: string, saat = "08:00") => review(it, { itemId: it.itemId, path: "passive", outcome: ok ? "correct" : "wrong", session: "x" }, new Date(`${gun}T${saat}:00`));
  it("5/5 doğru eski kayıt + bir doğru: hâlâ sayılır; + yanlış: sayılmaz; sonra iki ayrı günde doğru: yeniden sayılır", () => {
    let it = oge("a", { pOk: 5, pN: 5, ilk: GUN1, son: GUN2 });
    expect(tanidi(it)).toBe(true);
    it = r(it, true, G(3));
    expect(it.passive.sonEski).toBe(true);
    expect(tanidi(it)).toBe(true);                 // eskiden false (iz tek günle başlıyordu)
    it = r(it, true, G(3), "09:00");
    expect(tanidi(it)).toBe(true);                 // aynı gün bir doğru daha: bayrak duruyor
    it = r(it, false, G(4));
    expect(it.passive.sonEski).toBeUndefined();
    expect(tanidi(it)).toBe(false);
    it = r(it, true, G(4), "09:00");
    expect(tanidi(it)).toBe(false);                // yanlıştan sonra tek gün
    it = r(it, true, G(5));
    expect(tanidi(it)).toBe(true);                 // normal kural: son yanlıştan sonra 2 ayrı gün
    it = r(it, true, G(6));
    expect(it.passive.sonEski).toBeUndefined();    // bayrak geri gelmez
  });
  it("eski kayıt, ilk yeni değerlendirme yanlış: bayrak yok, sayılmaz", () => {
    const it = r(oge("a", { pOk: 5, pN: 5, ilk: GUN1, son: GUN2 }), false, G(3));
    expect(it.passive.sonEski).toBeUndefined();
    expect(tanidi(it)).toBe(false);
  });
  it("uydurma yok: eski kuralı sağlamayan eski kart bayrak almaz", () => {
    for (const o of [oge("a", { pOk: 8, pN: 10, ilk: GUN1, son: GUN2 }), oge("a", { pOk: 3, pN: 3, ilk: GUN1, son: GUN1 }), oge("a", { pOk: 1, pN: 1, ilk: GUN1, son: GUN1 }), oge("a")]) {
      expect(tanidi(o)).toBe(false);
      const it = r(o, true, G(3));
      expect(it.passive.sonEski).toBeUndefined();
      expect(tanidi(it)).toBe(false);
    }
  });
  it("izi olan (yeni) kart bayrak almaz; aktif yol değerlendirmesi bayrak koymaz", () => {
    expect(r(gecmis([G(1), true], [G(2), true]), true, G(3)).passive.sonEski).toBeUndefined();
    const a = review(oge("a", { pOk: 5, pN: 5, ilk: GUN1, son: GUN2 }), { itemId: "a", path: "active", outcome: "correct", session: "x" }, new Date(`${G(3)}T08:00:00`));
    expect(a.passive.sonEski).toBeUndefined();
    expect(a.passive.son).toBeUndefined();
    expect(tanidi(a)).toBe(true);                  // tanıma yolu dokunulmadı: eski kural
  });
  it("hızlı geçiş (B16) de izi başlatır: eski kuralı sağlayan kartta bayrak, sağlamayanda yok", () => {
    const now = new Date(`${G(3)}T08:00:00`);
    expect(hizliGecis(oge("lx:a", { pOk: 5, pN: 5, ilk: GUN1, son: GUN2 }), "lx:a", "g@1", now).passive.sonEski).toBe(true);
    expect(hizliGecis(oge("lx:a", { pOk: 8, pN: 10, ilk: GUN1, son: GUN2 }), "lx:a", "g@1", now).passive.sonEski).toBeUndefined();
    expect(hizliGecis(undefined, "lx:a", "g@1", now).passive.sonEski).toBeUndefined();
  });
});

describe("D: kullanıcıya görünen hafta adı", () => {
  it("her hafta '<n>. hafta'; 'İlk Hafta' yok", () => {
    expect(haftaAdi(1)).toBe("1. hafta");
    expect(haftaAdi(2)).toBe("2. hafta");
    expect(`${haftaAdi(1)} sınavla geçildi`).toBe("1. hafta sınavla geçildi");
  });
  it("web/src ekranlarında kullanıcıya görünen 'İlk Hafta' metni kalmadı (yorumlar hariç)", async () => {
    const { readdirSync, readFileSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const kok = join(__dirname, "..");
    const dosyalar: string[] = [];
    const gez = (d: string) => { for (const f of readdirSync(d)) { const y = join(d, f); if (statSync(y).isDirectory()) gez(y); else if (/\.(tsx?|json)$/.test(f) && !/\.test\./.test(f)) dosyalar.push(y); } };
    gez(kok);
    const bulgu: string[] = [];
    for (const y of dosyalar) readFileSync(y, "utf8").split("\n").forEach((satir, i) => {
      const kod = satir.replace(/\/\/.*$/, "").replace(/^\s*\*.*$/, "").replace(/\/\*.*?(\*\/|$)/g, "");
      if (/İlk Hafta/i.test(kod)) bulgu.push(`${y}:${i + 1}`);
    });
    expect(bulgu).toEqual([]);
  });
});
