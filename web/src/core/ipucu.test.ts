/**
 * D-2b P1-2 (#327 rapor-31-54-u2): 64. gün yapboz taşında `als` altında "-dığında" yazıyordu, cümlede anlam "olarak".
 * Neden: çerçeve sözcüğü ipucu haritası yazılışa göre kuruluyor, eş yazılışlı ikinci anlam (lx:als#2) birinciyi eziyordu.
 */
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../content/tools/load.ts";
import { cerceveIpuclari, ilkAnlam } from "./ipucu.ts";

const c = loadContent();
const ip = cerceveIpuclari(c.lexemes);

describe("yapboz taşı ipucu: eş yazılışlı çerçeve sözcükleri (D-2b P1-2)", () => {
  it("als: asıl anlam önce, ikinci anlam ezmez", () => {
    expect(ip.get("als")).toBe("olarak / -dığında");
  });
  it("denn ve sie de iki anlamıyla; küçük 'sie' yalnız 'siz' gösterilmez", () => {
    expect(ip.get("denn")).toBe("acaba / çünkü");
    expect(ip.get("sie")).toBe("o / siz");
  });
  it("tek anlamlı sözcük eskisi gibi ilk anlamıyla", () => {
    const tek = c.lexemes.find((l) => l.card === false && c.lexemes.filter((x) => x.card === false && x.de.toLowerCase() === l.de.toLowerCase()).length === 1)!;
    expect(ip.get(tek.de.toLowerCase())).toBe(ilkAnlam(tek.tr));
  });
});
