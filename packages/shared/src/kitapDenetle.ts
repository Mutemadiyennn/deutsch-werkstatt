/**
 * Kitap paketi denetleyicisi (K-3). Saf: dosya sistemi, ağ ve saat bilmez; raf dosyaları, beklenen maddeler, yasak sözcükler
 * ve cümle listesi seçenekle gelir (komut satırı: content/tools/kitap-denetle.ts). Sözleşme: `kitap.ts`.
 * Kurallar (paket biçimi belgesi "Denetleyicinin kuralları"):
 *  1 şema, tekil ve desene uygun kimlik, günlerin bütün adımları tam bir kez kapsaması
 *  2 beklenen maddelerin her biri pakette bir adım
 *  3 kapalı türlerde cevap boş değil ve geçerli
 *  4 medya yolları rafta; ünitenin bütün ses ve videoları kullanılıyor; dikte ve tekrarla sesli
 *  5 kutu 0..1 ve alanı > 0; kitap adımının sayfası bölümün sayfa listesinde
 *  6 uyarlama yalnız konuş, partner, yaz adımında ve yönergesi dolu
 *  7 kulvar payı (süre toplamından): girdi %25–35, üretim ≥ %25, dil ≤ %35, akıcılık ≥ %10
 *  8 ünitenin her cümlesi bir adımın metninde geçer ve Türkçesi vardır
 *  9 dosya adlarında ve paket metninde yasak sözcük yok
 * Bir seçenek verilmezse ona bağlı denetim atlanır (2: beklenen; 4 raf varlığı: dosyalar; 8: cumleler; 9: yasak).
 */
import { KAPALI_TURLER, Paket, type Adim, type Govde } from "./kitap.ts";

export interface KitapBulgu { kural: number; adim?: string; ileti: string }
/** Beklenen madde dosyası (`a2/sicil/beklenen-uNN.json`) ya da yalnız kimlik listesi */
export interface KitapBeklenen { maddeler: { id: string }[]; sesler?: string[]; videolar?: string[]; kelimeler?: string[] }
/** Ünitenin bir cümlesi; `tr` verilmezse Türkçesi cümlenin geçtiği adımda aranır (metin_tr, durum_tr, uyarlama notu) */
export type KitapCumle = string | { de: string; tr?: string };
export interface KitapDenetleSecenek {
  beklenen?: KitapBeklenen | string[];
  /** rafta var olan dosyaların yolları (rafın köküne göre) */
  dosyalar?: Iterable<string>;
  yasak?: string[];
  cumleler?: KitapCumle[];
}
export type KulvarAd = "girdi" | "uretim" | "dil" | "akicilik";
export const KULVAR_SINIR: Record<KulvarAd, { en_az?: number; en_cok?: number }> = {
  girdi: { en_az: 0.25, en_cok: 0.35 }, uretim: { en_az: 0.25 }, dil: { en_cok: 0.35 }, akicilik: { en_az: 0.1 }
};

/** Kulvar başına saniye (verilen adımlardan) */
export function kulvarSureleri(adimlar: readonly Pick<Adim, "kulvar" | "sure_sn">[]): Record<KulvarAd, number> {
  const s: Record<KulvarAd, number> = { girdi: 0, uretim: 0, dil: 0, akicilik: 0 };
  for (const a of adimlar) s[a.kulvar] += a.sure_sn;
  return s;
}
/** Kulvar payları 0..1 (toplam 0 ise hepsi 0) */
export function kulvarPayi(adimlar: readonly Pick<Adim, "kulvar" | "sure_sn">[]): Record<KulvarAd, number> {
  const s = kulvarSureleri(adimlar), t = s.girdi + s.uretim + s.dil + s.akicilik;
  return { girdi: t ? s.girdi / t : 0, uretim: t ? s.uretim / t : 0, dil: t ? s.dil / t : 0, akicilik: t ? s.akicilik / t : 0 };
}
export const paketAdimlari = (p: Paket): Adim[] => p.bolumler.flatMap((b) => b.adimlar);

/** Karşılaştırma biçimi: küçük harf, noktalama ve fazla boşluk yok (ß, ä, ö, ü korunur) */
export function cumleNormal(s: string): string {
  return ` ${s.normalize("NFC").toLocaleLowerCase("de").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
}
/** Adımın Almanca metinleri (cümle kapsaması için); boşluklu cümle ilk kabulle, sıralama doğru sırayla birleşir */
export function adimMetinleri(a: Adim): string[] {
  const m: string[] = [];
  const ekle = (...x: (string | undefined)[]) => { for (const s of x) if (s) m.push(s); };
  ekle(a.yonerge_de, a.medya?.dokum_de);
  const g: Govde = a.govde;
  switch (g.tur) {
    case "bosluk": {
      const parca = g.ogeler.map((o) => [o.once, o.kabul[0], o.sonra].filter(Boolean).join(" "));
      for (const o of g.ogeler) ekle(o.once, o.sonra, ...o.kabul);
      ekle(...parca, parca.join(" ")); // öğe öğe ve bütün öğeler sırayla tek akan metin (çok boşluklu cümle, K-3b)
      ekle(...(g.havuz ?? []));
      break;
    }
    case "sec": for (const o of g.ogeler) ekle(o.soru_de, ...o.secenekler); break;
    case "esle": ekle(...g.sol, ...g.sag); break;
    case "sirala": ekle(...g.parcalar, g.dogru.map((i) => g.parcalar[i] ?? "").join(" ")); break;
    case "metinde_isaretle": ekle(g.metin_de, ...g.hedefler); break;
    case "dikte": ekle(...g.cumleler); break;
    case "tekrarla": ekle(...g.satirlar); break;
    case "yaz": ekle(g.model_de, ...(g.zorunlu ?? []), ...(g.kalip_de ?? []), ...(g.sorular_de ?? [])); break;
    case "konus": ekle(g.model_de, ...(g.sorular_de ?? [])); break;
    case "partner": ekle(g.acilis_de, ...g.hedef_kalip_de); break;
    case "bilgi": break;
  }
  return m;
}
const turkceVar = (a: Adim) => {
  const g = a.govde;
  return !!((g.tur === "bilgi" && g.metin_tr?.trim()) || (g.tur === "partner" && g.durum_tr.trim()) || a.uyarlama?.not_tr.trim());
};
const adSon = (y: string) => (y.split("/").pop() ?? y).replace(/\.[^.]+$/, "").toLowerCase();
const yuzde = (x: number) => `%${Math.round(x * 1000) / 10}`;

/** Bütün dize değerleri (alan yoluyla) */
function dizeler(x: unknown, yol: string, out: [string, string][]) {
  if (typeof x === "string") out.push([yol, x]);
  else if (Array.isArray(x)) x.forEach((v, i) => dizeler(v, `${yol}[${i}]`, out));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) dizeler(v, yol ? `${yol}.${k}` : k, out);
}

export function paketDenetle(ham: unknown, s: KitapDenetleSecenek = {}): KitapBulgu[] {
  const b: KitapBulgu[] = [];
  const bul = (kural: number, ileti: string, adim?: string) => b.push(adim ? { kural, adim, ileti } : { kural, ileti });

  // 1. şema
  const r = Paket.safeParse(ham);
  if (!r.success) {
    for (const i of r.error.issues.slice(0, 20)) bul(1, `şema: ${i.path.join(".") || "(kök)"}: ${i.message}`);
    return b;
  }
  const p = r.data;
  const nn = String(p.unite).padStart(2, "0");
  const adimlar = paketAdimlari(p);
  const sayac = new Map<string, number>();
  for (const a of adimlar) {
    sayac.set(a.id, (sayac.get(a.id) ?? 0) + 1);
    const [onek, no] = a.id.split("-");
    if (onek !== a.kaynak) bul(1, `kimliğin öneki (${onek}) kaynakla (${a.kaynak}) uyuşmuyor`, a.id);
    if (no !== nn) bul(1, `kimlikteki ünite (${no}) paketin ünitesi (${nn}) değil`, a.id);
  }
  for (const [id, n] of sayac) if (n > 1) bul(1, `adım kimliği ${n} kez geçiyor`, id);
  const harfler = new Set<string>();
  for (const bo of p.bolumler) { if (harfler.has(bo.harf)) bul(1, `bölüm ${bo.harf} iki kez var`); harfler.add(bo.harf); }
  const gunNo = new Set<number>(), gunde = new Map<string, number>();
  for (const g of p.gunler) {
    if (gunNo.has(g.gun)) bul(1, `gün ${g.gun} iki kez var`);
    gunNo.add(g.gun);
    for (const id of g.adimlar) {
      gunde.set(id, (gunde.get(id) ?? 0) + 1);
      if (!sayac.has(id)) bul(1, `gün ${g.gun} pakette olmayan adımı gösteriyor`, id);
    }
  }
  for (const id of sayac.keys()) {
    const n = gunde.get(id) ?? 0;
    if (n !== 1) bul(1, n ? `adım günlerde ${n} kez geçiyor` : "adım hiçbir günde yok", id);
  }
  const kelimeId = new Set<string>();
  for (const k of p.kelimeler) {
    if (kelimeId.has(k.id)) bul(1, `kelime kimliği ${k.id} iki kez var`);
    kelimeId.add(k.id);
    for (const id of k.gecis) if (!sayac.has(id)) bul(1, `kelime ${k.id} pakette olmayan adımı gösteriyor`, id);
  }
  // K-23: `yaz.onceki` paketteki daha önceki bir `yaz` adımını gösterir (öğrencinin o adımda yazdığı metin üstte durur)
  adimlar.forEach((a, i) => {
    if (a.govde.tur !== "yaz" || a.govde.onceki === undefined) return;
    const j = adimlar.findIndex((x) => x.id === (a.govde as { onceki?: string }).onceki);
    if (j < 0) bul(1, `önceki yazı pakette olmayan adımı gösteriyor: ${a.govde.onceki}`, a.id);
    else if (j >= i) bul(1, `önceki yazı bu adımdan önce gelmiyor: ${a.govde.onceki}`, a.id);
    else if (adimlar[j]!.govde.tur !== "yaz") bul(1, `önceki yazı bir yazma adımı değil: ${a.govde.onceki}`, a.id);
  });

  // 2. kapsama
  if (s.beklenen) {
    const liste = Array.isArray(s.beklenen) ? s.beklenen : s.beklenen.maddeler.map((m) => m.id);
    for (const id of liste) if (!sayac.has(id)) bul(2, "beklenen madde pakette adım değil", id);
  }

  // 3. kapalı türlerde cevap
  const kapali = new Set<string>(KAPALI_TURLER);
  const bos = (x: string | undefined) => !x || !x.trim();
  for (const a of adimlar) {
    const g = a.govde;
    if (!kapali.has(g.tur)) continue;
    const h = (ileti: string) => bul(3, ileti, a.id);
    if (g.tur === "bosluk") {
      for (const o of g.ogeler) if (o.kabul.some(bos)) h(`boşluk ${o.no}: boş kabul`);
      if (g.havuz) {
        const yok = g.ogeler.filter((o) => !o.kabul.some((k) => g.havuz!.includes(k)));
        if (yok.length) h(`${yok.length} boşluğun kabulü havuzda yok (ilk: ${yok[0]!.no})`); // adım başına tek satır (K-3b)
      }
    } else if (g.tur === "sec") {
      for (const o of g.ogeler) {
        if (o.secenekler.some(bos)) h(`seçim ${o.no}: boş seçenek`);
        if (o.dogru.some((i) => i >= o.secenekler.length)) h(`seçim ${o.no}: doğru şık seçeneklerin dışında`);
      }
    } else if (g.tur === "esle") {
      if ([...g.sol, ...g.sag].some(bos)) h("eşleme: boş öğe");
      if (g.ciftler.some(([i, j]) => i < 0 || j < 0 || i >= g.sol.length || j >= g.sag.length)) h("eşleme: çift dizinin dışında");
    } else if (g.tur === "sirala") {
      if (g.parcalar.some(bos)) h("sıralama: boş parça");
      const d = [...g.dogru].sort((x, y) => x - y);
      if (d.length !== g.parcalar.length || d.some((x, i) => x !== i)) h("sıralama: doğru sıra parçaların tam bir dizilişi değil");
    } else if (g.tur === "metinde_isaretle") {
      for (const t of g.hedefler) if (bos(t) || !g.metin_de.includes(t)) h(`işaretleme: hedef metinde yok: ${t}`);
    } else if (g.tur === "dikte") {
      if (g.cumleler.some(bos)) h("dikte: boş cümle");
    }
  }

  // 4. medya
  const dosya = s.dosyalar ? new Set([...s.dosyalar].map((y) => y.replace(/^\/+/, ""))) : null;
  const kullanilan = new Set<string>();
  for (const a of adimlar) {
    const m = a.medya ?? {};
    for (const y of [m.ses, m.video, m.altyazi]) {
      if (!y) continue;
      kullanilan.add(adSon(y));
      if (dosya && !dosya.has(y.replace(/^\/+/, ""))) bul(4, `medya rafta yok: ${y}`, a.id);
    }
    if ((a.govde.tur === "dikte" || a.govde.tur === "tekrarla") && !m.ses) bul(4, `${a.govde.tur} adımında ses yok`, a.id);
  }
  if (s.beklenen && !Array.isArray(s.beklenen)) {
    for (const y of [...(s.beklenen.sesler ?? []), ...(s.beklenen.videolar ?? [])]) {
      if (!kullanilan.has(adSon(y))) bul(4, `ünitenin medyası hiçbir adımda kullanılmıyor: ${y}`);
    }
  }

  // 5. kutu ve sayfa
  for (const bo of p.bolumler) for (const a of bo.adimlar) {
    if (a.kutu) {
      const [x, y, w, hh] = a.kutu;
      if (w * hh <= 0) bul(5, "kutunun alanı 0", a.id);
      if (x + w > 1 + 1e-9 || y + hh > 1 + 1e-9) bul(5, "kutu sayfanın dışına taşıyor", a.id);
    }
    if (a.kaynak === "ek") continue;
    const liste = a.kaynak === "kb" ? bo.kb_sayfa : bo.ub_sayfa;
    if (a.sayfa === undefined) bul(5, `${a.kaynak} adımında sayfa yok`, a.id);
    else if (!liste.includes(a.sayfa)) bul(5, `sayfa ${a.sayfa} bölüm ${bo.harf} ${a.kaynak}_sayfa listesinde değil`, a.id);
  }

  // 6. uyarlama
  for (const a of adimlar) {
    if (!a.uyarlama) continue;
    if (!["konus", "partner", "yaz"].includes(a.govde.tur)) bul(6, `uyarlama ${a.govde.tur} adımında olamaz (konuş, partner, yaz)`, a.id);
    if (!a.yonerge_tr.trim()) bul(6, "uyarlamalı adımın Türkçe yönergesi boş", a.id);
  }

  // 7. kulvar payı
  const pay = kulvarPayi(adimlar);
  for (const k of Object.keys(KULVAR_SINIR) as KulvarAd[]) {
    const { en_az, en_cok } = KULVAR_SINIR[k];
    if (en_az !== undefined && pay[k] < en_az - 1e-9) bul(7, `${k} kulvarı ${yuzde(pay[k])}, en az ${yuzde(en_az)}`);
    if (en_cok !== undefined && pay[k] > en_cok + 1e-9) bul(7, `${k} kulvarı ${yuzde(pay[k])}, en çok ${yuzde(en_cok)}`);
  }

  // 8. cümle kapsaması
  if (s.cumleler) {
    const metin = adimlar.map((a) => ({ a, n: adimMetinleri(a).map(cumleNormal) }));
    for (const c of s.cumleler) {
      const de = typeof c === "string" ? c : c.de, tr = typeof c === "string" ? undefined : c.tr;
      const n = cumleNormal(de);
      if (!n.trim()) continue;
      const yer = metin.filter((m) => m.n.some((x) => x.includes(n)));
      if (!yer.length) { bul(8, `cümle hiçbir adımda geçmiyor: ${de}`); continue; }
      if (!tr?.trim() && !yer.some((m) => turkceVar(m.a))) bul(8, `cümlenin Türkçesi yok: ${de}`, yer[0]!.a.id);
    }
  }

  // 9. yasak sözcük
  if (s.yasak?.length) {
    const yasak = s.yasak.map((y) => y.trim().toLocaleLowerCase("de")).filter(Boolean);
    const ds: [string, string][] = [];
    dizeler(p, "", ds);
    for (const [yol, d] of ds) {
      const k = d.toLocaleLowerCase("de");
      for (const y of yasak) if (k.includes(y)) bul(9, `yasak sözcük (${yol.match(/\.(ses|video|altyazi)$/) ? "dosya adı" : "metin"}): ${yol}`);
    }
  }
  return b;
}
