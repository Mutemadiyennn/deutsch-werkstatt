/**
 * K-6c2: kelime merdiveni ve Hatalarım'ın cihazdaki kaydı (`meta`: `tekrar:merdiven`, `tekrar:hatalar`, `tekrar:gecmis`; ilerleme
 * yedeğine girer) ve raftaki tekrar dosyası (`kitap/tekrar/<sv>-uNN.json`). Dosya yoksa (ünite henüz üretilmedi) `null`: ısınma yalnız
 * hatalar ve üç cümleyle çalışır. Raf okuması önbellekli olduğundan çevrimdışı da çalışır.
 */
import { z } from "zod";
import { getMeta, setMeta } from "../data/db.ts";
import { rafJson } from "./raf.ts";
import { ucAdayMi } from "../core/kitapYonerge.ts";
import {
  GECMIS_ANAHTAR, HATALARIM_ANAHTAR, MERDIVEN_ANAHTAR, gecmisYaz, kalipSorusu, kelimeSorusu, turKaristir, bekleyenSayisi, type Soru, hataCevap, hataEkle, hatalarimMi, hatalariSuz, hataSorulurMu, isinmaKur, merdivenCevap, merdivenId,
  merdivenMi, merdiveneEkle, olcu, tekrarDosyaMi, tekrarSonraMi, sonraBirlestir, sonrakiBitenVar, bitenAnahtar, type TekrarSonraDosya, type Gecmis, type Gorev, type Hatalarim, type IsinmaMaddesi, type Merdiven, type Sv,
  type TekrarDosya,
} from "../core/merdiven.ts";

const DOSYA_SEMA = z.custom<TekrarDosya>((v) => tekrarDosyaMi(v));
export const tekrarYolu = (sv: Sv, unite: number) => `kitap/tekrar/${sv}-u${String(unite).padStart(2, "0")}.json`;
export const tekrarDosyasi = (sv: Sv, unite: number) => rafJson(tekrarYolu(sv, unite), DOSYA_SEMA);
/** Dosyayı yalnız dizin "var" diyorsa ister (olmayan dosyaya istek ve konsolda 404 yok); dizin yoksa (çevrimdışı ilk açılış) önbellek denenir */
export async function tekrarDosyasiVarsa(sv: Sv, unite: number): Promise<TekrarDosya | null> {
  const { kitapDizini } = await import("./kitapYol.ts");
  const dz = await kitapDizini().catch(() => null);
  const u = dz?.dizin?.uniteler.find((x) => x.seviye === sv.toUpperCase() && x.unite === unite);
  if (!u?.tekrar) return null;
  return tekrarDosyasi(sv, unite).catch(() => null);
}

/** K-6c6: kartların sonraki ünitelerdeki cümleleri ayrı dosyada (telefondaki eski sürüm tekrar dosyasındaki yeni alanı reddetmesin) */
const SONRA_SEMA = z.custom<TekrarSonraDosya>((v) => tekrarSonraMi(v));
export const tekrarSonraYolu = (sv: Sv, unite: number) => `kitap/tekrar-sonra/${sv}-u${String(unite).padStart(2, "0")}.json`;
/** Sonraki-cümle dosyası; yoksa (404, raf yok, bozuk) sessizce null */
export const tekrarSonraDosyasi = (sv: Sv, unite: number) => rafJson(tekrarSonraYolu(sv, unite), SONRA_SEMA).catch(() => null);

/**
 * Öğrencinin bitirdiği üniteler (seviye + numara: `bitenAnahtar`): dizindeki adım sayısının hepsi ilerlemede tamam (Yol'daki
 * yüzde 100). Dizin yoksa boş küme: sonraki ünitelerin cümleleri açılmaz.
 */
export async function bitenUniteler(): Promise<Set<string>> {
  const { kitapDizini, uniteYuzdeleri } = await import("./kitapYol.ts");
  const { uniteAnahtari } = await import("../core/kitapYol.ts");
  const dz = (await kitapDizini().catch(() => null))?.dizin ?? null;
  const y = await uniteYuzdeleri(dz).catch(() => new Map<string, number>());
  const out = new Set<string>();
  for (const u of dz?.uniteler ?? []) if ((y.get(uniteAnahtari(u.seviye, u.unite)) ?? 0) >= 100) out.add(bitenAnahtar(u.seviye, u.unite));
  return out;
}

/** Tekrar dosyası + (sonraki bitmiş ünite varsa) sonraki-cümle dosyası, aynı kimlikli kartlara eklenmiş */
export async function tekrarDosyasiSonrali(sv: Sv, unite: number, biten: ReadonlySet<string>): Promise<TekrarDosya | null> {
  const d = await tekrarDosyasiVarsa(sv, unite);
  if (!d || !sonrakiBitenVar(sv, unite, biten)) return d;
  return sonraBirlestir(d, await tekrarSonraDosyasi(sv, unite));
}

export async function merdivenOku(): Promise<Merdiven> { const v = await getMeta<unknown>(MERDIVEN_ANAHTAR); return merdivenMi(v) ? v : {}; }
/** Hatalarım: yalnız ısınmada sorulabilir kayıtlar (liste, cevap anahtarı ve tahmin edilemeyen boşluk ayıklanır) */
export async function hatalarOku(): Promise<Hatalarim> { const v = await getMeta<unknown>(HATALARIM_ANAHTAR); return hatalarimMi(v) ? hatalariSuz(v) : {}; }

/** Ders bitti: ünitenin o derste geçen kelime ve kalıpları merdivene girer (2. basamaktan, ertesi gün) */
export async function dersBitti(sv: Sv, unite: number, kelimeler: readonly string[], kaliplar: readonly number[], simdi = new Date()): Promise<Merdiven> {
  const m = merdiveneEkle(await merdivenOku(), [
    ...kelimeler.map((k) => ({ id: merdivenId(sv, unite, k), tur: "kelime" as const })),
    ...kaliplar.map((i) => ({ id: merdivenId(sv, unite, `kalip:${i}`), tur: "kalip" as const })),
  ], simdi);
  await setMeta(MERDIVEN_ANAHTAR, m);
  return m;
}

/** Dersteki yanlış kapalı madde Hatalarım kuyruğuna girer */
export async function dersHatasi(madde: { id: string; adim: string; cevap: string; cumle?: string; kardes?: string[] }, simdi = new Date()): Promise<void> {
  // tek ve kısa cevabı olmayan yanlış (kelime listesi, eşleştirme anahtarı) Hatalarım'a yazılmaz
  if (!hataSorulurMu(madde.cevap)) return;
  await setMeta(HATALARIM_ANAHTAR, hataEkle(await hatalarOku(), madde, simdi));
}

export async function isinmaHazirla(ucCumle: readonly { de: string; tr?: string }[], o: { kisa?: boolean; oncelikli?: ReadonlySet<string> } = {}, simdi = new Date()): Promise<IsinmaMaddesi[]> {
  return isinmaKur({ merdiven: await merdivenOku(), hatalar: await hatalarOku(), ucCumle, simdi, ...o });
}

/** Isınma cevabı: merdiven ya da Hatalarım kaydı güncellenir; günün kalıcı sayısı geçmişe yazılır. `temiz`: hata temizlendi (rozet). */
export async function isinmaCevap(x: IsinmaMaddesi, dogru: boolean, simdi = new Date()): Promise<{ basamak?: number; temiz?: boolean }> {
  if (x.kaynak === "merdiven") {
    const m = await merdivenOku();
    const k = m[x.id];
    if (!k) return {};
    const yeni = merdivenCevap(k, dogru, x.gorev as Gorev, simdi);
    const sonra = { ...m, [x.id]: yeni };
    await setMeta(MERDIVEN_ANAHTAR, sonra);
    await setMeta(GECMIS_ANAHTAR, gecmisYaz((await getMeta<Gecmis>(GECMIS_ANAHTAR)) ?? {}, simdi, olcu(sonra, simdi).kalici));
    return { basamak: yeni.basamak };
  }
  if (x.kaynak === "hata") {
    const r = hataCevap(await hatalarOku(), x.id, dogru, simdi);
    await setMeta(HATALARIM_ANAHTAR, r.hatalar);
    return { temiz: r.temiz };
  }
  return {};
}

// ── K-6c2 (2/2): ders bağlama, dünün üç cümlesi, ısınma soruları ────────────────────────────────
export const UC_ANAHTAR = "tekrar:uc";
export const svAdi = (seviye: string): Sv | null => (/^a1$/i.test(seviye) ? "a1" : /^a2$/i.test(seviye) ? "a2" : null);
export const bugunAdi = (t: Date = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
type UcKayit = { gun: string; cumleler: { de: string; tr?: string }[]; once?: { gun: string; cumleler: { de: string; tr?: string }[] } };

/** Gün sonu "üç cümlem": bugünün kaydı yazılır; dünkü (bugünden önceki) kayıt korunur, ısınma onu sorar */
export async function ucCumleYaz(cumleler: readonly string[], simdi = new Date()): Promise<void> {
  const temiz = cumleler.filter(ucAdayMi).slice(0, 3).map((de) => ({ de }));
  if (!temiz.length) return;
  const v = await getMeta<UcKayit>(UC_ANAHTAR).catch(() => undefined);
  const bugun = bugunAdi(simdi);
  const once = v && v.gun !== bugun ? { gun: v.gun, cumleler: v.cumleler } : v?.once;
  const birikmis = v && v.gun === bugun ? [...v.cumleler, ...temiz].filter((c, i, a) => a.findIndex((x) => x.de === c.de) === i).slice(0, 3) : temiz;
  await setMeta(UC_ANAHTAR, { gun: bugun, cumleler: birikmis, ...(once ? { once } : {}) });
}
/** Isınmanın üç cümlesi: bugünden önceki son günün kaydı */
export async function ucCumleOku(simdi = new Date()): Promise<{ de: string; tr?: string }[]> {
  const v = await getMeta<UcKayit>(UC_ANAHTAR).catch(() => undefined);
  if (!v) return [];
  return v.gun !== bugunAdi(simdi) ? v.cumleler : v.once?.cumleler ?? [];
}

/** Gün ya da bölüm bitti: o adımlarda geçen kelime ve kalıplar merdivene, seçilen üç cümle ısınmaya. Dosya yoksa yalnız üç cümle. */
export async function dersBittiPaket(seviye: string, unite: number, adimIdleri: readonly string[], uc: readonly string[], simdi = new Date()): Promise<number> {
  await ucCumleYaz(uc, simdi).catch(() => { /* depolama yok */ });
  const sv = svAdi(seviye);
  if (!sv) return 0;
  const dosya = await tekrarDosyasiVarsa(sv, unite);
  if (!dosya) return 0;
  const ids = new Set(adimIdleri);
  // rafta `ilk`i olmayan kart var (çok anlamlı işlev sözcükleri, her ünitede): eskiden burada TypeError, hiçbir kelime merdivene girmiyordu
  const kel = dosya.kelimeler.filter((k) => !!k.ilk && ids.has(k.ilk.adim)).map((k) => k.id);
  const kal = dosya.kalip.map((p, i) => (ids.has(p.adim) ? i : -1)).filter((i) => i >= 0);
  if (kel.length || kal.length) await dersBitti(sv, unite, kel, kal, simdi);
  return kel.length + kal.length;
}

/** Merdiven kimliği `a2:u03:kel-03-01` → seviye, ünite, yerel ad */
export function idCoz(id: string): { sv: Sv; unite: number; yerel: string } | null {
  const m = /^(a1|a2):u(\d+):(.+)$/.exec(id);
  return m ? { sv: m[1] as Sv, unite: Number(m[2]), yerel: m[3]! } : null;
}

export interface IsinmaSoru { madde: IsinmaMaddesi; soru: Soru; anlam?: string }

/**
 * Isınma maddelerini soruya çevirir. Tekrar dosyası gelmeyen ünitenin maddesi atlanır (ısınma hatalar ve üç cümleyle sürer).
 * Görev türü veriden gelir (boşluğu olmayan kelime dinle-yaz olur); art arda aynı tür yeniden dağıtılır.
 */
export async function isinmaSorulari(maddeler: readonly IsinmaMaddesi[], rng: () => number = Math.random): Promise<IsinmaSoru[]> {
  const hatalar = await hatalarOku();
  const m = await merdivenOku();
  // biten üniteler seviye + numarayla (K-6c6): sonraki ünitenin cümlesi ve boşluğu yalnız o ünite bitince
  const biten = maddeler.some((x) => x.kaynak === "merdiven") ? await bitenUniteler().catch(() => new Set<string>()) : new Set<string>();
  const dosyalar = new Map<string, TekrarDosya | null>();
  const dosya = async (sv: Sv, u: number) => {
    const a = `${sv}:${u}`;
    if (!dosyalar.has(a)) dosyalar.set(a, await tekrarDosyasiSonrali(sv, u, biten));
    return dosyalar.get(a) ?? null;
  };
  const cikti: IsinmaSoru[] = [];
  for (const x of maddeler) {
    if (x.kaynak === "uc") {
      const soru: Soru = x.tr ? { gorev: "tr_de", id: x.id, tr: x.tr, cevap: x.de } : { gorev: "dinle_yaz", id: x.id, cumle: { adim: "", de: x.de, tr: "" } };
      cikti.push({ madde: { ...x, gorev: soru.gorev as "tr_de" | "dinle_yaz" }, soru });
      continue;
    }
    if (x.kaynak === "hata") {
      const h = hatalar[x.id];
      if (!h) continue;
      cikti.push({ madde: x, soru: { gorev: "hata", id: x.id, adim: h.adim, cevap: h.cevap, ...(h.cumle ? { cumle: h.cumle } : {}) } });
      continue;
    }
    const c = idCoz(x.id); const kayit = m[x.id];
    if (!c || !kayit) continue;
    const d = await dosya(c.sv, c.unite);
    if (!d) continue;
    let soru: Soru | null = null; let anlam: string | undefined;
    if (kayit.tur === "kalip") {
      const p = d.kalip[Number(c.yerel.replace(/^kalip:/, ""))];
      if (p) { soru = kalipSorusu(p, x.basamak, d, rng, { id: x.id }); anlam = p.tr; }
    } else {
      const k = d.kelimeler.find((w) => w.id === c.yerel);
      if (k) { soru = kelimeSorusu(k, x.basamak, d, rng, { id: x.id, ...(kayit.sonGorev ? { sonGorev: kayit.sonGorev } : {}), bitenUniteler: biten }); anlam = k.tr; }
    }
    if (soru) cikti.push({ madde: { ...x, gorev: soru.gorev }, soru, ...(anlam ? { anlam } : {}) });
  }
  return turKaristir(cikti.map((s) => ({ ...s, gorev: s.soru.gorev }))).map(({ gorev: _g, ...s }) => s);
}

/** Bahçe ekranı: bugün geri gelenler (kelime, anlam, artikel, basamak) */
export async function bugunGelenler(simdi = new Date(), en = 6): Promise<{ id: string; de: string; tr: string; artikel?: string; basamak: number }[]> {
  const m = await merdivenOku();
  const t = simdi.getTime();
  const vadeli = Object.values(m).filter((k) => k.basamak < 6 && Date.parse(k.vade) <= t).sort((a, b) => a.vade.localeCompare(b.vade)).slice(0, en * 2);
  const out: { id: string; de: string; tr: string; artikel?: string; basamak: number }[] = [];
  for (const k of vadeli) {
    if (out.length >= en) break;
    const c = idCoz(k.id); if (!c) continue;
    const d = await tekrarDosyasiVarsa(c.sv, c.unite); if (!d) continue;
    if (k.tur === "kalip") { const p = d.kalip[Number(c.yerel.replace(/^kalip:/, ""))]; if (p) out.push({ id: k.id, de: p.de, tr: p.tr, basamak: k.basamak }); continue; }
    const w = d.kelimeler.find((x) => x.id === c.yerel);
    if (w) out.push({ id: k.id, de: w.de, tr: w.tr, ...(w.artikel ? { artikel: w.artikel } : {}), basamak: k.basamak });
  }
  return out;
}

/** Isınmanın bittiği gün (Bugün kartı "bitti" der) */
export const ISINMA_GUN = "tekrar:isinma-gun";
/** Bugün kartının ısınma durağı: kaç soru, kaç bekleyen, bugün bitti mi */
export async function isinmaDurumu(simdi = new Date()): Promise<{ sayi: number; bekleyen: number; bitti: boolean }> {
  const [l, m, h, g] = await Promise.all([isinmaHazirla(await ucCumleOku(simdi), {}, simdi), merdivenOku(), hatalarOku(), getMeta<string>(ISINMA_GUN).catch(() => undefined)]);
  return { sayi: l.length, bekleyen: bekleyenSayisi({ merdiven: m, hatalar: h, simdi }), bitti: g === bugunAdi(simdi) };
}
