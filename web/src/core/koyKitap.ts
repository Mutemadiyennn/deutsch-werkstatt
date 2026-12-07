/**
 * K-14b Köy (kitap yolu): rafta `kitap/koy.json` (K-14a) mekânları ve konuşmaları. Saf mantık: açılma kuralı, yıldız, mekân
 * kartının alt satırı, konuşmadan kitap adımı kurma, kullanılan kalıpların merdivende 6. basamağa yazılması. Ekran, depo, saat bilmez.
 */
import { z } from "zod";
import type { kitap } from "@dw/shared";
import { EN_AZ_ARALIK, gunEkle, type Merdiven } from "./merdiven.ts";

export const KOY_YOLU = "kitap/koy.json";
/** konuşma sonuçları (`meta`; ilerleme yedeğine `koy:` önekiyle girer) */
export const KOY_YILDIZ_ANAHTAR = "koy:yildiz";

const Acilis = z.object({ seviye: z.enum(["A1", "A2"]), unite: z.number().int().positive() });
export const KoyKonusma = z.object({
  id: z.string().min(1), mekan: z.string().min(1), paket: z.string(), adim: z.string(), seviye: z.enum(["A1", "A2"]), unite: z.number().int().positive(),
  ad_tr: z.string().min(1), durum_tr: z.string().min(1), rol_ogrenci_tr: z.string().min(1), rol_partner_tr: z.string().min(1),
  acilis_de: z.string().min(1), hedef_kalip_de: z.array(z.string()).min(1), en_az_tur: z.number().int().min(1), arama: z.boolean(),
  sure_sn: z.number().optional(), bolum: z.string().optional(), gun: z.number().optional(),
});
export const KoyMekan = z.object({
  id: z.string().min(1), ad_de: z.string().min(1), yer_tr: z.string().min(1), acilis: Acilis,
  renk: z.object({ yazi: z.string(), zemin: z.string() }), sahne: z.string().nullable().optional(),
  karakter: z.string().nullable().optional(), karakterler: z.array(z.string()).optional(),
  konusma: z.array(z.string()), kalip: z.array(z.object({ de: z.string(), tr: z.string().optional(), konusma: z.string() })).optional(),
});
export const KoyDosya = z.object({ surum: z.number(), mekanlar: z.array(KoyMekan), konusmalar: z.array(KoyKonusma) });
export type KoyKonusma = z.infer<typeof KoyKonusma>;
export type KoyMekan = z.infer<typeof KoyMekan>;
export type KoyDosya = z.infer<typeof KoyDosya>;

export const uniteAnahtari = (seviye: string, unite: number) => `${seviye.toUpperCase()}:${unite}`;
const SIRA = (s: string, u: number) => (s.toUpperCase() === "A2" ? 100 : 0) + u;
/** "Ders 9" (A1 kitabı ders der), "A2 Ünite 3" */
export const uniteEtiketi = (seviye: string, unite: number) => (seviye.toUpperCase() === "A1" ? `Ders ${unite}` : `A2 Ünite ${unite}`);

/** Mekân, ilk konuşmasının ünitesi bitince açılır (`biten`: bitmiş ünitelerin `uniteAnahtari`) */
export const mekanAcik = (m: Pick<KoyMekan, "acilis">, biten: ReadonlySet<string>) => biten.has(uniteAnahtari(m.acilis.seviye, m.acilis.unite));
/** Konuşma, kendi ünitesi bitince oynanır (mekân açık olsa da sonraki ünitenin konuşması henüz gelmez) */
export const konusmaAcik = (k: Pick<KoyKonusma, "seviye" | "unite">, biten: ReadonlySet<string>) => biten.has(uniteAnahtari(k.seviye, k.unite));

export interface YildizKaydi { yildiz: number; kez: number; son: string }
export type Yildizlar = Record<string, YildizKaydi>;
export const yildizlarMi = (v: unknown): v is Yildizlar => !!v && typeof v === "object" && !Array.isArray(v)
  && Object.values(v as Record<string, unknown>).every((x) => !!x && typeof x === "object" && typeof (x as YildizKaydi).yildiz === "number" && typeof (x as YildizKaydi).kez === "number");

/**
 * Üç Raute yıldız: hedef kalıpların kaçı kullanıldı (orantılı, yukarı yuvarlanır). Konuşmayı bitiren en az bir yıldız alır:
 * yapay zekâ payı dolup hazır konuşmayla oynansa da yıldız verilir (K-6b kuralı).
 */
export function yildizHesapla(hedef: number, kullanilan: number): 1 | 2 | 3 {
  if (hedef <= 0) return 1;
  const y = Math.ceil((3 * Math.max(0, Math.min(hedef, kullanilan))) / hedef);
  return Math.max(1, Math.min(3, y)) as 1 | 2 | 3;
}
/** Yeni sonuç kaydı: en iyi yıldız kalır, kaç kez oynandığı sayılır */
export function yildizYaz(y: Yildizlar, id: string, yildiz: number, simdi: Date): Yildizlar {
  const eski = y[id];
  return { ...y, [id]: { yildiz: Math.max(eski?.yildiz ?? 0, yildiz), kez: (eski?.kez ?? 0) + 1, son: simdi.toISOString() } };
}

export type MekanHal = "acik" | "yeni" | "kilitli";
export interface MekanKarti { m: KoyMekan; hal: MekanHal; konusma: number; yildiz: number; alt: string }
/** Köy ızgarası: açık mekânlar önce (açılış sırasıyla), kilitliler en sonda, en yakın açılacak önde */
export function mekanKartlari(d: KoyDosya, biten: ReadonlySet<string>, y: Yildizlar): MekanKarti[] {
  const kart = d.mekanlar.map((m): MekanKarti => {
    if (!mekanAcik(m, biten)) return { m, hal: "kilitli", konusma: 0, yildiz: 0, alt: `${uniteEtiketi(m.acilis.seviye, m.acilis.unite)} bitince açılır` };
    const ks = d.konusmalar.filter((k) => k.mekan === m.id && konusmaAcik(k, biten));
    const yildiz = ks.reduce((t, k) => t + (y[k.id]?.yildiz ?? 0), 0);
    const oynanan = ks.some((k) => y[k.id]);
    const hal: MekanHal = oynanan ? "acik" : "yeni";
    return { m, hal, konusma: ks.length, yildiz, alt: hal === "yeni" ? `${ks.length} konuşma · yeni` : `${ks.length} konuşma · ${yildiz} yıldız` };
  });
  const sira = (k: MekanKarti) => (k.hal === "kilitli" ? 1000 : 0) + SIRA(k.m.acilis.seviye, k.m.acilis.unite);
  return kart.sort((a, b) => sira(a) - sira(b));
}

/** Mekânın açık konuşmaları: oynanmamışlar önce, sonra az yıldızlılar; aynı durumda kitap sırası */
export function mekanKonusmalari(d: KoyDosya, mekan: string, biten: ReadonlySet<string>, y: Yildizlar): KoyKonusma[] {
  const ks = d.konusmalar.filter((k) => k.mekan === mekan && konusmaAcik(k, biten));
  const puan = (k: KoyKonusma) => (y[k.id] ? 10 + y[k.id]!.yildiz : 0);
  return ks.map((k, i) => ({ k, i })).sort((a, b) => puan(a.k) - puan(b.k) || a.i - b.i).map((x) => x.k);
}

/** Mekânda kullanılan kalıplar: açık konuşmaların hedef kalıpları (yinelenmeden, en çok `en`) */
export function mekanKaliplari(d: KoyDosya, mekan: string, biten: ReadonlySet<string>, en = 6): string[] {
  const out: string[] = [];
  for (const k of d.konusmalar) {
    if (k.mekan !== mekan || !konusmaAcik(k, biten)) continue;
    for (const p of k.hedef_kalip_de) if (!out.includes(p)) out.push(p);
    if (out.length >= en) break;
  }
  return out.slice(0, en);
}

/** Konuşmadan kitap adımı: partner ekranı (K-6b) bu adımı oynar; yönerge tek cümle */
export function konusmaAdimi(k: KoyKonusma): kitap.Adim {
  const id = /^(kb|ub|ek)-\d{2}-/.test(k.adim) ? k.adim : `ek-00-${k.id.replace(/[^A-Za-z0-9._-]/g, "-")}`;
  return {
    id, kaynak: id.slice(0, 2) as "kb" | "ub" | "ek", evre: "uret", kulvar: "uretim", sure_sn: k.sure_sn && k.sure_sn > 0 ? Math.round(k.sure_sn) : 180,
    yonerge_tr: "Konuş, sonra raporuna bak.",
    govde: { tur: "partner", durum_tr: k.durum_tr, rol_ogrenci_tr: k.rol_ogrenci_tr, rol_partner_tr: k.rol_partner_tr, acilis_de: k.acilis_de, hedef_kalip_de: k.hedef_kalip_de, en_az_tur: Math.max(2, k.en_az_tur) },
  };
}

const sade = (s: string) => s.toLowerCase().replace(/[.,!?;:…"„“'’()-]/g, " ").replace(/\s+/g, " ").trim();
/** Kullanılan hedef kalıpların merdiven kimlikleri: ünitenin tekrar dosyasındaki kalıp listesiyle metin eşleşmesi */
export function kalipKimlikleri(kullanilan: readonly string[], kaliplar: readonly { de: string }[]): number[] {
  const out: number[] = [];
  for (const u of kullanilan) {
    const i = kaliplar.findIndex((p) => sade(p.de) === sade(u));
    if (i >= 0 && !out.includes(i)) out.push(i);
  }
  return out;
}

/**
 * Köyde kullanılan kalıp merdivenin 6. basamağına yazılır (6: partner konuşmasının hedef listesi; konuşmada kullanmak bu basamağın
 * kanıtıdır). Kayıt yoksa (ünitenin dersi merdivene yazılmamış) dokunulmaz; vade en erken 6. basamağın aralığı kadar ileri.
 */
export function merdivene6(m: Merdiven, idler: readonly string[], simdi: Date): Merdiven {
  const yeni = { ...m };
  const vade = gunEkle(simdi, EN_AZ_ARALIK[6]).toISOString();
  for (const id of idler) {
    const k = yeni[id];
    if (!k) continue;
    yeni[id] = { ...k, basamak: 6, vade: k.vade > vade ? k.vade : vade, seri: k.seri + 1, partner: k.partner ?? simdi.toISOString() };
  }
  return yeni;
}
