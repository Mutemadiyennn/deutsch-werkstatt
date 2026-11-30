/**
 * PM #351 bakışı md. 1 (PM-194 eki 3): görev ve kart ekranlarında atıf satırı yok; atıf yalnız Ayarlar › Kaynaklar'da.
 * Paketteki açık fotoğraf ve Noto çizimi haritadan listelenir. Haritada olmayan ama ekranda gösterilen her eser
 * (sunucu aramasından gelen fotoğraf, video klip) gösterildiği an buraya yazılır: lisans gereği atfı Kaynaklar'da durur.
 */
import { getMeta, setMeta } from "../data/db.ts";

export interface GosterilenAtif { yazar: string; lisans: string; lisans_url?: string | null; sayfa?: string | null; tur: "foto" | "video" }
const ANAHTAR = "atif:gosterilen";
const ES = (a: GosterilenAtif, b: GosterilenAtif) => a.yazar === b.yazar && a.lisans === b.lisans && (a.sayfa ?? null) === (b.sayfa ?? null);

// yazmalar sıraya girer: aynı anda iki eser gösterilince biri ötekini ezmesin
let sira: Promise<unknown> = Promise.resolve();
export function atifEkle(a: GosterilenAtif): Promise<void> {
  const is = sira.then(async () => {
    const eski = (await getMeta<GosterilenAtif[]>(ANAHTAR)) ?? [];
    if (eski.some((x) => ES(x, a))) return;
    await setMeta(ANAHTAR, [...eski, a]);
  }).catch(() => undefined);
  sira = is;
  return is;
}
export async function gosterilenAtiflar(): Promise<GosterilenAtif[]> {
  await sira;
  return (await getMeta<GosterilenAtif[]>(ANAHTAR).catch(() => undefined)) ?? [];
}
