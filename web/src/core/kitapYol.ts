/**
 * K-5 kitap yolu saf mantığı: ünite haritasının kartları ve durumları, ünite ekranının gün satırları, Bugün'ün dersi,
 * ilerleme yedeğinin kurulması ve denetimi. Ekran, depo ve saat bilmez (zaman çağırandan gelir).
 */
import { KITAP_HATLARI, type DizinUnite, type KitapDizin, type KitapSeviye } from "@dw/shared";
import type { Paket } from "./kitapTur.ts";
import { yerelGun } from "./gun.ts";
import { gunAdimlari, gunYuzde, kaldigiAdim, testSonucu, type KitapIlerleme } from "./kitap.ts";

/** Kartın durumu: rafta paketi yok · indirilmemiş · iniyor · cihazda hazır · sürüyor · bitti */
export type KartDurum = "yakinda" | "indir" | "iniyor" | "hazir" | "suruyor" | "bitti";
/** Cihazdaki dosya durumu (`services/kitap.ts` `UniteDurumu` + indirme sürüyor) */
export type IndirmeDurumu = "yok" | "indirilmemis" | "kismi" | "hazir" | "iniyor";
export const KART_DURUM_TR: Record<KartDurum, string> = {
  yakinda: "Yakında", indir: "İndir", iniyor: "İniyor", hazir: "Hazır", suruyor: "Sürüyor", bitti: "Bitti"
};
export const uniteAnahtari = (seviye: string, unite: number) => `${seviye}:${unite}`;

export interface UniteKarti { satir: DizinUnite; durum: KartDurum; yuzde: number; oran?: number }

/**
 * Kartın durumu. Önce ilerleme (bitti, sürüyor), sonra dosyalar (iniyor, hazır, indir); paket yoksa her zaman "yakında".
 * Yarım inmiş ünite ("kısmi") "indir" sayılır: düğme kaldığı dosyadan sürer.
 */
export function kartDurumu(paket: boolean, indirme: IndirmeDurumu | undefined, yuzde: number): KartDurum {
  if (!paket) return "yakinda";
  if (yuzde >= 100) return "bitti";
  if (indirme === "iniyor") return "iniyor";
  if (yuzde > 0) return "suruyor";
  return indirme === "hazir" ? "hazir" : "indir";
}

/** Hattın satırları kitap sırasıyla (A1 14, A2 20): dizinde olmayan ünite başlıksız "yakında" satırı olur */
export function hatSatirlari(dizin: KitapDizin | null, seviye: KitapSeviye): DizinUnite[] {
  const m = new Map((dizin?.uniteler ?? []).filter((u) => u.seviye === seviye).map((u) => [u.unite, u]));
  return Array.from({ length: KITAP_HATLARI[seviye] }, (_, i) => m.get(i + 1) ?? { seviye, unite: i + 1, baslik_de: "", paket: false });
}
export function hatKartlari(dizin: KitapDizin | null, seviye: KitapSeviye, yuzdeler: ReadonlyMap<string, number>,
  indirmeler: ReadonlyMap<string, IndirmeDurumu>, oranlar: ReadonlyMap<string, number> = new Map()): UniteKarti[] {
  return hatSatirlari(dizin, seviye).map((satir) => {
    const k = uniteAnahtari(satir.seviye, satir.unite);
    const yuzde = satir.paket ? yuzdeler.get(k) ?? 0 : 0;
    const durum = kartDurumu(satir.paket, indirmeler.get(k), yuzde);
    return { satir, durum, yuzde, ...(durum === "iniyor" && oranlar.has(k) ? { oran: oranlar.get(k)! } : {}) };
  });
}

/** Paketsiz yüzde: ilerlemede tamam olan adım sayısı / dizindeki adım sayısı (paket indirilmeden harita için) */
export function ilerlemeYuzde(il: KitapIlerleme | undefined, adim: number | undefined): number {
  if (!il || !adim) return 0;
  const n = Object.values(il.adimlar).filter((x) => x?.tamam).length;
  return Math.min(100, Math.round((100 * n) / adim));
}

const ROL_TR: Record<string, string> = {
  HIKAYE: "Foto-hikâye", ANTRENMAN: "Sesli antrenman", OZET: "Özet", ARA: "Ara sayfa", ODAK: "Odak", TEST: "Test",
  test: "Test", "pekiştirme": "Pekiştirme", "dil bilgisi": "Dil bilgisi", ses: "Ses", "yazım": "Yazım"
};
/** Günün rolü öğrenciye: "HIKAYE + A" → "Foto-hikâye + A bölümü", "dil bilgisi + ses + yazım" → "Dil bilgisi + ses + yazım" */
export function rolAdi(rol: string): string {
  const p = rol.split("+").map((x) => x.trim()).filter(Boolean).map((x) => /^[A-E]$/.test(x) ? `${x} bölümü` : ROL_TR[x] ?? x);
  const s = p.join(" + ");
  return s ? s[0]!.toLocaleUpperCase("tr") + s.slice(1).replace(/ \+ (\p{Lu})(?=\p{Ll})/gu, (_m, h: string) => ` + ${h.toLocaleLowerCase("tr")}`) : rol;
}
export const testGunuMu = (rol: string) => /(^|\+)\s*test\b/i.test(rol);

export interface GunSatiri { gun: number; sira: number; rol: string; rolTr: string; dakika: number; adim: number; yuzde: number; bitti: boolean;
  /** test günü bitti ve kitabın eşiği geçilemedi */ testGecilemedi?: { puan: number; toplam: number; esik: number } }
/** Ünite ekranının 7 gün satırı (gün sırasıyla) */
export function gunSatirlari(p: Paket, il: KitapIlerleme): GunSatiri[] {
  const test = testSonucu(p, il);
  const esik = p.bolumler.find((b) => b.harf === "TEST" && b.test)?.test?.gecme_esigi ?? 0;
  return [...p.gunler].sort((a, b) => a.gun - b.gun).map((g, i) => {
    const a = gunAdimlari(p, g.gun);
    const yuzde = gunYuzde(p, il, g.gun);
    const bitti = a.length > 0 && yuzde === 100;
    const s: GunSatiri = { gun: g.gun, sira: i + 1, rol: g.rol, rolTr: rolAdi(g.rol), dakika: Math.round(a.reduce((t, x) => t + x.sure_sn, 0) / 60), adim: a.length, yuzde, bitti };
    if (bitti && test && !test.gecti && testGunuMu(g.rol)) s.testGecilemedi = { puan: test.puan, toplam: test.toplam, esik };
    return s;
  });
}

/** Ünite ekranının tek ana eylemi: kaldığı adımın günü ("Sürdür"), hiç başlanmadıysa ilk gün ("Başla"), hepsi bittiyse ilk gün ("Yeniden") */
export function anaEylem(p: Paket, il: KitapIlerleme): { metin: "Başla" | "Sürdür" | "Yeniden aç"; gun: number } {
  const k = kaldigiAdim(p, il);
  const ilk = [...p.gunler].sort((a, b) => a.gun - b.gun)[0]?.gun ?? 1;
  if (!k) return { metin: "Yeniden aç", gun: ilk };
  const basladi = Object.values(il.adimlar).some((x) => x?.tamam);
  return { metin: basladi ? "Sürdür" : "Başla", gun: k.gun };
}
export type UniteEvre = "baslamadi" | "suruyor" | "bitti";
export function uniteEvresi(yuzde: number): UniteEvre { return yuzde >= 100 ? "bitti" : yuzde > 0 ? "suruyor" : "baslamadi"; }

/**
 * Bugün'ün dersi: hattın kitap sırasıyla paketi olan ve bitmemiş ilk ünitesi (hiçbiri yoksa null). Sürmekte olan ünite
 * varsa o önce gelir (öğrenci bir üniteyi yarıda bırakıp sonrakine geçmez).
 */
export function bugunUnitesi(dizin: KitapDizin | null, seviye: KitapSeviye, yuzdeler: ReadonlyMap<string, number>): DizinUnite | null {
  const p = hatSatirlari(dizin, seviye).filter((u) => u.paket);
  const y = (u: DizinUnite) => yuzdeler.get(uniteAnahtari(u.seviye, u.unite)) ?? 0;
  return p.find((u) => y(u) > 0 && y(u) < 100) ?? p.find((u) => y(u) < 100) ?? null;
}

/* ---------- K-12: ünite sonu ve kitap yüzdesi ---------- */
/** Cümle kurulan adım türleri (ünite sonunun "kurulan cümle" sayısı) */
const CUMLE_TUR = new Set(["yaz", "konus", "partner", "dikte", "tekrarla", "sirala"]);
export interface UniteSonuOzeti {
  /** puanlı adımlarda ilk denemede tam doğru yüzdesi (0–100) */ ilkDogru: number;
  kelime: number; cumle: number; hedefler: string[];
  /** test bölümü varsa kitabın puanı ve eşiği */ test: { puan: number; toplam: number; esik: number; gecti: boolean } | null;
}
/** Ünite sonunun üç sayısı, hedefleri ve test hâli (ekran, depo ve saat bilmez) */
export function uniteSonuOzeti(p: Paket, il: KitapIlerleme): UniteSonuOzeti {
  const adimlar = p.bolumler.flatMap((b) => b.adimlar);
  const puanli = adimlar.map((a) => il.adimlar[a.id]).filter((k): k is NonNullable<typeof k> => !!k && k.oran !== undefined);
  const ilk = puanli.filter((k) => k.deneme <= 1 && (k.oran ?? 0) >= 0.999).length;
  const cumle = adimlar.filter((a) => CUMLE_TUR.has(a.govde.tur) && il.adimlar[a.id]?.tamam).length;
  const t = testSonucu(p, il);
  const esik = p.bolumler.find((b) => b.harf === "TEST" && b.test)?.test?.gecme_esigi ?? 0;
  return { ilkDogru: puanli.length ? Math.round((100 * ilk) / puanli.length) : 0, kelime: p.kelimeler.length, cumle, hedefler: [...p.hedefler_tr],
    test: t ? { ...t, esik } : null };
}
/** Kitabın yüzde kaçı bitti: hattın bütün üniteleri (A1 14, A2 20) eşit ağırlıkla */
export function kitapYuzdesi(seviye: KitapSeviye, yuzdeler: ReadonlyMap<string, number>): number {
  const n = KITAP_HATLARI[seviye];
  let t = 0;
  for (let u = 1; u <= n; u++) t += Math.min(100, Math.max(0, yuzdeler.get(uniteAnahtari(seviye, u)) ?? 0));
  return Math.round(t / n);
}

/* ---------- K-12 md. 4–5: uzun gün, bugünün dakikası, yolda dinle ---------- */
/** 45 dakikayı aşan gün iki oturuma bölünebilir (ünite ekranında tek satır) */
export const UZUN_GUN_DK = 45;
export const uzunGunMu = (dakika: number) => dakika > UZUN_GUN_DK;
/** Bugün kitapta geçen dakika: son kaydı `gunBasi`ndan (yerel gece yarısı, ms) sonra olan adımların süresi */
export function bugunDakika(iller: readonly (KitapIlerleme | null | undefined)[], gunBasi: number): number {
  let sn = 0;
  for (const il of iller) for (const k of Object.values(il?.adimlar ?? {})) if (k && k.son >= gunBasi) sn += Math.max(0, k.sure_sn || 0);
  return Math.round(sn / 60);
}
/** K-124: "Yolda dinle" listesinin bir kaydı (ses yolu, günü, kitap sayfası) */
export interface DinleKaydi { src: string; gun: number; sayfa?: number }
/** "Yolda dinle": biten günlerin kayıtları, gün ve adım sırasıyla, tekrarsız (biten gün yoksa boş: kart görünmez) */
export function bitenGunKayitlari(p: Paket, il: KitapIlerleme): DinleKaydi[] {
  const out: DinleKaydi[] = [];
  for (const g of [...p.gunler].sort((a, b) => a.gun - b.gun)) {
    const a = gunAdimlari(p, g.gun);
    if (!a.length || gunYuzde(p, il, g.gun) < 100) continue;
    for (const x of a) {
      const y = x.medya?.ses?.replace(/^\/+/, "");
      if (y && !out.some((k) => k.src === y)) out.push({ src: y, gun: g.gun, ...(x.sayfa ? { sayfa: x.sayfa } : {}) });
    }
  }
  return out;
}
/** "Yolda dinle": biten günlerin ses dosyaları (yalnız yollar) */
export function bitenGunSesleri(p: Paket, il: KitapIlerleme): string[] {
  return bitenGunKayitlari(p, il).map((k) => k.src);
}

/* ---------- K-124: "Yolda dinle" kaldığı yerden sürer ---------- */
/** cihazda saklanan konum: son çalınan kayıt ve saniyesi; dinlenen kayıtlar; öğrenilen süreler (sn) */
export const DINLE_KONUM = "yolda-dinle:konum";
export interface DinleKonum { src?: string; sn: number; dinlenen: string[]; sure: Record<string, number> }
type Depo = Pick<Storage, "getItem" | "setItem">;
const yerelDepo = (): Depo | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export function dinleKonumOku(depo: Depo | null = yerelDepo()): DinleKonum {
  const bos: DinleKonum = { sn: 0, dinlenen: [], sure: {} };
  try {
    const x = JSON.parse(depo?.getItem(DINLE_KONUM) ?? "null") as Partial<DinleKonum> | null;
    if (!x || typeof x !== "object") return bos;
    return {
      ...(typeof x.src === "string" ? { src: x.src } : {}),
      sn: typeof x.sn === "number" && x.sn > 0 ? x.sn : 0,
      dinlenen: Array.isArray(x.dinlenen) ? x.dinlenen.filter((d): d is string => typeof d === "string") : [],
      sure: x.sure && typeof x.sure === "object" ? x.sure : {}
    };
  } catch { return bos; }
}
export function dinleKonumYaz(k: DinleKonum, depo: Depo | null = yerelDepo()): void {
  try { depo?.setItem(DINLE_KONUM, JSON.stringify(k)); } catch { /* depo dolu ya da kapalı: konum saklanmaz */ }
}
/** saklanan konumun listedeki yeri; kayıt listede yoksa baştan */
export function dinleBaslangic(sesler: readonly string[], k: DinleKonum): { i: number; sn: number } {
  const i = k.src ? sesler.indexOf(k.src) : -1;
  return i < 0 ? { i: 0, sn: 0 } : { i, sn: k.sn };
}
/** sıradaki kayıt; liste bitince baştan (0) */
export const dinleSonraki = (n: number, uzunluk: number): number => (n + 1 >= uzunluk ? 0 : n + 1);
/** süre yazısı: 75 → "1:15" */
export const dinleSure = (sn: number): string => `${Math.floor(sn / 60)}:${String(Math.floor(sn % 60)).padStart(2, "0")}`;

/** Bugün ekranının hafta şeridi: son yedi gün (eskiden yeniye), çalışılan ya da dondurulan gün dolu; son öğe bugün */
export interface HaftaGunu { tarih: string; harf: string; dolu: boolean; bugun: boolean }
const GUN_HARF = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
export function haftaSeridi(gunler: Readonly<Record<string, number>>, dondurulan: readonly string[] = [], simdi: Date): HaftaGunu[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(simdi); d.setDate(d.getDate() - (6 - i));
    const t = yerelGun(d);
    return { tarih: t, harf: GUN_HARF[d.getDay()]!, dolu: (gunler[t] ?? 0) > 0 || dondurulan.includes(t), bugun: i === 6 };
  });
}

/** Yüzdenin iyelik eki, sayının okunuşuna göre: %10'u, %36'sı, %3'ü, %100'ü, %40'ı ("Kitabın %10'u sende") */
const BIRLER = ["ı", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"];
const ONLAR = ["", "u", "si", "u", "ı", "si", "ı", "i", "i", "ı"];
export function yuzdeEki(n: number): string {
  const y = Math.max(0, Math.round(n));
  const ek = y === 0 ? "ı" : y % 100 === 0 ? "ü" : y % 10 !== 0 ? BIRLER[y % 10]! : ONLAR[(y % 100) / 10]!;
  return `%${y}'${ek}`;
}

/**
 * Kapak kırpımı (K-12 md. 3–4): sayfa görüntüsünün kırpım kutusunu ([x, y, en, boy], sayfanın oranı) kutuya "örterek" yerleştirir.
 * Kutu kırpımdan genişse en doldurulur ve kırpım dikeyde ortalanır; darsa boy doldurulur, yatayda ortalanır. Kırpımın dışı
 * ancak kutunun oranı gerektirdiği kadar görünür (kırpım kesilmez, sayfanın alakasız yeri en az). `oran` sayfanın boy/en oranı.
 */
export function kapakKirp(kutu: readonly [number, number, number, number], kutuEn: number, kutuBoy: number, oran: number): { boyut: number; x: number; y: number } {
  const [x, y, w, h] = kutu;
  const kw = Math.max(0.01, w), kh = Math.max(0.01, h) * oran;      // kırpım, sayfa eni biriminde
  const enDolu = kutuEn / kutuBoy >= kw / kh;
  const boyut = enDolu ? kutuEn / kw : kutuBoy / kh;                // görüntünün piksel eni
  const gorEn = kutuEn / boyut, gorBoy = kutuBoy / boyut;          // görünen alan, sayfa eni biriminde
  const sol = Math.min(Math.max(0, x + (kw - gorEn) / 2), Math.max(0, 1 - gorEn));
  const ust = Math.min(Math.max(0, y * oran + (kh - gorBoy) / 2), Math.max(0, oran - gorBoy));
  return { boyut: Math.round(boyut * 10) / 10, x: -Math.round(sol * boyut * 10) / 10, y: -Math.round(ust * boyut * 10) / 10 };
}

/* ---------- İlerleme yedeği (md. 7) ---------- */
/** Yedeğe giren `meta` anahtarları: kitap ilerlemesi ve kaldığı yer, var olan ilerleme (gün, ders, akış, puan). Kişisel bilgi,
 *  raf ayarı (parola), raf dosyaları ve önbellek girmez. K-13 md. 5: öğrencinin "bu adımda hata var" kayıtları (`kitap-hata:`) da girer.
 *  K-6c2 md. 6: kelime merdiveni, Hatalarım kuyruğu ve kalıcı kelime geçmişi (`tekrar:`) da girer. */
export const YEDEK_ONEKLER = ["kitap:A1:", "kitap:A2:", "kitap-oyna:", "kitap-hata:", "tekrar:", "koy:", "m1:", "ders:", "akis:", "xp", "gunsonu:"] as const;
const YASAK = /^(raf|kitap:dizin|kitap:yedek|hakkimda|lastError|errors)/;
export const yedekAnahtariMi = (k: string) => !YASAK.test(k) && YEDEK_ONEKLER.some((o) => k === o || k.startsWith(o));
export const YEDEK_TUR = "dw-ilerleme";
export interface Yedek { tur: typeof YEDEK_TUR; surum: 1; tarih: string; anahtarlar: Record<string, unknown> }
export function yedekKur(girdiler: readonly { key: string; value: unknown }[], tarih: string): Yedek {
  const anahtarlar: Record<string, unknown> = {};
  for (const g of [...girdiler].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))) if (yedekAnahtariMi(g.key)) anahtarlar[g.key] = g.value;
  return { tur: YEDEK_TUR, surum: 1, tarih, anahtarlar };
}
/** Dosya metninden yedek; bozuksa neden. Yabancı anahtar taşıyan yedek bütünüyle reddedilir (veri değişmez). */
export function yedekOku(metin: string): { yedek: Yedek } | { hata: string } {
  let ham: unknown;
  try { ham = JSON.parse(metin); } catch { return { hata: "Dosya okunamadı: yedek dosyası değil." }; }
  if (!ham || typeof ham !== "object" || Array.isArray(ham)) return { hata: "Dosya okunamadı: yedek dosyası değil." };
  const y = ham as Partial<Yedek>;
  if (y.tur !== YEDEK_TUR || y.surum !== 1) return { hata: "Bu dosya bu uygulamanın ilerleme yedeği değil." };
  if (typeof y.tarih !== "string" || Number.isNaN(Date.parse(y.tarih))) return { hata: "Yedeğin tarihi bozuk." };
  if (!y.anahtarlar || typeof y.anahtarlar !== "object" || Array.isArray(y.anahtarlar)) return { hata: "Yedeğin içeriği bozuk." };
  const yabanci = Object.keys(y.anahtarlar).filter((k) => !yedekAnahtariMi(k));
  if (yabanci.length) return { hata: "Yedekte tanınmayan kayıt var; geri yüklenmedi." };
  for (const [k, v] of Object.entries(y.anahtarlar)) {
    if (/^kitap:A[12]:u\d{2}$/.test(k)) {
      const il = v as Partial<KitapIlerleme> | null;
      if (!il || il.surum !== 1 || !il.adimlar || typeof il.adimlar !== "object") return { hata: "Yedekteki kitap ilerlemesi bozuk; geri yüklenmedi." };
    }
    if (k.startsWith("tekrar:") && (!v || typeof v !== "object" || Array.isArray(v))) return { hata: "Yedekteki tekrar kaydı bozuk; geri yüklenmedi." };
  }
  return { yedek: y as Yedek };
}
/** Son yedek 7 günden eski mi (hiç yedek yoksa ve ilerleme varsa da evet) */
export function yedekEski(son: string | undefined, simdi: number, ilerlemeVar: boolean): boolean {
  if (!son) return ilerlemeVar;
  const t = Date.parse(son);
  return Number.isNaN(t) || simdi - t > 7 * 86_400_000;
}
