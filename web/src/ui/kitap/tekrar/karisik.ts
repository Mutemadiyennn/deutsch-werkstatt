/**
 * K-6c3: ünite sonu karışık tekrar. Tekrar dosyasının `karisik` listesi (önceki ünitelerden 12 kitap maddesi) ısınma sorusuna
 * çevrilir; soru ısınma oynatıcısıyla (aynı kumanda) sorulur. Biçim kitabın maddesinden aynen gelir, ekranda biçim üretilmez:
 *   boşluk → boşluğa yaz · seç → cümlede seç (boşluk yoksa soru cümlesi ve seçenekler) · eşle → bir çift, sağ sütundan seç
 *   · sırala → sıradaki parçayı seç · metinde işaretle → işaretlenecek kelimeyi seç · dikte → dinle ve yaz.
 * Çevrilemeyen madde (çok doğrulu seçim, paket yok) atlanır. Sonuç `karisikSonuc` ile kutlamanın üçüncü sayısı olur; zayıf ünitenin
 * merdiven maddeleri ertesi günün ısınmasında öne alınır (`ZAYIF_ANAHTAR`).
 */
import type { kitap } from "@dw/shared";
import { karisikSonuc, merdivenId, turKaristir, type Soru, type Sv, type TKarisik, type TekrarDosya } from "../../../core/merdiven.ts";
import { karistir, kelimeler, konusanAyir } from "../../../core/kitapOyna.ts";
import { yonergeMetni } from "../../../core/kitapYonerge.ts";
import { getMeta, setMeta } from "../../../data/db.ts";

type Paket = kitap.Paket;
type Adim = Paket["bolumler"][number]["adimlar"][number];

/** karışık tekrar sorusu: ısınma sorusu + hangi üniteden geldiği + kitabın yönergesi (biçim etiketsiz) */
export interface KarisikSoru { madde: TKarisik; soru: Soru; unite: number; yonerge: string }

/** zayıf çıkan ünitelerin kaydı (ısınma `oncelikli` olarak okur) */
export const ZAYIF_ANAHTAR = "tekrar:zayif";
/** ünite sonu karışık tekrarın kaydı (aynı ünitede bir kez; atlandı ya da bitti) */
export const karisikAnahtari = (sv: string, unite: number) => `tekrar:karisik:${sv}:u${String(unite).padStart(2, "0")}`;

/** "1. Maschinen" → "Maschinen" (kitabın sıra numarası seçenekte görünmesin) */
const numarasiz = (s: string) => s.replace(/^\s*\d+[.)]\s*/, "").trim();
/** kitap yönergesinin kayıta bağlı ön eki ısınmada anlamsız ("Bir daha dinle: …", "Dersi dene: …") */
export function karisikYonerge(a: Pick<Adim, "yonerge_tr">): string {
  const m = yonergeMetni(a as { yonerge_tr: string }).replace(/^(bir daha |tekrar )?dinle[^:]*:\s*/i, "").replace(/^(bir daha |tekrar )?dinle(,| ve)\s*/i, "").replace(/^dersi dene:\s*/i, "").trim();
  return m ? m.charAt(0).toLocaleUpperCase("tr") + m.slice(1) : "Doğru olanı seç.";
}
/** kitabın madde imi ve konuşma çizgisi ("a – …", "3 – …") ısınmada gereksiz */
export const imsiz = (s: string) => s.replace(/^\s*[a-z0-9]{1,2}[.)]?\s+[–-]\s+/i, "").replace(/^\s*[–-]\s+/, "").trim();
/** boşluğun çevresinde en az iki kelime bağlam var mı (bağlamsız tek boşluk sorulmaz) */
const baglamli = (once = "", sonra = "") => (`${once} ${sonra}`.match(/\p{L}{2,}/gu)?.length ?? 0) >= 2;
/** yönerge kitaptaki bir metne ya da kayda bağlı mı ("oku", "metin", "dinle"): o metin olmadan soru cevaplanamaz */
const metneBagli = (a: Pick<Adim, "yonerge_tr" | "medya">) => !!a.medya?.ses || /(dinle|oku|metn|metin)/i.test(yonergeMetni(a as { yonerge_tr: string }));
/** sıralamada gösterilen önceki parçalar: en çok ~120 harf (uzun konuşmada yalnız son satırlar) */
function sonParcalar(l: readonly string[], en = 120): string {
  const out: string[] = [];
  for (let i = l.length - 1; i >= 0; i--) { if (out.length && [...out, l[i]].join(" ").length > en) break; out.unshift(l[i]!); }
  return (out.length < l.length ? "… " : "") + out.join(" ");
}
/** boşluk işareti ("…", "___") bir kez geçiyorsa cümleyi ikiye ayırır */
function boslukAyir(s: string): { once: string; sonra: string } | null {
  const m = /…|\.\.\.|_{2,}/.exec(s);
  if (!m || /…|\.\.\.|_{2,}/.test(s.slice(m.index + m[0].length))) return null;
  return { once: s.slice(0, m.index).trim(), sonra: s.slice(m.index + m[0].length).trim() };
}
/** madde numarasıyla öğe; numara yoksa ya da bulunmazsa uygun ilk öğe */
function oge<T extends { no: string }>(l: readonly T[], no: string | null, uygun: (x: T) => boolean = () => true): T | null {
  const n = no !== null ? l.find((x) => x.no === no && uygun(x)) : undefined;
  return n ?? l.find(uygun) ?? null;
}

/** Bir karışık maddeyi (önceki ünitenin kitap adımı) ısınma sorusuna çevirir; çevrilemezse null */
export function karisikSorusu(k: TKarisik, a: Adim | undefined): KarisikSoru | null {
  if (!a) return null;
  const g = a.govde, id = `karisik:${k.adim}#${k.no ?? "-"}`, tohum = id;
  const yonerge = karisikYonerge(a);
  const sec = (once: string, sonra: string, dogruMetin: string, digerleri: readonly string[], y = yonerge): KarisikSoru | null => {
    const diger = [...new Set(digerleri.filter((x) => x && x !== dogruMetin))];
    if (!diger.length) return null;
    const secenekler = karistir([dogruMetin, ...karistir(diger, `${tohum}:d`).slice(0, 3)], `${tohum}:s`);
    return { madde: k, unite: k.unite, yonerge: y, soru: { gorev: "baska_sec", id, once, sonra, secenekler, dogru: secenekler.indexOf(dogruMetin), tr: "" } };
  };
  switch (g.tur) {
    case "bosluk": {
      // uzun cevap (dört kelime ve üstü) metin olmadan tahmin edilemez; dönüştürme ("… →") ayrık
      const o = oge(g.ogeler, k.no, (x) => x.kabul.length > 0 && baglamli(x.once, x.sonra) && ((x.kabul[0]!.match(/\S+/g)?.length ?? 0) <= 3 || /\u2192/.test(x.once ?? "")));
      if (!o) return null;
      return { madde: k, unite: k.unite, yonerge: "Boşluğa gelen kelimeyi yaz.", soru: { gorev: "bosluk_yaz", id, once: imsiz(konusanAyir(o.once).metin), sonra: o.sonra ?? "", cevap: o.kabul[0]!, tr: "", cumle: null } };
    }
    case "sec": {
      if (metneBagli(a)) return null;
      const o = oge(g.ogeler, k.no, (x) => x.dogru.length === 1 && !!x.soru_de);
      if (!o) return null;
      const d = o.secenekler[o.dogru[0]!]!;
      const b = boslukAyir(o.soru_de!);
      if (b) return sec(imsiz(b.once), b.sonra, d, o.secenekler);
      return sec(imsiz(o.soru_de!), "", d, o.secenekler);
    }
    case "esle": {
      if (metneBagli(a)) return null;
      const cift = g.ciftler[Math.floor(karistir(g.ciftler.map((_, i) => i), tohum)[0] ?? 0)];
      if (!cift) return null;
      const sol = numarasiz(g.sol[cift[0]] ?? ""), sag = numarasiz(g.sag[cift[1]] ?? "");
      if (!sol || !sag) return null;
      return sec(sol, "", sag, g.sag.map(numarasiz), "Hangisi buna uyuyor? Kitapta eşleştirdiğin çifti seç.");
    }
    case "sirala": {
      if (g.dogru.length < 3) return null;
      const i = 1 + Math.floor(karistir(g.dogru.slice(1).map((_, j) => j), tohum)[0] ?? 0);
      const once = sonParcalar(g.dogru.slice(0, i).map((x) => g.parcalar[x]!)), dogru = g.parcalar[g.dogru[i]!]!;
      return sec(once, "", dogru, g.dogru.slice(i + 1).map((x) => g.parcalar[x]!).concat(g.dogru.slice(0, i).map((x) => g.parcalar[x]!)), "Sıradaki parçayı seç.");
    }
    case "metinde_isaretle": {
      // yalnız tek kelimelik hedefler (sözcük grubu ya da metindeki yer işaretlenen maddeler metin olmadan sorulamaz)
      if (g.hedefler.some((x) => /\s/.test(x.trim()))) return null;
      const hedef = kelimeler(g.hedefler.join(" ")).filter((w) => w.length > 2);
      const h = karistir(hedef, tohum)[0];
      const norm = (s: string) => s.toLocaleLowerCase("de");
      const hs = new Set(hedef.map(norm));
      const diger = karistir(kelimeler(g.metin_de).filter((w) => w.length > 3 && !hs.has(norm(w)) && !w.includes("…")), `${tohum}:m`);
      if (!h) return null;
      return sec("", "", h, diger, yonerge.replace(/^aynı metinde\s*/i, "").replace(/^metinde\s*/i, "").replace(/işaretle\.?$/i, "seç.").replace(/^./, (c) => c.toLocaleUpperCase("tr")));
    }
    case "dikte": {
      const c = g.cumleler[k.no !== null ? Math.max(0, Number(k.no) - 1) : 0] ?? g.cumleler[0];
      if (!c) return null;
      return { madde: k, unite: k.unite, yonerge: "Dinle ve duyduğunu yaz.", soru: { gorev: "dinle_yaz", id, cumle: { adim: k.adim, de: c, tr: "" } } };
    }
    default: return null;
  }
}

/** Paketleri bir kez okuyarak bütün karışık maddeleri çevirir (en çok 12; aynı türden art arda en çok iki) */
export async function karisikSorulari(maddeler: readonly TKarisik[], paketAl: (unite: number) => Promise<Paket | null>, en = 12): Promise<KarisikSoru[]> {
  const paketler = new Map<number, Map<string, Adim> | null>();
  const out: KarisikSoru[] = [];
  for (const m of maddeler) {
    if (out.length >= en) break;
    if (!paketler.has(m.unite)) {
      const p = await paketAl(m.unite).catch(() => null);
      paketler.set(m.unite, p ? new Map(p.bolumler.flatMap((b) => b.adimlar.map((a) => [a.id, a] as const))) : null);
    }
    const s = karisikSorusu(m, paketler.get(m.unite)?.get(m.adim));
    if (s) out.push(s);
  }
  // aynı görev türü art arda gelmesin (ısınmanın kuralı)
  return turKaristir(out.map((x) => ({ ...x, gorev: x.soru.gorev }))).map(({ gorev: _g, ...x }) => x);
}

/** zayıf ünitelerin merdiven önekleri (`a2:u02:`); ısınma bunlarla başlayan maddeleri öne alır */
export async function zayifOnekleri(): Promise<string[]> {
  const v = (await getMeta<unknown>(ZAYIF_ANAHTAR).catch(() => undefined)) as { onekler?: unknown } | undefined;
  return Array.isArray(v?.onekler) ? v.onekler.filter((x): x is string => typeof x === "string") : [];
}

export interface KarisikKayit { dogru: number; toplam: number; zayif: number[]; atlandi?: boolean }
export type KarisikOzet = { dogru: number; toplam: number } | null;

/** Kapının kararı (saf): ekran görünür mü. İlk ünitede, dosyada `karisik` yoksa ya da kayıt varsa görünmez. */
export function karisikGorunur(unite: number, dosya: Pick<TekrarDosya, "karisik"> | null, kayit: KarisikKayit | undefined): boolean {
  return unite > 1 && !!dosya && dosya.karisik.some((k) => k.unite < unite) && !kayit;
}

/** Atlandı kaydı: ekran bu ünitede yeniden açılmaz, kutlamada üçüncü sayı "cümle kurdun" kalır; ceza yok */
export async function karisikAtla(sv: Sv, unite: number): Promise<void> {
  await setMeta(karisikAnahtari(sv, unite), { dogru: 0, toplam: 0, zayif: [], atlandi: true } satisfies KarisikKayit);
}
/** kayıttan kutlamanın üçüncü sayısı (atlandıysa ya da kayıt yoksa null) */
export const karisikOzeti = (k: KarisikKayit | undefined): KarisikOzet => (k && !k.atlandi && k.toplam ? { dogru: k.dogru, toplam: k.toplam } : null);

/** Sonuç kaydı: ünitenin kaydı ve zayıf ünitelerin merdiven önekleri (ısınma bunlarla başlayan maddeleri öne alır) */
export async function karisikKaydet(sv: Sv, unite: number, cevaplar: readonly { unite: number; dogru: boolean }[]): Promise<KarisikKayit> {
  const r = karisikSonuc(cevaplar);
  const kayit: KarisikKayit = { dogru: r.dogru, toplam: r.toplam, zayif: r.zayif };
  await setMeta(karisikAnahtari(sv, unite), kayit);
  const eski = await zayifOnekleri();
  const yeni = [...new Set([...eski.filter((x) => !r.zayif.some((u) => x === merdivenId(sv, u, ""))), ...r.zayif.map((u) => merdivenId(sv, u, ""))])];
  // kayıt nesne olarak tutulur: ilerleme yedeği `tekrar:` kayıtlarını yalnız nesneyse geri yükler
  await setMeta(ZAYIF_ANAHTAR, { onekler: yeni });
  return kayit;
}

