import { describe, it, expect, vi } from "vitest";

// K-13 Ek md. 6: iki çekirdekli makinede yük altında 5 sn sınırı yalancı kırmızı verir; test mantığı değişmez
vi.setConfig({ testTimeout: 30_000 });
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Gun } from "@dw/shared";
import { ADAY_EN_COK, benzerlik, EN_COK_TEKRAR, YONLENDIRME_EN_COK, adayEkle, adayNormal, kanitMi, asgariBicim, kisaKalip, onayRetBasMi, olumsuzDurum, duzeltmeDogrula, esdegerTutar, ipucuBasi, kelimeler, ogretilmisKelimeler, provaKelimeleri, sapmaKarari, yonlendirmeDogrula, yzSecenekleri, beyanSecenegi, dogruSecenek, dogrusuylaGecAcik, dugumBul, eslestir, hazirlikCumleleri, rakamOku, rapor, sonMu, sonrakiDugum, telafiMi, type ProvaT } from "./prova.ts";
import { bilinenKelimeler, personalizeDeep } from "./persona.ts";
import { kesinPaketi } from "../../../content/tools/kesin.ts";
import POLICY from "../policy.json" with { type: "json" };

const dir = join(import.meta.dirname, "../../../content/v2/m1");
const gunler = readdirSync(dir).filter((f) => /^gun-\d+\.json$/.test(f)).map((f) => Gun.parse(JSON.parse(readFileSync(join(dir, f), "utf8"))));
const provalar = gunler.filter((g) => g.prova).map((g) => ({ day: g.day, ham: g.prova! }));
// uygulamada sözlük yüklenince yapılır: adsız profilde bilinen kelime ad sayılmaz
const lexDir = join(import.meta.dirname, "../../../content/v2/registry/lexicon");
bilinenKelimeler(readdirSync(lexDir).filter((f) => f.endsWith(".json")).flatMap((f) => (JSON.parse(readFileSync(join(lexDir, f), "utf8")).items as { de: string }[]).map((x) => x.de)));
/** profil yuvalarına örnek cevap değerleri (yuvası dolu profilde metinde yuva kalmaz) */
const ORNEK_DEGER: Record<string, string> = { ulke: "Polen", sehir: "Hamburg", yas: "34", diller: "Türkisch und Deutsch", meslek: "Koch", hobi: "Fußball", aile: "verheiratet" };
const profiller = [{}, { name: "Ayşe", address: "Frau" as const }, { name: "Jean-Luc", address: "Herr" as const },
  // yuvaları dolu profil (#288 P2-3): kabul cümlesinde yuva kalmaz
  { name: "Derya", address: "Frau" as const, profil: { ulke: "der Türkei", sehir: "Bad Tölz", yas: "dreißig", diller: "Türkisch und Deutsch", meslek: "Krankenpflegerin", hobi: "Fußball spielen", aile: "ledig" } }];

describe("Konuşma provası (#58 A7)", () => {
  it("içerikte prova var", () => { expect(provalar.length).toBeGreaterThan(0); });

  it("her seçeneğin her kabul cevabı o seçenekle eşleşiyor (üç profil; adsız profilde ad cevaptan)", () => {
    const red: string[] = [];
    for (const pr of profiller) for (const { day, ham } of provalar) {
      const p = personalizeDeep(ham, pr) as ProvaT;
      for (const d of p.dugumler) d.secenekler.forEach((s, i) => {
        for (const a of s.accepted.length ? s.accepted : [s.de]) {
          // profil yuvası boşken öğrenci kendi değerini söyler (PM-148 karar 2): örnek değerlerle
          const cevap = a.replace(/\{name\}/g, "Gülşah Yıldırım").replace(/\{(\w+)\}/g, (m, y: string) => ORNEK_DEGER[y] ?? m);
          const e = eslestir(d, cevap);
          // aynı cevap iki seçenekte de kabul ediliyorsa ilk eşleşen seçilir; dal aynı olmalı
          if (e.kind !== "correct" || (e.i !== i && d.secenekler[e.i!]!.sonraki !== s.sonraki)) red.push(`gün ${day} ${d.id}#${i} ${JSON.stringify(pr)}: ${cevap} → ${e.kind} ${e.i}`);
        }
      });
    }
    expect(red).toEqual([]);
  }, 90_000);

  it("dallar tutarlı: her 'sonraki' var, her düğüme ulaşılır, uygun cevaplarla sona varılır (döngü yok)", () => {
    for (const { day, ham } of provalar) {
      const p = ham as ProvaT;
      const ids = new Set(p.dugumler.map((d) => d.id));
      for (const d of p.dugumler) for (const s of d.secenekler) expect(ids.has(s.sonraki), `gün ${day} ${d.id} → ${s.sonraki}`).toBe(true);
      const gorulen = new Set<string>(); const kuyruk = [p.baslangic];
      while (kuyruk.length) { const id = kuyruk.shift()!; if (gorulen.has(id)) continue; gorulen.add(id); for (const s of dugumBul(p, id)?.secenekler ?? []) kuyruk.push(s.sonraki); }
      expect([...ids].filter((x) => !gorulen.has(x)), `gün ${day} ulaşılamayan düğüm`).toEqual([]);
      let id = p.baslangic, adim = 0;
      while (!sonMu(dugumBul(p, id)) && adim < 30) { id = dugumBul(p, id)!.secenekler.find((s) => s.uygun)!.sonraki; adim++; }
      expect(sonMu(dugumBul(p, id)), `gün ${day}: uygun yol sona varmıyor`).toBe(true);
      expect(hazirlikCumleleri(p).length).toBeGreaterThan(0);
    }
  });

  it("karşı taraf cevaba göre tepki verir: uygun olmayan seçenek kendi dalına gider; tanınmayan cevap yanlış", () => {
    const p = personalizeDeep(provalar.find((x) => x.day === 1)!.ham, { name: "Ayşe", address: "Frau" }) as ProvaT;
    const n1 = dugumBul(p, p.baslangic)!;
    const yanlisDal = n1.secenekler.findIndex((s) => !s.uygun);
    if (yanlisDal >= 0) {
      const e = eslestir(n1, n1.secenekler[yanlisDal]!.accepted[0] ?? n1.secenekler[yanlisDal]!.de);
      expect(e).toMatchObject({ kind: "correct", i: yanlisDal });
    }
    expect(eslestir(n1, "Katze Hund Baum").kind).toBe("wrong");
    expect(eslestir(n1, "Katze Hund Baum").best).toBeTruthy();
  });

  it("rapor: 1 iyi şey, en fazla 3 düzeltme, tekrarsız", () => {
    const p = provalar[0]!.ham as ProvaT;
    const n = p.dugumler.find((d) => d.secenekler.some((s) => !s.uygun))!;
    const ui = n.secenekler.findIndex((s) => s.uygun), ki = n.secenekler.findIndex((s) => !s.uygun);
    const kayit = [
      { dugum: n.id, cevap: "x", secenek: ki, uygun: false },
      { dugum: n.id, cevap: "x", secenek: ki, uygun: false },
      { dugum: n.id, cevap: "a", secenek: null, uygun: false, dogrusu: "A" },
      { dugum: n.id, cevap: "b", secenek: null, uygun: false, dogrusu: "B" },
      { dugum: n.id, cevap: "c", secenek: null, uygun: false, dogrusu: "C" },
      { dugum: n.id, cevap: "y", secenek: ui, uygun: true }
    ];
    const r = rapor(p, kayit);
    expect(r.iyi).toBe(n.secenekler[ui]!.geri_bildirim_tr);
    expect(r.duzeltmeler.length).toBe(3);
    expect(r.duzeltmeler[0]).toBe(n.secenekler[ki]!.geri_bildirim_tr);
    expect(new Set(r.duzeltmeler).size).toBe(3);
    expect(rapor(p, []).iyi).toBeTruthy();
  });
  it("inceleme #68 P1-1: olumsuz cevap olumlu dala 'yakın' sayılmaz", () => {
    const p = personalizeDeep(provalar.find((x) => x.day === 1)!.ham, { name: "Ayşe", address: "Frau" }) as ProvaT;
    const n3 = dugumBul(p, "n3")!;
    const e = eslestir(n3, "Nein, Donnerstag geht nicht.", true, p.durum_tr);
    expect(e.kind).toBe("wrong");
    expect(e.i).toBeNull();
  });
  it("inceleme #68 P1-2: adsız profilde bilinen kelime ad sayılmaz", () => {
    const p = personalizeDeep(provalar.find((x) => x.day === 7)!.ham, {}) as ProvaT;
    const n1 = dugumBul(p, "n1")!;
    for (const a of ["Ich bin krank.", "Ich bin Fieber.", "Hier ist die Praxis."]) expect(eslestir(n1, a, true, p.durum_tr).kind, a).not.toBe("correct");
    expect(eslestir(n1, "Guten Tag, hier ist Gülşah Yıldırım.", true, p.durum_tr).kind).toBe("correct");
  });
  it("inceleme #68 P1-3: istemde rakam varsa rakamla cevap yasak değil; sesli numara rakam rakam okunur", () => {
    expect(rakamOku("0171 39200 47")).toBe("null eins sieben eins drei neun zwei null null vier sieben");
    const p3 = personalizeDeep(provalar.find((x) => x.day === 3)!.ham, { name: "Ayşe", address: "Frau" }) as ProvaT;
    const n3 = dugumBul(p3, "n3")!;
    const e = eslestir(n3, "Meine Nummer ist 0171 39200 47.", false, p3.durum_tr);
    expect(e.kind).not.toBe("wrong");
    expect(n3.secenekler[e.i!]!.uygun).toBe(true);
  });
  it("inceleme #68 P1-4: kendine dönen dal en çok EN_COK_TEKRAR kez; sonra uygun dal", () => {
    const p = provalar.find((x) => x.day === 1)!.ham as ProvaT;
    const n3 = dugumBul(p, "n3")!;
    const kotu = n3.secenekler.findIndex((s) => !s.uygun && s.sonraki === "n3");
    const ziyaret = new Map<string, number>([["n3", 1]]);
    let sayi = 0;
    while (sonrakiDugum(n3, kotu, ziyaret) === "n3" && sayi < 10) { ziyaret.set("n3", ziyaret.get("n3")! + 1); sayi++; }
    expect(sayi).toBe(EN_COK_TEKRAR - 1);
    expect(sonrakiDugum(n3, kotu, ziyaret)).toBe(n3.secenekler.find((s) => s.uygun)!.sonraki);
  });
  it("inceleme #68 2. tur: olumsuz cevap beyanla olumlu dala gidemez; en yakın biçimin olumsuzluğu esas", () => {
    const p1 = personalizeDeep(provalar.find((x) => x.day === 1)!.ham, { name: "Ayşe", address: "Frau" }) as ProvaT;
    const n3 = dugumBul(p1, "n3")!;
    const a = "Nein, Donnerstag geht nicht.";
    for (const sesli of [false, true]) expect(beyanSecenegi(n3, eslestir(n3, a, !sesli, p1.durum_tr), a, sesli)).toBeNull();
    const p4 = personalizeDeep(provalar.find((x) => x.day === 4)!.ham, { name: "Ayşe", address: "Frau" }) as ProvaT;
    const n2 = dugumBul(p4, "n2")!;
    for (const x of ["Das geht nicht.", "Das ist zu teuer.", "Nein, das ist zu teuer."]) {
      const e = eslestir(n2, x, true, p4.durum_tr);
      // olumlu "Das geht." dalına ne yakın sayılır ne beyanla gidilir
      const hedef = e.kind === "correct" ? e.i : beyanSecenegi(n2, e, x, false);
      if (hedef !== null) expect(/geht\.|das geht/i.test(n2.secenekler[hedef]!.accepted[0] ?? "") && !/nicht|teuer/i.test(n2.secenekler[hedef]!.accepted[0]!), x).toBe(false);
    }
  });
  it("inceleme #68 2. tur: uygun tekrar isteği (Wie bitte?) döngü sınırına takılmaz", () => {
    const p3 = provalar.find((x) => x.day === 3)!.ham as ProvaT;
    const n3 = dugumBul(p3, "n3")!;
    const wb = n3.secenekler.findIndex((s) => s.uygun && s.sonraki === "n3");
    if (wb >= 0) expect(sonrakiDugum(n3, wb, new Map([["n3", 9]]))).toBe("n3");
  });
});

describe("D-1 P1-1: telafi cümlesi (Wie bitte?) beyanla seçilmez, tanınmayan cevapta döngü yok", () => {
  /** başka düğümlerin kabul cevapları: o düğümde tanınmayan (ya da yalnız yakın) cevap örnekleri */
  const yabanci = (p: ProvaT, d: ProvaT["dugumler"][number]) =>
    p.dugumler.filter((x) => x.id !== d.id).flatMap((x) => x.secenekler.flatMap((s) => (s.accepted.length ? s.accepted : [s.de])));
  const hepsi = provalar.map(({ day, ham }) => ({ day, p: personalizeDeep(ham, { name: "Ayşe", address: "Frau" }) as ProvaT }));
  /** eslestir saf: aynı (gün, düğüm, cevap, yazılı) üçlüsü bu bloktaki taramalarda bir kez hesaplanır (KAPI zaman aşımı, #354) */
  const onbellek = new Map<string, ReturnType<typeof eslestir>>();
  const esles = (day: number, p: ProvaT, d: ProvaT["dugumler"][number], a: string, typed: boolean) => {
    const k = `${day}\u0000${d.id}\u0000${typed}\u0000${a}`;
    let e = onbellek.get(k);
    if (!e) { e = eslestir(d, a, typed, p.durum_tr); onbellek.set(k, e); }
    return e;
  };

  it("içerikte telafi seçeneği var (5. gün n2: Wie bitte?)", () => {
    const p5 = hepsi.find((x) => x.day === 5)!.p;
    expect(telafiMi(dugumBul(p5, "n2")!, 1)).toBe(true);
  });

  it("beyan ('Benimki de doğru' / 'Doğru söyledim') hiçbir provada kendine dönen telafi seçeneğine gitmez", () => {
    const kotu: string[] = [];
    for (const { day, p } of hepsi) for (const d of p.dugumler) {
      if (!d.secenekler.some((_, i) => telafiMi(d, i))) continue;
      for (const a of yabanci(p, d)) for (const sesli of [false, true]) {
        const e = esles(day, p, d, a, !sesli);
        if (e.kind === "correct") continue;
        const b = beyanSecenegi(d, e, a, sesli);
        if (b !== null && telafiMi(d, b)) kotu.push(`gün ${day} ${d.id} ${sesli ? "ses" : "yazı"}: ${a} → ${d.secenekler[b]!.de}`);
      }
    }
    expect(kotu).toEqual([]);
  }, 90_000);  // gerçek içerikle tarama; ilk testteki tarama sınırıyla aynı

  it("'Şunu mu demek istedin' önerisi telafi cümlesi değil (tanınmayan cevaba Wie bitte? önerilmez)", () => {
    const kotu: string[] = [];
    for (const { day, p } of hepsi) for (const d of p.dugumler) for (const a of yabanci(p, d).slice(0, 12)) {
      const e = esles(day, p, d, a, true);
      if (e.kind === "unchecked" && e.i !== null && telafiMi(d, e.i) && d.secenekler.some((s, i) => s.uygun && !telafiMi(d, i))) kotu.push(`gün ${day} ${d.id}: ${a}`);
    }
    expect(kotu).toEqual([]);
  }, 90_000);  // gerçek içerikle tam tarama (önbelleği doldurur); ilk testteki tarama sınırıyla aynı

  it("öğrenci simülasyonu: beyan sunulunca hep ona basan, yoksa 'Doğrusuyla geç'e basan öğrenci her düğümden en çok 2 denemede çıkar", () => {
    const kotu: string[] = [];
    for (const { day, p } of hepsi) for (const d of p.dugumler) {
      if (sonMu(d)) continue;
      for (const a of yabanci(p, d).slice(0, 12)) {
        let cikti = false;
        // öğrenci aynı cevabı yineler: eşleşme ve beyan iki denemede aynıdır, yalnız "Doğrusuyla geç" denemeye bağlı
        const e = esles(day, p, d, a, true);
        const b = e.kind === "correct" ? null : beyanSecenegi(d, e, a, false);
        for (let deneme = 1; deneme <= 2 && !cikti; deneme++) {
          if (e.kind === "correct") { cikti = true; break; }  // tanınan cevap: dalına gider (uygun olmayan dalın sınırı sonrakiDugum'da)
          if (b !== null && sonrakiDugum(d, b, new Map()) !== d.id) { cikti = true; break; }
          if (dogrusuylaGecAcik(e, deneme)) { const i = dogruSecenek(d); cikti = i !== null && sonrakiDugum(d, i, new Map()) !== d.id; }
        }
        if (!cikti) kotu.push(`gün ${day} ${d.id}: ${a}`);
      }
    }
    expect(kotu).toEqual([]);
  });

  it("'Doğrusuyla geç' yanlış cevapta hemen, yakın (tanınamayan) cevapta aynı düğümde ikinci denemeden sonra", () => {
    expect(dogrusuylaGecAcik({ i: null, kind: "wrong", best: "" }, 1)).toBe(true);
    expect(dogrusuylaGecAcik({ i: 0, kind: "unchecked", best: "" }, 1)).toBe(false);
    expect(dogrusuylaGecAcik({ i: 0, kind: "unchecked", best: "" }, 2)).toBe(true);
    expect(dogrusuylaGecAcik({ i: 0, kind: "correct", best: "" }, 5)).toBe(false);
    const p5 = hepsi.find((x) => x.day === 5)!.p, n2 = dugumBul(p5, "n2")!;
    const i = dogruSecenek(n2)!;
    expect(n2.secenekler[i]!.uygun && !telafiMi(n2, i)).toBe(true);
  });
});

describe("Prova esnekliği: senaryo dışı cevap (PM kararı 7258436510 + #346 inceleme kararları)", () => {
  // kanıt örneği: evet/hayır düğümü; dört cevap da Almancası doğru ama senaryo dışı
  const d = { id: "n3", de: "Geht Donnerstag um neun?", tr: "Perşembe dokuzda olur mu?", secenekler: [
    { de: "Ja, Donnerstag um neun geht.", tr: "Evet, perşembe dokuzda olur.", uygun: true, sonraki: "n4", accepted: ["Ja, Donnerstag um neun geht.", "Ja, das geht.", "Donnerstag um neun geht."], geri_bildirim_tr: "Güzel." },
    { de: "Nein, Donnerstag geht nicht.", tr: "Hayır, perşembe olmaz.", uygun: true, sonraki: "n5", accepted: ["Nein, Donnerstag geht nicht.", "Nein, das geht nicht.", "Donnerstag geht nicht."], geri_bildirim_tr: "Güzel." },
    { de: "Hallo!", tr: "Merhaba!", uygun: false, sonraki: "n3", accepted: ["Hallo!"], geri_bildirim_tr: "Şaşırdı." }
  ] } as unknown as Parameters<typeof eslestir>[0];
  const p = { id: "t", title_tr: "", durum_tr: "", karsi: "ch:x", baslangic: "n3", kapanis_tr: "", dugumler: [d] } as unknown as ProvaT;
  const ornekler = ["Donnerstag nicht, lieber Freitag.", "Geht auch Freitag?", "Am Freitag passt es mir besser.", "Ich möchte lieber am Freitag kommen."];
  // gerçek küme: kesin tablo (kart + çerçeve) + sözlük + provanın kendi metni (elle eklenmiş kelime yok)
  const kesin = new Map(Object.entries(kesinPaketi(join(import.meta.dirname, "../../../content/v2/curriculum"))).map(([g, v]) => [Number(g), v]));
  const lex = readdirSync(lexDir).filter((f) => f.endsWith(".json")).flatMap((f) => JSON.parse(readFileSync(join(lexDir, f), "utf8")).items as { id: string; de: string }[]);
  const gercekKume = (day: number, pr: ProvaT) => new Set([...provaKelimeleri(pr), ...ogretilmisKelimeler(kesin, lex, day)]);
  const izinli = new Set([...provaKelimeleri(p), ...ogretilmisKelimeler(kesin, lex, 5)]);

  it("dört örnek kurallarla hiçbir seçenekle eşleşmiyor (yapay zekâya gider)", () => {
    for (const a of ornekler) expect(eslestir(d, a).kind, a).toBe("wrong");
  });
  it("YZ'ye konuşmayı ilerleten uygun seçenekler gider; telafi ve uygun olmayan gitmez", () => {
    expect(yzSecenekleri(d).map((x) => x.i)).toEqual([0, 1]);
  });
  it("(i) aynı anlam ve doğru → düğüm doğru sayılır, o seçeneğin dalı", () => {
    expect(sapmaKarari(d, eslestir(d, "Ja, Donnerstag um neun passt mir."), "Ja, Donnerstag um neun passt mir.", { ok: true, match: 0 }, izinli)).toEqual({ kind: "esdeger", i: 0 });
    expect(sapmaKarari(d, eslestir(d, "Nee, Donnerstag klappt nicht."), "Nee, Donnerstag klappt nicht.", { ok: true, match: 1 }, izinli)).toEqual({ kind: "esdeger", i: 1 });
  });
  it("(ii) doğru ama niyet farklı → yönlendirme: YZ cümlesi yalnız izinli tepki + düğümün sözüyle; değilse güvenli yol (null: karakter kendi sözünü söyler)", () => {
    for (const a of ornekler) {
      const e = eslestir(d, a);
      expect(sapmaKarari(d, e, a, { ok: true, match: null, redirect_de: "Freitag geht leider nicht. Geht Donnerstag um neun?" }, izinli), a)
        .toEqual({ kind: "yonlendir", yonlendirme: "Freitag geht leider nicht. Geht Donnerstag um neun?" });
      expect(sapmaKarari(d, e, a, { ok: true, match: null }, izinli)).toEqual({ kind: "yonlendir", yonlendirme: null });
    }
    const e = eslestir(d, ornekler[2]!);
    for (const r of ["Freitag geht leider nicht.", "Am Freitag ist die Praxis zu. Geht Donnerstag um neun?", "Geht Freitag? Geht Donnerstag um neun?",
      "Hallo [Name]. Geht Donnerstag um neun?", "Nein. Nein. Geht Donnerstag um neun?", "Geht Donnerstag um neun?"])
      expect(sapmaKarari(d, e, ornekler[2]!, { ok: true, match: null, redirect_de: r }, izinli), r).toEqual({ kind: "yonlendir", yonlendirme: null });
  });
  it("sabit Almanca kalıp yok; 1. ve 3. gün gerçek kümesinde 'leider' öğretilmemiş, YZ'nin 'leider'li tepkisi güvenli yola düşer", () => {
    for (const day of [1, 3]) {
      const pr = provalar.find((x) => x.day === day)!.ham as ProvaT;
      const k = gercekKume(day, pr);
      expect(k.has("leider"), `gün ${day}`).toBe(false);
      for (const n of pr.dugumler.filter((x) => x.secenekler.length)) {
        expect(yonlendirmeDogrula(`Das geht leider nicht. ${n.de}`, n.de, k), `gün ${day} ${n.id}`).toBeNull();
        // düğümün kendi sözüyle kurulan tepki (izinli kelimeler) kabul
        const w = [...kelimeler(n.de)].slice(0, 2).join(" ");
        // yer tutuculu söz (ad) YZ'ye "[Name]" olarak gider; o düğümde YZ cümlesi hiç kullanılmaz (güvenli yol)
        if (w && !/[{[]/.test(n.de)) expect(yonlendirmeDogrula(`${w}. ${n.de}`, n.de, k), `gün ${day} ${n.id}`).not.toBeNull();
      }
    }
    expect(gercekKume(5, provalar.find((x) => x.day === 5)?.ham as ProvaT ?? p).has("leider")).toBe(true);
  });
  it("(iii) YZ 'yanlış' → doğrusu: YZ düzeltmesi doğrulanırsa o, değilse senaryodaki doğru", () => {
    const a = "Ich möchte lieber am Freitag kommt.", e = eslestir(d, a);
    expect(sapmaKarari(d, e, a, { ok: false, reason_tr: "Fiil biçimi yanlış.", better_de: "Ich möchte lieber am Freitag kommen." }, izinli))
      .toEqual({ kind: "yanlis", dogrusu: "Ich möchte lieber am Freitag kommen.", neden: "Fiil biçimi yanlış." });
    expect(sapmaKarari(d, e, a, { ok: false, reason_tr: "" }, izinli)).toEqual({ kind: "yanlis", dogrusu: e.best });
    for (const b of ["Ich heiße [Name].", "Perşembe olmaz.", "Ich möchte am Freitag zum Zahnarzt fahren."])
      expect(duzeltmeDogrula(b, a, izinli), b).toBeNull();
  });
  it("P1-4: YZ 'aynı anlam' dese de cihaz içi denetim tutmazsa nötr (Ja dalına gidilmez, kanıt yazılmaz)", () => {
    // incelemenin örnekleri + simetrikleri: YZ taklidi yanılıyor
    const ja = ["Nein danke", "evet olur", "yes", "asdf", "Hund Katze", "Ja, şimdi olur.", "Ja, [Name].", "ok", "123 !!", "Nein, leider nicht.", "Nein."];
    const nein = ["Ja danke", "hayır", "no", "asdf", "Ja, gern.", "Ja.", "Das passt.", "nee yok"];
    for (const a of ja) {
      expect(sapmaKarari(d, eslestir(d, a), a, { ok: true, match: 0 }, izinli), `Ja: ${a}`).toEqual({ kind: "notr" });
      expect(esdegerTutar(d, 0, a, izinli), `Ja: ${a}`).toBe(false);
    }
    for (const a of nein) expect(sapmaKarari(d, eslestir(d, a), a, { ok: true, match: 1 }, izinli), `Nein: ${a}`).toEqual({ kind: "notr" });
  });
  it("P1-4: meşru cevap YZ onayıyla geçer (olumlu ve olumsuz dal)", () => {
    for (const a of ["Ja, Dienstag passt mir.", "Ja, gern.", "Das passt.", "Ja.", "Ja, Donnerstag passt mir.", "Genau, um neun."])
      expect(sapmaKarari(d, eslestir(d, a), a, { ok: true, match: 0 }, izinli), `Ja: ${a}`).toEqual({ kind: "esdeger", i: 0 });
    for (const a of ["Nein, leider nicht.", "Nein.", "Donnerstag passt mir leider nicht.", "Nee, Donnerstag klappt nicht."])
      expect(sapmaKarari(d, eslestir(d, a), a, { ok: true, match: 1 }, izinli), `Nein: ${a}`).toEqual({ kind: "esdeger", i: 1 });
  });
  it("P1-4/P1-5: evet/hayır içermeyen düğümde de tutum denetlenir ('nicht schlecht' olumlu kalıp); içerik bağı ve tek kelimelik kabul", () => {
    const n = { id: "w", de: "Wie geht es Ihnen?", tr: "", secenekler: [
      { de: "Gut, danke.", tr: "", uygun: true, sonraki: "x", accepted: ["Gut, danke.", "Sehr gut, danke."], geri_bildirim_tr: "" }] } as unknown as Parameters<typeof eslestir>[0];
    expect(esdegerTutar(n, 0, "Nicht schlecht, danke.", new Set(["schlecht"]))).toBe(true);
    expect(esdegerTutar(n, 0, "Danke, bitte.", izinli)).toBe(false);
    expect(esdegerTutar(n, 0, "Nicht gut, danke.", new Set(["gut"]))).toBe(false);
    const t = { id: "t", de: "Kommen Sie morgen?", tr: "", secenekler: [
      { de: "Ja.", tr: "", uygun: true, sonraki: "x", accepted: ["Ja."], geri_bildirim_tr: "" },
      { de: "Nein.", tr: "", uygun: true, sonraki: "y", accepted: ["Nein."], geri_bildirim_tr: "" }] } as unknown as Parameters<typeof eslestir>[0];
    expect(esdegerTutar(t, 0, "Ja, sicher.", izinli)).toBe(true);
    expect(esdegerTutar(t, 0, "Nein danke.", izinli)).toBe(false);
  });
  it("P1-4: yönlendirme yolunda da asgari denetim (dil + biçim): tutmazsa nötr, olumlu genel kanıt yazılmaz", () => {
    for (const a of ["asdf", "yes", "evet olur", "Ja, [Name].", "Perşembe olmaz.", "!!!", "42"])
      expect(sapmaKarari(d, eslestir(d, a), a, { ok: true, match: null, redirect_de: "Geht Donnerstag um neun?" }, izinli), a).toEqual({ kind: "notr" });
    for (const a of ornekler) expect(asgariBicim(a, izinli), a).toBe(true);
  });
  it("P1-4: öğrencinin kendi adı (Türkçe harfli) denetimden önce çıkarılır; ad olmayan Türkçe harf yine nötr", () => {
    const a = "Ja, Donnerstag passt mir, Ayşe.";
    expect(sapmaKarari(d, eslestir(d, a), a, { ok: true, match: 0 }, izinli)).toEqual({ kind: "notr" });
    expect(sapmaKarari(d, eslestir(d, a), a, { ok: true, match: 0 }, izinli, "Ja, Donnerstag passt mir,  .")).toEqual({ kind: "esdeger", i: 0 });
  });
  it("YZ yok / 12 sn'de yanıt yok / çevrimdışı → nötr (kanıt yazılmaz)", () => {
    expect(sapmaKarari(d, eslestir(d, ornekler[0]!), ornekler[0]!, null, izinli)).toEqual({ kind: "notr" });
  });
  it("P1-3: düğümde en çok 2 yönlendirme; ipucu beklenen cevabın başlangıcı", () => {
    expect(YONLENDIRME_EN_COK).toBe(2);
    expect(ipucuBasi(d)).toBe("Ja, Donnerstag …");
  });
  it("rapor: YZ'nin onayladığı senaryo dışı cümle iyi şey; denetlenmeyen geçiş övülmez", () => {
    expect(rapor(p, [{ dugum: "n3", cevap: ornekler[1]!, secenek: null, uygun: true, yz: true }]).iyi).toContain(ornekler[1]!);
    const r = rapor(p, [{ dugum: "n3", cevap: ornekler[1]!, secenek: 0, uygun: true, beyan: true, denetlenmedi: true }]);
    expect(r.iyi).not.toBe("Güzel."); expect(r.duzeltmeler).toEqual([]);
  });
  it("PM kalıcı kararı md. 1 ve 4: YZ onayı (aynı anlam, yönlendirme) üretim kanıtı yazmaz; yalnız kabul listesiyle eşleşen uygun cevap yazar", () => {
    expect(kanitMi({ dugum: "n3", cevap: "Ja, das geht.", secenek: 0, uygun: true })).toBe(true);
    expect(kanitMi({ dugum: "n3", cevap: "Ja, Donnerstag passt mir.", secenek: 0, uygun: true, yz: true })).toBe(false);
    expect(kanitMi({ dugum: "n3", cevap: ornekler[1]!, secenek: null, uygun: true, yz: true })).toBe(false);
    expect(kanitMi({ dugum: "n3", cevap: "x", secenek: 0, uygun: true, beyan: true })).toBe(false);
    expect(kanitMi({ dugum: "n3", cevap: "x", secenek: 0, uygun: true, beyan: true, denetlenmedi: true })).toBe(false);
    expect(kanitMi({ dugum: "n3", cevap: "x", secenek: null, uygun: false, dogrusu: "Ja, Donnerstag um neun geht." })).toBe(false);
    expect(kanitMi({ dugum: "n3", cevap: "Hallo!", secenek: 2, uygun: false })).toBe(false);
    // rapor: YZ onaylı dalın geri bildirimi (hedef kalıp övgüsü) iyi şey olmaz
    const r = rapor(p, [{ dugum: "n3", cevap: "Ja, Donnerstag passt mir.", secenek: 0, uygun: true, yz: true }]);
    expect(r.iyi).not.toBe("Güzel."); expect(r.iyi).toContain("Ja, Donnerstag passt mir.");
  });
  it("PM kalıcı kararı md. 2: aday günlüğü — ad/profil/uzun sayı ayıklanır, aynı cevap sayılır, en çok 200 kayıt (en eskisi düşer)", () => {
    expect(adayNormal("Ja, [Name], Donnerstag passt mir!")).toBe("ja {name} donnerstag passt mir");
    expect(adayNormal("Ich wohne in […]. Meine Nummer ist 0171 3920047.")).toBe("ich wohne in {…} meine nummer ist {sayı} {sayı}");
    expect(adayNormal("Um 15 Uhr.")).toBe("um 15 uhr");
    let l = adayEkle([], "t:n3", 0, "ja passt", "2026-01-01T00:00:00Z");
    l = adayEkle(l, "t:n3", 0, "ja passt", "2026-01-02T00:00:00Z");
    expect(l).toEqual([{ dugum: "t:n3", secenek: 0, cevap: "ja passt", n: 2, son: "2026-01-02T00:00:00Z" }]);
    expect(adayEkle(l, "t:n3", 1, "ja passt", "2026-01-03T00:00:00Z")).toHaveLength(2);
    expect(adayEkle(l, "t:n3", 0, "", "2026-01-03T00:00:00Z")).toEqual(l);
    expect(ADAY_EN_COK).toBe(200);
    let b: ReturnType<typeof adayEkle> = [];
    for (let i = 0; i < 205; i++) b = adayEkle(b, "t:n1", 0, `c${i}`, new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString());
    expect(b).toHaveLength(200);
    expect(b.some((x) => x.cevap === "c0")).toBe(false); expect(b.some((x) => x.cevap === "c204")).toBe(true);
  });
  it("öğretilmiş kelimeler: kesin tablodan o güne kadar, çerçeve sözcükleri dahil (sonraki gün sayılmaz)", () => {
    const k = new Map([[1, { kartlar: ["lx:Freitag"] }], [3, { kartlar: ["lx:kommen"], cerceve: ["lx:das"] }]]);
    const lx = [{ id: "lx:Freitag", de: "Freitag" }, { id: "lx:kommen", de: "kommen", verb: { praesens3: "kommt" } }];
    expect([...ogretilmisKelimeler(k, lx, 1)]).toEqual(["freitag"]);
    expect(ogretilmisKelimeler(k, lx, 3).has("kommt")).toBe(true);
    expect(ogretilmisKelimeler(k, lx, 3).has("das")).toBe(true);
  });

  describe("#346 3. tur P1-5: tutum denetimi HER düğümde; kısa onay/ret kalıpları (policy.prova.tutum)", () => {
    const prof = profiller[3]!;
    const gercek = provalar.map(({ day, ham }) => ({ day, p: personalizeDeep(ham, prof) as ProvaT }));
    const dugum = (day: number, id: string) => { const g = gercek.find((x) => x.day === day)!; return { d: dugumBul(g.p, id)!, k: gercekKume(day, g.p) }; };
    // YZ taklidi `{ok:true, match}` (match: yzSecenekleri dizini); kurallarda `wrong` çıkmasa da karar sapmaKarari'nın kendisinden
    const yz = (d: ReturnType<typeof dugum>["d"], i: number, a: string, k: ReadonlySet<string>) =>
      sapmaKarari(d, eslestir(d, a), a, { ok: true, match: yzSecenekleri(d).findIndex((x) => x.i === i) }, k);

    it("incelemenin dört gerçek örneği olumlu dala GİTMEZ (nötr, kanıt yok); 'Kein Kuchen, danke.' olumsuz dalda geçer", () => {
      const a = dugum(1, "n3"), b = dugum(7, "n3"), c = dugum(9, "n2");
      for (const x of ["Nein, Donnerstag geht nicht.", "Donnerstag passt mir nicht.", "Nein, leider nicht."]) for (const i of [0, 1])
        expect(yz(a.d, i, x, a.k), `1:n3#${i} ${x}`).toEqual({ kind: "notr" });
      expect(yz(b.d, 0, "Ich habe kein Fieber.", b.k)).toEqual({ kind: "notr" });
      expect(yz(c.d, 1, "Kein Kuchen, danke.", c.k)).toEqual({ kind: "esdeger", i: 1 });
      expect(yz(c.d, 0, "Kein Kuchen, danke.", c.k)).toEqual({ kind: "notr" });
    });
    it("kısa onaylar olumlu dalda YZ onayıyla geçer ('kein Problem' olumlu kalıp); olumsuz dala gitmez", () => {
      // yalnız onay/ret başlangıçlı biçimi olan dallar (P1-6); 9:n3 ("Gut, dann noch Kuchen" / "Echt? Das ist viel.") artık nötr
      const ornek: [number, string, number, number][] = [[1, "n2", 0, 1], [1, "n3", 0, -1], [5, "n3", 0, -1]];
      for (const [day, id, olumlu, olumsuz] of ornek) {
        const { d, k } = dugum(day, id);
        for (const x of POLICY.prova.tutum.kisa_olumlu) {
          expect(yz(d, olumlu, x, k), `${day}:${id} ${x}`).toEqual({ kind: "esdeger", i: olumlu });
          if (olumsuz >= 0) expect(yz(d, olumsuz, x, k), `${day}:${id} ¬ ${x}`).toEqual({ kind: "notr" });
        }
      }
      expect(olumsuzDurum("Ja, kein Problem.")).toBe(false); expect(olumsuzDurum("Das ist kein Problem für mich.")).toBe(false);
      expect(olumsuzDurum("Kein Kuchen.")).toBe(true); expect(olumsuzDurum("Leider zu früh.")).toBe(true);
      expect(kisaKalip("  ja, KLAR!! ")).toBe(false); expect(kisaKalip("Leider nicht")).toBe(true); expect(kisaKalip("Ja, klar, Dienstag.")).toBeUndefined();
    });
    it("simetrik: kısa retler ve olumsuz cevaplar olumsuz dalda geçer, olumlu dala gitmez", () => {
      const { d, k } = dugum(1, "n2");
      for (const x of [...POLICY.prova.tutum.kisa_olumsuz, "Dienstag passt mir leider nicht.", "Nee, Dienstag klappt nicht.", "Nein, am Dienstag nicht."]) {
        expect(yz(d, 1, x, k), `Nein: ${x}`).toEqual({ kind: "esdeger", i: 1 });
        expect(yz(d, 0, x, k), `Ja ¬ ${x}`).toEqual({ kind: "notr" });
      }
      for (const x of ["Ja, Dienstag passt mir.", "Gerne.", "Ja, kein Problem."]) expect(yz(d, 1, x, k), `Nein ¬ ${x}`).toEqual({ kind: "notr" });
      const n9 = dugum(9, "n2");
      expect(yz(n9.d, 1, "Nein, danke.", n9.k)).toEqual({ kind: "esdeger", i: 1 });
      expect(yz(n9.d, 0, "Nein, danke.", n9.k)).toEqual({ kind: "notr" });
    });
    it("tarama (P1-6 + PM kalıcı kararı md. 5): kendi dalı birini-dışarıda-bırak; karşıt ve yanlış dal 0 geçiş; kısa kalıp yalnız onay/ret dalında, doğru kutupta", () => {
      let dal = 0, cevap = 0, gecer = 0, karsit = 0, yanlisDal = 0, kisaDeneme = 0, kisaGecer = 0;
      const kotu: string[] = [];
      const kab = (x: { accepted: string[]; de: string }) => (x.accepted.length ? x.accepted : [x.de]);
      const ayni = (x: string, y: string) => kelimeler(x).join(" ") === kelimeler(y).join(" ");
      const kisalar = [...POLICY.prova.tutum.kisa_olumlu, ...POLICY.prova.tutum.kisa_olumsuz];
      for (const { day, p } of gercek) {
        const k = gercekKume(day, p);
        for (const d of p.dugumler) {
          const secenek = yzSecenekleri(d);
          for (const { i } of secenek) {
            dal++;
            const s = d.secenekler[i]!, ks = kab(s);
            for (const a of ks) {
              // cevap kendi dalının listesinden ÇIKARILIR: kurallar tanımaz, YZ'nin "aynı anlam" dediği yeni bir doğru söyleniş gibi
              const kalan = ks.filter((x) => !ayni(x, a));
              if (!kalan.length) continue;
              const d2 = { ...d, secenekler: d.secenekler.map((x, j) => (j === i ? { ...x, accepted: kalan, de: kalan[0]! } : x)) };
              cevap++;
              if (esdegerTutar(d2, i, a, k)) gecer++;
              for (const { i: j } of secenek) {
                if (j === i) continue;
                const t = d.secenekler[j]!;
                if (kab(t).some((x) => ayni(x, a))) continue;
                const zit = !kab(t).some((x) => olumsuzDurum(x) === olumsuzDurum(a));
                // aynı yere giden dal (eş anlamlı biçim) yanlış dal sayılmaz
                if (!zit && t.sonraki === s.sonraki) continue;
                if (zit) karsit++; else yanlisDal++;
                if (esdegerTutar(d2, j, a, k)) kotu.push(`gün ${day} ${d.id}#${i} → ${zit ? "karşıt" : "yanlış"} #${j} için geçti: ${a}`);
              }
            }
            for (const x of kisalar) {
              if (ks.some((y) => ayni(y, x))) continue;
              kisaDeneme++;
              if (!esdegerTutar(d, i, x, k)) continue;
              kisaGecer++;
              if (!ks.some((y) => onayRetBasMi(y) && olumsuzDurum(y) === kisaKalip(x))) kotu.push(`gün ${day} ${d.id}#${i} kısa kalıp onay/ret dalı olmadan ya da ters kutupta geçti: ${x}`);
            }
          }
        }
      }
      console.log(`P1-6 tarama: ${gercek.length} prova, ${dal} dal; kendi dalında (birini-dışarıda-bırak) ${gecer}/${cevap} (%${(100 * gecer / cevap).toFixed(1)}); karşıt dal ${karsit} deneme, yanlış dal (aynı tutum, başka yer) ${yanlisDal} deneme; kısa kalıp × dal ${kisaGecer}/${kisaDeneme} geçti; ${kotu.length} çelişki`);
      expect(kotu).toEqual([]);
      expect(cevap).toBeGreaterThan(3000); expect(karsit).toBeGreaterThan(100); expect(yanlisDal).toBeGreaterThan(100);
      expect(gecer / cevap).toBeGreaterThan(0.93);
    });
    it("P1-6: 4. turun üç örneği — 7:n3 ve 3:n3'te 'Super.' ilerletmez; 9:n2'de 'Gerne.' 'Nein, danke. Nur das' dalına gitmez", () => {
      const a = dugum(7, "n3"), b = dugum(3, "n3"), c = dugum(9, "n2");
      for (const x of ["Super.", "Passt.", "Gerne.", "Ja, kein Problem.", "Perfekt."]) expect(yz(a.d, 0, x, a.k), `7:n3 ${x}`).toEqual({ kind: "notr" });
      expect(yz(b.d, 0, "Super.", b.k)).toEqual({ kind: "notr" });
      for (const x of ["Gerne.", "Ja, klar.", "Super."]) expect(yz(c.d, 1, x, c.k), `9:n2#1 ${x}`).toEqual({ kind: "notr" });
      expect(yz(dugum(2, "n2").d, 0, "Super.", dugum(2, "n2").k)).toEqual({ kind: "notr" });
      // "Nein, danke." olumsuz dalda geçer (dalın biçimi "Nein, …" ile başlıyor)
      expect(yz(c.d, 1, "Nein, danke.", c.k)).toEqual({ kind: "esdeger", i: 1 });
      expect(onayRetBasMi("Nein, danke. Nur das, bitte.")).toBe(true); expect(onayRetBasMi("Danke, nur das.")).toBe(false);
      expect(onayRetBasMi("Kein Problem, gern.")).toBe(true); expect(onayRetBasMi("Jacke, bitte.")).toBe(false);
    });
    it("PM kalıcı kararı md. 3: YZ yanlış dalı seçerse cihaz dalı değiştirmez (rakibe özgü kelime ya da ayırmayan cevap → nötr)", () => {
      const n2 = dugum(7, "n2");
      // "krank" yalnız 2. dalda: 1. dala gidilmez; 2. dal için "krank" şart (ayırıcı kelime)
      expect(yz(n2.d, 0, "Ich bin krank, ich will einen Termin.", n2.k)).toEqual({ kind: "notr" });
      expect(yz(n2.d, 1, "Ich will einen Termin.", n2.k)).toEqual({ kind: "notr" });
      expect(yz(n2.d, 1, "Ich bin krank, ich will einen Termin.", n2.k)).toEqual({ kind: "esdeger", i: 1 });
      expect(yz(n2.d, 0, "Ich möchte bitte einen Termin.", n2.k)).toEqual({ kind: "esdeger", i: 0 });
    });
  });
});

describe("Y1-3 (PM-199): öneri için asgari benzerlik (policy prova.oneri_benzerlik_min)", () => {
  const p1 = personalizeDeep(provalar.find((x) => x.day === 1)!.ham, {}) as ProvaT;
  const n1 = p1.dugumler.find((d) => d.id === "n1")!;
  it("ortak kelimesi olmayan cevaba 'Şunu mu demek istedin: Hallo.' önerilmez (yürüyüş g01-393)", () => {
    const e = eslestir(n1, "Ja, gern. Vielen Dank.");
    expect(e.kind).not.toBe("unchecked");
    expect(e.i).toBeNull();
  });
  it("kelimeleri örtüşen yakın cevapta öneri sürer; eşik policy'den", () => {
    expect(POLICY.prova.oneri_benzerlik_min).toBeGreaterThan(0);
    expect(benzerlik("Ja, gern. Vielen Dank.", "Hallo.")).toBe(0);
    const e = eslestir(n1, "Ja, guten Tag, Frau Huber, hallo.");
    expect(e.kind).not.toBe("wrong");
  });
});
