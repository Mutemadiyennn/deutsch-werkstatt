/**
 * PM-192 md. 2: uzun durak art arda parçalara bölünür ("Kelimeler 1/3", "2/3", "3/3"). Saf; planlayıcının çıktısı üstünde çalışır,
 * içerik ve adım kimlikleri değişmez (yalnız durak sınırları). Eşikler `policy.akis` (durak_madde_max, durak_dk_hedef, durak_parca_min,
 * durak_madde_esnek).
 *  - Yalnız madde dizisi durakları (halka, dil, ısınma) bölünür; prova, okuma, video, ses ve gün sonu tek etkinliktir.
 *  - "Önce öğret sonra iste": öğretim adımı (tanıtım, kalıp, tablo, hatırlatma) ile onun ilk alıştırması aynı parçada; halka sonunun
 *    eşleştir + sahnesi ayrılmaz.
 *  - Parçalar dengeli (26 → 9+9+8); hiçbir parça `durak_parca_min`den kısa değil; bölme noktası bulunamazsa parça `durak_madde_esnek`e esner.
 *  - Son parça durağın ESKİ kimliğini taşır (eski anahtar, XP anahtarı, `dil:<id>` bitişi değişmeden çalışsın); öncekiler `<id>/<n>`.
 * Göç (`kayitBol`): cihazdaki bölünmemiş kayıt aynı kurala göre çevrilir; biten durağın bütün parçaları biter, yarım durak kaldığı
 * maddenin düştüğü parçadan sürer (önceki parçalar biter). Sonuçlar adım kimliğiyle saklandığından hiçbiri yeniden yazılmaz.
 */
import POLICY from "../policy.json" with { type: "json" };
import type { Adim, AdimTuru, AkisPolitikasi, Durak, DurakTuru, GunPlani } from "./akis.ts";
import type { AkisKaydi } from "./akisKayit.ts";

/** Bölmenin eşikleri; planlayıcıyı (akis.ts) yüklemeden okunur: Bugün ve Yol bu modülü kullanır (paket bütçesi) */
export type BolmePolitikasi = Pick<AkisPolitikasi, "durak_madde_max" | "durak_dk_hedef" | "durak_parca_min" | "durak_madde_esnek" | "durak_dk">;
const PA = POLICY.akis;
export const BOLME: BolmePolitikasi = { durak_madde_max: PA.durak_madde_max, durak_dk_hedef: [PA.durak_dk_hedef[0]!, PA.durak_dk_hedef[1]!], durak_parca_min: PA.durak_parca_min, durak_madde_esnek: PA.durak_madde_esnek, durak_dk: [PA.durak_dk[0]!, PA.durak_dk[1]!] };

export interface DurakBolum { /** bölünmeden önceki durak kimliği (son parçanınkiyle aynı) */ kaynak: string; no: number; toplam: number }
const BOLUNUR = new Set<DurakTuru>(["halka", "dil", "isinma"]);
const OGRETIM = new Set<AdimTuru>(["tanit", "kalip", "tablo", "hatirlat"]);
/** öğretim adımının ilk alıştırmasını en çok bu kadar ileride arar */
const BAG_ARALIK = 6;
const dk = (a: readonly Adim[]) => Math.round((a.reduce((s, x) => s + x.sn, 0) / 60) * 10) / 10;

const paylasir = (o: Adim, a: Adim) => o.kartlar.some((k) => a.kartlar.includes(k)) || (!!o.ders && o.ders.id === a.ders?.id);

/** Her adım için aynı parçada kalması gereken son adımın dizini (öğretim → ilk alıştırması; eşleştir → sahne) */
/**
 * Bağ sıkılığı (Y7-1, PM-199): "tam" öğretimi aynı kartı ya da aynı dersi paylaşan alıştırmaya bağlar; "kart" ders ortaklığını
 * saymaz (dersin bütün kalıpları dersin herhangi bir alıştırmasına zincirlenmez); "yakin" öğretimi yalnız hemen ardındaki adıma
 * bağlar (öğretim hiçbir parçanın son adımı olmaz). Bölme önce tam bağla denenir; sığmazsa gevşer.
 */
export type BagSikilik = "tam" | "kart" | "yakin";
export function baglar(a: readonly Adim[], sik: BagSikilik = "tam"): number[] {
  return a.map((x, t) => {
    if (x.tur === "eslestir" && a[t + 1]?.tur === "sahne") return t + 1;
    if (!OGRETIM.has(x.tur)) return t;
    if (sik === "yakin") return Math.min(t + 1, a.length - 1);
    let ilk = -1;
    for (let p = t + 1; p < a.length && p <= t + BAG_ARALIK; p++) {
      if (OGRETIM.has(a[p]!.tur)) continue;
      if (ilk < 0) ilk = p;
      if (sik === "tam" ? paylasir(x, a[p]!) : x.kartlar.some((k) => a[p]!.kartlar.includes(k))) return p;
    }
    if (ilk >= 0) return ilk;
    const sonraki = a.findIndex((y, p) => p > t && !OGRETIM.has(y.tur));
    return sonraki < 0 ? a.length - 1 : sonraki;
  });
}

/**
 * Bölme noktaları (her parçanın ilk adımının dizini, 0 hariç) ya da null: bu durak bölünmez.
 * Y7-1 (PM-199): `m1:07:h1` (44 adım) dersin dokuz kalıbını art arda öğreten halkaydı; tam bağda "haben-sie" kalıbı aynı dersin
 * altı adım ötedeki söyle maddesine bağlanıyor, 24–38 arası tek bloğa (15 > esnek 14) dönüşüyor, hiçbir bölüş sığmadığı için
 * durak HİÇ bölünmüyordu. Artık bağ sırayla gevşer (tam → kart → yakın) ve her sıkılıkta önce `durak_madde_max`, sonra esnek
 * sınır denenir; uzun durak bölünmeden kalmaz (öğretim adımı yine parçanın sonunda kalmaz).
 */
export function bolmeNoktalari(a: readonly Adim[], pol: BolmePolitikasi = BOLME): number[] | null {
  return bolmeSonucu(a, pol)?.kes ?? null;
}
/** bölme noktaları ve bölüşü mümkün kılan bağ sıkılığı (testler bağı bu sıkılıkla doğrular) */
export function bolmeSonucu(a: readonly Adim[], pol: BolmePolitikasi = BOLME): { kes: number[]; sik: BagSikilik } | null {
  const n = a.length, enAz = pol.durak_parca_min, enCok = pol.durak_madde_max;
  const k0 = Math.min(Math.floor(n / enAz), Math.max(Math.ceil(n / enCok), Math.ceil(dk(a) / pol.durak_dk_hedef[1])));
  if (k0 < 2) return null;
  for (const sik of ["tam", "kart", "yakin"] as const) {
    // j'de bölünebilir mi: j'den önceki hiçbir öğretim adımı alıştırmasını j'ye ya da sonrasına bırakmıyor
    const bag = baglar(a, sik), gecer: boolean[] = [];
    let enUzak = -1;
    for (let j = 0; j <= n; j++) { gecer[j] = j > 0 && j < n && enUzak < j; if (j < n) enUzak = Math.max(enUzak, bag[j]!); }
    for (const ust of [enCok, Math.max(enCok, pol.durak_madde_esnek)]) {
      for (const k of [k0, k0 + 1, k0 + 2]) {
        if (k * enAz > n || k * ust < n) continue;
        const r = dengeli(a.map((x) => x.sn), k, enAz, ust, gecer);
        if (r) return { kes: r, sik };
      }
    }
  }
  return null;
}

/** k parçaya en dengeli bölüş (süre ve madde sayısında kare sapma en az; DP): parça boyu [enAz, ust], kesim yalnız geçer noktada */
function dengeli(sn: readonly number[], k: number, enAz: number, ust: number, gecer: readonly boolean[]): number[] | null {
  const n = sn.length, on: number[] = [0];
  for (const x of sn) on.push(on[on.length - 1]! + x);
  const hedef = n / k, hedefSn = on[n]! / k, ort = on[n]! / Math.max(1, n);
  // m[p][j]: ilk j adım p parçaya bölündüğünde en az maliyet
  const m: number[][] = Array.from({ length: k + 1 }, () => Array<number>(n + 1).fill(Infinity));
  const geri: number[][] = Array.from({ length: k + 1 }, () => Array<number>(n + 1).fill(-1));
  m[0]![0] = 0;
  for (let p = 1; p <= k; p++) for (let j = 1; j <= n; j++) {
    if (p < k ? !gecer[j] : j !== n) continue;
    for (let i = Math.max(0, j - ust); i <= j - enAz; i++) {
      if (m[p - 1]![i] === Infinity || (i > 0 && !gecer[i])) continue;
      const c = m[p - 1]![i]! + (j - i - hedef) ** 2 + ((on[j]! - on[i]! - hedefSn) / ort) ** 2;
      // eşitlikte sonraki kesim (önceki parçalar uzun, son parça kısa: 26 → 9+9+8)
      if (c <= m[p]![j]! + 1e-9) { m[p]![j] = c; geri[p]![j] = i; }
    }
  }
  if (m[k]![n] === Infinity) return null;
  const kes: number[] = [];
  for (let p = k, j = n; p > 1; p--) { j = geri[p]![j]!; kes.unshift(j); }
  return kes;
}

/** Durağın parçaları (bölünmüyorsa kendisi); süre toplamı korunur (yuvarlama farkı son parçada) */
export function durakParcalari(d: Durak, pol: BolmePolitikasi = BOLME): Durak[] {
  if (!BOLUNUR.has(d.tur) || d.bolum) return [d];
  const kes = bolmeNoktalari(d.adimlar, pol);
  if (!kes) return [d];
  const sinir = [0, ...kes, d.adimlar.length], k = sinir.length - 1;
  const parcalar = Array.from({ length: k }, (_, i): Durak => {
    const no = i + 1, son = no === k, adimlar = d.adimlar.slice(sinir[i], sinir[i + 1]);
    const p: Durak = { ...d, id: son ? d.id : `${d.id}/${no}`, title_tr: `${d.title_tr} ${no}/${k}`, adimlar, tahmini_dk: dk(adimlar), bolum: { kaynak: d.id, no, toplam: k } };
    // eski anahtar (Bahçe, ders bitişi) yalnız son parçada: ilk parça bitince durak bitmiş sayılmasın
    if (!son) delete p.eski_anahtar;
    delete p.asim;
    if (p.tahmini_dk > pol.durak_dk[1]) p.asim = true;
    return p;
  });
  const fark = Math.round((d.tahmini_dk - parcalar.reduce((s, x) => s + x.tahmini_dk, 0)) * 10) / 10;
  if (fark) parcalar[k - 1]!.tahmini_dk = Math.round((parcalar[k - 1]!.tahmini_dk + fark) * 10) / 10;
  return parcalar;
}

/**
 * Bölme kuralının sürümü (plan.bolum). 1: PM-192 ilk kural. 2: Y7-1 gevşeyen bağ; 1. sürümde bölünemeyip tek parça kalan uzun
 * durak (ör. `m1:07:h1`) göçte bölünür, zaten bölünmüş parçalara dokunulmaz. Daha yeni sürümlü plan olduğu gibi kalır.
 */
export const BOLME_SURUM = 2;
/** Planın bütün uzun durakları parçalı (sürüm başına bir kez; parçalanmış durak yeniden bölünmez) */
export function planBol(plan: GunPlani, pol: BolmePolitikasi = BOLME): GunPlani {
  if ((plan.bolum ?? 0) >= BOLME_SURUM) return plan;
  return { ...plan, bolum: BOLME_SURUM, duraklar: plan.duraklar.flatMap((d) => durakParcalari(d, pol)) };
}

/**
 * Göç: bölünmemiş kayıt → parçalı kayıt. `tamamlanan`: göçle biten sayılan, eskiden yarım olan durağın önceki parçaları (çağıran
 * bunların puan payını bir kez yazar; eskiden biten durağın parçaları puan almaz, puanı zaten yazılmıştı).
 */
export function kayitBol(k: AkisKaydi, pol: BolmePolitikasi = BOLME): { kayit: AkisKaydi; tamamlanan: Durak[]; degisti: boolean } {
  if ((k.plan.bolum ?? 0) >= BOLME_SURUM) return { kayit: k, tamamlanan: [], degisti: false };
  // eski planın her durağı → yeni parçaları (eski kimlikle; 1. sürümde zaten parça olan durak kendisi kalır)
  const parca = new Map<string, Durak[]>(), bas = new Map<string, number>(), duraklar: Durak[] = [];
  for (const d of k.plan.duraklar) { const ps = durakParcalari(d, pol); bas.set(d.id, duraklar.length); parca.set(d.id, ps); duraklar.push(...ps); }
  const plan: GunPlani = { ...k.plan, bolum: BOLME_SURUM, duraklar };
  const biten = [...new Set(k.biten.flatMap((id) => (parca.get(id) ?? [{ id }]).map((x) => x.id)))];
  const geri: Record<string, string[]> = {};
  const eski = k.plan.duraklar[k.durak];
  let durak = plan.duraklar.length, adim = 0;
  const tamamlanan: Durak[] = [];
  let simdiParca: Durak | undefined;
  if (eski) {
    const ps = parca.get(eski.id) ?? [eski];
    // kaldığı madde hangi parçada: adım dizini parça başlangıçlarıyla karşılaştırılır (halkanın "bir kez daha" adımları son parçada)
    let j = 0, ofs = 0;
    for (let i = 0, o = 0; i < ps.length; o += ps[i]!.adimlar.length, i++) if (k.adim >= o) { j = i; ofs = o; }
    durak = bas.get(eski.id)! + j; adim = k.adim - ofs; simdiParca = ps[j];
    for (const p of ps.slice(0, j)) if (!biten.includes(p.id)) { biten.push(p.id); tamamlanan.push(p); }
  }
  for (const [id, kartlar] of Object.entries(k.geri)) {
    const ps = parca.get(id);
    geri[!ps ? id : id === eski?.id && simdiParca ? simdiParca.id : ps[ps.length - 1]!.id] = kartlar;
  }
  return { kayit: { ...k, plan, durak, adim, biten, geri }, tamamlanan, degisti: true };
}

/**
 * Cihazdan okunan akış kaydının güvenli göçü (PM-192 yayın öncesi, PM P2-a/c). Hiçbir girdide istisna fırlatmaz; saf ve belirlenimci
 * (Bugün/Yol özeti ve Akış aynı sonucu görür).
 *  - `yok`: kayıt yok. `yabanci`: tanınmayan sürüm ya da oynanamaz plan (yarım yazılmış); kayıt kullanılmaz, çağıran ESKİSİNİ yedekler
 *    (`gocYedekAnahtar`) ve yeni plan kurar: kanıt silinmez.
 *  - Eksik alan (`biten`, `geri`, `sonuclar`, `adim` yok) boş sayılır (`durak` yoksa biten olmayan ilk durak); göç olağan sürer.
 *  - Yanlış türde alan (`bozuk`): göç kaydı YAZMAZ (`yaz: false`, çağıran yedekler); bellekteki kayıt güvenli açılır: konum bölünmemiş
 *    konumdan düştüğü parçanın başına (konum da bozuksa biten olmayan ilk durağın ilk parçası). Sonuçlardan yalnız geçerli olanlar.
 *  - Puan kararı burada değil: `tamamlanan`ın payını çağıran tarihsiz yazar (`gocXpVer`).
 */
export type GocDurumu = "yok" | "yabanci" | "bolunmus" | "bolundu" | "bozuk";
export interface Goc { durum: GocDurumu; kayit: AkisKaydi | null; tamamlanan: Durak[]; /** göçün sonucu cihaza yazılsın mı */ yaz: boolean; /** eski kayıt yedeklensin mi */ yedek: boolean }
export const gocYedekAnahtar = (gun: number) => `goc:akis:${gun}`;

const nesne = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const dizi = (x: unknown): x is unknown[] => Array.isArray(x);
const sayi = (x: unknown) => typeof x === "number" && Number.isInteger(x) && x >= 0;
const metin = (x: unknown): x is string => typeof x === "string";
function adimGecerli(a: unknown): boolean { return nesne(a) && metin(a.id) && metin(a.tur) && dizi(a.kartlar) && typeof a.sn === "number" && Number.isFinite(a.sn); }
function durakGecerli(d: unknown): boolean { return nesne(d) && metin(d.id) && metin(d.tur) && metin(d.title_tr) && dizi(d.adimlar) && d.adimlar.every(adimGecerli); }
/** Plan oynanabilir mi: her durak ve adım okunabilir (yarım yazılmış kayıt değil) */
export function planGecerli(p: unknown): p is GunPlani { return nesne(p) && typeof p.gun === "number" && dizi(p.duraklar) && p.duraklar.length > 0 && p.duraklar.every(durakGecerli); }

export function kayitGoc(ham: unknown, pol: BolmePolitikasi = BOLME): Goc {
  const yok: Goc = { durum: "yok", kayit: null, tamamlanan: [], yaz: false, yedek: false };
  if (ham === null || ham === undefined) return yok;
  const yabanci: Goc = { ...yok, durum: "yabanci", yedek: true };
  try {
    if (!nesne(ham) || ham.surum !== 1 || !planGecerli(ham.plan)) return yabanci;
    const plan = ham.plan;
    let bozuk = false;
    // alanlar: yoksa boş; yanlış türdeyse bozuk (geçerli kısmı alınır)
    const biten = ham.biten === undefined ? [] : dizi(ham.biten) ? ham.biten.filter(metin) : [];
    if (ham.biten !== undefined && (!dizi(ham.biten) || biten.length !== ham.biten.length)) bozuk = true;
    const geri: Record<string, string[]> = {};
    if (ham.geri !== undefined) {
      if (!nesne(ham.geri)) bozuk = true;
      else for (const [id, v] of Object.entries(ham.geri)) { if (dizi(v) && v.every(metin)) geri[id] = v as string[]; else bozuk = true; }
    }
    const sonucGecerli = (r: unknown) => nesne(r) && metin(r.adim) && metin(r.kart) && typeof r.dogru === "boolean";
    const sonuclar = (ham.sonuclar === undefined ? [] : dizi(ham.sonuclar) ? ham.sonuclar.filter(sonucGecerli) : []) as AkisKaydi["sonuclar"];
    if (ham.sonuclar !== undefined && (!dizi(ham.sonuclar) || sonuclar.length !== ham.sonuclar.length)) bozuk = true;
    // konum: durak plan boyunu aşamaz (= boy: gün bitti); adım durağın adımlarını (+ "bir kez daha") aşamaz
    const n = plan.duraklar.length;
    const ilkAcik = () => { const i = plan.duraklar.findIndex((d) => !biten.includes(d.id)); return i < 0 ? n : i; };
    let durak = ham.durak === undefined ? ilkAcik() : sayi(ham.durak) && (ham.durak as number) <= n ? (ham.durak as number) : -1;
    if (durak < 0) { bozuk = true; durak = ilkAcik(); }
    const d0 = plan.duraklar[durak];
    const sinir = d0 ? d0.adimlar.length + (geri[d0.id]?.length ?? 0) : 0;
    let adim = ham.adim === undefined ? 0 : sayi(ham.adim) && (ham.adim as number) <= Math.max(sinir, 0) ? (ham.adim as number) : -1;
    if (adim < 0) { bozuk = true; adim = 0; }
    const k: AkisKaydi = { ...(ham as unknown as AkisKaydi), plan, durak, adim, biten, geri, sonuclar };
    if ((plan.bolum ?? 0) >= BOLME_SURUM) {
      // güncel bölme sürümüyle parçalı (ya da daha yeni bir sürüm): göç dokunmaz; bozuksa konum parça başına
      return { durum: bozuk ? "bozuk" : "bolunmus", kayit: bozuk ? { ...k, adim: 0 } : k, tamamlanan: [], yaz: false, yedek: bozuk };
    }
    const g = kayitBol(k, pol);
    if (!bozuk) return { durum: "bolundu", kayit: g.kayit, tamamlanan: g.tamamlanan, yaz: true, yedek: false };
    return { durum: "bozuk", kayit: { ...g.kayit, adim: 0 }, tamamlanan: g.tamamlanan, yaz: false, yedek: true };
  } catch {
    return yabanci;
  }
}

/** Parçanın puan payı: durağın puanı parçalara bölünür (toplam aynı; 10 → 4+3+3) */
export function parcaPayi(d: Pick<Durak, "bolum">, toplam: number): number {
  if (!d.bolum || d.bolum.toplam < 2) return toplam;
  const t = d.bolum.toplam, taban = Math.floor(toplam / t);
  return taban + (d.bolum.no <= toplam % t ? 1 : 0);
}
