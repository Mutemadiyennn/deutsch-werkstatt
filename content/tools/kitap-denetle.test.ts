import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { KITAP_ORNEK, KITAP_ORNEK_SECENEK } from "../../packages/shared/src/kitapOrnek.ts";
import { cumleOku, kitapDenetleKos, rafDosyalari, yasakOku } from "./kitap-denetle.ts";

/** sahte raf: örnek ünitenin medyası, sicil dosyaları ve paket */
function rafKur(paket: unknown = KITAP_ORNEK) {
  const kok = mkdtempSync(join(tmpdir(), "kitap-raf-"));
  const yaz = (y: string, v: string) => { mkdirSync(dirname(join(kok, y)), { recursive: true }); writeFileSync(join(kok, y), v); };
  for (const d of KITAP_ORNEK_SECENEK.dosyalar) yaz(d as string, "x");
  yaz(".git/HEAD", "x");
  yaz("a2/sicil/beklenen-u01.json", JSON.stringify(KITAP_ORNEK_SECENEK.beklenen));
  yaz("a2/sicil/cumleler-u01.json", JSON.stringify(KITAP_ORNEK_SECENEK.cumleler));
  yaz("a2/sicil/yasak.txt", "# gizli liste\nyasaksoz\n");
  yaz("a2/u01/paket.json", JSON.stringify(paket));
  return kok;
}

describe("kitap denetleyicisinin komut satırı (K-3)", () => {
  it("raf dosyaları köke göre ve .git'siz listelenir; yasak ve cümle dosyası okunur", () => {
    const kok = rafKur();
    const d = rafDosyalari(kok);
    expect(d).toContain("a2/ses/kb-1-02.mp3"); expect(d.some((x) => x.startsWith(".git"))).toBe(false);
    expect(yasakOku("# x\n a \n\nb")).toEqual(["a", "b"]);
    expect(cumleOku("Hallo.\tMerhaba.\nTschüss.", false)).toEqual([{ de: "Hallo.", tr: "Merhaba." }, "Tschüss."]);
  });
  it("sahte ünite varsayılan sicil dosyalarıyla geçer (çıkış 0), atlanan denetim yok", () => {
    const kok = rafKur();
    const k = kitapDenetleKos({ paket: join(kok, "a2/u01/paket.json"), raf: kok });
    expect(k.kod).toBe(0); expect(k.satirlar).toEqual(["GEÇTİ: 0 bulgu"]);
  });
  it("bozuk paket 1 ile çıkar; eksik sicil dosyası 'atlandı' der; paket yoksa 2", () => {
    const p = structuredClone(KITAP_ORNEK); p.baslik_de = "Yasaksoz";
    const kok = rafKur(p);
    const k = kitapDenetleKos({ paket: join(kok, "a2/u01/paket.json"), raf: kok });
    expect(k.kod).toBe(1); expect(k.bulgular.map((b) => b.kural)).toEqual([9]);
    const bos = mkdtempSync(join(tmpdir(), "kitap-bos-"));
    const k2 = kitapDenetleKos({ paket: join(kok, "a2/u01/paket.json"), raf: bos });
    expect(k2.satirlar.filter((s) => s.startsWith("atlandı"))).toHaveLength(3);
    expect(k2.bulgular.every((b) => b.kural === 4)).toBe(true); // boş rafta medya yok
    expect(kitapDenetleKos({ paket: join(bos, "yok.json"), raf: bos }).kod).toBe(2);
  });
  it("gerçek komut: bulgu varsa çıkış kodu 1, yoksa 0", () => {
    const iyi = rafKur();
    const kos = (kok: string) => spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(__dirname, "kitap-denetle-kos.ts"), join(kok, "a2/u01/paket.json"), "--raf", kok], { encoding: "utf8" });
    const a = kos(iyi);
    expect(a.status, a.stderr).toBe(0); expect(a.stdout).toMatch(/GEÇTİ/);
    const p = structuredClone(KITAP_ORNEK); p.gunler.pop();
    const b = kos(rafKur(p));
    expect(b.status).toBe(1); expect(b.stderr).toMatch(/kural 1/);
  }, 30_000);
});
