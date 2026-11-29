/**
 * O-1b md. 2 ([ANA-V] P1, D-1 P1-3, PM-158 md. 3): yapbozda profil boşken yuvalı cümle ("Ich komme aus (ülken), …" → "(ülken)" taşı).
 * Ekrana gelen cümle `personalizeDeep` ile çözülmüştür; boş yuva gösterimi ("(ülken)", "(adın)") burada bulunur. Değer o an verilirse
 * (PM-148 karar 2: alan boşsa görev o an sorar) yuvaya yerleşir; verilmezse yuva "…" olur: taş değildir, karşılaştırmaya girmez.
 */
import { PROFIL_YUVALARI, type ProfilYuvasi } from "@dw/shared";
import { YUVA_GOSTERIM, type Hakkimda } from "./persona.ts";

const GOSTERIM: [ProfilYuvasi | "name", string][] = [...PROFIL_YUVALARI.map((y) => [y, YUVA_GOSTERIM[y]] as [ProfilYuvasi, string]), ["name", "(adın)"]];
const kac = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Cümledeki boş yuvalar (gösterim sırasıyla değil, alan sırasıyla) */
export const yapbozYuvalari = (de: string): (ProfilYuvasi | "name")[] => GOSTERIM.filter(([, g]) => de.includes(g)).map(([y]) => y);

/** Yuvaları o an verilen değerle, yoksa "…" ile doldurur (cümle ve kabul listesi birlikte) */
export function yuvaCoz<T extends { de: string; accepted: string[] }>(b: T, deger: Hakkimda): T {
  if (!yapbozYuvalari(b.de).length) return b;
  // kabul listesinde yer tutucu ham kalır ({ulke}; personalizeDeep cevaptan doldurmak için bırakır), gösterimde "(ülken)"
  const coz = (s: string) => GOSTERIM.reduce((x, [y, g]) => x.replace(new RegExp(`${kac(g)}|\\{${y}\\}`, "g"), (y !== "name" && deger[y]?.trim()) || "…"), s);
  return { ...b, de: coz(b.de), accepted: b.accepted.map(coz) };
}

/** Yapboz taşları: noktalama ve "…" (boş yuva) taş olmaz */
export const yapbozSozcukleri = (de: string) => de.replace(/[.,!?;:„“"»«…]/g, " ").split(/\s+/).filter(Boolean);
