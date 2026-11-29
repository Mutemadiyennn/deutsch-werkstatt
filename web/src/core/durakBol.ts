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
export function baglar(a: readonly Adim[]): number[] {
  return a.map((x, t) => {
    if (x.tur === "eslestir" && a[t + 1]?.tur === "sahne") return t + 1;
    if (!OGRETIM.has(x.tur)) return t;
    let ilk = -1;
    for (let p = t + 1; p < a.length && p <= t + BAG_ARALIK; p++) {
      if (OGRETIM.has(a[p]!.tur)) continue;
      if (ilk < 0) ilk = p;
      if (paylasir(x, a[p]!)) return p;
    }
    if (ilk >= 0) return ilk;
    const sonraki = a.findIndex((y, p) => p > t && !OGRETIM.has(y.tur));
    return sonraki < 0 ? a.length - 1 : sonraki;
  });
}

/** Bölme noktaları (her parçanın ilk adımının dizini, 0 hariç) ya da null: bu durak bölünmez */
export function bolmeNoktalari(a: readonly Adim[], pol: BolmePolitikasi = BOLME): number[] | null {
  const n = a.length, enAz = pol.durak_parca_min, enCok = pol.durak_madde_max;
  const k0 = Math.min(Math.floor(n / enAz), Math.max(Math.ceil(n / enCok), Math.ceil(dk(a) / pol.durak_dk_hedef[1])));
  if (k0 < 2) return null;
  // j'de bölünebilir mi: j'den önceki hiçbir öğretim adımı alıştırmasını j'ye ya da sonrasına bırakmıyor
  const bag = baglar(a), gecer: boolean[] = [];
  let enUzak = -1;
  for (let j = 0; j <= n; j++) { gecer[j] = j > 0 && j < n && enUzak < j; if (j < n) enUzak = Math.max(enUzak, bag[j]!); }
  for (const ust of [enCok, Math.max(enCok, pol.durak_madde_esnek)]) {
    for (const k of [k0, k0 + 1]) {
      if (k * enAz > n || k * ust < n) continue;
      const r = dengeli(a.map((x) => x.sn), k, enAz, ust, gecer);
      if (r) return r;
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

/** Planın bütün uzun durakları parçalı (bir kez; `bolum: 1` işaretli plan yeniden bölünmez) */
export function planBol(plan: GunPlani, pol: BolmePolitikasi = BOLME): GunPlani {
  if (plan.bolum) return plan;
  return { ...plan, bolum: 1, duraklar: plan.duraklar.flatMap((d) => durakParcalari(d, pol)) };
}

/**
 * Göç: bölünmemiş kayıt → parçalı kayıt. `tamamlanan`: göçle biten sayılan, eskiden yarım olan durağın önceki parçaları (çağıran
 * bunların puan payını bir kez yazar; eskiden biten durağın parçaları puan almaz, puanı zaten yazılmıştı).
 */
export function kayitBol(k: AkisKaydi, pol: BolmePolitikasi = BOLME): { kayit: AkisKaydi; tamamlanan: Durak[]; degisti: boolean } {
  if (k.plan.bolum) return { kayit: k, tamamlanan: [], degisti: false };
  const plan = planBol(k.plan, pol);
  const parca = new Map<string, Durak[]>();
  for (const d of plan.duraklar) { const id = d.bolum?.kaynak ?? d.id; parca.set(id, [...(parca.get(id) ?? []), d]); }
  const bas = new Map<string, number>();
  plan.duraklar.forEach((d, i) => { const id = d.bolum?.kaynak ?? d.id; if (!bas.has(id)) bas.set(id, i); });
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

/** Parçanın puan payı: durağın puanı parçalara bölünür (toplam aynı; 10 → 4+3+3) */
export function parcaPayi(d: Pick<Durak, "bolum">, toplam: number): number {
  if (!d.bolum || d.bolum.toplam < 2) return toplam;
  const t = d.bolum.toplam, taban = Math.floor(toplam / t);
  return taban + (d.bolum.no <= toplam % t ? 1 : 0);
}
