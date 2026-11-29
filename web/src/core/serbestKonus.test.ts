import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PROFIL_YUVALARI, SerbestKonus, toks } from "@dw/shared";
import { bosYuvalar, degerlendir, gizle, ornekCoz, type ProfilDegerleri } from "./serbestKonus.ts";
import { cumleler } from "./okuma.ts";
import { konusmaEkle, konusmaSay } from "./konusma.ts";

const k = SerbestKonus.parse({
  id: "m1:01:k1", durum_tr: "Kursta biri seninle tanışmak istiyor.", gorev_tr: "Adını, nereli olduğunu ve nerede yaşadığını söyle.",
  hedefler: [
    { id: "h1", tr: "adını söyle", kaliplar: ["Ich heiße ___.", "Mein Name ist ___.", "Ich bin ___."], yuva: "name" },
    { id: "h2", tr: "nereli olduğunu söyle", kaliplar: ["Ich komme aus ___.", "Ich bin aus ___.", "Aus ___."], yuva: "ulke" },
    { id: "h3", tr: "nerede yaşadığını söyle", kaliplar: ["Ich wohne in ___.", "Ich lebe in ___.", "In ___."], yuva: "sehir" }
  ],
  ornek_de: "Ich heiße {name}. Ich komme aus {ulke}. Ich wohne in {sehir}.", ornek_tr: "…"
});

describe("serbest konuşma değerlendirmesi (çevrimdışı)", () => {
  it("noktalamalı döküm: hedefler ve cümle sayısı", () => {
    const r = degerlendir(k, ["Ich heiße Mila. Ich wohne in Oberwiesing."]);
    expect(r.hedefler.map((h) => h.tamam)).toEqual([true, false, true]);
    expect(r.cumle).toBe(2); expect(r.yeter).toBe(true); expect(r.tamam).toBe(2);
  });
  it("ses tanıma noktalama koymasa da hedefler bulunur, cümle sayısı çakışmasız yerlerden", () => {
    const r = degerlendir(k, ["ich heisse Mila ich komme aus Polen ich wohne in Oberwiesing"]);
    expect(r.tamam).toBe(3); expect(r.cumle).toBe(3); expect(r.yeter).toBe(true);
  });
  it("inceleme #281 P1-2: aynı yeri iki kalıp tutarsa belirgin olan kazanır; tek cümle iki hedef ve iki cümle sayılmaz", () => {
    const r = degerlendir(k, ["Ich bin aus Polen."]);
    expect(r.hedefler.map((h) => h.tamam)).toEqual([false, true, false]);
    expect(r.cumle).toBe(1); expect(r.yeter).toBe(false);
  });
  it("inceleme #281 P1-2: hedefe uymayan iki parça noktalamasız da iki cümle", () => {
    const r = degerlendir(k, ["guten Tag", "das Wetter ist schön"]);
    expect(r.cumle).toBe(2); expect(r.yeter).toBe(true); expect(r.tamam).toBe(0);
  });
  it("tek cümle yetmez; boş döküm hiçbir hedefi karşılamaz", () => {
    expect(degerlendir(k, ["Hallo."]).yeter).toBe(false);
    const bos = degerlendir(k, ["  "]);
    expect(bos.cumle).toBe(0); expect(bos.tamam).toBe(0);
  });
  it("kalıp sözcük sınırında aranır (\"in\" sözcüğün içinde eşleşmez)", () => {
    expect(degerlendir(k, ["Kinder spielen gern."]).hedefler[2]!.tamam).toBe(false);
  });
});

describe("profil yuvaları (karar 2)", () => {
  it("örnek profilden çözülür, boş alan …", () => {
    expect(ornekCoz(k.ornek_de, { name: "Mila", ulke: "Polen" })).toBe("Ich heiße Mila. Ich komme aus Polen. Ich wohne in … .");
  });
  it("boş yuvalar: hedeflerden ve örnekten, ad hariç", () => {
    expect(bosYuvalar(k, { ulke: "Polen" })).toEqual(["sehir"]);
    expect(bosYuvalar(k, { ulke: "Polen", sehir: "Rosenheim" })).toEqual([]);
  });
  it("yapay zekâya giden dökümde profil değerleri ve ad gizlenir", () => {
    expect(gizle("Ich heiße Mila. Ich komme aus Polen und wohne in Bad Aibling.", { name: "Mila", ulke: "Polen", sehir: "Bad Aibling" }))
      .toBe("Ich heiße […]. Ich komme aus […] und wohne in […].");
    // sözcük içinde değil
    expect(gizle("Milano", { name: "Mila" })).toBe("Milano");
  });
  it("inceleme #281 P1-1: ses tanımanın Almanca yazımı da gizlenir (persona.redact ile)", () => {
    for (const [ad, soz] of [["Gülşen", "Gülsen"], ["Çağrı", "Cagri"], ["İbrahim", "Ibrahim"], ["Özge", "Oezge"]] as const)
      expect(gizle(`Ich heiße ${soz}.`, { name: ad })).toBe("Ich heiße […].");
    expect(gizle("Ich heiße Anna Maria.", { name: "Anna Maria" })).toBe("Ich heiße […].");
    expect(gizle("Ich heiße Maria und du?", { name: "Anna Maria" })).toBe("Ich heiße […] und du?");
  });
  it("inceleme #281 P1-1: profil boşken yuvalı hedefin ___'ine düşen sözcükler gizlenir, kalıp sözcükleri kalır", () => {
    expect(gizle("ich heiße Anna Maria ich komme aus der Ukraine ich wohne in Bad Aibling", {}, k))
      .toBe("ich heiße […] […] ich komme aus der […] ich wohne in […] […]");
    expect(gizle("Ich heiße Gülsen. Ich komme aus Polen.", {}, k)).toBe("Ich heiße […]. Ich komme aus […].");
  });
  it("O-1b (KAPI kırmızı): yuvasız maddede kendiliğinden söylenen kişisel bilgi de gizlenir (profil boş)", () => {
    const tatil = SerbestKonus.parse({
      id: "m1:02:k2", durum_tr: "Molada şefin tatil planlarını soruyor.", gorev_tr: "Tatilinin hangi ayda olduğunu söyle.",
      hedefler: [{ id: "h1", tr: "tatil ayı", kaliplar: ["Im ___ habe ich Urlaub.", "Mein Urlaub ist im ___.", "Im ___."] }, { id: "h2", tr: "sor", kaliplar: ["Wann ist Ihr Urlaub?", "Und Ihr Urlaub?", "Und Sie?"] }],
      ornek_de: "Im August habe ich Urlaub. Wann ist Ihr Urlaub?", ornek_tr: "…"
    });
    expect(gizle("ich wohne in Rosenheim im Mai habe ich Geburtstag", {}, tatil)).toBe("ich wohne in […] im Mai habe ich Geburtstag");
    expect(gizle("Ich heiße Elif, ich arbeite als Köchin. Im Mai habe ich Urlaub.", {}, tatil)).toBe("Ich heiße […], ich arbeite als […]. Im Mai habe ich Urlaub.");
    // maddenin sorusundaki kurgu yer kişisel değildir; öğrencinin gerçek şehri gizlenir (inceleme #309 2. tur)
    const soru = SerbestKonus.parse({ ...tatil, soru_de: "Wohnen Sie auch in Wendlfing?" });
    expect(gizle("Ja, ich wohne auch in Wendlfing.", {}, soru)).toBe("Ja, ich wohne auch in Wendlfing.");
    expect(gizle("Nein, ich wohne in Rosenheim.", {}, soru)).toBe("Nein, ich wohne in […].");
  });
  it("kume yer tutucusu profil yuvalarının hepsini ad yeri sayar (sözcük sayılmaz)", () => {
    for (const y of PROFIL_YUVALARI) expect(toks(`Ich komme aus {${y}}.`)).toEqual(["ich", "komme", "aus"]);
  });
});

describe("konuşma kaydı (karar 4)", () => {
  const t = new Date(2026, 10, 27, 10).getTime(), yarin = new Date(2026, 10, 28, 10).getTime();
  it("yalnız sesli adım konuşma sayılır; aynı adım bir kez, son sonuç geçerli", () => {
    let r = konusmaEkle(undefined, t, { id: "a", gun: 3, sesli: false });
    r = konusmaEkle(r, t, { id: "b", gun: 3, sesli: true });
    expect(konusmaSay(r, t)).toEqual({ sesli: 1, yazili: 1 });
    r = konusmaEkle(r, t, { id: "a", gun: 3, sesli: true });
    expect(konusmaSay(r, t)).toEqual({ sesli: 2, yazili: 0 });
  });
  it("gün değişince sayı sıfırdan", () => {
    const r = konusmaEkle(undefined, t, { id: "a", gun: 3, sesli: true });
    expect(konusmaSay(r, yarin)).toEqual({ sesli: 0, yazili: 0 });
    expect(konusmaEkle(r, yarin, { id: "b", gun: 4, sesli: true }).adimlar).toHaveLength(1);
  });
});

describe("O-1b md. 3: yuva cümle sınırını ve sonraki hedefin başını yutmaz (dilbilimci bulgusu)", () => {
  const ikram = SerbestKonus.parse({
    id: "m1:09:k1", durum_tr: "…", gorev_tr: "…",
    hedefler: [
      { id: "h1", tr: "hediyeyi ver", kaliplar: ["Das ist für dich, ___!", "Für dich, ___!", "Das ist für dich, ___."], yuva: "name" },
      { id: "h2", tr: "çay ikram et", kaliplar: ["Möchtest du Tee?", "Möchtest du einen Tee?", "Tee?"] }
    ],
    ornek_de: "Das ist für dich, {name}! Möchtest du Tee?", ornek_tr: "…"
  });
  const tanis = SerbestKonus.parse({
    id: "m1:09:k2", durum_tr: "…", gorev_tr: "…",
    hedefler: [
      { id: "h1", tr: "memnun ol", kaliplar: ["Freut mich, ___!", "Freut mich, ___.", "Sehr erfreut, ___."], yuva: "name" },
      { id: "h2", tr: "adını söyle", kaliplar: ["Ich heiße ___.", "Mein Name ist ___.", "Ich bin ___."], yuva: "name" }
    ],
    ornek_de: "Freut mich, …! Ich heiße {name}.", ornek_tr: "…"
  });
  const tamam = (k: SerbestKonus, p: string) => degerlendir(k, [p]).hedefler.map((h) => h.tamam);
  it("noktalamasız döküm: yuva sonraki hedefin ilk sözcüğünü yutmaz", () => {
    expect(tamam(ikram, "das ist für dich möchtest du tee")).toEqual([false, true]);
    expect(tamam(tanis, "freut mich ich heiße Ali")).toEqual([false, true]);
  });
  it("noktalamalı metin: yuva cümle sonunu geçmez", () => {
    expect(tamam(ikram, "Das ist für dich. Möchtest du Tee?")).toEqual([false, true]);
    expect(tamam(ikram, "Das ist für dich. Bis morgen.")).toEqual([false, false]);
    expect(tamam(tanis, "Freut mich. Ich heiße Ali.")).toEqual([false, true]);
  });
  it("yuva doluysa iki hedef de sayılır", () => {
    expect(tamam(ikram, "Das ist für dich, Mila! Möchtest du Tee?")).toEqual([true, true]);
    expect(tamam(ikram, "das ist für dich mila möchtest du tee")).toEqual([true, true]);
    expect(tamam(tanis, "Freut mich, Mila! Ich heiße Ali.")).toEqual([true, true]);
  });
  it("gizleme de cümle sonunda durur (sonraki cümle maskelenmez)", () => {
    expect(gizle("Das ist für dich. Bis morgen.", {}, ikram)).toBe("Das ist für dich. Bis morgen.");
    expect(gizle("Das ist für dich, Mila! Bis morgen.", {}, ikram)).toBe("Das ist für dich, […]! Bis morgen.");
  });
  it("kalıbın kendi iç noktalaması noktalamasız dökümde de eşleşir", () => {
    const k = SerbestKonus.parse({ id: "m1:09:k3", durum_tr: "…", gorev_tr: "…", hedefler: [
      { id: "h1", tr: "anlamadım de", kaliplar: ["Wie bitte? Ich verstehe nicht.", "Wie bitte?", "Noch einmal, bitte."] },
      { id: "h2", tr: "sor", kaliplar: ["Und du? Ist das dein ___?", "Ist das dein ___?", "Dein ___?"] }], ornek_de: "Wie bitte?", ornek_tr: "…" });
    expect(degerlendir(k, ["wie bitte ich verstehe nicht und du ist das dein Hund"]).tamam).toBe(2);
    expect(degerlendir(k, ["Wie bitte? Ich verstehe nicht. Und du? Ist das dein Hund?"]).tamam).toBe(2);
  });
});

describe("inceleme #316 P1-1 / #309 P2-3: gerçek içerikte örnek cevap bütün hedefleri tutar (108 madde × 2 profil × 3 biçim)", () => {
  const dir = join(__dirname, "../../../content/v2/m1");
  const maddeler = readdirSync(dir).filter((f) => /^gun-\d+\.json$/.test(f))
    .flatMap((f) => ((JSON.parse(readFileSync(join(dir, f), "utf8")).serbest_konus ?? []) as unknown[]).map((x) => SerbestKonus.parse(x)));
  const PROFILLER: Record<string, ProfilDegerleri> = { bos: {}, dolu: { name: "Mila", ulke: "Polen", sehir: "Rosenheim", yas: "35", diller: "Polnisch", meslek: "Krankenpfleger", hobi: "Schach", aile: "verheiratet" } };
  const bicimler = (s: string): Record<string, string[]> => ({
    noktali: [s],
    noktalamasiz: [s.replace(/[.,!?;:„“"»«]/g, " ").replace(/\s+/g, " ").trim().toLowerCase()],
    parcali: cumleler(s)
  });
  it("madde sayısı tarama için yeterli", () => { expect(maddeler.length).toBeGreaterThanOrEqual(100); });
  const kosular = maddeler.flatMap((k) => Object.entries(PROFILLER).flatMap(([pa, p]) => Object.entries(bicimler(ornekCoz(k.ornek_de, p))).map(([ba, parcalar]) => [`${k.id} ${pa} ${ba}`, k, parcalar] as const)));
  it("bütün koşularda bütün hedefler tutar", () => {
    const kacan = kosular.filter(([, k, parcalar]) => degerlendir(k, parcalar).tamam !== k.hedefler.length).map(([ad, k, parcalar]) => `${ad}: ${degerlendir(k, parcalar).hedefler.filter((h) => !h.tamam).map((h) => h.id)} ← ${parcalar.join(" | ")}`);
    expect(kosular.length).toBeGreaterThanOrEqual(600);
    expect(kacan).toEqual([]);
  });
  it("inceleme vakaları: olumsuz cümle olumlu hedefe yazılmaz; noktalamasız adla yaş", () => {
    const k2 = maddeler.find((k) => k.id === "m1:01:k2")!;
    const r = degerlendir(k2, ["Nein, Donnerstag geht nicht."]).hedefler;
    expect(r[0]!.tamam).toBe(true); expect(r[1]!.tamam).toBe(false);
    const k46 = maddeler.find((k) => k.id === "m1:46:k1")!;
    expect(degerlendir(k46, ["ich heiße ali ich bin 35 jahre alt"]).hedefler[0]!.tamam).toBe(true);
  });
});
