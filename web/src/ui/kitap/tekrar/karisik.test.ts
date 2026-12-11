/** K-6c3: ünite sonu karışık tekrar (kapı, sonuç, zayıf ünite, atlama), kitap maddesinden soru ve gün sonu "0 puan". */
import { beforeEach, describe, expect, it } from "vitest";
import type { kitap } from "@dw/shared";
import { DwDB, getMeta, useDb } from "../../../data/db.ts";
import { MERDIVEN_ANAHTAR, merdiveneEkle, merdivenId, type TKarisik } from "../../../core/merdiven.ts";
import { setMeta } from "../../../data/db.ts";
import { ilerle, ozet, yeniKonum } from "../../../core/kitapOyna.ts";
import { isinmaHazirla } from "../../../services/tekrar.ts";
import { yedekKur, yedekOku } from "../../../core/kitapYol.ts";
import { gunSonuPuani } from "../sonlar.tsx";
import { ZAYIF_ANAHTAR, karisikAnahtari, karisikAtla, karisikGorunur, karisikKaydet, karisikOzeti, karisikSorulari, karisikSorusu, karisikYonerge, imsiz, zayifOnekleri, type KarisikKayit } from "./karisik.ts";

type Paket = kitap.Paket;
type Adim = Paket["bolumler"][number]["adimlar"][number];
let n = 0;
beforeEach(() => { useDb(new DwDB(`karisik-${n++}`)); });
const G = (d: number, s = 9) => new Date(2026, 0, 5 + d, s);
const adim = (id: string, govde: Adim["govde"], yonerge_tr = "[biçim: liste] Doğru olanı seç."): Adim => ({ id, kaynak: "kb", yonerge_tr, govde } as unknown as Adim);
const k = (adim_: string, tur: string, unite: number, no: string | null = null): TKarisik => ({ adim: adim_, no, tur, unite });
const dosya = (karisik: TKarisik[]) => ({ karisik });

describe("K-6c3 ünite sonu karışık tekrar: kapı", () => {
  it("görünür: 2. ve sonraki ünitede, dosyada önceki ünitelerden madde varsa ve kayıt yoksa", () => {
    expect(karisikGorunur(3, dosya([k("ub-02-A-1", "bosluk", 2, "1")]), undefined)).toBe(true);
  });
  it("görünmez: ilk ünitede, tekrar dosyası yokken, dosyada önceki ünite yokken ve bu ünitede kayıt varken", () => {
    expect(karisikGorunur(1, dosya([k("ub-01-A-1", "bosluk", 1)]), undefined)).toBe(false);
    expect(karisikGorunur(3, null, undefined)).toBe(false);
    expect(karisikGorunur(3, dosya([]), undefined)).toBe(false);
    expect(karisikGorunur(3, dosya([k("x", "bosluk", 2)]), { dogru: 10, toplam: 12, zayif: [] })).toBe(false);
  });
  it("sonuç metni ve kayıt: kutlamanın üçüncü sayısı", async () => {
    const c = [...Array(10).fill({ unite: 1, dogru: true }), { unite: 2, dogru: false }, { unite: 2, dogru: false }];
    const r = await karisikKaydet("a2", 3, c);
    expect(r).toMatchObject({ dogru: 10, toplam: 12, zayif: [2] });
    const kayit = await getMeta<KarisikKayit>(karisikAnahtari("a2", 3));
    expect(karisikOzeti(kayit)).toEqual({ dogru: 10, toplam: 12 });
  });
  it("zayıf ünitenin maddeleri ertesi günün ısınmasında öne alınır", async () => {
    // 1. ünitenin 30 maddesi önce girer (vadesi daha eski), 2. ünitenin 30 maddesi sonra; sınır 20
    let m = merdiveneEkle({}, Array.from({ length: 30 }, (_, i) => ({ id: merdivenId("a2", 1, `kel-01-${i}`), tur: "kelime" as const })), G(-2));
    m = merdiveneEkle(m, Array.from({ length: 30 }, (_, i) => ({ id: merdivenId("a2", 2, `kel-02-${i}`), tur: "kelime" as const })), G(0));
    await setMeta(MERDIVEN_ANAHTAR, m);
    const once = await isinmaHazirla([], {}, G(1));
    expect(once.filter((x) => x.id.startsWith("a2:u02:")).length).toBe(0);
    await karisikKaydet("a2", 3, [{ unite: 1, dogru: true }, { unite: 2, dogru: false }, { unite: 2, dogru: false }]);
    expect(await getMeta(ZAYIF_ANAHTAR)).toEqual({ onekler: ["a2:u02:"] });
    // ilerleme yedeği bu kayıtları geri yükleyebilir (tekrar kayıtları nesne olmalı)
    const y = yedekOku(JSON.stringify(yedekKur([{ key: ZAYIF_ANAHTAR, value: await getMeta(ZAYIF_ANAHTAR) }, { key: karisikAnahtari("a2", 3), value: await getMeta(karisikAnahtari("a2", 3)) }], "2026-01-06T09:00:00.000Z")));
    expect("yedek" in y && Object.keys(y.yedek.anahtarlar).length).toBe(2);
    const onek = await zayifOnekleri();
    const oncelikli = new Set(Object.keys(m).filter((id) => onek.some((o) => id.startsWith(o))));
    const sonra = await isinmaHazirla([], { oncelikli }, G(1));
    expect(sonra.length).toBe(20);
    expect(sonra.every((x) => x.id.startsWith("a2:u02:"))).toBe(true);
  });
  it("atlama: kayıt yazılır, ekran yeniden açılmaz, üçüncü sayı yok, zayıf ünite yazılmaz (ceza yok)", async () => {
    await karisikAtla("a1", 4);
    const kayit = await getMeta<KarisikKayit>(karisikAnahtari("a1", 4));
    expect(kayit?.atlandi).toBe(true);
    expect(karisikGorunur(4, dosya([k("x", "bosluk", 2)]), kayit)).toBe(false);
    expect(karisikOzeti(kayit)).toBeNull();
    expect(await getMeta(ZAYIF_ANAHTAR)).toBeUndefined();
  });
});

describe("K-6c3 Ek 6: gün sonu puanı", () => {
  it("bütün adımları doğru biten günde gün sonu ilk karede '0 puan' yazmaz", () => {
    const a = [adim("kb-01-A-1", { tur: "dikte", cumleler: ["Ich bin müde.", "Wie geht es dir?"] }), adim("kb-01-A-2", { tur: "dikte", cumleler: ["Guten Tag."] })];
    const dizi = [{ adim: 0, oge: 0, anahtar: "0:0" }, { adim: 0, oge: 1, anahtar: "0:1" }, { adim: 1, oge: 0, anahtar: "1:0" }];
    let konum = yeniKonum();
    for (let i = 0; i < 3; i++) konum = ilerle(konum, dizi as never, a, { dogru: true });
    expect(konum.bitti).toBe(true);
    const o = ozet(konum);
    expect(o.oran).toBe(1);
    expect(gunSonuPuani(o)).toBe(30);
  });
});

describe("K-6c3: kitap maddesinden ısınma sorusu (biçim veriden, uydurma yok)", () => {
  it("boşluk, seç, eşle, sırala, metinde işaretle ve dikte çevrilir; çok doğrulu seçim atlanır", async () => {
    const paket = new Map<string, Adim>([
      ["b", adim("b", { tur: "bosluk", ogeler: [{ no: "1", once: "Ich bin", sonra: "von Beruf.", kabul: ["Krankenpfleger"] }, { no: "2", once: "Ich arbeite im", sonra: ".", kabul: ["Krankenhaus"] }] } as never)],
      ["s", adim("s", { tur: "sec", ogeler: [{ no: "1", soru_de: "Ich … mit dem Zug gefahren.", secenekler: ["habe", "bin"], dogru: [1] }] }, "[biçim: liste] Dersi dene: haben mi, sein mi?")],
      ["s2", adim("s2", { tur: "sec", ogeler: [{ no: "1", soru_de: "Sie ist früh aufgestanden.", secenekler: ["richtig", "falsch"], dogru: [0] }] }, "[biçim: tablo] Bir daha dinle: doğru mu yanlış mı?")],
      ["sc", adim("sc", { tur: "sec", ogeler: [{ no: "1", soru_de: "x", secenekler: ["a", "b", "c"], dogru: [0, 1] }] })],
      ["e", adim("e", { tur: "esle", sol: ["1. Maschinen", "2. Fragen", "3. Waren"], sag: ["bedienen", "beantworten", "transportieren"], ciftler: [[0, 0], [1, 1], [2, 2]] })],
      ["r", adim("r", { tur: "sirala", parcalar: ["Hallo!", "Wie geht's?", "Gut, danke.", "Tschüss!"], dogru: [0, 1, 2, 3] })],
      ["m", adim("m", { tur: "metinde_isaretle", metin_de: "Ich bin gestern nach Berlin gefahren und dann spät gekommen.", hedefler: ["gefahren", "gekommen"] }, "[biçim: metin] Aynı metinde Perfekt'i sein ile kuran fiilleri işaretle.")],
      ["d", adim("d", { tur: "dikte", cumleler: ["Ich komme aus Berlin.", "Ich wohne in Wien."] })],
    ]);
    const s = (id: string, tur: string, no: string | null = null) => karisikSorusu(k(id, tur, 2, no), paket.get(id));
    const b = s("b", "bosluk", "2")!.soru;
    expect(b).toMatchObject({ gorev: "bosluk_yaz", once: "Ich arbeite im", cevap: "Krankenhaus" });
    const sec = s("s", "sec", "1")!;
    expect(sec.soru).toMatchObject({ gorev: "baska_sec", once: "Ich", sonra: "mit dem Zug gefahren." });
    expect(sec.yonerge).toBe("Haben mi, sein mi?");
    // dinleme sorusu (kayda bağlı, boşluksuz) kayıt olmadan cevaplanamaz: atlanır
    expect(s("s2", "sec", "1")).toBeNull();
    const sec3 = karisikSorusu(k("s2", "sec", 2, "1"), { ...paket.get("s2")!, yonerge_tr: "[biçim: tablo] Doğru mu yanlış mı?" } as Adim)!;
    expect(sec3.soru.gorev === "baska_sec" && sec3.soru.secenekler.sort()).toEqual(["falsch", "richtig"]);
    expect(s("sc", "sec", "1")).toBeNull();
    // kayda ya da metne bağlı seçim (dinle, oku) o kayıt ve metin olmadan sorulmaz; yönergenin kayda bağlı ön eki düşer
    expect(karisikSorusu(k("s", "sec", 2, "1"), { ...paket.get("s")!, yonerge_tr: "[biçim: liste] Web sayfasını oku. Hangi cümleler doğru?" } as Adim)).toBeNull();
    expect(karisikYonerge({ yonerge_tr: "[biçim: liste] Dinle ve doğru şıkkı seç." })).toBe("Doğru şıkkı seç.");
    expect(imsiz("a – Das ist")).toBe("Das ist"); expect(imsiz("3 – Wo liegt Köln? Im")).toBe("Wo liegt Köln? Im");
    // sözcük grubu işaretleten madde metin olmadan sorulmaz
    expect(karisikSorusu(k("m", "metinde_isaretle", 2), { ...paket.get("m")!, govde: { tur: "metinde_isaretle", metin_de: "Der große Topf ist neu.", hedefler: ["der große Topf"] } } as Adim)).toBeNull();
    expect(karisikSorusu(k("s", "sec", 2, "1"), { ...paket.get("s")!, yonerge_tr: "[biçim: liste] Dersi dene: doğru hitabı seç." } as Adim)!.yonerge).toBe("Doğru hitabı seç.");
    const e = s("e", "esle")!.soru;
    expect(e.gorev === "baska_sec" && e.secenekler.every((x) => !/^\d/.test(x))).toBe(true);
    expect(e.gorev === "baska_sec" && e.secenekler.length).toBe(3);
    const r = s("r", "sirala")!.soru;
    expect(r.gorev === "baska_sec" && r.secenekler[r.dogru]).toBe(["Hallo!", "Wie geht's?", "Gut, danke.", "Tschüss!"][["Hallo!", "Hallo! Wie geht's?", "Hallo! Wie geht's? Gut, danke."].indexOf(r.once) + 1]);
    const m = s("m", "metinde_isaretle")!;
    expect(m.soru.gorev === "baska_sec" && ["gefahren", "gekommen"]).toContain(m.soru.gorev === "baska_sec" ? m.soru.secenekler[m.soru.dogru] : "");
    expect(m.soru.gorev === "baska_sec" && m.soru.secenekler.filter((x) => x === "gefahren" || x === "gekommen").length).toBe(1);
    expect(s("d", "dikte", "2")!.soru).toMatchObject({ gorev: "dinle_yaz", cumle: { de: "Ich wohne in Wien." } });
    expect(karisikSorusu(k("yok", "bosluk", 2), undefined)).toBeNull();
    // paket okunamayan ünitenin maddesi sessizce atlanır, en çok 12
    const l = await karisikSorulari([k("b", "bosluk", 2, "1"), k("b", "bosluk", 9, "1"), k("d", "dikte", 2)], async (u) => (u === 2 ? { bolumler: [{ adimlar: [...paket.values()] }] } as unknown as Paket : null));
    expect(l.map((x) => x.soru.gorev)).toEqual(["bosluk_yaz", "dinle_yaz"]);
  });
});
