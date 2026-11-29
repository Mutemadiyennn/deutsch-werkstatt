/**
 * M1 ilerlemesi ve XP (#58 A5b): cihazdaki kayıtlardan okunur; dışarı gitmez.
 *  - ders:<id> (bitti / ilkBitti), m1:medya:<id> (bitti / ilkBitti), m1:bahce:<gün> (günün kartlarının hepsi tanıtıldı),
 *    m1:gun:<gün> (gün bitti; kalıcı — sonradan eklenen adım biten günü geri açmaz), xp:adim:<id> (adım XP'si verildi), xp
 *  - tanitilan: günlerin yeni kartlarından cihazda kaydı olanlar (Bahçe'de tanıtılmış; "Emin değilim, geç" kayıt açmaz)
 */
import { adimBittiKaydet } from "./kullanim.ts";
import { getMeta, itemsMap, metaPrefix, setMeta } from "../data/db.ts";
import { XP, XP_BOS, bahceAnahtari, xpEkle, xpGocEkle, type Ilerleme, type XpKayit } from "../core/gun.ts";

export async function ilerlemeOku(kartlar: string[] = []): Promise<Ilerleme> {
  type B = { bitti?: unknown; ilkBitti?: unknown };
  const [d, m, b, g, it, pr, ok] = await Promise.all([metaPrefix<B>("ders:"), metaPrefix<B>("m1:medya:"), metaPrefix<unknown>("m1:bahce:"), metaPrefix<unknown>("m1:gun:"), kartlar.length ? itemsMap(kartlar) : Promise.resolve(new Map()), metaPrefix<B>("m1:prova:"), metaPrefix<B>("m1:okuma:")]);
  const bitmis = (x: { value?: B }) => !!(x.value?.bitti || x.value?.ilkBitti);
  const sayi = (l: { key: string }[], on: string) => new Set(l.map((x) => Number(x.key.slice(on.length))).filter((n) => Number.isFinite(n)));
  return {
    dersBitti: new Set(d.filter(bitmis).map((x) => x.key.slice("ders:".length))),
    medyaBitti: new Set(m.filter(bitmis).map((x) => x.key.slice("m1:medya:".length))),
    medyaYarim: new Set(m.filter((x) => !bitmis(x) && x.value).map((x) => x.key.slice("m1:medya:".length))),
    bahceBitti: sayi(b, "m1:bahce:"),
    gunBitti: sayi(g, "m1:gun:"),
    provaBitti: sayi(pr.filter(bitmis), "m1:prova:"),
    okumaBitti: sayi(ok.filter(bitmis), "m1:okuma:"),
    tanitilan: new Set(it.keys()),
    akisBasladi: sayi((await metaPrefix<unknown>("akis:")).filter((x) => /^akis:\d+$/.test(x.key)), "akis:"),
    sinavBitti: new Set((await metaPrefix<SinavBolumSonuc>("m1:sinav:")).filter((x) => typeof x.value?.puan === "number").map((x) => x.key.slice("m1:sinav:".length)))
  };
}
let kuyruk: Promise<unknown> = Promise.resolve();
/** Şölen 1 (#58 B10): XP yazılınca arayüze haber ver ("+N XP" uçuşu, sayaçlar) */
const xpOlay = (n: number) => { try { window.dispatchEvent(new CustomEvent("dw:xp", { detail: { n } })); } catch { /* sunucu tarafı/test */ } };
/** XP ekle (sırayla yazılır; aynı anda iki ekleme birbirini ezmez) */
export function xpVer(n: number): Promise<void> {
  const p = kuyruk.then(async () => { const x = (await getMeta<XpKayit>("xp")) ?? XP_BOS; await setMeta("xp", xpEkle(x, n)); xpOlay(n); });
  kuyruk = p.catch(() => {});
  return p;
}
/** Adım XP'si adım başına bir kez (yeniden çalışma ya da yeniden tur XP şişirmez; inceleme #66 P2-1) */
/** `n`: puan (varsayılan bir adım; PM-192 parçalı durakta parçanın payı, `parcaPayi`) */
export function adimXpVer(id: string, n: number = XP.adim): Promise<void> {
  // #58 B3: adım bitişi her seferinde kullanım kaydına (XP bir kez kalır)
  void adimBittiKaydet(id);
  const p = kuyruk.then(async () => {
    if (await getMeta(`xp:adim:${id}`)) return;
    await setMeta(`xp:adim:${id}`, new Date().toISOString());
    const x = (await getMeta<XpKayit>("xp")) ?? XP_BOS; await setMeta("xp", xpEkle(x, n)); xpOlay(n);
  });
  kuyruk = p.catch(() => {});
  return p;
}
/**
 * Göç payı (PM-192, PM P2-b): göçle biten parçanın puanı adım başına bir kez, TARİHSİZ: yalnız toplama eklenir; günlük puan
 * (`gunler`), seri, bugünkü süre/adım sayacı (kullanım kaydı) ve "+N" uçuşu değişmez. Asıl çalışma eski bir günde yapıldı; kayıtta
 * tarihi yok, bu yüzden hiçbir güne yazılmaz. İşaretin değeri kaynağı söyler (`goc`).
 */
export function gocXpVer(id: string, n: number): Promise<void> {
  const p = kuyruk.then(async () => {
    if (await getMeta(`xp:adim:${id}`)) return;
    await setMeta(`xp:adim:${id}`, "goc");
    const x = (await getMeta<XpKayit>("xp")) ?? XP_BOS; await setMeta("xp", xpGocEkle(x, n));
  });
  kuyruk = p.catch(() => {});
  return p;
}
/** Soru XP'si soru başına bir kez (yarıda bırakıp yeniden girince ya da tekrar çalışmada yeniden verilmez; D-102) */
export function soruXpVer(id: string): Promise<void> {
  const p = kuyruk.then(async () => {
    if (await getMeta(`xp:soru:${id}`)) return;
    await setMeta(`xp:soru:${id}`, 1);
    const x = (await getMeta<XpKayit>("xp")) ?? XP_BOS; await setMeta("xp", xpEkle(x, XP.dogru)); xpOlay(XP.dogru);
  });
  kuyruk = p.catch(() => {});
  return p;
}
/** Bu soru XP'sini daha önce aldı mı (cevap anındaki uçuş için; inceleme #87 P1-2) */
export const soruXpAlindi = async (id: string) => !!(await getMeta(`xp:soru:${id}`));
/** Bekleyen XP yazımları bittikten sonra okur (adım biter bitmez Bugün'e geçilince eski toplam görünmesin) */
export const xpOku = async () => { await kuyruk; return (await getMeta<XpKayit>("xp")) ?? XP_BOS; };
/** M1 Seans 1: günün (ve önceki günlerin) yeni kartlarının hepsi tanıtılınca bir kez işaretlenir; adım XP'si bir kez */
export async function bahceTamam(day: number) {
  if (!(await getMeta(bahceAnahtari(day)))) await setMeta(bahceAnahtari(day), new Date().toISOString());
  await adimXpVer(`bahce:${day}`);
}
/** Gün bitişi kalıcı (inceleme #66 P2-7) */
export async function gunBittiYaz(day: number) { if (!(await getMeta(`m1:gun:${day}`))) await setMeta(`m1:gun:${day}`, new Date().toISOString()); }
/** Kalıcı gün bitişleri (`m1:gun:<g>`): hangi haftanın yükleneceği ve gün kilidi (PR B-3) bunlarla karar verir; gün dosyası yüklenmez */
export async function gunBitisleri(): Promise<Set<number>> {
  return new Set((await metaPrefix<unknown>("m1:gun:")).map((x) => Number(x.key.slice("m1:gun:".length))).filter((n) => Number.isInteger(n)));
}
/** Hafta sonu testi sonucu (PR B-3): `m1:hafta:<H>`; en iyi sonuç kalır (yeniden çözmek düşürmez) */
export interface HaftaSonuc { dogru: number; toplam: number; at: string }
export async function haftaSonuclari(): Promise<Map<number, HaftaSonuc>> {
  return new Map((await metaPrefix<HaftaSonuc>("m1:hafta:")).filter((x) => x.value && typeof x.value.dogru === "number").map((x) => [Number(x.key.slice("m1:hafta:".length)), x.value!]));
}
/** Son çözüm (inceleme #244 P2-2): yanlış maddeler dahil; düşük sonuçta zayıf cümleler ekran kapansa da geri gelir */
export interface HaftaSon { dogru: number; toplam: number; yanlis: string[]; at: string }
export async function haftaSonOku(hafta: number): Promise<HaftaSon | null> {
  const v = await getMeta<HaftaSon>(`m1:hafta-son:${hafta}`);
  return v && typeof v.dogru === "number" && Array.isArray(v.yanlis) ? v : null;
}
export async function haftaSonucYaz(hafta: number, dogru: number, toplam: number, yanlis: string[] = []): Promise<void> {
  await setMeta(`m1:hafta-son:${hafta}`, { dogru, toplam, yanlis, at: new Date().toISOString() });
  const eski = await getMeta<HaftaSonuc>(`m1:hafta:${hafta}`);
  if (eski && eski.toplam && eski.dogru / eski.toplam >= dogru / Math.max(1, toplam)) return;
  await setMeta(`m1:hafta:${hafta}`, { dogru, toplam, at: new Date().toISOString() });
}

/**
 * Sınav günü (PM-110): deneme bölümünün sonucu `m1:sinav:<deneme>:<bölüm>`. Son çözüm sayılır (deneme gerçek sınavın provasıdır;
 * yeniden çözünce eski puan silinir). `puan` bölüm puanı üzerinden (A1: 25), `ham` maddelerin puanı; `maddeler` madde → puan.
 */
export interface SinavBolumSonuc { puan: number; ham: number; hamToplam: number; at: string; maddeler: Record<string, number> }
export async function sinavSonuclari(deneme: string): Promise<Map<string, SinavBolumSonuc>> {
  const on = `m1:sinav:${deneme}:`;
  return new Map((await metaPrefix<SinavBolumSonuc>(on)).filter((x) => x.key.startsWith(on) && typeof x.value?.puan === "number").map((x) => [x.key.slice(on.length), x.value!]));
}
export async function sinavBolumYaz(deneme: string, bolum: string, s: Omit<SinavBolumSonuc, "at">): Promise<void> {
  await setMeta(`m1:sinav:${deneme}:${bolum}`, { ...s, at: new Date().toISOString() });
}
