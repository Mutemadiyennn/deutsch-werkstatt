import { describe, expect, it } from "vitest";
import { aiGecmisi, cerceveGizle, esdegerIstegi, ogrenciMetniGizle } from "./gizlilik.ts";

/**
 * O-1b (KAPI kırmızı, #12 7247936103): öğrencinin kendiliğinden söylediği kişisel bilgi, maddenin yuvasından bağımsız olarak
 * yapay zekâya gitmez. Her profil alanı için en az bir çerçeve; noktalamasız ses tanıma dökümü; sonraki cümle maskelenmez.
 */
describe("genel kişisel bilgi çerçeveleri (maddeden bağımsız)", () => {
  it("KAPI durumu: yuvasız maddede söylenen şehir gizlenir, sonraki cümle kalır", () => {
    expect(cerceveGizle("ich wohne in Rosenheim im Mai habe ich Geburtstag")).toBe("ich wohne in […] im Mai habe ich Geburtstag");
  });
  it.each([
    ["ad", "Ich heiße Ayşe Demir.", "Ich heiße […]."],
    ["ad (ses tanıma, küçük harf)", "ich heisse mila und du", "ich heisse […] und du"],
    ["ad", "Mein Name ist Kowalski, und Sie?", "Mein Name ist […], und Sie?"],
    ["ad (ich bin + özel ad)", "Ich bin Ali. Ich bin neu hier.", "Ich bin […]. Ich bin neu hier."],
    ["ad (hitapla)", "Ich bin Frau Yılmaz.", "Ich bin Frau […]."],
    ["aile üyesinin adı", "Meine Tochter heißt Elif.", "Meine Tochter heißt […]."],
    ["ülke", "Ich komme aus der Türkei.", "Ich komme aus der […]."],
    ["ülke (araya sözcük)", "Ich komme ursprünglich aus Syrien.", "Ich komme ursprünglich aus […]."],
    ["ülke (ters)", "Aus Polen komme ich.", "Aus […] komme ich."],
    ["şehir", "Ich lebe in Bad Aibling.", "Ich lebe in […]."],
    ["şehir (araya sözcük)", "Ich wohne seit drei Jahren in Traunstein.", "Ich wohne seit drei Jahren in […]."],
    ["şehir (ters)", "In Rosenheim wohne ich.", "In […] wohne ich."],
    ["adres", "Ich wohne in der Goethestraße 12.", "Ich wohne in der […]."],
    ["yaş", "Ich bin 34 Jahre alt.", "Ich bin […] Jahre alt."],
    ["yaş (sözle)", "ich bin vierunddreißig jahre alt", "ich bin […] jahre alt"],
    ["meslek", "Ich arbeite als Krankenpfleger.", "Ich arbeite als […]."],
    ["meslek", "Ich bin Elektriker von Beruf.", "Ich bin […] von Beruf."],
    ["iş yeri", "Ich arbeite bei Siemens in München.", "Ich arbeite bei […] in […]."],
    ["diller (Deutsch ve niteleyici kalır)", "Ich spreche Türkisch und ein bisschen Deutsch.", "Ich spreche […] und ein bisschen Deutsch."],
    ["ana dil", "Meine Muttersprache ist Kurdisch.", "Meine Muttersprache ist […]."],
    ["hobi", "Mein Hobby ist Bogenschießen.", "Mein Hobby ist […]."],
    ["hobi", "Meine Hobbys sind Kochen und Schach.", "Meine Hobbys sind […] und Schach."],
    ["medeni durum", "Ich bin seit fünf Jahren verheiratet.", "Ich bin seit fünf Jahren […]."],
    ["çocuk sayısı", "Ich habe zwei Kinder.", "Ich habe […] Kinder."]
  ])("%s: %s", (_ad, girdi, beklenen) => {
    expect(cerceveGizle(girdi)).toBe(beklenen);
  });
  it("noktalamasız uzun döküm: her çerçeve kendi yerinde, sonraki cümlenin başı kalır", () => {
    expect(cerceveGizle("ich heiße Anna ich komme aus Polen ich wohne in Rosenheim ich arbeite als Köchin"))
      .toBe("ich heiße […] ich komme aus […] ich wohne in […] ich arbeite als […]");
  });
  it("kişisel bilgi olmayan cümleler değişmez (aşırı maskeleme yok)", () => {
    for (const s of ["Ich bin müde.", "Ich bin Ihr neuer Nachbar.", "Im August habe ich Urlaub. Wann ist Ihr Urlaub?", "Das heißt, ich komme morgen.",
      "Ich wohne gern hier.", "Ich spreche ein bisschen Deutsch.", "Woher kommen Sie?", "Wo wohnen Sie?", "Ich habe Hunger."])
      expect(cerceveGizle(s)).toBe(s);
  });
  it("önceden maskelenmiş yer bozulmaz", () => {
    expect(cerceveGizle("Ich heiße [Name]. Ich wohne in […].")).toBe("Ich heiße [Name]. Ich wohne in […].");
  });
});

describe("ogrenciMetniGizle: ad + bütün profil değerleri + çerçeveler (yapay zekâya giden öğrenci satırı için tek işlev)", () => {
  it("profildeki her alanın değeri, çerçevesiz geçse de gizlenir; ad [Name] olur (rol oyunu geri koyar)", () => {
    const profil = { ulke: "Polen", sehir: "Bad Aibling", yas: "34", diller: "Polnisch", meslek: "Krankenpfleger", hobi: "Schach", aile: "verheiratet" };
    const out = ogrenciMetniGizle("Mila hier. Polen ist schön, Bad Aibling auch. Krankenpfleger, Polnisch, Schach, verheiratet.", { name: "Mila", profil });
    for (const v of ["Mila", "Polen", "Bad Aibling", "Krankenpfleger", "Polnisch", "Schach", "verheiratet"]) expect(out).not.toContain(v);
    expect(out.startsWith("[Name] hier.")).toBe(true);
  });
  it("profil boşken de çerçeveler çalışır", () => {
    expect(ogrenciMetniGizle("Ich wohne in Rosenheim.", { profil: {} })).toBe("Ich wohne in […].");
  });
});

describe("öbür yapay zekâ yolları (rol oyunu, equiv_check) aynı işlevle", () => {
  it("koru: karşı tarafın/sahnenin söylediği kurgu yer adı gizlenmez, öğrencinin gerçek şehri gizlenir", () => {
    const koru = ["Willkommen in Oberwiesing! Wo wohnen Sie?"];
    expect(cerceveGizle("Ich wohne auch in Oberwiesing.", koru)).toBe("Ich wohne auch in Oberwiesing.");
    expect(cerceveGizle("Ich wohne in Rosenheim.", koru)).toBe("Ich wohne in […].");
  });
  it("aiGecmisi: yalnız öğrenci satırı çerçeveyle gizlenir; ad iki tarafta da [Name]", () => {
    const g = aiGecmisi([
      { r: "partner", de: "Guten Tag! Ich bin Frau Brandl aus Oberwiesing. Woher kommen Sie?" },
      { r: "learner", de: "Ich heiße Mila. Ich komme aus Polen und wohne in Rosenheim." }
    ], { name: "Mila", profil: {} });
    expect(g[0]!.de).toBe("Guten Tag! Ich bin Frau Brandl aus Oberwiesing. Woher kommen Sie?");
    expect(g[1]!.de).toBe("Ich heiße [Name]. Ich komme aus […] und wohne in […].");
  });
  it("esdegerIstegi: cevap ve beklenen aynı maskeyle (tutarlı karşılaştırma); cevaptan doldurulmuş ad beklenen içinde de gitmez", () => {
    const v = esdegerIstegi({ prompt_tr: "Nerede oturduğunu söyle.", expected: ["Ich wohne in Ali.", "Ich heiße Ali."], answer: "Ich wohnen in Rosenheim" }, { profil: {} });
    expect(v.answer).toBe("Ich wohnen in […]");
    expect(v.expected).toEqual(["Ich wohne in […].", "Ich heiße […]."]);
    expect(JSON.stringify(v)).not.toMatch(/Rosenheim|Ali/);
  });
  it("esdegerIstegi: profildeki ad ve değerler her alanda gizlenir; uzunluk sınırları korunur", () => {
    const v = esdegerIstegi({ prompt_tr: "x".repeat(400), expected: Array(8).fill("Ich bin Krankenpfleger."), answer: "Mila, Krankenpfleger. " + "a ".repeat(400) },
      { name: "Mila", profil: { meslek: "Krankenpfleger" } });
    expect(v.prompt_tr.length).toBe(300); expect(v.expected).toHaveLength(6); expect(v.answer.length).toBeLessThanOrEqual(300);
    expect(JSON.stringify(v)).not.toMatch(/Mila|Krankenpfleger/);
  });
});
