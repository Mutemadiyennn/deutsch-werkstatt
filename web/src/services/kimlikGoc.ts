/**
 * K-43: seviyesiz eski kayıtların seviyeli anahtara geçişi ("bu adımda hata var" işareti `meta`da, hafıza oyununun en iyisi
 * cihazın yerel deposunda). Karar `core/kimlikGoc.ts`; paketler yalnız cihazın önbelleğinden okunur (ağ yok). Karar
 * verilemeyen kayıt yerinde kalır (A1'de okunur) ve sonraki çağrıda yeniden denenir. Çağrılar sıradadır; hata sessizdir.
 */
import { db } from "../data/db.ts";
import { HATA_ONEK, eskiHataAnahtariMi, eskiOyunAnahtariMi, hataAnahtariSv, hataKaydiMi, OYUN_ENIYI_ONEK, oyunEniyiAnahtari } from "../core/kitapHata.ts";
import { enIyiBirlesik, gocSeviyesi, paketKimlikleri, type PaketKimlik } from "../core/kimlikGoc.ts";
import { rafOnbellekJsonlari } from "./raf.ts";

export interface GocSonuc { tasinan: number; bekleyen: number }
let sira: Promise<unknown> = Promise.resolve();

function yerelAnahtarlar(): string[] {
  try {
    const ls = globalThis.localStorage; if (!ls) return [];
    const out: string[] = [];
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && eskiOyunAnahtariMi(k)) out.push(k); }
    return out;
  } catch { return []; }
}

async function calistir(): Promise<GocSonuc> {
  const eskiHata = (await db.meta.where("key").startsWith(HATA_ONEK).primaryKeys()).map(String).filter(eskiHataAnahtariMi);
  const eskiOyun = yerelAnahtarlar();
  if (!eskiHata.length && !eskiOyun.length) return { tasinan: 0, bekleyen: 0 };
  const paketler = (await rafOnbellekJsonlari("/paket.json")).map(paketKimlikleri).filter((p): p is PaketKimlik => !!p);
  let tasinan = 0, bekleyen = 0;
  for (const k of eskiHata) {
    const adim = k.slice(HATA_ONEK.length);
    const sv = gocSeviyesi(adim, paketler);
    if (!sv) { bekleyen++; continue; }
    await db.transaction("rw", db.meta, async () => {
      const eski = (await db.meta.get(k))?.value;
      const yeniK = hataAnahtariSv(sv, adim);
      // seviyeli kayıt zaten varsa (sonradan yeniden işaretlenmiş) o geçerlidir
      if (hataKaydiMi(eski) && !(await db.meta.get(yeniK))) await db.meta.put({ key: yeniK, value: { ...eski, seviye: sv } });
      await db.meta.delete(k);
    });
    tasinan++;
  }
  for (const k of eskiOyun) {
    const tohum = k.slice(OYUN_ENIYI_ONEK.length);
    const sv = gocSeviyesi(tohum.replace(/#.*$/, ""), paketler);
    if (!sv) { bekleyen++; continue; }
    try {
      const ls = globalThis.localStorage, yeniK = oyunEniyiAnahtari(sv, tohum);
      const v = enIyiBirlesik(ls.getItem(k), ls.getItem(yeniK));
      if (v) ls.setItem(yeniK, v);
      ls.removeItem(k);
      tasinan++;
    } catch { bekleyen++; }
  }
  return { tasinan, bekleyen };
}

/** Seviyesiz eski kayıtları taşır; taşınan ve karar bekleyen sayısını döner */
export function kimlikGocu(): Promise<GocSonuc> {
  const is = sira.catch(() => undefined).then(calistir);
  sira = is.catch(() => undefined);
  return is.catch(() => ({ tasinan: 0, bekleyen: 0 }));
}
