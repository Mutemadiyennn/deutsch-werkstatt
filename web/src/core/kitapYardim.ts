/**
 * K-6b: kitap dersinde iki yardım düğmesinin saf mantığı (ekran, ağ ve saat bilmez).
 *  - "Öğretmene sor": sözleşmenin (`ogretmene_sor`) girdisi, cevabın iki kısa paragrafa bölünmesi, soru sınırı.
 *  - "Bir tane daha": kapalı maddeden (`bosluk`, `sec`) sözleşmenin girdisi, gelen maddeden aynı gövdeyle çizilecek "ek" adım,
 *    adım başına sınır. Ek adım kitap ilerlemesine yazılmaz (oynatıcı onu konuma koymaz).
 * Öğrencinin adı ve kitap adı hiçbir girdiye girmez (girdiler yalnız adımın metninden kurulur).
 */
import type { AiInput, AiOutput } from "@dw/shared";
import type { Adim, Govde, Paket } from "./kitapTur.ts";
import { boslukCumlesi, konusanAyir } from "./kitapOyna.ts";

export const SORU_EN_COK = 200;
export const EK_SINIR = 3;
/** Üç hazır soru (çip); öğrenci dokununca soru alanına yazılır ve gönderilir */
export const HAZIR_SORULAR = ["Neden bu cevap?", "Başka bir örnek ver", "Türkçede nasıl düşünmeliyim?"] as const;

type Bosluk = Extract<Govde, { tur: "bosluk" }>;
type Sec = Extract<Govde, { tur: "sec" }>;

/** "Bir tane daha" yalnız kapalı ve tek cevaplı iki türde */
export const birDahaUygun = (g: Govde): g is Bosluk | Sec => g.tur === "bosluk" || (g.tur === "sec" && g.ogeler.every((o) => o.dogru.length === 1));

/** Adımın o maddesindeki Almanca cümle (cevapsız; boşluk "…") */
export function maddeCumlesi(a: Pick<Adim, "govde">, oge: number): string {
  const g = a.govde;
  if (g.tur === "bosluk") { const o = g.ogeler[oge] ?? g.ogeler[0]!; return boslukCumlesi({ once: konusanAyir(o.once).metin, sonra: o.sonra, bitisik: o.bitisik, kabul: o.kabul }, "…"); }
  if (g.tur === "sec") { const o = g.ogeler[oge] ?? g.ogeler[0]!; return (o.soru_de ?? o.secenekler.join(" / ")).replace(/_{2,}/g, "…"); }
  if (g.tur === "dikte") return g.cumleler[oge] ?? "";
  if (g.tur === "tekrarla") return g.satirlar[oge] ?? "";
  if (g.tur === "yaz") return g.model_de;
  if (g.tur === "partner") return g.acilis_de;
  if (g.tur === "konus") return g.sorular_de?.[0] ?? g.model_de ?? "";
  if (g.tur === "metinde_isaretle") return g.metin_de;
  if (g.tur === "sirala") return g.parcalar.join(" ");
  if (g.tur === "esle") return g.sol.join(", ");
  return "";
}

/** "Öğretmene sor" girdisi: yönerge, maddenin cümlesi, doğrusu, (varsa) öğrencinin cevabı, soru. Uzunluklar sözleşmenin sınırında. */
export function soruGirdisi(a: Pick<Adim, "govde" | "yonerge_tr">, oge: number, soru: string, dogru = "", ogrenciCevap?: string): AiInput<"ogretmene_sor"> {
  const s = soru.trim().slice(0, SORU_EN_COK);
  return {
    yonerge_tr: a.yonerge_tr.slice(0, 300),
    cumle_de: maddeCumlesi(a, oge).slice(0, 300),
    dogru: dogru.slice(0, 200),
    ...(ogrenciCevap?.trim() ? { ogrenci_cevap: ogrenciCevap.trim().slice(0, 200) } : {}),
    soru_tr: s
  };
}

/** Cevabın Türkçe açıklaması iki kısa paragraf olur (tek blok değil): cümleler ikiye bölünür, en çok 60 sözcük */
export function cevapParagraflari(tr: string, enCok = 60): string[] {
  const sozcuk = tr.trim().split(/\s+/).filter(Boolean);
  const metin = sozcuk.length > enCok ? `${sozcuk.slice(0, enCok).join(" ").replace(/[,;:]$/, "")}…` : sozcuk.join(" ");
  const cumleler = (metin.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) ?? [metin]).map((x) => x.trim()).filter(Boolean);
  if (cumleler.length < 2) return cumleler.length ? [cumleler[0]!] : [];
  // iki paragrafın sözcük sayısı birbirine en yakın bölme noktası
  const say = cumleler.map((c) => c.split(/\s+/).length);
  const top = say.reduce((t, x) => t + x, 0);
  let en = 1, fark = Infinity, sol = 0;
  for (let i = 1; i < cumleler.length; i++) { sol += say[i - 1]!; const f = Math.abs(top - 2 * sol); if (f < fark) { fark = f; en = i; } }
  return [cumleler.slice(0, en).join(" "), cumleler.slice(en).join(" ")];
}

/** "Bir tane daha" girdisi: maddenin kendisi, ünitenin kelimeleri, yapı (yönergenin ilk cümlesi) */
export function birDahaGirdisi(a: Pick<Adim, "govde" | "yonerge_tr">, oge: number, kelimeler: Pick<Paket, "kelimeler">["kelimeler"] = []): AiInput<"bir_tane_daha"> | null {
  const g = a.govde;
  if (!birDahaUygun(g)) return null;
  const k80 = (x: string) => x.trim().slice(0, 80);
  let madde: AiInput<"bir_tane_daha">["madde"];
  let yedekKelime: string[];
  if (g.tur === "bosluk") {
    const o = g.ogeler[oge] ?? g.ogeler[0]!;
    const once = konusanAyir(o.once).metin;
    madde = { tur: "bosluk", ...(once ? { once: once.slice(0, 200) } : {}), ...(o.sonra ? { sonra: o.sonra.slice(0, 200) } : {}), kabul: o.kabul.map(k80).filter(Boolean).slice(0, 6) };
    yedekKelime = `${once} ${o.kabul[0]} ${o.sonra ?? ""}`.split(/\s+/);
  } else {
    const o = g.ogeler[oge] ?? g.ogeler[0]!;
    madde = { tur: "sec", ...(o.soru_de ? { soru_de: o.soru_de.slice(0, 200) } : {}), secenekler: o.secenekler.map(k80).slice(0, 6), dogru: o.dogru.filter((i) => i < 6).slice(0, 1) };
    yedekKelime = `${o.soru_de ?? ""} ${o.secenekler.join(" ")}`.split(/\s+/);
  }
  const temiz = (x: string) => x.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
  const liste = [...new Set((kelimeler.length ? kelimeler.map((k) => k.de) : yedekKelime).map((x) => temiz(x).slice(0, 60)).filter(Boolean))].slice(0, 120);
  const yapi = (a.yonerge_tr.split(/(?<=[.!?:])\s/)[0] ?? a.yonerge_tr).trim().slice(0, 80) || "Aynı yapı";
  return { madde, kelimeler: liste.length ? liste : ["Deutsch"], yapi };
}

/** Gelen maddeden aynı gövdeyle çizilecek tek maddelik ek adım (kimlik aynı + "#ek"; ilerlemeye yazılmaz) */
export type EkMadde = Exclude<AiOutput<"bir_tane_daha">, { yok: true }>;
export function ekAdim(a: Adim, m: EkMadde, sira: number): Adim {
  const no = `ek${sira}`;
  const govde: Govde = m.tur === "bosluk"
    ? { tur: "bosluk", ogeler: [{ no, ...(m.once ? { once: m.once } : {}), ...(m.sonra ? { sonra: m.sonra } : {}), kabul: m.kabul }],
        // aynı destek basamağı (şık ya da taş) çalışsın: çeldiriciler asıl adımın cevaplarından
        havuz: [...new Set([...(a.govde.tur === "bosluk" ? [...(a.govde.havuz ?? []), ...a.govde.ogeler.map((o) => o.kabul[0]!)] : []), m.kabul[0]!])] }
    : { tur: "sec", ogeler: [{ no, ...(m.soru_de ? { soru_de: m.soru_de } : {}), secenekler: m.secenekler, dogru: m.dogru }] };
  // ek madde sayfa kırpımı ve sesi taşımaz (kitapta yok); yönerge aynı
  const { kutu: _k, medya: _m, ...kalan } = a;
  return { ...kalan, govde };
}

/** Sunucu görevi tanımıyor mu (eski sürüm): "bilinmeyen görev" `invalid_request` olarak döner */
export const gorevTanimsizMi = (kod: string | undefined) => kod === "invalid_request";
