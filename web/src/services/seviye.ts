/**
 * "A2'den başla" (PM-114 B): başlangıç günü, yoklama sonucu ve atlanan günlerin kartları cihazda.
 *  - `seviye:baslangic` { gun, at }: yoksa 1 (baştan).
 * Gün bitişi (`m1:gun:<g>`), XP ve seri buradan YAZILMAZ: atlanan gün "tamam" değildir.
 */
import type { ContentIndex, Drill } from "@dw/shared";
import { db, getMeta, itemsMap, putItems, setMeta } from "../data/db.ts";
import { atlananlar, biliniyorKart, dokunulmamis, etkinBaslangic, gecilenler, hemenTekrar, maddeKartlari, SEVIYE} from "../core/seviye.ts";
import { gunBitisleri } from "./ilerleme.ts";
import { loadKesin } from "./content.ts";

const ANAHTAR = "seviye:baslangic";
export interface Baslangic { gun: number; at: string }
export async function baslangicOku(): Promise<number> {
  const v = await getMeta<Baslangic>(ANAHTAR);
  return v && Number.isInteger(v.gun) && v.gun >= 1 ? v.gun : 1;
}

/** Gün kilidi ve plan için: biten, atlanan ve geçilen (biten ∪ atlanan) günler */
export async function gecilenGunler(days: readonly number[]): Promise<{ bitenler: Set<number>; atlanan: Set<number>; gecilen: Set<number>; bas: number }> {
  const [bitenler, bas] = await Promise.all([gunBitisleri(), baslangicOku()]);
  const atlanan = atlananlar(days, bas, bitenler);
  return { bitenler, atlanan, gecilen: gecilenler(bitenler, atlanan), bas: etkinBaslangic(days, bas) };
}

/** Günlerin kartları: dosyalı gün indeksten, dosyasız gün kesin tablodan */
async function gunKartlari(index: ContentIndex, gunler: Iterable<number>): Promise<string[]> {
  const kesin = await loadKesin().catch(() => new Map<number, { kartlar: string[] }>());
  const dosya = new Map(index.m1.map((g) => [g.day, g.kartlar]));
  const out = new Set<string>();
  for (const g of gunler) for (const k of dosya.get(g) ?? kesin.get(g)?.kartlar ?? []) out.add(k);
  return [...out];
}

/**
 * Başlangıcı yaz (PM-114 B md. 4): `gun` öncesindeki bitmemiş günler atlanır. Atlanan günlerin kartları "biliniyor" diye girer
 * (cihazda kaydı olan kart olduğu gibi kalır); yoklamada yanlış yapılan maddelerin kartları hemen tekrara düşer. Daha önce
 * "biliniyor" diye girmiş ama artık atlanmayan günün DOKUNULMAMIŞ kartı çıkar (geri dönüş: A1 gününde yeniden tanıtılır).
 * Öğrencinin gerçek kanıtı, biten günleri ve XP'si değişmez.
 */
/** Döner: uygulanan başlangıç günü (paket izin vermezse 1) */
export async function baslangicYaz(gun: number, index: ContentIndex, yanlisMaddeler: readonly Drill[] = []): Promise<number> {
  const days = index.m1.map((g) => g.day);
  const bas = etkinBaslangic(days, gun);
  const bitenler = await gunBitisleri();
  // dosyasız günler de atlanır (kartları kesin tablodan): 1…bas−1 aralığında bitmemiş her gün
  const atlanan = new Set<number>();
  for (let d = 1; d < bas; d++) if (!bitenler.has(d)) atlanan.add(d);
  const kartlar = await gunKartlari(index, atlanan);
  const tut = new Set(kartlar);
  const now = new Date();
  const varolan = await itemsMap(kartlar);
  const yeni = kartlar.filter((k) => !varolan.has(k)).map((k) => biliniyorKart(k, now));
  const hepsi = new Map([...varolan, ...yeni.map((x) => [x.itemId, x] as const)]);
  const yanlisKart = new Set(yanlisMaddeler.flatMap((d) => maddeKartlari(d, kartlar)));
  const degisen = [...yeni.filter((x) => !yanlisKart.has(x.itemId)), ...[...yanlisKart].map((k) => hemenTekrar(hepsi.get(k)!, now))];
  const cikan = (await db.items.toArray()).filter((it) => dokunulmamis(it) && !tut.has(it.itemId)).map((it) => it.itemId);
  if (cikan.length) await db.items.bulkDelete(cikan);
  await putItems(degisen);
  await setMeta(ANAHTAR, { gun: bas, at: now.toISOString() } satisfies Baslangic);
  return bas;
}

/**
 * PM "Bu haftayı biliyorum" kısa yolu: hafta kapısı sınavı eşiği geçilince haftanın bitmemiş günleri "sınavla geçildi" olur.
 * Gün bitişi (`m1:gun:<g>`) yazılır (gün kilidi ve hafta tamam bununla), ayrıca `m1:sinavla:<g>` (Yol'da "sınavla geçildi").
 * Günlerin kartları cihazda kaydı yoksa "biliniyor" diye girer (seyrek tekrar; atlanan günlerle aynı kural); kaydı olan kart değişmez.
 * XP ve seri yazılmaz (gerçekten yapılmayan iş için puan yok, PM-188 ilke 6).
 */
export async function haftaSinavlaGec(hafta: number, index: ContentIndex, haftaOf: (g: number) => number): Promise<number[]> {
  const bitenler = await gunBitisleri();
  const gunler = index.m1.map((g) => g.day).filter((d) => haftaOf(d) === hafta && !bitenler.has(d));
  const kartlar = await gunKartlari(index, gunler);
  const now = new Date();
  const varolan = await itemsMap(kartlar);
  await putItems(kartlar.filter((k) => !varolan.has(k)).map((k) => biliniyorKart(k, now)));
  for (const d of gunler) { await setMeta(`m1:sinavla:${d}`, now.toISOString()); await setMeta(`m1:gun:${d}`, now.toISOString()); }
  return gunler;
}
/** Kısa yol deneme sayacı: bugünkü deneme sayısı (yerel tarih) */
const denemeAnahtari = (hafta: number) => `kisayol:hafta:${hafta}`;
const bugunStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export async function kisayolDenemeOku(hafta: number): Promise<number> {
  const v = await getMeta<{ gun: string; n: number }>(denemeAnahtari(hafta));
  return v && v.gun === bugunStr() ? v.n : 0;
}
export async function kisayolDenemeYaz(hafta: number): Promise<number> {
  const n = (await kisayolDenemeOku(hafta)) + 1;
  await setMeta(denemeAnahtari(hafta), { gun: bugunStr(), n });
  return n;
}
