/**
 * Prova aday kabul günlüğü (#346 PM kalıcı kararı md. 2): YZ'nin "aynı anlam" dediği ama kabul listesinde olmayan cevaplar.
 * Cihazdaki `meta` tablosunda (`prova:aday`) kalır, hiçbir yere gönderilmez; Tanılama'da dışa aktarılır. Kişisel bilgi ayıklanmış
 * (ad ve profil değerleri yer tutucu, uzun sayılar `{sayı}`), en çok `policy.prova.aday_en_cok` kayıt. Yazımlar sırayla.
 */
import { getMeta, setMeta } from "../data/db.ts";
import { adayEkle, adayNormal, type Aday } from "../core/prova.ts";

export const ADAY_ANAHTARI = "prova:aday";
let kuyruk: Promise<void> = Promise.resolve();

/** `redakte`: `redact(cevap, persona, { profil: true })` çıktısı (ad ve profil değerleri çıkarılmış) */
export function adayKaydet(dugum: string, secenek: number, redakte: string, now = new Date()): Promise<void> {
  const p = kuyruk.then(async () => {
    const l = (await getMeta<Aday[]>(ADAY_ANAHTARI)) ?? [];
    await setMeta(ADAY_ANAHTARI, adayEkle(Array.isArray(l) ? l : [], dugum, secenek, adayNormal(redakte), now.toISOString()));
  });
  kuyruk = p.catch(() => {});
  return p;
}

export async function adayListesi(): Promise<Aday[]> {
  await kuyruk;
  const l = await getMeta<Aday[]>(ADAY_ANAHTARI).catch(() => undefined);
  return Array.isArray(l) ? l : [];
}
