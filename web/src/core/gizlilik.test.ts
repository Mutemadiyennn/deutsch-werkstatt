import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { cerceveGizle, genelSozcukAyarla, ogrenciMetniGizle } from "./gizlilik.ts";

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
