/**
 * K-26 sınıf kipi (saf mantık): kitaptaki numarayla alıştırmayı açmak için numara çıkarımı, iki kitabın kitap sırası,
 * yardım kartının cevap ve hazır örnek satırları, adımın kelimeleri ve önceki/sonraki numara. Ekran, depo ve saat bilmez;
 * hiçbir şey yazmaz (sınıf kipi yalnız okur).
 */
import type { Adim, KitapBolumT, Paket } from "./kitapTur.ts";
import { sagaYapisir, solaYapisir } from "./kitapOyna.ts";
import { yonergeMetni } from "./kitapYonerge.ts";

export type Kitap = "kb" | "ub";
export type SinifMadde = { id: string; numara: string; kitap: Kitap; sayfa?: number; adim: Adim };

/**
 * Adım kimliğinden kitaptaki numara: `kb-02-C-1d` → "1d", `ub-02-C-2.1` → "2.1", `ub-01-1.1` → "1.1", `ub-02-A-W` → "W".
 * Bölüm harfi kimlikte varsa atılır; harf numaranın kendisiyse (`ub-02-TEST-1` gibi özel ad) "TEST 1" olarak kalır.
 */
export function numara(id: string, harf?: string): string {
  const govde = id.replace(/^(kb|ub|ek)-\d{2}-/, "");
  if (harf) {
    if (govde.startsWith(`${harf}-`)) {
      const kalan = govde.slice(harf.length + 1);
      return kalan || harf;
    }
    if (govde === harf) return harf;
  }
  return govde.replace(/-/g, " ");
}

/** Bölümün kitap maddeleri (ek adımlar yok), iki öbek: ders kitabı ve alıştırma kitabı; her öbek sayfa, sonra paket sırasıyla */
export function bolumMaddeleri(b: Pick<KitapBolumT, "harf" | "adimlar">): { kb: SinifMadde[]; ub: SinifMadde[] } {
  const out: { kb: SinifMadde[]; ub: SinifMadde[] } = { kb: [], ub: [] };
  const sirali = b.adimlar.map((a, i) => ({ a, i })).filter(({ a }) => a.kaynak === "kb" || a.kaynak === "ub")
    .sort((x, y) => (x.a.sayfa ?? 0) - (y.a.sayfa ?? 0) || x.i - y.i);
  for (const { a } of sirali) {
    const k = a.kaynak as Kitap;
    out[k].push({ id: a.id, numara: numara(a.id, b.harf), kitap: k, ...(a.sayfa !== undefined ? { sayfa: a.sayfa } : {}), adim: a });
  }
  return out;
}

/** Kartın geçiş sırası: önce ders kitabı, sonra alıştırma kitabı (ikisi de kitap sırasıyla) */
export function kartSirasi(b: Pick<KitapBolumT, "harf" | "adimlar">): SinifMadde[] {
  const m = bolumMaddeleri(b);
  return [...m.kb, ...m.ub];
}

/** Önceki ve sonraki madde (bölüm içinde kitap sırasıyla; uçta null) */
export function komsular(b: Pick<KitapBolumT, "harf" | "adimlar">, id: string): { onceki: SinifMadde | null; sonraki: SinifMadde | null } {
  const s = kartSirasi(b);
  const i = s.findIndex((m) => m.id === id);
  if (i < 0) return { onceki: null, sonraki: null };
  return { onceki: s[i - 1] ?? null, sonraki: s[i + 1] ?? null };
}

/** Listede görünen bölümler: içinde en az bir kitap maddesi olanlar, paket sırasıyla */
export function sinifBolumleri(p: Pick<Paket, "bolumler">): KitapBolumT[] {
  return p.bolumler.filter((b) => b.adimlar.some((a) => a.kaynak === "kb" || a.kaynak === "ub"));
}

/** Görev metni: yönergenin öğrenciye görünen kısmı (baştaki `[biçim: …]` ve `[oyun: …]` notu atılmış) */
export const gorevMetni = (a: Adim): string => yonergeMetni(a);

/** Cevabın bir parçası: `kalin` olan cevabın kendisidir */
export type Parca = { t: string; kalin?: boolean };
export type CevapSatiri = { no?: string; parcalar: Parca[]; dinlenir?: boolean };
/** `anahtar`: kapalı gövdenin cevabı · `ornek`: açık gövdenin hazır örneği (her satır dinlenir) · `yok`: gösterilecek cevap yok */
export type CevapVeri = { tur: "anahtar" | "ornek"; satirlar: CevapSatiri[] } | { tur: "yok" };

const duz = (t: string): Parca[] => [{ t }];
const tamDuz = (s: string) => s.replace(/\s+/g, " ").trim();

/** Boşluğun tam cümlesi; cevap kalın (bitişik yanda boşluksuz) */
export function boslukParcalari(o: { once?: string; sonra?: string; bitisik?: "once" | "sonra" | "iki"; kabul: readonly string[] }): Parca[] {
  const sol = solaYapisir(o.bitisik), sag = sagaYapisir(o.bitisik);
  const once = sol ? (o.once ?? "").replace(/\s+$/, "") : tamDuz(o.once ?? "");
  const sonra = sag ? (o.sonra ?? "").replace(/^\s+/, "") : tamDuz(o.sonra ?? "");
  const out: Parca[] = [];
  if (once) out.push({ t: sol ? once : `${once} ` });
  out.push({ t: (o.kabul[0] ?? "").trim(), kalin: true });
  if (sonra) out.push({ t: sag ? sonra : ` ${sonra}` });
  return out;
}

/** Yardım kartının "Cevabı göster" içeriği: kapalı gövdede anahtar madde madde, açık gövdede hazır örnek */
export function cevapVerisi(a: Adim): CevapVeri {
  const g = a.govde;
  switch (g.tur) {
    case "bosluk": return { tur: "anahtar", satirlar: g.ogeler.map((o) => ({ no: o.no, parcalar: boslukParcalari(o) })) };
    case "sec": return { tur: "anahtar", satirlar: g.ogeler.map((o) => {
      const dogru = o.dogru.map((i) => o.secenekler[i]).filter((x): x is string => !!x).join(", ");
      return { no: o.no, parcalar: o.soru_de ? [{ t: `${tamDuz(o.soru_de)} → ` }, { t: dogru, kalin: true }] : [{ t: dogru, kalin: true }] };
    }) };
    case "esle": return { tur: "anahtar", satirlar: g.ciftler.map(([l, r], i) => ({ no: String(i + 1), parcalar: [{ t: `${g.sol[l] ?? ""} → ` }, { t: g.sag[r] ?? "", kalin: true }] })) };
    case "sirala": return { tur: "anahtar", satirlar: g.dogru.map((i, n) => ({ no: String(n + 1), parcalar: [{ t: g.parcalar[i] ?? "", kalin: true }] })) };
    case "metinde_isaretle": return { tur: "anahtar", satirlar: g.hedefler.map((h, i) => ({ no: String(i + 1), parcalar: [{ t: h, kalin: true }] })) };
    case "dikte": return { tur: "anahtar", satirlar: g.cumleler.map((c, i) => ({ no: String(i + 1), parcalar: duz(c), dinlenir: true })) };
    case "tekrarla": return { tur: "ornek", satirlar: g.satirlar.map((c) => ({ parcalar: duz(c), dinlenir: true })) };
    case "yaz": return { tur: "ornek", satirlar: satirlaraBol(g.model_de) };
    case "konus": {
      const s = [...(g.model_de ? satirlaraBol(g.model_de) : []), ...(g.model_de ? [] : (g.sorular_de ?? []).map((c) => ({ parcalar: duz(c), dinlenir: true })))];
      return s.length ? { tur: "ornek", satirlar: s } : { tur: "yok" };
    }
    case "partner": return { tur: "ornek", satirlar: [{ parcalar: duz(g.acilis_de), dinlenir: true }, ...g.hedef_kalip_de.map((k) => ({ parcalar: duz(k), dinlenir: true }))] };
    case "bilgi": return { tur: "yok" };
  }
}

/** Örnek metni satırlara: satır sonu varsa ondan, yoksa tek satır */
function satirlaraBol(m: string): CevapSatiri[] {
  return m.split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => ({ parcalar: duz(x), dinlenir: true }));
}

/** Adımın bütün Almanca metinleri (kelime eşleşmesi için) */
export function adimMetinleri(a: Adim): string[] {
  const g = a.govde;
  const t: string[] = [a.yonerge_de ?? "", a.medya?.dokum_de ?? ""];
  switch (g.tur) {
    case "bosluk": for (const o of g.ogeler) t.push(o.once ?? "", o.kabul.join(" "), o.sonra ?? ""); t.push(...(g.havuz ?? [])); break;
    case "sec": for (const o of g.ogeler) t.push(o.soru_de ?? "", ...o.secenekler); break;
    case "esle": t.push(...g.sol, ...g.sag); break;
    case "sirala": t.push(...g.parcalar); break;
    case "metinde_isaretle": t.push(g.metin_de); break;
    case "dikte": t.push(...g.cumleler); break;
    case "tekrarla": t.push(...g.satirlar); break;
    case "yaz": t.push(g.model_de, ...(g.kalip_de ?? []), ...(g.sorular_de ?? [])); break;
    case "konus": t.push(g.model_de ?? "", ...(g.sorular_de ?? [])); break;
    case "partner": t.push(g.acilis_de, ...g.hedef_kalip_de); break;
    case "bilgi": break;
  }
  return t.filter(Boolean);
}

export const KELIME_EN_COK = 8;
const kucuk = (s: string) => s.toLocaleLowerCase("de");
const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Ünitenin kelime listesinden bu adımda geçenler (geçiş listesinde ya da metinde tam kelime olarak), liste sırasıyla, en çok 8 */
export function adimKelimeleri(p: Pick<Paket, "kelimeler">, a: Adim, enCok = KELIME_EN_COK): Paket["kelimeler"] {
  const metin = kucuk(adimMetinleri(a).join(" \n "));
  const out: Paket["kelimeler"] = [];
  for (const k of p.kelimeler) {
    if (out.length >= enCok) break;
    const de = kucuk(k.de.trim());
    const gecer = k.gecis.includes(a.id) || (de.length > 1 && new RegExp(`(^|[^\\p{L}])${kacis(de)}($|[^\\p{L}])`, "u").test(metin));
    if (gecer) out.push(k);
  }
  return out;
}

/** Kelimenin kart satırı: "der Zug" */
export const kelimeDe = (k: Paket["kelimeler"][number]): string => (k.artikel ? `${k.artikel} ${k.de}` : k.de);

/** Açık gövde mi (hazır örnek gösterilir) */
export const acikMi = (a: Adim): boolean => ["yaz", "konus", "partner", "tekrarla"].includes(a.govde.tur);

/** Son açılan bölüm ve numara: yalnız bu oturum için (bellekte; kalıcı kayıt yok) */
const son = new Map<string, { harf: string; id?: string }>();
export const sonAcilan = (seviye: string, unite: number) => son.get(`${seviye}:${unite}`);
export const sonAcilanYaz = (seviye: string, unite: number, harf: string, id?: string) => { son.set(`${seviye}:${unite}`, id ? { harf, id } : { harf }); };
