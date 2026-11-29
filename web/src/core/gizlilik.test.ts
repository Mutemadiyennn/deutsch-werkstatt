import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { aiGecmisi, cerceveGizle, esdegerIstegi, genelSozcukAyarla, MaskeEsit, ogrenciMetniGizle } from "./gizlilik.ts";
import { fillName } from "./persona.ts";

/**
 * O-1b (KAPI kırmızı, #12 7247936103) + inceleme #309 (7250941155) P1-1/P2-1: öğrencinin kendiliğinden söylediği kişisel bilgi
 * maddeden bağımsız gizlenir; kişisel olmayan içerik sözcükleri gizlenmez. İki liste: MASKELENMELI (girdi → beklenen) ve
 * MASKELENMEMELI (değişmez). Uygulamadaki gibi sözlük yüklü (content/v2/registry/lexicon).
 */
beforeAll(() => {
  const d = join(__dirname, "../../../content/v2/registry/lexicon");
  genelSozcukAyarla(readdirSync(d).filter((f) => f.endsWith(".json")).flatMap((f) => (JSON.parse(readFileSync(join(d, f), "utf8")).items as { de: string }[]).map((x) => x.de)));
});

const MASKELENMELI: [string, string][] = [
  // KAPI durumu
  ["ich wohne in Rosenheim im Mai habe ich Geburtstag", "ich wohne in […] im Mai habe ich Geburtstag"],
  // ad
  ["Ich heiße Ayşe Demir.", "Ich heiße […]."],
  ["ich heisse mila und du", "ich heisse […] und du"],
  ["Mein Name ist Kowalski, und Sie?", "Mein Name ist […], und Sie?"],
  ["Mein Vorname ist Elif.", "Mein Vorname ist […]."],
  ["Ich bin Ali. Ich bin neu hier.", "Ich bin […]. Ich bin neu hier."],
  ["Ich bin Frau Yılmaz.", "Ich bin Frau […]."],
  ["ich bin ali", "ich bin […]"],
  // aile bireyi: ad, yaş, yer, iş yeri
  ["Meine Tochter heißt Elif.", "Meine Tochter heißt […]."],
  ["meine frau heisst fatma", "meine frau heisst […]"],
  ["Mein Sohn ist Emre, er ist sieben.", "Mein Sohn ist […], er ist […]."],
  ["Mein Sohn ist sieben.", "Mein Sohn ist […]."],
  ["Meine Mutter wohnt in Trabzon.", "Meine Mutter wohnt in […]."],
  ["mein mann arbeitet bei siemens", "mein mann arbeitet bei […]"],
  ["Ich wohne bei meiner Schwester in Traunstein.", "Ich wohne bei meiner Schwester in […]."],
  // ülke
  ["Ich komme aus der Türkei.", "Ich komme aus der […]."],
  ["Ich komme ursprünglich aus Syrien.", "Ich komme ursprünglich aus […]."],
  ["Aus Polen komme ich.", "Aus […] komme ich."],
  ["Ich komme aus Bosnien und Herzegowina.", "Ich komme aus […]."],
  ["ich komme aus dem irak", "ich komme aus dem […]"],
  ["Ich lebe im Irak.", "Ich lebe im […]."],
  ["Meine Heimat ist Anatolien.", "Meine Heimat ist […]."],
  // inceleme #309 2. tur: "bin aus", umlautsuz ülke, noktalamasız uzun döküm
  ["Ich bin aus Polen.", "Ich bin aus […]."],
  ["ich bin aus izmir", "ich bin aus […]"],
  ["Ich bin aus İzmir.", "Ich bin aus […]."],
  ["Ich bin aus der Türkei.", "Ich bin aus der […]."],
  ["ich komme aus der turkei", "ich komme aus der […]"],
  ["Ich komme aus den USA.", "Ich komme aus den […]."],
  ["ich heisse ali ich komme aus der turkei ich wohne in rosenheim", "ich heisse […] ich komme aus der […] ich wohne in […]"],
  ["Mein Sohn heißt Emre und ist sieben Jahre alt.", "Mein Sohn heißt […] und ist […] Jahre alt."],
  ["Meine Tochter geht in die Schule in Rosenheim.", "Meine Tochter geht in die Schule in […]."],
  // şehir, adres, posta kodu
  ["Ich lebe in Bad Aibling.", "Ich lebe in […]."],
  ["Ich wohne seit drei Jahren in Traunstein.", "Ich wohne seit drei Jahren in […]."],
  ["In Rosenheim wohne ich.", "In […] wohne ich."],
  ["ich wohne in wasserburg am inn", "ich wohne in […]"],
  ["Ich wohne in der Goethestraße 12.", "Ich wohne in der […]."],
  ["Ich wohne in München, in der Hauptstraße 12.", "Ich wohne in […], in der […]."],
  ["Meine Adresse ist Hauptstraße 12, 83646 Bad Tölz.", "Meine Adresse ist […]."],
  ["Ich wohne in der Hauptstraße 12 in 83646 Bad Tölz.", "Ich wohne in der […] in […]."],
  ["Ich wohne in der Nähe von Rosenheim.", "Ich wohne in der Nähe von […]."],
  // telefon, e-posta
  ["Meine Telefonnummer ist 0176 1234567.", "Meine Telefonnummer ist […]."],
  ["Meine Nummer ist null eins sieben sechs eins zwei drei.", "Meine Nummer ist […]."],
  ["Meine E-Mail ist ayse.yilmaz@gmail.com", "Meine E-Mail ist […]"],
  ["Sie können mich unter 08031 / 45 67 89 erreichen.", "Sie können mich unter […] erreichen."],
  // doğum tarihi, yeri, yaş
  ["Mein Geburtstag ist am 3. März 1989.", "Mein Geburtstag ist am […]."],
  ["Ich bin am 3.3.1989 geboren.", "Ich bin am […] geboren."],
  ["Ich bin 1989 in Ankara geboren.", "Ich bin […] in […] geboren."],
  ["Ich bin 34 Jahre alt.", "Ich bin […] Jahre alt."],
  ["ich bin vierunddreißig jahre alt", "ich bin […] jahre alt"],
  ["Ich bin 35.", "Ich bin […]."],
  ["Ich bin dreißig.", "Ich bin […]."],
  ["ich bin dreißig und komme aus polen", "ich bin […] und komme aus […]"],
  // meslek, iş yeri
  ["Ich arbeite als Krankenpfleger.", "Ich arbeite als […]."],
  ["Ich bin Elektriker von Beruf.", "Ich bin […] von Beruf."],
  ["Ich arbeite bei Siemens in München.", "Ich arbeite bei […] in […]."],
  ["Ich arbeite in einem Krankenhaus in Augsburg.", "Ich arbeite in einem Krankenhaus in […]."],
  ["Mein Beruf ist Altenpflegerin.", "Mein Beruf ist […]."],
  // diller, hobi (liste boyunca)
  ["Ich spreche Türkisch und ein bisschen Deutsch.", "Ich spreche […] und ein bisschen Deutsch."],
  ["Ich spreche Türkisch, Kurdisch und ein bisschen Deutsch.", "Ich spreche […] und ein bisschen Deutsch."],
  ["Meine Muttersprache ist Kurdisch.", "Meine Muttersprache ist […]."],
  ["Mein Hobby ist Bogenschießen.", "Mein Hobby ist […]."],
  ["Meine Hobbys sind Kochen und Schach.", "Meine Hobbys sind […]."],
  // medeni durum, çocuk
  ["Ich bin seit fünf Jahren verheiratet.", "Ich bin seit fünf Jahren […]."],
  ["Ich habe zwei Kinder.", "Ich habe […] Kinder."],
  ["ich hab zwei kinder", "ich hab […] kinder"],
  // noktalamasız uzun döküm
  ["ich heiße Anna ich komme aus Polen ich wohne in Rosenheim ich arbeite als Köchin", "ich heiße […] ich komme aus […] ich wohne in […] ich arbeite als […]"],
  ["ich heiße ali ich bin 35 jahre alt", "ich heiße […] ich bin […] jahre alt"]
];

const MASKELENMEMELI = [
  "Ich bin müde.", "Ich bin Ihr neuer Nachbar.", "Im August habe ich Urlaub. Wann ist Ihr Urlaub?", "Das heißt, ich komme morgen.", "Das heißt Brot.",
  "Wie heißt das auf Deutsch?", "Was heißt „Kaution“?", "Ich wohne gern hier.", "Ich spreche ein bisschen Deutsch.", "Ich spreche langsam.",
  "Woher kommen Sie?", "Wo wohnen Sie?", "Ich habe Hunger.", "Ich komme aus dem Büro.", "Ich komme aus der Arbeit.", "Ich komme aus dem Urlaub.",
  "Ich komme gerade aus dem Haus.", "Ich wohne in einer Wohnung.", "Ich wohne im ersten Stock.", "Ich wohne im zweiten Stock.", "Ich wohne in der Nähe.",
  "Ich arbeite in der Küche.", "Ich arbeite in der Nacht.", "Ich arbeite in Teilzeit.", "Ich bin Anfänger.", "Ich bin Kunde bei Ihnen.",
  "Ich bin Deutsch-Lernerin.", "Ich komme am Montag.", "Ich komme um acht Uhr.", "Ich komme in zehn Minuten.", "Ich möchte einen Termin am Donnerstag.",
  "Nein, Donnerstag geht nicht.", "Im Mai habe ich Geburtstag.", "Mein Geburtstag ist im Mai.", "Ich habe einen Termin um 10 Uhr.", "Das kostet 12 Euro.",
  "Ich bin seit drei Wochen hier.", "Ich wohne seit zwei Jahren hier.", "Ich habe keine Kinder.", "Es ist sieben Uhr.", "Ich nehme zwei Brötchen.",
  "Ich spreche Deutsch und Englisch.", "Mein Sohn ist krank.", "Meine Frau ist müde.", "Ich bin hier.", "Ich bin fertig.", "Und Sie?", "Danke schön!",
  "Ich komme mit dem Bus.", "Ich komme aus dem Kurs.", "Ich wohne in der Stadt.", "Ich arbeite im Büro.", "Ich wohne im Zentrum.",
  "Ich heiße [Name]. Ich wohne in […].", "Ich bin 10 Minuten zu spät.", "Ich bin zwei Stunden hier.", "Ich gehe in die Stadt.", "Ich bin aus dem Haus."
];

describe("kişisel bilgi kuralları (maddeden bağımsız): maskelenmeli", () => {
  it.each(MASKELENMELI)("%s", (girdi, beklenen) => { expect(cerceveGizle(girdi)).toBe(beklenen); });
});
describe("kişisel bilgi kuralları: maskelenmemeli (aşırı maskeleme yok)", () => {
  it.each(MASKELENMEMELI.map((s) => [s]))("%s", (s) => { expect(cerceveGizle(s)).toBe(s); });
});
describe("koru: karşı tarafın/istemin sözcükleri kişisel sayılmaz", () => {
  it("kurgu yer adı korunur, gerçek şehir gizlenir", () => {
    const koru = ["Willkommen in Oberwiesing! Wo wohnen Sie?"];
    expect(cerceveGizle("Ich wohne auch in Oberwiesing.", koru)).toBe("Ich wohne auch in Oberwiesing.");
    expect(cerceveGizle("Ich wohne in Rosenheim.", koru)).toBe("Ich wohne in […].");
  });
});
describe("ogrenciMetniGizle: ad + bütün profil değerleri + kurallar", () => {
  it("profildeki her alanın değeri, kuralsız geçse de gizlenir; ad [Name]; yaş rakamla da", () => {
    const profil = { ulke: "Polen", sehir: "Bad Aibling", yas: "34", diller: "Polnisch", meslek: "Krankenpfleger", hobi: "Schach", aile: "verheiratet" };
    const out = ogrenciMetniGizle("Mila hier. Polen ist schön, Bad Aibling auch. Krankenpfleger, Polnisch, Schach, verheiratet. 34!", { name: "Mila", profil });
    for (const v of ["Mila", "Polen", "Bad Aibling", "Krankenpfleger", "Polnisch", "Schach", "verheiratet", "34"]) expect(out).not.toContain(v);
    expect(out.startsWith("[Name] hier.")).toBe(true);
  });
  it("profil boşken de kurallar çalışır", () => {
    expect(ogrenciMetniGizle("Ich wohne in Rosenheim.", { profil: {} })).toBe("Ich wohne in […].");
  });
});

describe("#314: rol oyunu ve equiv_check aynı kurallarla", () => {
  it("aiGecmisi: yalnız öğrenci satırı kurallarla gizlenir; karşı tarafın sözcükleri korunur; ad iki tarafta [Name]", () => {
    const g = aiGecmisi([
      { r: "partner", de: "Guten Tag! Ich bin Frau Brandl aus Oberwiesing. Woher kommen Sie?" },
      { r: "learner", de: "Ich heiße Mila. Ich komme aus Polen und wohne in Rosenheim. Oberwiesing ist schön, ich wohne auch in Oberwiesing." }
    ], { name: "Mila", profil: {} });
    expect(g[0]!.de).toBe("Guten Tag! Ich bin Frau Brandl aus Oberwiesing. Woher kommen Sie?");
    expect(g[1]!.de).toBe("Ich heiße [Name]. Ich komme aus […] und wohne in […]. Oberwiesing ist schön, ich wohne auch in Oberwiesing.");
  });
  it("inceleme #309 P2 takibi: öğrencinin adı karşı tarafın/sorunun bir karakter adıyla aynı olsa da ad çerçevesinde gizlenir", () => {
    const g = aiGecmisi([{ r: "partner", de: "Hallo, ich bin Derya. Und wie heißen Sie?" }, { r: "learner", de: "Ich heiße Derya. Mein Name ist auch Derya. Ich bin Derya!" }], { profil: {} });
    expect(g[1]!.de).not.toContain("Derya");
    // ad dışı çerçevede koru geçerli kalır: kurgu yer korunur
    expect(aiGecmisi([{ r: "partner", de: "Willkommen in Oberwiesing!" }, { r: "learner", de: "Ich wohne auch in Oberwiesing." }], { profil: {} })[1]!.de).toBe("Ich wohne auch in Oberwiesing.");
  });
  it("inceleme P1-2: Arzttermin rol oyunu (ad, doğum tarihi, telefon, adres) gizlenir", () => {
    const g = aiGecmisi([
      { r: "partner", de: "Praxis Dr. Huber, guten Tag. Ihr Name und Ihr Geburtsdatum, bitte?" },
      { r: "learner", de: "Mein Name ist Kaya. Ich bin am dritten März neunzehnhundertneunundachtzig geboren." },
      { r: "learner", de: "Bei der AOK. Meine Telefonnummer ist 0176 5551234." },
      { r: "learner", de: "Mein Geburtsdatum ist der 03.03.1989. Ich wohne in der Hauptstraße 12 in 83646 Bad Tölz." }
    ], { profil: {} });
    const t = g.map((x) => x.de).join(" ");
    for (const v of ["Kaya", "dritten März", "neunzehnhundert", "0176", "5551234", "03.03.1989", "Hauptstraße", "83646", "Tölz"]) expect(t).not.toContain(v);
  });
  // inceleme P1-1: simetrik maske farklı cevapları aynılaştırıyordu; artık kurallar yalnız cevaba, içerik sözcükleri korunur
  const SEKIZ: [string, string][] = [
    ["Ich wohne im zweiten Stock.", "Ich wohne im dritten Stock."],
    ["In Nummer sieben wohne ich.", "In Nummer siebzehn wohne ich."],
    ["Ich wohne in der Brunnengasse sieben.", "Ich wohne in der Brunnengasse siebzehn."],
    ["Entschuldigung, was heißt Pfand?", "Entschuldigung, was heißt Pfanne?"],
    ["Ich arbeite in der Nacht.", "Ich arbeite in der Woche."],
    ["Ich bin dreißig Jahre alt.", "Ich bin dreizehn Jahre alt."],
    ["Ich komme aus Ankara.", "Ich komme aus Antalya."],
    ["Ich arbeite in einem Büro.", "Ich arbeite in einem Bus."]
  ];
  it.each(SEKIZ)("farklı cevap yapay zekâya aynı metin olarak gitmez: %s / %s", (beklenen, cevap) => {
    let v: ReturnType<typeof esdegerIstegi> | null = null;
    try { v = esdegerIstegi({ prompt_tr: "Söyle.", expected: [beklenen], answer: cevap }, { profil: {} }); } catch (e) { expect(e).toBeInstanceOf(MaskeEsit); return; }
    expect(v.expected[0]).not.toBe(v.answer.replace(/\s+$/, ""));
    expect(v.expected[0]).toBe(beklenen);   // içerik sözcükleri korunur
  });
  it("emniyet: maskeden sonra eşitlenen farklı cevap sorulmaz (MaskeEsit; önbellek yanlış 'doğru' taşıyamaz)", () => {
    // profil boşken {ulke} cevaptan doldurulmuş beklenen: "Ankara" ham kabulde yok, iki taraf da "[…]" olur
    expect(() => esdegerIstegi({ prompt_tr: "Nerelisin?", expected: ["Ich komme aus Ankara."], answer: "Ich komme aus Ankra." }, { profil: {} }, ["Ich komme aus {ulke}."])).toThrow(MaskeEsit);
  });
  it("fillName'in cevaptan doldurduğu ad beklenende de gitmez; profil değerleri iki tarafta", () => {
    const v = esdegerIstegi({ prompt_tr: "Adını söyle.", expected: ["Ich heiße Ali."], answer: "ich heisse Ali und du" }, { profil: {} }, ["Ich heiße {name}."]);
    expect(JSON.stringify(v)).not.toContain("Ali");
    const w = esdegerIstegi({ prompt_tr: "x".repeat(400), expected: Array(8).fill("Ich bin Krankenpfleger."), answer: "Mila, Krankenpfleger, " + "a ".repeat(400) }, { name: "Mila", profil: { meslek: "Krankenpfleger" } });
    expect(w.prompt_tr.length).toBe(300); expect(w.expected).toHaveLength(6); expect(w.answer.length).toBeLessThanOrEqual(300);
    expect(JSON.stringify(w)).not.toMatch(/Mila|Krankenpfleger/);
  });
});

describe("#314 3. tur P1: telefon tanıtımı ve soyadı (D-061: yapay zekâya ad gitmez)", () => {
  const TEL_MASKE: [string, string][] = [
    // "<Ad> hier": cümle başında, selamdan sonra
    ["Grüß Gott, Mehmet hier.", "Grüß Gott, […] hier."],
    ["Grüß Gott, Mehmet hier, ich brauche einen Termin.", "Grüß Gott, […] hier, ich brauche einen Termin."],
    ["Mehmet hier. Ich brauche einen Termin.", "[…] hier. Ich brauche einen Termin."],
    ["Hallo, Mehmet Kaya hier.", "Hallo, […] hier."],
    ["Guten Tag, Frau Yılmaz hier.", "Guten Tag, Frau […] hier."],
    ["Guten Tag Çağrı Öztürk hier", "Guten Tag […] hier"],
    ["grüß gott mehmet hier ich brauche einen termin", "grüß gott […] hier ich brauche einen termin"],
    ["hallo ayşe hier", "hallo […] hier"],
    ["Servus, İbrahim hier!", "Servus, […] hier!"],
    // "hier ist <Ad>"
    ["Hier ist Mehmet.", "Hier ist […]."],
    ["Guten Tag, hier ist Mehmet Kaya. Ich möchte einen Termin.", "Guten Tag, hier ist […]. Ich möchte einen Termin."],
    ["hallo hier ist mehmet kaya ich hätte gern einen termin", "hallo hier ist […] ich hätte gern einen termin"],
    ["Grüß Gott, hier ist Herr Öztürk.", "Grüß Gott, hier ist Herr […]."],
    ["Hallo, hier ist Derya.", "Hallo, hier ist […]."],
    // "hier spricht <Ad>"
    ["Hier spricht Mehmet Kaya.", "Hier spricht […]."],
    ["Guten Morgen, hier spricht Ayşe Demir, ich rufe wegen des Termins an.", "Guten Morgen, hier spricht […], ich rufe wegen des Termins an."],
    ["hier spricht çağrı", "hier spricht […]"],
    ["Hier spricht [Name] Kaya.", "Hier spricht [Name] […]."],
    // "<Ad> am Apparat"
    ["Kaya am Apparat.", "[…] am Apparat."],
    ["Ja, Mehmet Kaya am Apparat.", "Ja, […] am Apparat."],
    // soyad: mein Name ist / ich heiße / ich bin (iki–üç sözcük, Türkçe harf, küçük harf)
    ["Mein Name ist Mehmet Kaya.", "Mein Name ist […]."],
    ["Mein Name ist [Name] Kaya.", "Mein Name ist [Name] […]."],
    ["mein name ist mehmet ali kaya", "mein name ist […]"],
    ["Ich heiße Çağrı Öztürk.", "Ich heiße […]."],
    ["ich heiße [Name] yılmaz", "ich heiße [Name] […]"],
    ["Ich bin Mehmet Kaya.", "Ich bin […]."],
    ["ich bin ayşe demir", "ich bin […]"],
    ["Ich bin [Name] Kaya, ich habe einen Termin.", "Ich bin [Name] […], ich habe einen Termin."],
    // çocuğun yaşı: "… und ist vier" (yazıyla, Jahre yok)
    ["Meine Tochter heißt Elif und ist vier.", "Meine Tochter heißt […] und ist […]."],
    ["Mein Sohn heißt Emre und wird sieben.", "Mein Sohn heißt […] und wird […]."]
  ];
  it.each(TEL_MASKE)("maskelenmeli: %s", (g, b) => { expect(cerceveGizle(g)).toBe(b); });
  const TEL_ACIK = [
    "Ich bin hier.", "Ist Herr Wimmer hier?", "Hier ist die Apotheke.", "Hier ist das Rathaus.", "Hier spricht man Deutsch.", "Das Buch ist hier.",
    "Der Bus ist hier.", "Das ist hier.", "Wir sind hier.", "Ist Frau Huber hier?", "Hier ist mein Ausweis.", "Hier ist Ihr Rezept.",
    "Hier ist meine Versichertenkarte.", "Hier ist alles gut.", "Ich bin neu hier.", "Ich wohne hier.", "Wohnst du hier?", "Ist hier noch frei?",
    "Bitte unterschreiben Sie hier.", "Sind Sie neu hier?", "Hier ist es schön.", "Schön hier!", "Wer ist hier?", "Was ist hier los?",
    "Ich bin zum ersten Mal hier.", "ich bin hier", "das ist hier", "Hier spricht niemand Türkisch.", "Hier ist noch Platz.", "Morgen bin ich hier.",
    "Ich bin am Apparat.", "Das Zimmer ist hell und ist vier Meter breit.", "Der Bus kommt um sieben und ist voll."
  ];
  it.each(TEL_ACIK.map((s) => [s]))("maskelenmemeli: %s", (s) => { expect(cerceveGizle(s)).toBe(s); });
  it("rol oyunu (aiGecmisi): adsız profilde ad, adlı profilde farklı ad ve soyad gitmez", () => {
    const h = [{ r: "partner" as const, de: "Praxis Dr. Huber, guten Tag." }, { r: "learner" as const, de: "Grüß Gott, hier spricht Mehmet Kaya. Ich brauche einen Termin." }];
    const adsiz = aiGecmisi(h, { profil: {} }).map((x) => x.de).join(" ");
    expect(adsiz).not.toMatch(/Mehmet|Kaya/);
    const adli = aiGecmisi([...h, { r: "learner", de: "Entschuldigung, Ali Yılmaz hier. Mein Name ist Mehmet Kaya." }], { name: "Mehmet", profil: {} }).map((x) => x.de).join(" ");
    expect(adli).not.toMatch(/Mehmet|Kaya|Ali|Yılmaz/);
    expect(adli).toContain("hier spricht [Name] […].");
  });
  it("Ders (esdegerIstegi): fillName'in koyduğu ad iki tarafta açıkça […]; cümlenin geri kalanı açık", () => {
    const ham = ["Grüß Gott, {name} hier. Ich bräuchte mal 'nen Termin."];
    const exp = ["Grüß Gott, Mehmet hier. Ich bräuchte mal 'nen Termin."];   // fillName(ham, cevap)
    const v = esdegerIstegi({ prompt_tr: "Adınla tanıt.", expected: exp, answer: "Grüß Gott, Mehmet hier, ich brauche einen Termin." }, { profil: {} }, ham);
    expect(JSON.stringify(v)).not.toContain("Mehmet");
    expect(v.expected[0]).toBe("Grüß Gott, […] hier. Ich bräuchte mal 'nen Termin.");
    expect(v.answer).toBe("Grüß Gott, […] hier, ich brauche einen Termin.");
    // çerçevenin tanımadığı yerde de: fillName değeri açıkça maskelenir
    const w = esdegerIstegi({ prompt_tr: "Söyle.", expected: ["Termin für Mehmet Kaya, bitte."], answer: "Termin für Mehmet Kaya bitte" }, { profil: {} }, ["Termin für {name}, bitte."]);
    expect(JSON.stringify(w)).not.toMatch(/Mehmet|Kaya/);
    expect(w.answer).toBe("Termin für […] bitte");
  });
});

describe("#314 3. tur: içerik taraması — telefon tanıtım kalıbındaki ad üç yolda da gitmez", () => {
  it("content/v2'deki her '{name} hier' / 'hier ist|spricht {name}' / '{name} am Apparat' dizgesi × 4 ad × büyük/küçük harf", () => {
    const kok = join(__dirname, "../../../content/v2"), S = new Set<string>();
    const topla = (v: unknown): void => { if (typeof v === "string") { if (/hier (ist|spricht) \{name\}|\{name\} hier|\{name\} am Apparat/i.test(v)) S.add(v.replace(/\{([^{}|]+)\|[^{}|]+\}/g, "$1")); } else if (Array.isArray(v)) v.forEach(topla); else if (v && typeof v === "object") Object.values(v).forEach(topla); };
    const gez = (d: string): void => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) gez(p); else if (f.name.endsWith(".json")) topla(JSON.parse(readFileSync(p, "utf8"))); } };
    gez(kok);
    expect(S.size).toBeGreaterThan(700);
    const kacan: string[] = [];
    for (const s of S) for (const n of ["Mehmet", "Mehmet Kaya", "Çağrı Öztürk", "Ayşe Nur Demir"]) for (const kucuk of [false, true]) {
      let cevap = s.replace(/\{name\}/g, n); if (kucuk) cevap = cevap.toLocaleLowerCase("de");
      const sizar = (t: string) => n.toLocaleLowerCase("de").split(" ").some((p) => t.toLocaleLowerCase("de").includes(p));
      if (sizar(cerceveGizle(cevap))) kacan.push(cevap);
      try { if (sizar(JSON.stringify(esdegerIstegi({ prompt_tr: "x", expected: [fillName(s, cevap)], answer: cevap }, { profil: {} }, [s])))) kacan.push("ders: " + cevap); } catch (e) { expect(e).toBeInstanceOf(MaskeEsit); }
      if (sizar(aiGecmisi([{ r: "learner", de: cevap }], { name: "Ali", profil: {} })[0]!.de)) kacan.push("rol: " + cevap);
    }
    expect(kacan.slice(0, 5)).toEqual([]);
  });
});

describe("#314 2. tur: 12 yanlış + 7 doğru çift (cömert yapay zekâ: '[…]' her sözcüğün yerine geçer)", () => {
  /** en kötü durum: yapay zekâ gizli yeri "anlamı aynı olabilir" diye doldurur */
  const comertYZ = (v: { expected: string[]; answer: string }) => {
    const n = (s: string) => s.toLocaleLowerCase("de").replace(/[.,!?;:]/g, " ").replace(/\s+/g, " ").trim();
    const re = new RegExp(`^${n(v.answer).split("[…]").map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\S+(?: \\S+){0,3}")}$`);
    return v.expected.some((e) => n(e) === n(v.answer) || re.test(n(e)));
  };
  const karar = (beklenen: string, cevap: string, ham?: string[]) => {
    try { return comertYZ(esdegerIstegi({ prompt_tr: "Söyle.", expected: [beklenen], answer: cevap }, { profil: {} }, ham)) ? "dogru" : "yanlis"; }
    catch (e) { expect(e).toBeInstanceOf(MaskeEsit); return "denetlenemedi"; }
  };
  const YANLIS: [string, string][] = [
    ["Ich wohne im zweiten Stock.", "Ich wohne im dritten Stock."],
    ["In Nummer sieben wohne ich.", "In Nummer siebzehn wohne ich."],
    ["Ich wohne in der Brunnengasse sieben.", "Ich wohne in der Brunnengasse siebzehn."],
    ["Entschuldigung, was heißt Pfand?", "Entschuldigung, was heißt Pfanne?"],
    ["Ich arbeite in der Nacht.", "Ich arbeite in der Woche."],
    ["Ich arbeite in einem Büro.", "Ich arbeite in einem Bus."],
    ["Mein Geburtstag ist am 12. März 1988.", "Mein Geburtstag ist am 12. Mai 1988."],
    ["Meine Nummer ist null eins sieben eins.", "Meine Nummer ist null eins sieben drei."],
    ["Ich wohne seit 2022 hier.", "Ich wohne seit 2012 hier."],
    ["Ich bin dreißig Jahre alt.", "Ich bin dreizehn Jahre alt."],
    ["Ich komme aus Ankara.", "Ich komme aus Antalya."],
    ["Ich wohne in Wendlfing.", "Ich wohne in Rosenheim."]
  ];
  it.each(YANLIS)("yanlış cevap 'doğru' çıkmaz: %s → %s", (b, c) => { expect(karar(b, c)).not.toBe("dogru"); });
  const DOGRU: [string, string, string[] | undefined, boolean][] = [
    // [beklenen, cevap, ham kabul, cevapta içerik sözcükleri açık kalmalı]
    ["Ich wohne im zweiten Stock.", "Im zweiten Stock wohne ich.", undefined, true],
    ["Ich wohne in Wendlfing.", "Ich lebe in Wendlfing.", undefined, true],
    ["Ich arbeite in der Nacht.", "Ich arbeite nachts.", undefined, true],
    ["Ich wohne in der Brunnengasse sieben.", "In der Brunnengasse sieben wohne ich.", undefined, true],
    ["Ich komme aus Polen.", "Aus Polen komme ich.", ["Ich komme aus {ulke}."], false],
    ["Ich wohne in Rosenheim.", "Ich lebe in Rosenheim.", ["Ich wohne in {sehir}."], false],
    ["Ich heiße Ali.", "Mein Name ist Ali.", ["Ich heiße {name}."], false]
  ];
  it.each(DOGRU)("doğru çift bozulmaz (yapay zekâya anlamlı metin gider): %s → %s", (b, c, ham, acik) => {
    const v = esdegerIstegi({ prompt_tr: "Söyle.", expected: [b], answer: c }, { profil: {} }, ham);
    if (acik) expect(v.answer).toBe(c); else expect(v.expected[0]).toContain("[…]");
  });
  it("P2: fillName dolduramazsa yer tutucu bozulmaz ({[…]} yok)", () => {
    const v = esdegerIstegi({ prompt_tr: "Adını söyle.", expected: ["Ich heiße {name}."], answer: "Ich heisse Elif und du" }, { profil: {} }, ["Ich heiße {name}."]);
    expect(v.expected[0]).toBe("Ich heiße {name}.");
    expect(cerceveGizle("Ich heiße {name}.")).toBe("Ich heiße {name}.");
  });
});
