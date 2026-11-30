/**
 * PM #351 bakışı md. 1 (PM-194 eki 3): görev ve kart ekranlarında atıf satırı yok; atıf yalnız Ayarlar › Kaynaklar'da.
 * Paketteki açık fotoğraf ve Noto çizimi haritadan listelenir. Haritada olmayan ama ekranda gösterilen her eser
 * (sunucu aramasından gelen fotoğraf, video klip) gösterildiği an buraya yazılır: lisans gereği atfı Kaynaklar'da durur.
 */
import { getMeta, setMeta } from "../data/db.ts";

export interface GosterilenAtif { yazar: string; lisans: string; lisans_url?: string | null; sayfa?: string | null; tur: "foto" | "video"; /** değişiklik notu (video: "kesit 0:12–0:45") */ not?: string }
const ANAHTAR = "atif:gosterilen";
/** inceleme #351 P2-4: kayıt sınırsız büyümez; atıf zorunluluğu olmayan (Pexels/Pixabay türü) en yeni bu kadar eser tutulur.
 *  2. tur P1: CC lisanslı kayıt (BY, BY-SA …) bu sınıra girmez, hiç düşmez; sayısı içerikle sınırlıdır. */
export const ATIF_EN_COK = 300;
/** CC lisanslı mı (atıf lisans gereği; listeden hiç düşmez) */
export const ccLisansli = (a: GosterilenAtif) => /^\s*CC[\s-]/i.test(a.lisans);
const ES = (a: GosterilenAtif, b: GosterilenAtif) => a.yazar === b.yazar && a.lisans === b.lisans && (a.sayfa ?? null) === (b.sayfa ?? null) && (a.not ?? null) === (b.not ?? null);

/** içerikteki video lisansının metin bağlantısı (inceleme #351 P2-5: CC BY atfı lisans bağlantısıyla tam) */
export const LISANS_URL: Readonly<Record<string, string>> = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/"
};
const dk = (sn: number) => `${Math.floor(sn / 60)}:${String(Math.floor(sn % 60)).padStart(2, "0")}`;
/** video klibinin atfı: lisans bağlantısı + "kesit a–b" notu (klip kaynağın bas_sn–bit_sn aralığıdır; CC BY değişikliğin belirtilmesini ister) */
export function videoAtfi(k: { atif: string; lisans: string; url: string; bas_sn: number; bit_sn: number }): GosterilenAtif {
  return { yazar: k.atif, lisans: k.lisans, lisans_url: LISANS_URL[k.lisans] ?? null, sayfa: k.url, tur: "video", not: `kesit ${dk(k.bas_sn)}–${dk(k.bit_sn)}` };
}

// yazmalar sıraya girer: aynı anda iki eser gösterilince biri ötekini ezmesin
let sira: Promise<unknown> = Promise.resolve();
export function atifEkle(a: GosterilenAtif): Promise<void> {
  const is = sira.then(async () => {
    const eski = (await getMeta<GosterilenAtif[]>(ANAHTAR)) ?? [];
    // yinelenen yok; yeniden gösterilen eser listenin sonuna taşınır (en yeni)
    const l = [...eski.filter((x) => !ES(x, a)), a];
    if (l.length === eski.length && ES(eski[eski.length - 1]!, a)) return; // zaten en sonda: yazma yok
    // sınır yalnız CC dışı kayıtlara: fazlası en eskiden düşer; CC lisanslı kayıt hiçbir koşulda düşmez (inceleme #351 2. tur P1)
    let fazla = l.filter((x) => !ccLisansli(x)).length - ATIF_EN_COK;
    const son = fazla > 0 ? l.filter((x) => ccLisansli(x) || fazla-- <= 0) : l;
    await setMeta(ANAHTAR, son);
  }).catch(() => undefined);
  sira = is;
  return is;
}
export async function gosterilenAtiflar(): Promise<GosterilenAtif[]> {
  await sira;
  return (await getMeta<GosterilenAtif[]>(ANAHTAR).catch(() => undefined)) ?? [];
}
