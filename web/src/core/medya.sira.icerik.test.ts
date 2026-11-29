/**
 * Medya şıkları karışır (D-1 P1-2, PM-158): içerikte doğru şık çoğunlukla ilk sırada (946 sorunun 692'si); gösterimde şıklar
 * soru kimliğine bağlı tohumla karışır. İçerikteki `ans` indeksi değişmez; eşleme `sikSirasi` ile kodda.
 * Gerçek içerik üzerinde: doğru şıkkın ekranda ilk sırada kalma oranı %25–45 (3 şıkta ≈ %33); aynı soru her açılışta aynı sırada.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Gun, medyalar } from "@dw/shared";
import { medyaSorulari, sikSirasi } from "./medya.ts";

const KOK = join(import.meta.dirname, "../../../content/v2/m1");
const sorular = readdirSync(KOK).filter((f) => /^gun-\d+\.json$/.test(f)).sort()
  .flatMap((f) => medyalar(Gun.parse(JSON.parse(readFileSync(join(KOK, f), "utf8")))).flatMap((m) => medyaSorulari(m)));

describe("Medya şık sırası (D-1 P1-2)", () => {
  it("gerçek içerikte bütün seçmeli medya soruları sayılır", () => {
    expect(sorular.length).toBeGreaterThan(900);
    // içerikteki durum (D-1 sayımı): doğru şık çoğunlukla ilk sırada; karıştırma bu yüzden gerekli
    expect(sorular.filter((s) => s.ans === 0).length / sorular.length).toBeGreaterThan(0.6);
  });
  it("doğru şık ekranda ilk sırada %25–45 oranında kalır (içerikte ilk sırada olsa da)", () => {
    const ilk = sorular.filter((s) => sikSirasi(s.tohum, s.n)[0] === s.ans).length;
    const oran = ilk / sorular.length;
    expect(oran).toBeGreaterThanOrEqual(0.25);
    expect(oran).toBeLessThanOrEqual(0.45);
  });
  it("doğru şık her konuma düşer (3 şıklı sorularda her konum en az %20)", () => {
    const uc = sorular.filter((s) => s.n === 3);
    const say = [0, 0, 0];
    for (const s of uc) say[sikSirasi(s.tohum, s.n).indexOf(s.ans)]!++;
    for (const c of say) expect(c / uc.length).toBeGreaterThanOrEqual(0.2);
  });
  it("sıra kararlı ve bir permütasyon: aynı soruya geri dönünce değişmez", () => {
    for (const s of sorular.slice(0, 50)) {
      const a = sikSirasi(s.tohum, s.n);
      expect(sikSirasi(s.tohum, s.n)).toEqual(a);
      expect([...a].sort()).toEqual([...Array(s.n).keys()]);
    }
  });
  it("tohumlar sorular arasında ayrık (aynı kayıtta iki soru aynı tohumu almaz)", () => {
    expect(new Set(sorular.map((s) => s.tohum)).size).toBe(sorular.length);
  });
});
