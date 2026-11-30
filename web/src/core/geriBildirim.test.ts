/**
 * PM-199 yürüyüş düzeltmeleri 1 (G-1, G-2, G-14): geri bildirim bandında basılan Almanca cümle içerikteki tam hâliyle
 * (büyük harf, son noktalama); boşlukta doğru cevapta da tam cümle + Türkçesi; sıraya koyda taşlardan birleşen noktalamasız dizi değil.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Drill } from "@dw/shared";
import { bantCumlesi, bantTr, drillVerdict } from "../ui/drill.tsx";
import { boslukDolu } from "./garden.ts";

const order: Drill = { id: "o1", k: "order", de: "Tag / ist / heute / Welcher", tr: "Bugün günlerden ne?", accepted: ["Welcher Tag ist heute?"] };
const gap: Drill = { id: "g1", k: "gap", de: "___ ist Dienstag.", tr: "Yarın salı.", accepted: ["Morgen"] };
const trde: Drill = { id: "t1", k: "tr_de", tr: "Teşekkürler.", accepted: ["Danke.", "Danke schön.", "Vielen Dank."] };

describe("G-2 sıraya koy bandı içerikteki cümleyi yazar", () => {
  it("taşlar noktalamasız birleşir; bant 'Welcher Tag ist heute?' (soru işaretiyle)", () => {
    const a = "Welcher Tag ist heute";
    expect(drillVerdict(order, a).kind).toBe("correct");
    expect(bantCumlesi(order as Exclude<Drill, { k: "pick" }>, a)).toBe("Welcher Tag ist heute?");
    expect(bantTr(order)).toBe("Bugün günlerden ne?");
  });
});

describe("G-1 boşluk doldur: doğru cevapta tam cümle + Türkçesi", () => {
  it("yalnız kelime yazıldı → cümle boşluğu doldurulmuş hâliyle", () => {
    expect(drillVerdict(gap, "morgen").kind).toBe("correct");
    expect(bantCumlesi(gap as Exclude<Drill, { k: "pick" }>, "morgen")).toBe("Morgen ist Dienstag.");
    expect(bantTr(gap)).toBe("Yarın salı.");
  });
  it("bütün cümle noktasız yazıldı → bant yine son noktalamayla", () => {
    expect(drillVerdict(gap, "Morgen ist Dienstag").kind).toBe("correct");
    expect(bantCumlesi(gap as Exclude<Drill, { k: "pick" }>, "Morgen ist Dienstag")).toBe("Morgen ist Dienstag.");
  });
  it("yanlışta da aynı kalıp: doğrusu tam cümle", () => {
    const v = drillVerdict(gap, "Heute");
    expect(v.kind).toBe("wrong");
    expect(v.best).toBe("Morgen ist Dienstag.");
  });
  it("Bahçe boşluğu: iki parçalı cevap cümleye yerleşir", () => {
    expect(boslukDolu({ de: "Ich ___ den Termin ___.", answer: "sage … ab" })).toBe("Ich sage den Termin ab.");
    expect(boslukDolu({ de: "___ ist Dienstag.", answer: "Morgen" })).toBe("Morgen ist Dienstag.");
  });
});

describe("G-2 serbest üretimde öğrencinin noktasız cevabı bantta içerikteki biçimle", () => {
  it("'danke schön' → 'Danke schön.'", () => {
    expect(drillVerdict(trde, "danke schön").kind).toBe("correct");
    expect(bantCumlesi(trde as Exclude<Drill, { k: "pick" }>, "danke schön")).toBe("Danke schön.");
  });
});

describe("G-6 / G-14 metinler", () => {
  const kok = new URL("../", import.meta.url);
  const oku = (p: string) => readFileSync(new URL(p, kok), "utf8");
  const ekranlar = ["ui/drill.tsx", "ui/soru/AkisAdim.tsx", "ui/soru/ResimdenSec.tsx", "ui/soru/Eslestir.tsx", "ui/soru/SerbestKonus.tsx", "screens/Akis.tsx", "screens/Today.tsx", "screens/Player.tsx", "screens/Medya.tsx"];
  it("düğmelerde 'Devam et' yok, her yerde 'Devam'", () => {
    for (const f of ekranlar) expect(oku(f), f).not.toMatch(/Devam et(?!mek)/);
  });
  it("görev ekranında 'Görsel kaynağı / Fotoğraf kaynakları' yok (G-7)", () => {
    expect(oku("ui/soru/ResimdenSec.tsx")).not.toMatch(/Görsel kaynağı|Fotoğraf kaynakları/);
  });
  it("hafta testi satırı '1. hafta sonu testi hazır' (G-14)", () => {
    expect(oku("screens/Yol.tsx")).not.toMatch(/İlk Hafta"[^\n]*sonu testi hazır/);
  });
});
