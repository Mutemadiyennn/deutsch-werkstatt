import { describe, expect, it } from "vitest";
import { STT_HATA_TR } from "../../../services/speech.ts";
import { hataParcala } from "./TaniMikrofonu.tsx";

describe("tanımalı mikrofon: Türkçe hata en çok iki satır", () => {
  it("kısa hata olduğu gibi kalır", () => {
    expect(hataParcala(STT_HATA_TR.sessiz)).toEqual({ kisa: STT_HATA_TR.sessiz, devam: null });
  });
  it("uzun hata ilk cümle + açılan ayrıntı", () => {
    const p = hataParcala(STT_HATA_TR.izin);
    expect(p.kisa).toBe("Mikrofon izni yok.");
    expect(p.devam).toMatch(/^iPhone'da Einstellungen/);
    const h = hataParcala(STT_HATA_TR.hizmet);
    expect(h.kisa).toBe("Konuşma tanıma şu an kullanılamıyor.");
    expect(h.devam).toContain("yazarak");
  });
});
