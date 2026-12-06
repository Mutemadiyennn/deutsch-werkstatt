import { describe, expect, it } from "vitest";
import { baslikSigdir, yonergeBoyut } from "./parcalar.tsx";

describe("baslikSigdir: başlık tek satır (K-13 md. 4)", () => {
  it("sığan başlık olduğu gibi kalır", () => {
    expect(baslikSigdir("Dinle ve seç.", null, 300)).toEqual({ baslik: "Dinle ve seç.", devam: null });
  });
  it("virgüllü uzun yönerge virgülden ayrılır; kalan cümle büyük harfle alt satıra geçer", () => {
    const m = "Sorulara sesli cevap ver, kaydını dinle.";
    expect(yonergeBoyut(m, 300).tekSatir).toBe(false);
    const r = baslikSigdir(m, null, 300);
    expect(r).toEqual({ baslik: "Sorulara sesli cevap ver.", devam: "Kaydını dinle." });
    expect(yonergeBoyut(r.baslik, 300).tekSatir).toBe(true);
  });
  it("Türkçe büyük harf (i → İ) ve var olan devam satırı korunur", () => {
    const r = baslikSigdir("Fotoğraflara bak ve kişileri tanı, isimlerini yaz.", "Sonra dinle.", 300);
    expect(r).toEqual({ baslik: "Fotoğraflara bak ve kişileri tanı.", devam: "İsimlerini yaz. Sonra dinle." });
  });
  it("en uzun sığan baş seçilir; virgülsüz ya da hiçbir başı sığmayan başlık değişmez", () => {
    expect(baslikSigdir("Oku, dinle, sonra kendi cevabını yaz ve arkadaşına sor.", null, 200).baslik).toBe("Oku, dinle.");
    const uzun = "Kitaptaki bütün fotoğraflara dikkatle bak ve gördüğün her şeyi tek tek anlat.";
    expect(baslikSigdir(uzun, null, 300)).toEqual({ baslik: uzun, devam: null });
    const virgul = "Kitaptaki bütün fotoğraflara dikkatle bak ve gör, anlat.";
    expect(baslikSigdir(virgul, null, 200)).toEqual({ baslik: virgul, devam: null });
  });
});

describe("baslikSigdir: kısa baş bölünmez", () => {
  it("tek harflik baş başlık olmaz; iki nokta sınır değildir", () => {
    const m = "A, B ve C'deki kişilere bak: Ne diyorlar sence?";
    expect(baslikSigdir(m, "Tahminlerini yaz.", 300)).toEqual({ baslik: m, devam: "Tahminlerini yaz." });
    expect(baslikSigdir("Videoyu izle: mahalle evindeki kişiler ne yapıyor?", null, 250).devam).toBeNull();
    expect(baslikSigdir("A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P", null, 150).baslik).not.toBe("A.");
  });
});
