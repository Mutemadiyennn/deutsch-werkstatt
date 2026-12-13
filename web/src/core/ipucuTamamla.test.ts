import { describe, expect, it } from "vitest";
import { ilkHarf, ipucuylaTamamla, kabulEder } from "./kitapOyna.ts";

/* K-94: ilk harf ipucu "H _ _ _ _" gösterilirken harfi yazmadan kalanını yazan öğrenci yanlış sayılıyordu. */
describe("K-94 ilk harf ipucu: harfli de harfsiz de kabul", () => {
  const kabul = ["Jonas Keller"];
  it("ipucu ilk harfi gösterir", () => expect(ilkHarf("Jonas Keller").startsWith("J _")).toBe(true));
  it("harfsiz yazılan kalan tamamlanır ve kabul edilir", () => {
    expect(kabulEder(kabul, "onas Keller").ok).toBe(false);
    const t = ipucuylaTamamla(kabul, "onas Keller");
    expect(t).toBe("Jonas Keller");
    expect(kabulEder(kabul, t).ok).toBe(true);
    expect(kabulEder(kabul, ipucuylaTamamla(kabul, " onas keller ")).ok).toBe(true);
  });
  it("tam yazılan cevap değişmez", () => expect(ipucuylaTamamla(kabul, "Jonas Keller")).toBe("Jonas Keller"));
  it("yanlış cevap yanlış kalır (harf eklenince de tutmuyorsa dokunulmaz)", () => {
    expect(ipucuylaTamamla(kabul, "onas")).toBe("onas");
    expect(ipucuylaTamamla(kabul, "Maria")).toBe("Maria");
    expect(ipucuylaTamamla(kabul, "")).toBe("");
  });
  it("birden çok kabul biçiminde her birinin ilk harfi denenir", () => {
    expect(ipucuylaTamamla(["bin", "heiße"], "eiße")).toBe("heiße");
    expect(ipucuylaTamamla(["bin", "heiße"], "in")).toBe("bin");
  });
});
