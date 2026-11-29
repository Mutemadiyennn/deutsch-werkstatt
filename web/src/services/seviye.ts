/**
 * "A2'den başla" (PM-114 B): başlangıç günü, yoklama sonucu ve atlanan günlerin kartları cihazda.
 *  - `seviye:baslangic` { gun, at }: yoksa 1 (baştan).
 * Gün bitişi (`m1:gun:<g>`), XP ve seri buradan YAZILMAZ: atlanan gün "tamam" değildir.
 */
import type { ContentIndex, Drill } from "@dw/shared";
import { db, delMeta, getMeta, itemsMap, metaPrefix, putItems, setMeta } from "../data/db.ts";
import { atlananlar, biliniyorKart, dokunulmamis, etkinBaslangic, gecilenler, hemenTekrar, maddeKartlari, sinavlaGunler, yakinTekrar, SEVIYE } from "../core/seviye.ts";
import { gunBitisleri } from "./ilerleme.ts";
import { loadKesin } from "./content.ts";

const ANAHTAR = "seviye:baslangic";
export interface Baslangic { gun: number; at: string }
export async function baslangicOku(): Promise<number> {
  const v = await getMeta<Baslangic>(ANAHTAR);
  return v && Number.isInteger(v.gun) && v.gun >= 1 ? v.gun : 1;
}

const SINAVLA = "m1:sinavla:";
/** "Bu haftayı biliyorum" ile sınavla geçilen ve gerçekten bitmemiş günler */
export async function sinavlaOku(bitenler?: ReadonlySet<number>): Promise<Set<number>> {
  const [k, b] = await Promise.all([metaPrefix<unknown>(SINAVLA), bitenler ? Promise.resolve(bitenler) : gunBitisleri()]);
  return sinavlaGunler(k.map((x) => Number(x.key.slice(SINAVLA.length))).filter((n) => Number.isInteger(n)), b);
}

/**
 * Gün kilidi ve plan için: biten, atlanan, sınavla geçilen ve geçilen (biten ∪ atlanan ∪ sınavla) günler. Sınavla geçilen gün
 * atlanan sayılmaz (ayrı durum; #345 P1-1); ikisi de "tamam" değildir: gün sayacı, seri ve hafta sonu testi yalnız gerçek bitişten.
 */
export async function gecilenGunler(days: readonly number[]): Promise<{ bitenler: Set<number>; atlanan: Set<number>; sinavla: Set<number>; gecilen: Set<number>; bas: number }> {
  const [bitenler, bas] = await Promise.all([gunBitisleri(), baslangicOku()]);
  const sinavla = await sinavlaOku(bitenler);
  const atlanan = new Set([...atlananlar(days, bas, bitenler)].filter((d) => !sinavla.has(d)));
  return { bitenler, atlanan, sinavla, gecilen: gecilenler(bitenler, new Set([...atlanan, ...sinavla])), bas: etkinBaslangic(days, bas) };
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
 * PM "Bu haftayı biliyorum" kısa yolu (#345): eşik geçilince haftanın bitmemiş günleri "sınavla geçildi" olur (`m1:sinavla:<g>`).
 * Gün bitişi (`m1:gun:<g>`), XP ve seri YAZILMAZ: gün sayacına, seriye ve "tamamlanan gün"e girmez; gün kilidi ve plan sınavla
 * geçilen günü geçilmiş sayar (`gecilenGunler`). Öğrenci o günü yine açıp gerçekten yapabilir (yapınca normal tik).
 * Kartlar: cihazda kaydı yoksa "biliniyor" (seyrek tekrar, `kaynak: "sinavla"`: sonradan seviye tespiti silmez); yanlış ya da itirazlı
 * maddenin kartları yakın tekrara (ertesi gün; kaydı olan kartın kanıt sayacı değişmez). Kaydı olan, maddede geçmeyen kart değişmez.
 */
export async function haftaSinavlaGec(hafta: number, index: ContentIndex, haftaOf: (g: number) => number, zayifMaddeler: readonly Drill[] = []): Promise<number[]> {
  const bitenler = await gunBitisleri();
  const gunler = index.m1.map((g) => g.day).filter((d) => haftaOf(d) === hafta && !bitenler.has(d));
  const kartlar = await gunKartlari(index, gunler);
  const now = new Date();
  const varolan = await itemsMap(kartlar);
  const zayif = new Set(zayifMaddeler.flatMap((d) => maddeKartlari(d, kartlar)));
  const yeni = kartlar.filter((k) => !varolan.has(k) && !zayif.has(k)).map((k) => biliniyorKart(k, now, "sinavla"));
  const yakin = [...zayif].map((k) => yakinTekrar(varolan.get(k) ?? biliniyorKart(k, now, "sinavla"), now));
  await putItems([...yeni, ...yakin]);
  for (const d of gunler) await setMeta(`${SINAVLA}${d}`, now.toISOString());
  return gunler;
}

/* ---------- Kısa yol denemesi: hak sayacı, kaldığı yer, ayrı sonuç (gerçek hafta sonu testi kaydına yazılmaz; #345 P1-2) ---------- */
const denemeAnahtari = (hafta: number) => `kisayol:hafta:${hafta}`;
const konumAnahtari = (hafta: number) => `kisayol:konum:${hafta}`;
const sonucAnahtari = (hafta: number) => `kisayol:sonuc:${hafta}`;
const bugunStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Bugünkü deneme sayısı (yerel tarih) */
export async function kisayolDenemeOku(hafta: number, now = new Date()): Promise<number> {
  const v = await getMeta<{ gun: string; n: number }>(denemeAnahtari(hafta));
  return v && v.gun === bugunStr(now) ? v.n : 0;
}
/** Deneme ilk cevapta sayılır (ekran açılınca değil: yeniden yükleme, çıkış ve "Tekrar dene" hak yemez) */
export async function kisayolDenemeYaz(hafta: number, now = new Date()): Promise<number> {
  const n = (await kisayolDenemeOku(hafta, now)) + 1;
  await setMeta(denemeAnahtari(hafta), { gun: bugunStr(now), n });
  return n;
}
/** Süren deneme: ilk cevaptan sonra çıkılırsa deneme kullanılmış sayılır ve kaldığı maddeden sürer */
export interface KisayolKonum { q: number; dogru: number; yanlis: string[]; itiraz: string[] }
export const kisayolKonumOku = async (hafta: number) => {
  const v = await getMeta<KisayolKonum>(konumAnahtari(hafta));
  return v && Number.isInteger(v.q) && v.q >= 0 && Array.isArray(v.yanlis) && Array.isArray(v.itiraz) ? v : null;
};
export const kisayolKonumYaz = (hafta: number, k: KisayolKonum) => setMeta(konumAnahtari(hafta), k);
export const kisayolKonumSil = (hafta: number) => delMeta(konumAnahtari(hafta));
/** Hak geri verilir: sonuç yerel depoya yazılamadıysa deneme sayılmaz (#345 T2) */
export async function kisayolDenemeGeriAl(hafta: number, now = new Date()): Promise<void> {
  const n = await kisayolDenemeOku(hafta, now);
  if (n > 0) await setMeta(denemeAnahtari(hafta), { gun: bugunStr(now), n: n - 1 });
}
/**
 * Kısa yol sonucu ayrı anahtarda (Yol ve hafta sonu testi bunu okumaz). Geçişte ÖNCE bu kayıt yazılır (`uygulandi: false`,
 * zayıf maddelerin kimlikleri), sonra günler ve kartlar (`haftaSinavlaGec`), en son `uygulandi: true` (#345 T2): arada uygulama
 * kapanırsa ya da yazım yarım kalırsa geçiş kaybolmaz, bir sonraki açılışta `kisayolBekleyenleriUygula` tamamlar.
 */
export interface KisayolSonuc { dogru: number; toplam: number; gecti: boolean; zayif?: string[]; uygulandi?: boolean; at: string }
export const kisayolSonucYaz = (hafta: number, dogru: number, toplam: number, gecti: boolean, zayif: string[] = []) =>
  setMeta(sonucAnahtari(hafta), { dogru, toplam, gecti, zayif, uygulandi: !gecti, at: new Date().toISOString() } satisfies KisayolSonuc);
export async function kisayolUygulandi(hafta: number): Promise<void> {
  const v = await getMeta<KisayolSonuc>(sonucAnahtari(hafta));
  if (v) await setMeta(sonucAnahtari(hafta), { ...v, uygulandi: true });
}
/** Yazılmış ama uygulanmamış geçişleri tamamlar (açılışta, plan kurulmadan önce). Döner: tamamlanan haftalar */
export async function kisayolBekleyenleriUygula(index: ContentIndex, haftaOf: (g: number) => number, maddeler: (hafta: number) => Promise<readonly Drill[]>): Promise<number[]> {
  const out: number[] = [];
  for (const { key, value: v } of await metaPrefix<KisayolSonuc>("kisayol:sonuc:")) {
    if (!v?.gecti || v.uygulandi) continue;
    const h = Number(key.slice("kisayol:sonuc:".length));
    if (!Number.isInteger(h)) continue;
    const z = new Set(v.zayif ?? []);
    const zayif = z.size ? (await maddeler(h).catch(() => [] as readonly Drill[])).filter((d) => z.has(d.id)) : [];
    await haftaSinavlaGec(h, index, haftaOf, zayif);
    await kisayolUygulandi(h);
    out.push(h);
  }
  return out;
}
