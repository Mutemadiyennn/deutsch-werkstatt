import { describe, expect, it } from "vitest";
import { ilkHarf, ipucuylaTamamla, kabulEder } from "./kitapOyna.ts";

/* K-94: ilk harf ipucu "H _ _ _ _" gösterilirken harfi yazmadan kalanını yazan öğrenci yanlış sayılıyordu. */
describe("K-94 ilk harf ipucu: harfli de harfsiz de kabul", () => {
  const kabul = ["Enno Quast"];
  it("ipucu ilk harfi gösterir", () => expect(ilkHarf("Enno Quast").startsWith("E _")).toBe(true));
  it("harfsiz yazılan kalan tamamlanır ve kabul edilir", () => {
    expect(kabulEder(kabul, "nno Quast").ok).toBe(false);
    const t = ipucuylaTamamla(kabul, "nno Quast");
    expect(t).toBe("Enno Quast");
    expect(kabulEder(kabul, t).ok).toBe(true);
    expect(kabulEder(kabul, ipucuylaTamamla(kabul, " nno quast ")).ok).toBe(true);
  });
  it("tam yazılan cevap değişmez", () => expect(ipucuylaTamamla(kabul, "Enno Quast")).toBe("Enno Quast"));
  it("yanlış cevap yanlış kalır (harf eklenince de tutmuyorsa dokunulmaz)", () => {
    expect(ipucuylaTamamla(kabul, "nno")).toBe("nno");
    expect(ipucuylaTamamla(kabul, "Maria")).toBe("Maria");
    expect(ipucuylaTamamla(kabul, "")).toBe("");
  });
  it("birden çok kabul biçiminde her birinin ilk harfi denenir", () => {
    expect(ipucuylaTamamla(["bin", "heiße"], "eiße")).toBe("heiße");
    expect(ipucuylaTamamla(["bin", "heiße"], "in")).toBe("bin");
  });
});
