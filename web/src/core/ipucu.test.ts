/**
 * D-2b P1-2 (#327 rapor-31-54-u2) + PM kararı (#332 inceleme): 64. gün yapboz taşında `als` altında "-dığında" yazıyordu, cümlede
 * anlam "olarak". İpucu tek ve kısa anlam: önce cümlenin kendi açıklaması, yoksa asıl anlam; harita büyük/küçük harfe duyarlı.
 */
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../content/tools/load.ts";
import { cerceveIpucu, cerceveSozluk, ilkAnlam, sieKarari, tasCumleBaslari } from "./ipucu.ts";
import { yapbozSozcukleri } from "./yapbozYuva.ts";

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
  it("#342 2. tur: Türkçe harfte sözcük sınırı, Präteritum ve güçlü geçmiş, boşluklu fiil, 2. çoğul iyelik/ad-fiil (inceleme 7258602457)", () => {
    const S = (de: string, tr: string) => cerceveIpucu(s, "Sie", { de, tr }, true, 0);
    expect(S("Sie müssen diese Tabletten regelmäßig nehmen.", "Bu hapları düzenli içmeniz gerekiyor.")).toBe("siz");
    expect(S("Sie müssen die Tabletten ___ nehmen.", "Hapları düzenli içmeniz gerekiyor.")).toBe("siz");
    expect(S("Sie müssen kein Formular ausfüllen, das haben wir schon.", "Form doldurmanız gerekmiyor, o bizde var.")).toBe("siz");
    expect(S("Sie kannte die Stadt nicht, weil sie noch nie dort gewesen war.", "Şehri tanımıyordu, çünkü daha önce hiç orada bulunmamıştı.")).toBe("o");
    expect(S("Sie ___ Fieber.", "Onun ateşi var.")).toBe("o");
    expect(S("Sie ___ ihre Ausbildung im Juni.", "Kadın meslek eğitimini haziranda bitiriyor.")).toBe("o");
    expect(S("Sie haben Kinder?", "Çocuklarınız var mı?")).toBe("siz");
    expect(S("Sie hatte keine Zeit.", "Vakti yoktu.")).toBe("o");
    expect(S("Sie ging nach Hause.", "Eve gitti.")).toBe("o");
    expect(S("Sie trinken zu wenig Wasser, sagt Dr. Weber.", "Dr. Weber, gerekenden az su içtiğinizi söylüyor.")).toBe("siz");
    // kanıt yoksa ipucu yok (yanlış zamir göstermekten iyi)
    expect(S("Sie sind jederzeit willkommen.", "Her zaman bekleriz.")).toBeUndefined();
  });
  it("#342 2. tur: . ? ! : sonrasındaki 'Sie' cümle başıdır; karar o cümlenin kendi Türkçesinden", () => {
    expect(tasCumleBaslari("Ioana ist sehr fleißig. Sie lernt jeden Abend Deutsch.")).toEqual([true, false, false, false, true, false, false, false, false]);
    expect(tasCumleBaslari("Sie trinken zu wenig Wasser, sagt Dr. Weber.").filter(Boolean)).toHaveLength(1);
    const I = (de: string, tr: string) => { const i = yapbozSozcukleri(de).lastIndexOf("Sie"); return cerceveIpucu(s, "Sie", { de, tr }, tasCumleBaslari(de)[i]!, i); };
    expect(I("Ioana ist sehr fleißig. Sie lernt jeden Abend Deutsch.", "Ioana çok çalışkan. Her akşam Almanca çalışıyor.")).toBe("o");
    expect(I("Derya hat angerufen. Sie kommt morgen nicht.", "Derya aradı. Yarın gelmiyor.")).toBe("o");
    expect(I("Die Küche ist neu. Sie ist sehr schön.", "Mutfak yeni. Çok güzel.")).toBe("o");
    expect(I("Und die Bananen? Sie sind billig!", "Peki muzlar? Onlar ucuz!")).toBe("onlar");
    expect(I("Annas Eltern? Sie wohnen in der Nähe.", "Anna'nın annesiyle babası mı? Yakınlarda oturuyorlar.")).toBe("onlar");
    expect(I("Bei meiner Tante. Sie hatte Geburtstag.", "Teyzemdeydim. Doğum günüydü.")).toBe("o");
    expect(I("Sie ist Krankenpflegerin. Sie arbeitet in der Nacht.", "Hemşire. Gece çalışıyor.")).toBe("o");
    expect(I("Der Kuchen kann warten. Sie nicht.", "Pasta bekleyebilir. Siz bekleyemezsiniz.")).toBe("siz");
    // öbür cümlenin çoğul adı ("Havlular") kanıt sayılmaz
    expect(I("– Die Handtücher sind nicht sauber. – Oh, Entschuldigung! Sie bekommen sofort frische.", "– Havlular temiz değil. – Ah, kusura bakmayın! Hemen temizlerini getiriyoruz.")).toBeUndefined();
    // cümle ortasındaki büyük "Sie" kibar hitap kalır
    expect(cerceveIpucu(s, "Sie", { de: "Kein Problem, Sie können auch ein Praktikum machen.", tr: "Sorun değil, staj da yapabilirsiniz." }, false, 2)).toBe("siz");
  });
  it("#342 2. tur tarama: içerikteki bütün cümle başı 'Sie'ler (229 dizgi başı + iç cümle başları) Türkçedeki açık kanıtla çelişmez", () => {
    const yuk: { de: string; tr: string; i: number }[] = []; const gor = new Set<string>();
    const gez = (o: unknown): void => {
      if (Array.isArray(o)) { o.forEach(gez); return; }
      if (!o || typeof o !== "object") return;
      const r = o as Record<string, unknown>;
      if (typeof r.de === "string" && typeof r.tr === "string") {
        const de = r.de, tr = r.tr, b = tasCumleBaslari(de);
        yapbozSozcukleri(de).forEach((x, i) => { const k = `${de}|${i}`; if (x === "Sie" && b[i] && !gor.has(k)) { gor.add(k); yuk.push({ de, tr, i }); } });
      }
      Object.values(r).forEach(gez);
    };
    gez(c);
    expect(yuk.filter((x) => x.i === 0).length).toBeGreaterThanOrEqual(229);
    const celisen: string[] = [], bos: string[] = [];
    for (const x of yuk) {
      const h = cerceveIpucu(s, "Sie", x, true, x.i);
      if (h === undefined) { bos.push(x.de); continue; }
      // bağımsız kanıt (tek cümlelik dizgide): Türkçede açıkça "siz/-sınız" varsa "o"/"onlar" olamaz; "onlar" varsa "siz" olamaz; 3. tekil fiil varsa "o"
      const tr = x.tr.toLocaleLowerCase("tr"), f = (yapbozSozcukleri(x.de)[x.i + 1] ?? "").toLowerCase();
      if (/^(ist|hat|hatte|war|arbeitet|wohnt|kommt)$/.test(f) && h !== "o") celisen.push(`${h}: ${x.de}`);
      if (/(?<!\p{L})(siz|sizin|size)(?!\p{L})|s[ıi]n[ıi]z(?!\p{L})/u.test(tr) && !/(?<!\p{L})onlar/u.test(tr) && tasCumleBaslari(x.de).filter(Boolean).length === 1 && h !== "siz") celisen.push(`${h}: ${x.de}`);
      if (/^onlar(?!\p{L})/u.test(tr) && h !== "onlar") celisen.push(`${h}: ${x.de}`);
      expect(sieKarari(x, x.i) ?? undefined).toBe(h === "siz" ? "siz" : h);
    }
    expect(celisen).toEqual([]);
    // ipucu verilmeyenler (Türkçede zamir kanıtı yok; açıklamada tek tek gerekçeli): en çok 6
    expect(bos.length).toBeLessThanOrEqual(6);
  });
});

