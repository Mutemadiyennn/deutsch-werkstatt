/**
 * D-2b P1-2 (#327 rapor-31-54-u2) + PM kararı (#332 inceleme): 64. gün yapboz taşında `als` altında "-dığında" yazıyordu, cümlede
 * anlam "olarak". İpucu tek ve kısa anlam: önce cümlenin kendi açıklaması, yoksa asıl anlam; harita büyük/küçük harfe duyarlı.
 */
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../content/tools/load.ts";
import { cerceveIpucu, cerceveSozluk, ilkAnlam } from "./ipucu.ts";

const c = loadContent();
const s = cerceveSozluk(c.lexemes);

describe("yapboz taşı ipucu: tek kısa anlam, cümleye göre (PM 7055715440 md. 8, #332)", () => {
  it("als: 64. gün cümlesinde 'olarak'; zaman cümlesinde (kaydın kendi örneği) '-dığında'; cümlesiz asıl anlam", () => {
    expect(cerceveIpucu(s, "als", { de: "Luka hat als Kellner gearbeitet.", tr: "Luka garson olarak çalıştı." })).toBe("olarak");
    expect(cerceveIpucu(s, "Als", { de: "Als Luka nach Deutschland kam, war alles neu für ihn.", tr: "Luka Almanya'ya geldiğinde her şey onun için yeniydi." }, true)).toBe("-dığında");
    expect(cerceveIpucu(s, "als")).toBe("olarak");
  });
  it("küçük 'sie' cümle ortasında asla 'siz' değil: Türkçeye göre 'o' ya da 'onlar'; büyük 'Sie' cümle ortasında 'siz'", () => {
    expect(cerceveIpucu(s, "sie", { de: "Heute arbeitet sie im Büro.", tr: "Bugün o ofiste çalışıyor." })).toBe("o");
    expect(cerceveIpucu(s, "sie", { de: "Morgen kommen sie zu uns.", tr: "Yarın onlar bize geliyor." })).toBe("onlar");
    expect(cerceveIpucu(s, "sie", { de: "Wann kommt sie?", tr: "Ne zaman geliyor?" })).toBe("o");
    expect(cerceveIpucu(s, "Sie", { de: "Können Sie das bitte wiederholen?", tr: "Bunu tekrar eder misiniz?" })).toBe("siz");
    // cümle başı: Türkçesine göre
    expect(cerceveIpucu(s, "Sie", { de: "Sie arbeitet in einem Büro.", tr: "O bir ofiste çalışıyor." }, true)).toBe("o");
  });
  it("denn: tek anlam; 'çünkü' cümlesinde 'çünkü', soru cümlesinde asıl anlam", () => {
    expect(cerceveIpucu(s, "denn", { de: "Ich bleibe zu Hause, denn ich bin krank.", tr: "Evde kalıyorum, çünkü hastayım." })).toBe("çünkü");
    expect(cerceveIpucu(s, "denn", { de: "Wie spät ist es denn?", tr: "Saat kaç acaba?" })).toBe("acaba");
  });
  it("tek anlamlı sözcük ilk anlamıyla; ipucu hiçbir zaman ' / ' ile iki anlam değil", () => {
    const tek = c.lexemes.find((l) => l.card === false && c.lexemes.filter((x) => x.card === false && x.de === l.de).length === 1)!;
    expect(cerceveIpucu(s, tek.de)).toBe(ilkAnlam(tek.tr));
    for (const l of c.lexemes.filter((x) => x.card === false)) expect(cerceveIpucu(s, l.de)).not.toContain(" / ");
  });
  it("cümle başındaki 'Sie' + 3. tekil fiil 'o'; 'Sie' + çoğul fiil Türkçeye göre 'siz' ya da 'onlar'", () => {
    expect(cerceveIpucu(s, "Sie", { de: "Sie ist Mutter von zwei Kindern.", tr: "İki çocuk annesi." }, true)).toBe("o");
    expect(cerceveIpucu(s, "Sie", { de: "Sie arbeitet im Krankenhaus.", tr: "Hastanede çalışıyor." }, true)).toBe("o");
    expect(cerceveIpucu(s, "Sie", { de: "Sie kommen aus der Türkei.", tr: "Türkiye'densiniz." }, true)).toBe("siz");
    expect(cerceveIpucu(s, "Sie", { de: "Sie wohnen in München.", tr: "Onlar Münih'te oturuyor." }, true)).toBe("onlar");
  });
});
