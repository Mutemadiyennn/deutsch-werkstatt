/**
 * Başlık–yönerge çelişkisi taraması (PM, #338 görüntü notu md. 2; inceleme #344): madde ekranlarının başlık (kicker) ve yönerge
 * metinleri birbirini yalanlamaz. Kaynak dosyalarındaki satırlar taranır; yeni bir çelişki girince test kırmızı olur.
 * Kurallar: (1) "Boşluğu doldur" başlığıyla yalnız "Bütün cümleyi yaz." yönergesi aynı satırda olmaz; (2) "Dinle ve cevap ver" başlığı
 * dikte yönergesiyle ("Duyduğunu yaz") koşulsuz birleşmez; (3) "Almanca söyle" / "Yaz / söyle" mikrofon koşulu olmadan yazılmaz.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const KOK = join(import.meta.dirname, "..");
const DOSYALAR = ["screens/Player.tsx", "ui/drill.tsx", "ui/soru/Soru.tsx", "ui/soru/AkisAdim.tsx", "screens/Assess.tsx", "screens/Medya.tsx", "screens/Ders.tsx"];
function tara(): string[] {
  const out: string[] = [];
  for (const f of DOSYALAR) {
    readFileSync(join(KOK, f), "utf8").split("\n").forEach((satir, i) => {
      const yer = `${f}:${i + 1}`;
      if (/Boşluğu doldur/.test(satir) && /[">]Bütün cümleyi yaz\.["<]/.test(satir)) out.push(`${yer}: "Boşluğu doldur" + "Bütün cümleyi yaz."`);
      if (/>Dinle ve cevap ver ·/.test(satir) && /Duyduğunu yaz/.test(satir)) out.push(`${yer}: "Dinle ve cevap ver" + "Duyduğunu yaz"`);
      // koşulsuz "Almanca söyle" başlığı (mikrofon yokken de görünür)
      if (/class="kicker">Almanca söyle( ·|<)/.test(satir)) out.push(`${yer}: koşulsuz "Almanca söyle" başlığı`);
      if (/>Yaz \/ söyle<\/button>/.test(satir)) out.push(`${yer}: koşulsuz "Yaz / söyle" kipi`);
    });
  }
  return out;
}
describe("başlık–yönerge çelişkisi yok (PM, #344)", () => {
  it("kaynakta çelişkili başlık–yönerge çifti 0", () => { expect(tara()).toEqual([]); });
});
