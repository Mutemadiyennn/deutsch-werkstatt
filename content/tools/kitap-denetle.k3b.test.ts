import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { KITAP_ORNEK, KITAP_ORNEK_SECENEK } from "../../packages/shared/src/kitapOrnek.ts";
import { kitapDenetleKos } from "./kitap-denetle.ts";

function rafKur(dosyalar: Record<string, string>) {
  const kok = mkdtempSync(join(tmpdir(), "kitap-k3b-"));
  for (const d of KITAP_ORNEK_SECENEK.dosyalar) dosyalar[d as string] ??= "x";
  for (const [y, v] of Object.entries(dosyalar)) { mkdirSync(dirname(join(kok, y)), { recursive: true }); writeFileSync(join(kok, y), v); }
  return kok;
}
const beklenen = JSON.stringify(KITAP_ORNEK_SECENEK.beklenen), cumle = JSON.stringify(KITAP_ORNEK_SECENEK.cumleler);

describe("K-3b: komut satırı varsayılanları seviyeden", () => {
  it("A1 paketi a1/sicil altındaki dosyaları bulur, a2/sicil'e bakmaz", () => {
    const p = { ...KITAP_ORNEK, seviye: "A1" };
    const kok = rafKur({ "a1/sicil/beklenen-u01.json": beklenen, "a1/sicil/cumleler-u01.json": cumle, "a2/sicil/beklenen-u01.json": JSON.stringify({ maddeler: [{ id: "kb-01-Z-9" }] }), "a1/d1/paket.json": JSON.stringify(p) });
    const k = kitapDenetleKos({ paket: join(kok, "a1/d1/paket.json"), raf: kok });
    expect(k.bulgular).toEqual([]);
    expect(k.satirlar.filter((s) => s.startsWith("atlandı"))).toEqual(["atlandı: yasak sözcük listesi (belge/yasak.txt, a1/sicil/yasak.txt yok)"]);
  });
  it("A2 paketi a2/sicil'i okur; yasak listesi önce belge/yasak.txt", () => {
    const p = { ...KITAP_ORNEK, baslik_de: "Probe-Einheit Belgewort" };
    const kok = rafKur({ "a2/sicil/beklenen-u01.json": beklenen, "a2/sicil/cumleler-u01.json": cumle, "a1/sicil/beklenen-u01.json": JSON.stringify({ maddeler: [{ id: "kb-01-Z-9" }] }),
      "belge/yasak.txt": "belgewort\n", "a2/sicil/yasak.txt": "sicilwort\n", "a2/u01/paket.json": JSON.stringify(p) });
    const k = kitapDenetleKos({ paket: join(kok, "a2/u01/paket.json"), raf: kok });
    expect(k.satirlar.some((s) => s.startsWith("atlandı"))).toBe(false);
    expect(k.bulgular.map((b) => b.kural)).toEqual([9]);
    writeFileSync(join(kok, "belge/yasak.txt"), "baskasoz\n");
    expect(kitapDenetleKos({ paket: join(kok, "a2/u01/paket.json"), raf: kok }).kod).toBe(0); // sicildeki eski liste okunmadı
  });
});
