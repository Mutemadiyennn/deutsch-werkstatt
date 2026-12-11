/**
 * K-41a: dil dengesi, saf kurallar. Kitabın Almancası önde, Türkçe bir dokunuş uzakta; destek seviyeyle azalır.
 *  - Kip (md. 1): `turkce` (bugünkü hâl) · `iki_dil` (A1 ders 1–4: Almanca üstte, Türkçesi altında tek soluk satır) ·
 *    `almanca_once` (A1 ders 5–14 ve A2: yalnız Almanca; başlığa dokununca Türkçesi).
 *  - Ayar (md. 3): Kademeli (varsayılan) · Hep Türkçe · Hep Almanca.
 *  - Kalıp sayacı (md. 2): kalıbın ilk beş görüşünde Türkçesi çipte durur.
 *  - Gün kaydı (md. 4): Almanca yönergeyle açılan ve Türkçesine bakılan adımlar; Ben'de tek satır.
 *  - Uzun kart (md. 5): 450 harfi aşan Türkçe kartın ilk iki paragrafı görünür.
 */
import type { Adim } from "./kitapTur.ts";
import { alintilar } from "./kitapOyna.ts";

export type YonergeKip = "turkce" | "iki_dil" | "almanca_once";
export type YonergeAyar = "kademeli" | "turkce" | "almanca";
export const YONERGE_AYARLARI: readonly { deger: YonergeAyar; ad: string }[] = [
  { deger: "kademeli", ad: "Kademeli" }, { deger: "turkce", ad: "Hep Türkçe" }, { deger: "almanca", ad: "Hep Almanca" }
];
export const ayarGecerli = (v: unknown): v is YonergeAyar => v === "kademeli" || v === "turkce" || v === "almanca";
/** A1'in iki dilli dersleri (1–4) */
export const IKI_DIL_SON_DERS = 4;
/** kalıbın Türkçesi çipte kaç görüş durur */
export const CIP_GORUS = 5;

/** Adım kimliğindeki ünite numarası (`kb-05-…` → 5) */
export function uniteNo(id: string): number | null {
  const m = /^(?:kb|ub|ek)-(\d{2})-/.exec(id);
  return m ? Number(m[1]) : null;
}

/** Adımın yönerge kipi. Ek, uyarlanmış ya da Almancası olmayan adımda kitabın Almancası uygulamadaki görevi anlatmaz: hep Türkçe. */
export function kipSec(adim: Pick<Adim, "id" | "kaynak" | "uyarlama" | "yonerge_de">, seviye: string | null | undefined, ayar: YonergeAyar = "kademeli"): YonergeKip {
  if (ayar === "turkce" || adim.kaynak === "ek" || adim.uyarlama || !adim.yonerge_de?.trim()) return "turkce";
  if (ayar === "almanca") return "almanca_once";
  if (seviye === "A2") return "almanca_once";
  if (seviye === "A1") { const u = uniteNo(adim.id); return u !== null && u <= IKI_DIL_SON_DERS ? "iki_dil" : "almanca_once"; }
  return "turkce";   // seviye bilinmiyor (katalog): bugünkü hâl
}

/* ---------- Kalıp sayacı ---------- */
export type KalipSayac = Readonly<Record<string, number>>;
/** Bu görüşte çipi gösterilecek kalıplar (görüş sayısı beşin altında olanlar) */
export const cipKaliplari = <T extends { id: string }>(kaliplar: readonly T[], sayac: KalipSayac): T[] => kaliplar.filter((k) => (sayac[k.id] ?? 0) < CIP_GORUS);
/** Görüşten sonra sayaç (yeni nesne; eski değişmez) */
export function sayacArtir(sayac: KalipSayac, idler: readonly string[]): Record<string, number> {
  const n: Record<string, number> = { ...sayac };
  for (const id of new Set(idler)) n[id] = (n[id] ?? 0) + 1;
  return n;
}
/** Yedekten gelen bozuk sayaç temizlenir (yalnız sayı) */
export function sayacOku(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (typeof x === "number" && Number.isFinite(x) && x >= 0) out[k] = Math.floor(x);
  return out;
}

/* ---------- Gün kaydı ---------- */
export interface YonergeGun { gorulen: string[]; bakilan: string[] }
export const yerelGun = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function gunKaydiOku(v: unknown): YonergeGun {
  const l = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
  const o = (v ?? {}) as Partial<YonergeGun>;
  return { gorulen: l(o.gorulen), bakilan: l(o.bakilan) };
}
/** Adım Almanca yönergeyle açıldı (`gorulen`) ya da Türkçesine bakıldı (`bakilan`, açılmış sayılır) */
export function gunKaydiEkle(g: YonergeGun, olay: "gorulen" | "bakilan", adim: string): YonergeGun {
  const n = { gorulen: [...g.gorulen], bakilan: [...g.bakilan] };
  if (!n.gorulen.includes(adim)) n.gorulen.push(adim);
  if (olay === "bakilan" && !n.bakilan.includes(adim)) n.bakilan.push(adim);
  return n;
}

/** Sayıdan sonra "-ında / -inde / -sında …" eki (3. tekil iyelik + bulunma) */
export function bulunmaEki(n: number): string {
  const birler = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
  const onlar = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
  const a = Math.abs(Math.trunc(n));
  const son = a === 0 ? "sıfır" : a % 10 ? birler[a % 10]! : a % 100 ? onlar[(a % 100) / 10]! : a % 1000 ? "yüz" : "bin";
  const unlu = [...son].reverse().find((c) => "aeıioöuü".includes(c))!;
  const dar = ({ a: "ı", ı: "ı", e: "i", i: "i", o: "u", u: "u", ö: "ü", ü: "ü" } as Record<string, string>)[unlu]!;
  const genis = "aıou".includes(unlu) ? "a" : "e";
  return `${"aeıioöuü".includes(son.at(-1)!) ? "s" : ""}${dar}nd${genis}`;
}
/** Ben satırı: "Bugün 12 yönergenin 3'ünde Türkçeye baktın." (Almanca yönerge görülmediyse satır yok; öğüt yok) */
export function benSatiri(g: YonergeGun): string | null {
  const n = g.gorulen.length;
  if (!n) return null;
  const m = g.bakilan.length;
  return m ? `Bugün ${n} Almanca yönergenin ${m}'${bulunmaEki(m)} Türkçeye baktın.` : `Bugün ${n} Almanca yönergenin hiçbirinde Türkçeye bakmadın.`;
}

/* ---------- Uzun Türkçe kart ---------- */
export const UZUN_KART = 450;
/**
 * 450 harfi aşan kartta ilk iki paragraf görünür, kalanı "Devamını göster"in arkasındadır (metin değişmez). Kalandaki Almanca
 * örnekler (tırnaklı) `ornek`te döner: gövde onları görünen kısımda örnek satırı olarak çizer.
 */
export function uzunKartBol(metin: string | null | undefined, sinir = UZUN_KART): { gorunen: string; kalan: string | null; ornek: string[] } {
  const m = metin ?? "";
  if (m.length <= sinir) return { gorunen: m, kalan: null, ornek: [] };
  const satirlar = m.split(/\n+/u);
  const dolu = satirlar.map((s, i) => ({ s, i })).filter((x) => x.s.trim());
  if (dolu.length <= 2) return { gorunen: m, kalan: null, ornek: [] };
  const kes = dolu[2]!.i;
  const gorunen = satirlar.slice(0, kes).join("\n").trimEnd(), kalan = satirlar.slice(kes).join("\n");
  const once = alintilar(gorunen);
  return { gorunen, kalan, ornek: alintilar(kalan).filter((a) => !once.includes(a)) };
}
