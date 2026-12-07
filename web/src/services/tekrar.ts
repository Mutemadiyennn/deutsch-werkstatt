/**
 * K-6c2: kelime merdiveni ve Hatalarım'ın cihazdaki kaydı (`meta`: `tekrar:merdiven`, `tekrar:hatalar`, `tekrar:gecmis`; ilerleme
 * yedeğine girer) ve raftaki tekrar dosyası (`kitap/tekrar/<sv>-uNN.json`). Dosya yoksa (ünite henüz üretilmedi) `null`: ısınma yalnız
 * hatalar ve üç cümleyle çalışır. Raf okuması önbellekli olduğundan çevrimdışı da çalışır.
 */
import { z } from "zod";
import { getMeta, setMeta } from "../data/db.ts";
import { rafJson } from "./raf.ts";
import {
  GECMIS_ANAHTAR, HATALARIM_ANAHTAR, MERDIVEN_ANAHTAR, gecmisYaz, hataCevap, hataEkle, hatalarimMi, isinmaKur, merdivenCevap, merdivenId,
  merdivenMi, merdiveneEkle, olcu, tekrarDosyaMi, type Gecmis, type Gorev, type Hatalarim, type IsinmaMaddesi, type Merdiven, type Sv,
  type TekrarDosya,
} from "../core/merdiven.ts";

const DOSYA_SEMA = z.custom<TekrarDosya>((v) => tekrarDosyaMi(v));
export const tekrarYolu = (sv: Sv, unite: number) => `kitap/tekrar/${sv}-u${String(unite).padStart(2, "0")}.json`;
export const tekrarDosyasi = (sv: Sv, unite: number) => rafJson(tekrarYolu(sv, unite), DOSYA_SEMA);

export async function merdivenOku(): Promise<Merdiven> { const v = await getMeta<unknown>(MERDIVEN_ANAHTAR); return merdivenMi(v) ? v : {}; }
export async function hatalarOku(): Promise<Hatalarim> { const v = await getMeta<unknown>(HATALARIM_ANAHTAR); return hatalarimMi(v) ? v : {}; }

/** Ders bitti: ünitenin o derste geçen kelime ve kalıpları merdivene girer (2. basamaktan, ertesi gün) */
export async function dersBitti(sv: Sv, unite: number, kelimeler: readonly string[], kaliplar: readonly number[], simdi = new Date()): Promise<Merdiven> {
  const m = merdiveneEkle(await merdivenOku(), [
    ...kelimeler.map((k) => ({ id: merdivenId(sv, unite, k), tur: "kelime" as const })),
    ...kaliplar.map((i) => ({ id: merdivenId(sv, unite, `kalip:${i}`), tur: "kalip" as const })),
  ], simdi);
  await setMeta(MERDIVEN_ANAHTAR, m);
  return m;
}

/** Dersteki yanlış kapalı madde Hatalarım kuyruğuna girer */
export async function dersHatasi(madde: { id: string; adim: string; cevap: string; cumle?: string; kardes?: string[] }, simdi = new Date()): Promise<void> {
  await setMeta(HATALARIM_ANAHTAR, hataEkle(await hatalarOku(), madde, simdi));
}

export async function isinmaHazirla(ucCumle: readonly { de: string; tr?: string }[], o: { kisa?: boolean; oncelikli?: ReadonlySet<string> } = {}, simdi = new Date()): Promise<IsinmaMaddesi[]> {
  return isinmaKur({ merdiven: await merdivenOku(), hatalar: await hatalarOku(), ucCumle, simdi, ...o });
}

/** Isınma cevabı: merdiven ya da Hatalarım kaydı güncellenir; günün kalıcı sayısı geçmişe yazılır. `temiz`: hata temizlendi (rozet). */
export async function isinmaCevap(x: IsinmaMaddesi, dogru: boolean, simdi = new Date()): Promise<{ basamak?: number; temiz?: boolean }> {
  if (x.kaynak === "merdiven") {
    const m = await merdivenOku();
    const k = m[x.id];
    if (!k) return {};
    const yeni = merdivenCevap(k, dogru, x.gorev as Gorev, simdi);
    const sonra = { ...m, [x.id]: yeni };
    await setMeta(MERDIVEN_ANAHTAR, sonra);
    await setMeta(GECMIS_ANAHTAR, gecmisYaz((await getMeta<Gecmis>(GECMIS_ANAHTAR)) ?? {}, simdi, olcu(sonra, simdi).kalici));
    return { basamak: yeni.basamak };
  }
  if (x.kaynak === "hata") {
    const r = hataCevap(await hatalarOku(), x.id, dogru, simdi);
    await setMeta(HATALARIM_ANAHTAR, r.hatalar);
    return { temiz: r.temiz };
  }
  return {};
}
