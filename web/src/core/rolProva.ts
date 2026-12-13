/**
 * K-19b "Rol al" provası, ünite sonu sahnesi ve ses günlüğünün saf mantığı (ekran, depo, saat bilmez).
 * Veri: gizli rafın `kitap/rol/<a1|a2>-uNN.json` dosyası (K-19a; şema rafta `araclar/rol_sema.json`, burada aynı alanlar).
 * Eski günlük provanın mantığı `prova.ts`'tedir; buradan yalnız kelime ayırıcı ve rakam okuma alınır.
 */
import { z } from "zod";
import { kelimeler, rakamOku } from "./prova.ts";

// ---------- veri ----------
export const RolSatir = z.object({
  kim: z.string().min(1),
  de: z.string().min(1),
  tr: z.string().min(1),
  ipucu_tr: z.string().min(1),
  tr_kaynak: z.enum(["liste", "elle", "aynen"]).optional()
});
export const KISISEL_ALANLAR = ["ad", "ulke", "sehir", "dil", "meslek", "yas"] as const;
export const RolKisisel = z.object({ satir: z.number().int().min(0), alan: z.enum(KISISEL_ALANLAR), de: z.string(), ipucu_tr: z.string() });
export const RolSahne = z.object({
  id: z.string().min(1),
  adim: z.string(),
  adimlar: z.array(z.string()).optional(),
  gun: z.number().int().nullable(),
  ses: z.string().nullable(),
  parca: z.tuple([z.number().int(), z.number().int()]).nullable().optional(),
  durum_tr: z.string().min(1),
  roller: z.tuple([z.string().min(1), z.string().min(1)]),
  satirlar: z.array(RolSatir).min(1),
  kisisel: z.array(RolKisisel),
  sure_sn: z.number().int().min(1)
});
export const RolGorev = z.object({
  hedef_tr: z.string().min(1),
  gorev_tr: z.string().min(1),
  beklenen_kalip_de: z.array(z.string().min(1)).min(1),
  ornek_de: z.string().min(1),
  sure_sn: z.number().int().min(1)
});
export const RolDosya = z.object({
  surum: z.literal(1),
  seviye: z.enum(["A1", "A2"]),
  unite: z.number().int().min(1),
  baslik_de: z.string(),
  sahneler: z.array(RolSahne),
  gunler: z.record(z.string(), z.string()),
  kendi_bilgisi_gunler: z.array(z.number().int()),
  unite_sonu: z.array(RolGorev)
});
export type RolSatirT = z.infer<typeof RolSatir>;
export type RolKisiselT = z.infer<typeof RolKisisel>;
export type RolSahneT = z.infer<typeof RolSahne>;
export type RolGorevT = z.infer<typeof RolGorev>;
export type RolDosyaT = z.infer<typeof RolDosya>;
export type KisiselAlan = (typeof KISISEL_ALANLAR)[number];

const nn = (u: number) => String(u).padStart(2, "0");
/** Rafta rol dosyasının yolu */
export const rolDosyaYolu = (seviye: "A1" | "A2", unite: number) => `kitap/rol/${seviye.toLowerCase()}-u${nn(unite)}.json`;

// ---------- günün sahnesi ----------
export interface GunSahnesi { sahne: RolSahneT; kendiBilgisi: boolean }

/**
 * Ünitenin her günü için sahne (gün sırasıyla). Sahnesiz ünitede (`gunler` boş) boş harita: kart görünmez.
 * "Kendi bilgilerinle" gününde aynı sahne art arda ikiden çok güne düşerse ünitenin o hafta oynanmamış başka sahnesi gelir
 * (oynanmamış yoksa en az oynanan, eşitlikte dosyadaki sıra). Belirleyici: aynı dosya hep aynı sonucu verir.
 */
export function gunSahneleri(d: RolDosyaT): Map<number, GunSahnesi> {
  const byId = new Map(d.sahneler.map((s) => [s.id, s] as const));
  const gunler = Object.keys(d.gunler).map(Number).filter((g) => Number.isFinite(g)).sort((a, b) => a - b);
  const kendi = new Set(d.kendi_bilgisi_gunler);
  const sonuc = new Map<number, GunSahnesi>();
  const sayac = new Map<string, number>();
  const dizi: string[] = [];
  for (const g of gunler) {
    let id = d.gunler[String(g)]!;
    const kb = kendi.has(g);
    const artArda = dizi.length >= 2 && dizi[dizi.length - 1] === id && dizi[dizi.length - 2] === id;
    if (kb && artArda) {
      const planli = new Set(Object.values(d.gunler));
      const aday = d.sahneler.filter((s) => s.id !== id);
      const oynanmamis = aday.find((s) => !planli.has(s.id) && !sayac.has(s.id));
      const enAz = [...aday].sort((a, b) => (sayac.get(a.id) ?? 0) - (sayac.get(b.id) ?? 0))[0];
      id = (oynanmamis ?? enAz)?.id ?? id;
    }
    const sahne = byId.get(id);
    if (!sahne) continue;
    dizi.push(id);
    sayac.set(id, (sayac.get(id) ?? 0) + 1);
    sonuc.set(g, { sahne, kendiBilgisi: kb });
  }
  return sonuc;
}
/** O günün sahnesi; yoksa null ("Bugünün sahnesi" kartı görünmez) */
export const gununSahnesi = (d: RolDosyaT | null, gun: number): GunSahnesi | null => (d ? gunSahneleri(d).get(gun) ?? null : null);

// ---------- turlar ----------
export type Tur = 1 | 2 | 3 | 4 | 5;
export const TURLAR: readonly Tur[] = [1, 2, 3, 4, 5];
export const TUR_BILGI: Record<Tur, { ad: string; yonerge: string }> = {
  1: { ad: "Dinle", yonerge: "Önce bütün konuşmayı dinle." },
  2: { ad: "Birlikte söyle", yonerge: "Her satırı kayıtla birlikte sesli söyle." },
  3: { ad: "Rol al", yonerge: "Karşındakini dinle, sıra sana gelince kendi satırını söyle." },
  4: { ad: "Rol değiş", yonerge: "Şimdi öbür rol sende. Metnin yalnız başı görünüyor." },
  5: { ad: "Metinsiz", yonerge: "Metin yok. Türkçe ipucuna bakıp Almancasını söyle." }
};

/** Öğrencinin 3. ve 5. turdaki rolü: kendi bilgisiyle söylenecek satırı olan rol, yoksa ikinci rol (çoğu diyalogda cevap veren) */
export function ogrenciRolu(s: RolSahneT, tur: Tur): string {
  const ilk = s.kisisel.length ? s.satirlar[s.kisisel[0]!.satir]?.kim : undefined;
  const ana = ilk && s.roller.includes(ilk) ? ilk : s.roller[1];
  if (tur !== 4) return ana;
  return s.roller[0] === ana ? s.roller[1] : s.roller[0];
}
export type Soyleyen = "kayit" | "birlikte" | "ogrenci" | "karsi";
/** Satırı kim söyler: 1. tur kayıt, 2. tur öğrenci kayıtla birlikte, sonra rolüne göre ("beide" satırı öğrencinindir) */
export function soyleyen(s: RolSahneT, satir: RolSatirT, tur: Tur): Soyleyen {
  if (tur === 1) return "kayit";
  if (tur === 2) return "birlikte";
  return satir.kim === ogrenciRolu(s, tur) || !s.roller.includes(satir.kim) ? "ogrenci" : "karsi";
}

export type Gorunum =
  | { tur: "gizli" }
  | { tur: "tam"; de: string }
  | { tur: "bas"; de: string; kalan: number[] }
  | { tur: "ipucu"; ipucu: string };
const sozcukler = (s: string) => s.trim().split(/\s+/).filter(Boolean);
/** Çizginin uzunluğu: kelimenin harf sayısı (noktalama sayılmaz) */
const harfSayisi = (w: string) => w.replace(/[^\p{L}\p{N}]/gu, "").length || 1;
/**
 * Öğrencinin satırı ekranda nasıl görünür (destek her turda azalır): 1 gizli · 2–3 tam · 4 ilk iki kelime + kalan kelimelerin
 * çizgileri (harf sayısıyla) · 5 yalnız Türkçe ipucu (kendi bilgisi satırında onun ipucu). Karşı rolün satırı 5. turda da metinsizdir.
 */
export function satirGorunumu(satir: RolSatirT, tur: Tur, kim: Soyleyen, kisisel?: RolKisiselT | null): Gorunum {
  if (tur === 1) return { tur: "gizli" };
  if (tur === 5) return { tur: "ipucu", ipucu: kim === "ogrenci" && kisisel ? kisisel.ipucu_tr : satir.ipucu_tr };
  if (tur === 4 && kim === "ogrenci") {
    const k = sozcukler(satir.de);
    if (k.length <= 2) return { tur: "bas", de: k.slice(0, 1).join(" "), kalan: k.slice(1).map(harfSayisi) };
    return { tur: "bas", de: k.slice(0, 2).join(" "), kalan: k.slice(2).map(harfSayisi) };
  }
  return { tur: "tam", de: satir.de };
}
/** Metinsiz turda ekranda Almanca kalıyor mu (denetim listesi: kalmamalı) */
export const almancaVarMi = (g: Gorunum) => g.tur === "tam" || g.tur === "bas";

// ---------- uzun satır ----------
export const UZUN_SATIR = 15;
/**
 * 15 kelimeden uzun satır mikrofon sırasında cümle cümle söylenir: cümle sonu işaretinden (. ! ?, ardından büyük harf) bölünür;
 * üç kelimeden kısa parça ("Puh.") komşusuna eklenir. Kısa satır olduğu gibi döner.
 */
export function cumlelereBol(de: string): string[] {
  const t = de.trim();
  if (kelimeler(t).length <= UZUN_SATIR) return [t];
  const ham = t.split(/(?<=[.!?][“”"»«]?)\s+(?=[„"«»]?[A-ZÄÖÜ])/u).map((x) => x.trim()).filter(Boolean);
  const out: string[] = [];
  let bekleyen = "";
  for (const p of ham) {
    const birlesik = bekleyen ? `${bekleyen} ${p}` : p;
    if (kelimeler(birlesik).length < 3) { bekleyen = birlesik; continue; }
    out.push(birlesik); bekleyen = "";
  }
  if (bekleyen) { if (out.length) out[out.length - 1] = `${out[out.length - 1]} ${bekleyen}`; else out.push(bekleyen); }
  return out;
}

/** Söylenmiş parçaların ekrandaki en uzun hâli (yaklaşık üç küçük satır); fazlası baştan "…" ile kısalır */
export const SOYLENEN_SINIR = 100;
/**
 * Uzun satırın o anki parçası (K-93): büyük yazı yalnız `simdi`; üstte aynı satırın söylenmiş parçaları (`soylenen`, küçük ve
 * soluk, en çok `SOYLENEN_SINIR` harf: fazlası baştan "…" ile kısalır); `kalan` sonra gelecek parça sayısı.
 */
export function parcaGorunumu(de: string, parca: number, sinir = SOYLENEN_SINIR): { simdi: string; soylenen: string; kalan: number } {
  const p = cumlelereBol(de);
  const i = Math.max(0, Math.min(parca, p.length - 1));
  let soylenen = p.slice(0, i).join(" ");
  if (soylenen.length > sinir) {
    const k = soylenen.split(/\s+/);
    let son = "";
    for (let j = k.length - 1; j >= 0; j--) { const aday = son ? `${k[j]} ${son}` : k[j]!; if (aday.length > sinir - 2) break; son = aday; }
    soylenen = `… ${son}`;
  }
  return { simdi: p[i]!, soylenen, kalan: p.length - 1 - i };
}
/** Komşu (önceki ya da sıradaki) satırın küçük balondaki hâli: en çok `n` kelime; önceki satırın sonu, sıradakinin başı kalır */
export function komsuKisalt(de: string, yon: "bas" | "son", n = 12): string {
  const k = de.trim().split(/\s+/).filter(Boolean);
  if (k.length <= n) return de.trim();
  return yon === "bas" ? `${k.slice(0, n).join(" ")} …` : `… ${k.slice(-n).join(" ")}`;
}

// ---------- tanıma ----------
export const TANIMA_ESIGI = 0.7;
const DOLGU = new Set(["ähm", "äh", "hm", "hmm", "öhm", "puh", "na", "tja"]);
/**
 * Yazımı farklı ama aynı okunan kelime aynı sayılır (sahibi, 12.12: tanıma bir adı başka harflerle yazdı, örneğin "Josi" yerine "Jossy"; cümle yanlış sayıldı):
 * ß → ss, y → i, ph → f, th → t, çift harf teke. Adlar ve ödünç kelimeler tanımada çoğu zaman başka yazılır.
 */
export const sesNormal = (w: string) => w.replace(/ß/g, "ss").replace(/ph/g, "f").replace(/th/g, "t").replace(/y/g, "i").replace(/(.)\1+/g, "$1");
const tanimaKelimeleri = (s: string) => kelimeler(rakamOku(s)).filter((w) => !DOLGU.has(w)).map(sesNormal);
/** İki kelime en çok `sinir` harf farkla (ekleme, silme, değiştirme) aynı mı; fark sınırı aşınca erken döner */
function harfYakin(a: string, b: string, sinir: number): boolean {
  if (Math.abs(a.length - b.length) > sinir) return false;
  let onceki = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const simdi = [i];
    let enAz = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(onceki[j]! + 1, simdi[j - 1]! + 1, onceki[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      simdi.push(v); if (v < enAz) enAz = v;
    }
    if (enAz > sinir) return false;
    onceki = simdi;
  }
  return onceki[b.length]! <= sinir;
}
/**
 * Satırın kelimelerinin kaçta kaçı duyuldu (sıra ve tekrar önemsiz; her duyulan kelime bir kez sayılır). Önce harfi harfine
 * eşleşme; kalan hedef kelime dört harf ve üstündeyse bir harf farkla eşleşen duyulan kelime de sayılır (K-93: tanıma adı ve
 * kelimeyi bir harf başka yazar), sahnenin rol adlarında (`adlar`) iki harf fark.
 */
export function tanimaOrani(hedef: string, duyulan: string, adlar: readonly string[] = []): number {
  const h = tanimaKelimeleri(hedef);
  if (!h.length) return 1;
  const kalan = tanimaKelimeleri(duyulan);
  const adKelimeleri = new Set(adlar.flatMap(tanimaKelimeleri));
  let bulunan = 0;
  const bulunmayan: string[] = [];
  for (const w of h) { const i = kalan.indexOf(w); if (i >= 0) { bulunan++; kalan.splice(i, 1); } else bulunmayan.push(w); }
  for (const w of bulunmayan) {
    if (w.length < 4) continue;
    const sinir = adKelimeleri.has(w) ? 2 : 1;
    const i = kalan.findIndex((d) => harfYakin(w, d, sinir));
    if (i >= 0) { bulunan++; kalan.splice(i, 1); }
  }
  return bulunan / h.length;
}
export const tanindiMi = (hedef: string, duyulan: string, esik = TANIMA_ESIGI, adlar: readonly string[] = []) => tanimaOrani(hedef, duyulan, adlar) >= esik - 1e-9;

export type Karar = "gecti" | "bir_daha" | "kendin_karar";
/**
 * Bir denemenin sonucu. Tanıma tutmazsa bir kez daha; ikinci denemeden sonra ya da tanıma boş dönerse/izin yoksa
 * "Kaydını ve örneği dinle, kendin karar ver". Hiçbir yol satırı kilitlemez.
 */
export function denemeKarari(deneme: number, duyulan: string | null, hedef: string, adlar: readonly string[] = []): Karar {
  if (duyulan === null || !duyulan.trim()) return "kendin_karar";
  if (tanindiMi(hedef, duyulan, TANIMA_ESIGI, adlar)) return "gecti";
  return deneme < 2 ? "bir_daha" : "kendin_karar";
}

// ---------- kendi bilgisi ----------
export type KisiBilgi = Partial<Record<KisiselAlan, string>>;
const YER: Record<string, KisiselAlan> = { ad: "ad", ulke: "ulke", sehir: "sehir", diller: "dil", dil: "dil", meslek: "meslek", yas: "yas" };
/** Yer tutuculu satırı öğrencinin bilgisiyle doldurur; bir değer eksikse null (satırın kendisi söylenir) */
export function kisisellestir(k: RolKisiselT, bilgi: KisiBilgi): string | null {
  let eksik = false;
  const out = k.de.replace(/\{(\w+)\}/g, (_, ad: string) => {
    const v = YER[ad] ? bilgi[YER[ad]!]?.trim() : undefined;
    if (!v) { eksik = true; return ""; }
    return v;
  });
  return eksik ? null : out;
}
/** Satırın kendi bilgisi kaydı (yalnız "kendi bilgilerinle" gününde ve öğrencinin satırında kullanılır) */
export const kisiselBul = (s: RolSahneT, i: number) => s.kisisel.find((k) => k.satir === i) ?? null;

// ---------- prova sırası ----------
export interface Sira { satir: number; parca: number; parcalar: number; de: string; kim: Soyleyen; /** kendi bilgisiyle söylenen satır */ kisisel?: boolean }
/**
 * Bir turun sıraları: her satır bir sıra; öğrencinin uzun satırı cümle başına ayrı sıra (eşik cümle başına).
 * 1. turda tek sıra (bütün kayıt). Kendi bilgisi gününde öğrencinin kişisel satırı bilgisiyle doldurulur.
 */
export function turSiralari(s: RolSahneT, tur: Tur, kendiBilgisi = false, bilgi: KisiBilgi = {}): Sira[] {
  if (tur === 1) return [{ satir: -1, parca: 0, parcalar: 1, de: s.satirlar.map((x) => x.de).join(" "), kim: "kayit" }];
  return s.satirlar.flatMap((x, i) => {
    const kim = soyleyen(s, x, tur);
    const k = kendiBilgisi && kim === "ogrenci" ? kisiselBul(s, i) : null;
    // bilgisi eksikse yer tutucu "…" olur: tanıma yalnız satırın sabit kelimelerini arar, öğrenci kendi bilgisini söyler
    const de = k ? kisisellestir(k, bilgi) ?? k.de.replace(/\{\w+\}/g, "…") : x.de;
    const parcalar = kim === "karsi" ? [de] : cumlelereBol(de);
    return parcalar.map((p, j) => ({ satir: i, parca: j, parcalar: parcalar.length, de: p, kim, ...(k ? { kisisel: true } : {}) }));
  });
}
/**
 * Sıranın ekrandaki görünümü. Uzun satır cümle cümle söylenirken ekranda yalnız o cümle durur ("5. cümle / 6" yazarken bütün satır
 * değil); kendi bilgisi gününde öğrencinin doldurulmuş satırı (kitaptaki kişinin satırı değil). 1. turda görünüm gizli.
 */
export function siraGorunumu(s: RolSahneT, x: Sira, tur: Tur): Gorunum {
  const satir = { ...s.satirlar[x.satir]!, de: x.de };
  return satirGorunumu(satir, tur, x.kim, x.kisisel ? kisiselBul(s, x.satir) : null);
}
/** Öğrencinin söylediği sıra sayısı (tur sonu ve prova sonu sayacı bundan) */
export const ogrenciSiraSayisi = (siralar: readonly Sira[]) => siralar.filter((x) => x.kim === "ogrenci" || x.kim === "birlikte").length;

// ---------- ünite sonu ----------
/** Beklenen kalıpların hangileri duyuldu (kalıbın kelimelerinin en az %70'i) */
export function kalipSay(kaliplar: readonly string[], metin: string): boolean[] {
  return kaliplar.map((k) => tanindiMi(k, metin));
}
/** Hedef başına üç Raute: hepsi ya da ≥%75 → 3 · ≥%50 → 2 · en az biri → 1 · hiçbiri → 0 */
export function yildiz(tani: number, toplam: number): 0 | 1 | 2 | 3 {
  if (toplam <= 0 || tani <= 0) return 0;
  const o = tani / toplam;
  return o >= 0.75 ? 3 : o >= 0.5 ? 2 : 1;
}
/** `ornek_de` listeden derlenmiş ayrı cümlelerdir: ekranda "şöyle denebilir" diye cümle cümle */
export const ornekCumleleri = (ornek: string) => ornek.split(/(?<=[.!?])\s+(?=[„"«»]?[A-ZÄÖÜ])/u).map((x) => x.trim()).filter(Boolean);

/** Görev yazısı: "Kendini tanıt: adın, nerelisin, …" → başlık + maddeler (iki nokta yoksa tek başlık) */
export function gorevParcala(g: string): { baslik: string; maddeler: string[] } {
  const i = g.indexOf(":");
  if (i < 0) return { baslik: g.trim(), maddeler: [] };
  const baslik = `${g.slice(0, i).trim()}.`;
  const maddeler = g.slice(i + 1).replace(/\.\s*$/, "").split(/,\s*|\s+ve\s+/).map((x) => x.trim()).filter(Boolean);
  return { baslik, maddeler };
}
// ---------- konuşma sayacı ----------
/** Gün anahtarı (yerel tarih, YYYY-MM-DD) → mikrofonun açık olduğu ve konuşma algılanan süre, söylenen satır, metinsiz satır */
export interface KonusmaGunu { ms: number; satir: number; metinsiz: number }
export type KonusmaKaydi = Record<string, KonusmaGunu>;
export const KONUSMA_ANAHTAR = "kitap:konusma";
export function konusmaEkle(k: KonusmaKaydi, gun: string, ek: Partial<KonusmaGunu>): KonusmaKaydi {
  const o = k[gun] ?? { ms: 0, satir: 0, metinsiz: 0 };
  const art = (v: number | undefined) => (Number.isFinite(v) && (v as number) > 0 ? Math.round(v as number) : 0);
  return { ...k, [gun]: { ms: o.ms + art(ek.ms), satir: o.satir + art(ek.satir), metinsiz: o.metinsiz + art(ek.metinsiz) } };
}
/** Yerel tarihin anahtarı */
export const gunAnahtari = (d: Date) => `${d.getFullYear()}-${nn(d.getMonth() + 1)}-${nn(d.getDate())}`;
/** Pazartesi başlayan haftanın günleri (yerel) */
export function haftaGunleri(d: Date): string[] {
  const g = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const geri = (g.getDay() + 6) % 7;
  g.setDate(g.getDate() - geri);
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(g); x.setDate(g.getDate() + i); return gunAnahtari(x); });
}
export interface KonusmaOzeti { bugunMs: number; haftaMs: number; bugunSatir: number; metinsizToplam: number }
export function konusmaOzeti(k: KonusmaKaydi, simdi: Date): KonusmaOzeti {
  const bugun = k[gunAnahtari(simdi)];
  return {
    bugunMs: bugun?.ms ?? 0,
    bugunSatir: bugun?.satir ?? 0,
    haftaMs: haftaGunleri(simdi).reduce((t, g) => t + (k[g]?.ms ?? 0), 0),
    metinsizToplam: Object.values(k).reduce((t, g) => t + (g?.metinsiz ?? 0), 0)
  };
}
/** "Bugün N dakika Almanca konuştun": bir dakikanın altı saniyeyle; tahmin yazılmaz (yalnız ölçülen süre) */
export function sureMetni(ms: number): string {
  const sn = Math.max(0, Math.round(ms / 1000));
  if (sn < 60) return `${sn} saniye`;
  return `${Math.round(sn / 60)} dakika`;
}

// ---------- ses günlüğü ----------
export const SES_SINIR = 150 * 1024 * 1024;
export interface SesKaydiOzet { id: string; hedef: string; at: number; boyut: number }
/**
 * Yeni kayıt eklenince silinecekler: her hedefin ilk ve son kaydı korunur; toplam sınırı aşarsa en eski ara kayıtlar silinir.
 * Ara kayıt silmek yetmezse `sigmaz` (yeni kayıt atlanır, prova sürer).
 */
export function sesBudama(var_: readonly SesKaydiOzet[], yeni: SesKaydiOzet, sinir = SES_SINIR): { sil: string[]; sigmaz: boolean } {
  const hepsi = [...var_, yeni];
  const korunan = new Set<string>();
  const hedefler = new Map<string, SesKaydiOzet[]>();
  for (const k of hepsi) hedefler.set(k.hedef, [...(hedefler.get(k.hedef) ?? []), k]);
  for (const ks of hedefler.values()) {
    const s = [...ks].sort((a, b) => a.at - b.at);
    korunan.add(s[0]!.id); korunan.add(s[s.length - 1]!.id);
  }
  let toplam = hepsi.reduce((t, k) => t + k.boyut, 0);
  const sil: string[] = [];
  // aynı hedefte ilk ve son arasındaki eski kayıtlar, en eskiden başlayarak
  const aralar = hepsi.filter((k) => !korunan.has(k.id)).sort((a, b) => a.at - b.at);
  for (const k of aralar) { if (toplam <= sinir) break; sil.push(k.id); toplam -= k.boyut; }
  if (toplam <= sinir) return { sil, sigmaz: false };
  // yine sığmıyor: yeni kayıt atlanır, eski kayıtlara dokunulmaz (yeni gelmeyince önceki son kayıt "son" olarak kalır)
  return { sil: [], sigmaz: true };
}

/** Ben satırının alt yazısı (sayılar): ölçüm yoksa davet cümlesi */
export function sesimAltYazi(o: KonusmaOzeti): string {
  if (!o.haftaMs && !o.metinsizToplam) return "Ünite sonu konuşmaların ve konuşma süren burada";
  const parca = [o.bugunMs ? `Bugün ${sureMetni(o.bugunMs)} Almanca konuştun` : `Bu hafta ${sureMetni(o.haftaMs)} konuştun`];
  if (o.metinsizToplam) parca.push(`metinsiz ${o.metinsizToplam} satır`);
  return parca.join(" · ");
}

