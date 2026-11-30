/**
 * M1 ders yolu ve günlük plan (#58 A5b). Saf fonksiyonlar; ekranlar `screens/Yol.tsx` ve Bugün.
 * Her gün aynı iskelet (#58 "Öğrencinin bir günü"):
 *   Seans 1 Kelime Bahçesi (tekrar + günün yeni kartları) → Seans 2 günün temel dersi → Seans 3 video + sesler
 *   → Seans 4 konuşma provası + okuma/yazma (A7/A8 gelene kadar "hazırlanıyor"; günün bitişini engellemez).
 * Tamamlanan adım yeniden önerilmez; sıradaki adım her zaman tek ve açıktır. Seviye XP ile değil kanıtla atlanır.
 */
import type { Gun } from "@dw/shared";
import { medyalar, SINAV_BOLUM, type SinavBolum } from "@dw/shared";
import POLICY from "../policy.json" with { type: "json" };

export type SeansNo = 1 | 2 | 3 | 4;
/** `alt`: medya adımında kayıt türü (video / ses) — yol düğümünün simgesi ayrışsın (#104 PM notu 4) */
/** Yol ve Bugün'deki adım başlıkları düz metindir: içerikteki **kalın** işareti ekrana yıldızla çıkmaz (D-092; KAPI 7059696028) */
const isaretsiz = (t: string) => t.replace(/\*\*(.+?)\*\*/g, "$1");

export interface Adim { seans: SeansNo; tur: "bahce" | "ders" | "medya" | "prova" | "okuma" | "sinav"; id: string; title_tr: string; href: string; bitti: boolean; hazir: boolean; alt?: "video" | "ses";
  /** akış gününde düğümün durakları akışta bitti (✓ gösterimi; günün bitişini değiştirmez; PM-148 [ANA-T] md. 2, DENETİM-1 P1-4) */
  akisTamam?: boolean }
/** `akis`: bayraklı günde akış bitmeden "BAŞLA" bu adrese gider (akış durakları sırayla açar; öğrenci simülasyonu P1-1) */
export interface GunDurum { day: number; title_tr: string; adimlar: Adim[]; bitti: boolean; akis?: string;
  /** akış gününün gün sonu durağı (PM-191 md. 1 kararı): "tamam" yapıldı; "bekliyor" yapılmadı (eski kuralla kapanmış günde isteğe bağlı telafi) */
  gunSonu?: "tamam" | "bekliyor"; /** PM-114 B: başlangıçtan önceki, bitmemiş gün (yolda geçilmiş sayılır, "tamam" değil) */ atlandi?: boolean;
  /** #345: "Bu haftayı biliyorum" ile sınavla geçilen, gerçekten bitmemiş gün (yolda geçilmiş sayılır; tik değil, ayrı işaret) */ sinavla?: boolean;
  /** akış gününde öğrencinin akıştaki yeri (BAŞLA bu düğümde durur, akışı açar; PM-148 [ANA-T] md. 2, DENETİM-1 P1-5) */
  akisKonum?: AkisKonum;
  /** A1 harita: akış kaydının özeti (parça düğümleri) ve yol boyunca karakter sahnesi (Bugün/Yol yükler; `core/harita.ts`) */
  ozet?: AkisOzet; sahne?: { kim: string; soz?: string; nesne?: "telefon" | "hoparlor" | "dalga" } }
/** Akış kaydının Bugün/Yol için özeti (cihazdaki `akis:<gün>`; plan bütünüyle yüklenmez, durakların kimliği ve türü yeter) */
export interface AkisOzet { durak: number; biten: readonly string[]; duraklar: readonly { id: string; tur: string; title_tr: string; tahmini_dk: number; eski_anahtar?: string; ses_turu?: "ilk" | "ikinci";
  /** A1 harita: parça (PM-192) ve durağın madde sayısı (yarım düğümün halkası) */ bolum?: { no: number; toplam: number }; madde?: number;
  /** A1 harita (PM-205 md. 2): madde dizisi durağının kelimeleri (kart sırasıyla, tekil; biten parçanın alt satırı, bekleyende sayı) */ kelimeler?: readonly string[] }[];
  /** A1 harita: şimdiki durağın içindeki madde dizini; altın duraklar (PM-191 eki; `core/harita.ts` altinDuraklari) */ adim?: number; altin?: readonly string[] }
/** `adim`: BAŞLA'nın duracağı düğüm (null: gün sonu durağı ya da eşlenemeyen durak); `sira` 1'den; `baslandi`: kayıt var */
export interface AkisKonum { adim: string | null; baslik: string; sira: number; toplam: number; kalan_dk: number; baslandi: boolean }
/** Cihazda saklanan ilerlemeden okunanlar (meta anahtarları ekranda doldurulur) */
export interface Ilerleme {
  dersBitti: Set<string>; medyaBitti: Set<string>;
  /** başlanmış ama bitmemiş medya kayıtları (`<id>`, `<id>:1`, `<id>:2`; P0-1: yarım tur ✓ almaz) */
  medyaYarim?: Set<string>;
  /** akış (AKIS) kaydı olan günler (`akis:<gün>`; AK-6): bayraklı günde akış başladıysa gün akışla biter */
  akisBasladi?: Set<number>;
  /** Seans 4 konuşma provası bitti (m1:prova:<gün>, A7) */
  provaBitti?: Set<number>;
  /** Seans 4 okuma/yazma bitti (m1:okuma:<gün>, A8) */
  okumaBitti?: Set<number>;
  /** Seans 1 bitti: Bahçe, günün ve önceki günlerin bütün yeni kartları tanıtılınca yazar (tur sayısına değil kanıta bağlı) */
  bahceBitti: Set<number>;
  /** kalıcı gün bitişi: sonradan hazır olan adım (A7/A8) biten günü geriye dönük açmaz */
  gunBitti?: Set<number>;
  /** cihazda kaydı olan (tanıtılmış) kart kimlikleri — Seans 1 kartındaki "kalan yeni kelime" sayısı */
  tanitilan?: Set<string>;
  /** Bahçe'ye kart olarak giren kimlikler (sayı, parçacık, zamir kart değildir); verilmezse hepsi sayılır */
  kartlar?: Set<string>;
  /** sınav günü (PM-110): biten deneme bölümleri (`<deneme>:<bölüm>`, `m1:sinav:` kayıtları) */
  sinavBitti?: Set<string>;
  /** kaydı olmayan akış gününde planlayıcı ısınmayla başlayacak (vadeli tekrar halka payını aşıyor; Bugün sayar, sözlük yüklemez) */
  isinmaOnce?: ReadonlySet<number>;
  /** akış kayıtlarının özeti (gün → özet); kaydı olmayan akış günü "başlamadı" sayılır */
  akisOzet?: ReadonlyMap<number, AkisOzet>;
  /** paketteki denemeler (`index.files.deneme`); verilmezse hepsi var sayılır. Denemesi pakette olmayan sınav günü "hazırlanıyor" */
  denemeler?: ReadonlySet<string>;
}

export const SEANS_TR: Record<SeansNo, string> = { 1: "Kelime Bahçesi", 2: "Temel ders", 3: "Video ve sesler", 4: "Konuşma provası" };
export const bahceAnahtari = (day: number) => `m1:bahce:${day}`;
/** Adımın etiketi: seansın adı; Seans 4'te okuma/yazma kendi adıyla */
export const adimAdi = (a: Pick<Adim, "seans" | "tur">) => (a.tur === "okuma" ? "Okuma ve yazma" : a.tur === "sinav" ? "Deneme sınavı" : SEANS_TR[a.seans]);

/* ---------- sınav günü (PM-101 md. 5, PM-110) ---------- */
export const BOLUM_TR: Record<SinavBolum, string> = { dinleme: "Dinleme", okuma: "Okuma", yazma: "Yazma", konusma: "Konuşma" };
/** Günün deneme bölümleri: `sinav_bolumler`, yoksa denemenin bütün bölümleri (doğrulayıcı uyarır) */
export const sinavBolumleri = (g: Pick<Gun, "sinav_bolumler">): SinavBolum[] => [...(g.sinav_bolumler ?? SINAV_BOLUM)];
/** "Dinleme ve okuma", "Dinleme, okuma, yazma ve konuşma" */
export function bolumlerTr(b: readonly SinavBolum[]): string {
  const a = b.map((x, i) => (i ? BOLUM_TR[x].toLocaleLowerCase("tr") : BOLUM_TR[x]));
  return a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} ve ${a[a.length - 1]}`;
}
export const sinavAnahtari = (deneme: string, bolum: string) => `${deneme}:${bolum}`;

/** Akış bayrağı: gün listesi ya da "hepsi" (halkası olan her gün; PM-090 md. 3 "akışın bütün günlere açılması") */
export type AkisGunleri = readonly number[] | "hepsi";
/** Politikadaki değer: dizi ya da "hepsi"; başka her şey kapalı sayılır (bozuk politika akışı açmaz) */
export const akisGunleriOku = (x: unknown): AkisGunleri | null =>
  x === "hepsi" ? "hepsi" : Array.isArray(x) && x.every((n) => Number.isInteger(n)) ? (x as number[]) : null;
/** Gün bayraklı mı */
export const bayrakli = (day: number, gunler: AkisGunleri = bayrakliGunler()): boolean => gunler === "hepsi" || gunler.includes(day);
/** Bayraklı günler (`policy.akis.gunler`). Yalnız e2e paketinde `sessionStorage["e2e-akis-gunler"]` (JSON: dizi ya da "hepsi") geçersiz kılar:
 *  testler bayrağın varsayılanına yaslanmaz (tests/e2e/common.py taban değeri yazar); üretimde okunmaz */
export function bayrakliGunler(): AkisGunleri {
  if (import.meta.env.MODE === "e2e") { try { const x = akisGunleriOku(JSON.parse(sessionStorage.getItem("e2e-akis-gunler") ?? "null")); if (x) return x; } catch { /* geçersiz: policy */ } }
  return akisGunleriOku(POLICY.akis.gunler) ?? [];
}
/** AKIS AK-6 pilot bayrağı (`policy.akis.gunler`): halkası olan bayraklı gün akışla açılır; eski düzenle başlanmış gün eski düzenle biter */
export function akisAcik(g: Gun, ilr: Ilerleme, gunler: AkisGunleri = bayrakliGunler()): boolean {
  if (!bayrakli(g.day, gunler) || !g.halkalar?.length) return false;
  if (ilr.akisBasladi?.has(g.day)) return true;
  return !ilr.bahceBitti.has(g.day) && !g.dersler.some((d) => ilr.dersBitti.has(d));
}

export function gunAdimlari(g: Gun, ilr: Ilerleme, temelBasliklari: Record<string, string> = {}, akisGunler: AkisGunleri = bayrakliGunler()): GunDurum {
  // sınav günü: tek adım "Deneme sınavı" (Bahçe yok; o gün yalnız deneme). Gün, o günün bölümleri bitince biter; deneme pakette
  // yoksa adım "hazırlanıyor" kalır ve gün bitmez (sınav yapılmadan geçilmez; ANA-G notu 7091382884)
  if (g.sinav) {
    const b = sinavBolumleri(g);
    const bitti = b.every((x) => !!ilr.sinavBitti?.has(sinavAnahtari(g.sinav!, x)));
    const hazir = !ilr.denemeler || ilr.denemeler.has(g.sinav);
    const adim: Adim = { seans: 1, tur: "sinav", id: `sinav:${g.day}`, title_tr: bolumlerTr(b), href: `#/sinav/${g.day}`, bitti, hazir };
    return { day: g.day, title_tr: isaretsiz(g.title_tr), adimlar: [adim], bitti: !!ilr.gunBitti?.has(g.day) || bitti };
  }
  const a: Adim[] = [];
  const bahceBitti = ilr.bahceBitti.has(g.day);
  const kalan = bahceBitti ? 0 : g.yeni_kartlar.filter((id) => (!ilr.kartlar || ilr.kartlar.has(id)) && !ilr.tanitilan?.has(id)).length;
  a.push({ seans: 1, tur: "bahce", id: `bahce:${g.day}`, title_tr: kalan ? `${kalan} yeni kelime ve tekrar` : "Kelime tekrarı", href: `#/garden/${g.day}`, bitti: bahceBitti, hazir: true });
  const akisGunu = akisAcik(g, ilr, akisGunler);
  // dil noktası (gr:/dn:) ders ekranında açılmaz, akışın durağıdır (#231 takibi): akış günündeyse hazır ve akışa gider; değilse hazırlanıyor
  for (const d of g.dersler) a.push(/^(gr|dn):/.test(d)
    ? { seans: 2, tur: "ders", id: d, title_tr: "Dil noktası", href: `#/akis/${g.day}`, bitti: ilr.dersBitti.has(d), hazir: akisGunu }
    : { seans: 2, tur: "ders", id: d, title_tr: temelBasliklari[d] ?? "Temel ders", href: `#/ders/${encodeURIComponent(d)}`, bitti: ilr.dersBitti.has(d), hazir: d in temelBasliklari });
  for (const m of medyalar(g)) if (m.kind !== "sahne") a.push({ seans: 3, tur: "medya", alt: m.kind === "video" ? "video" : "ses", id: m.id, title_tr: isaretsiz(m.title_tr), href: `#/m1/${g.day}/${encodeURIComponent(m.id)}`, bitti: ilr.medyaBitti.has(m.id), hazir: true });
  if (g.prova) a.push({ seans: 4, tur: "prova", id: `prova:${g.day}`, title_tr: isaretsiz(g.prova.title_tr), href: `#/prova/${g.day}`, bitti: !!ilr.provaBitti?.has(g.day), hazir: true });
  if (g.okuma_yazma) a.push({ seans: 4, tur: "okuma", id: `okuma:${g.day}`, title_tr: isaretsiz(g.okuma_yazma.title_tr), href: `#/okuma/${g.day}`, bitti: !!ilr.okumaBitti?.has(g.day), hazir: true });
  // akış günü: Bahçe adımı akış ekranından; ders, prova, okuma ve medya kendi ekranlarında (inceleme #184 Y-3) (eski anahtarlar akış durak bitince yazılır; Yol ve Bugün aynen okur)
  // prova, okuma ve medya kendi ekranlarında kalır: akışta "şimdi geç" denen durağa Yol'dan yine ulaşılır (inceleme #184 P1-2)
  const akis = akisGunu;
  if (akis) for (const x of a) if (x.tur === "bahce") x.href = `#/akis/${g.day}`;
  // gün, hazır olan bütün adımlar bitince biter (hazırlanmakta olan adım öğrenciyi bekletmez).
  // PM-191 md. 1 kararı: akış gününde GÜN, GÜN SONU DURAĞI YAPILMADAN KAPANMAZ (son ara durak bitince BAŞLA gün sonuna gelir).
  // Göç: eski kuralla kapanmış gün (`m1:gun:<g>` yazılmış) kapalı kalır; gün sonu "bekliyor" (isteğe bağlı telafi, akışı engellemez).
  const gs = akisGunu ? gunSonuDurumu(g.day, ilr) : undefined;
  const bitti = !!ilr.gunBitti?.has(g.day) || (a.filter((x) => x.hazir).every((x) => x.bitti) && gs !== "bekliyor");
  if (akis) { akisIsaretle(g, a, ilr); akisSirasi(g, a, ilr); }
  const konum = akis && !bitti ? akisKonumu(g, a, ilr) : undefined;
  return { day: g.day, title_tr: isaretsiz(g.title_tr), adimlar: a, bitti, ...(gs ? { gunSonu: gs } : {}), ...(akis && !bitti ? { akis: `#/akis/${g.day}`, ...(konum ? { akisKonum: konum } : {}) } : {}) };
}
/** Akış kaydında gün sonu durağı bitti mi; kayıt ya da gün sonu durağı yoksa bilinmez (undefined: eski kural) */
export function gunSonuDurumu(day: number, ilr: Ilerleme): "tamam" | "bekliyor" | undefined {
  const o = ilr.akisOzet?.get(day); if (!o) return undefined;
  const d = o.duraklar.find((x) => x.tur === "gunsonu"); if (!d) return undefined;
  return o.biten.includes(d.id) ? "tamam" : "bekliyor";
}

/**
 * Akış durağının yol düğümü (PM-148 [ANA-T] md. 2): halka ve ısınma → Bahçe; dil noktası → dersi; ses → günün ses kayıtları;
 * video → kaydı; prova, okuma → kendileri; gün sonu → yok (yolun "Gün sonu" ucu).
 */
export function durakDugumleri(day: number, d: AkisOzet["duraklar"][number], a: readonly Adim[]): string[] {
  if (d.tur === "halka" || d.tur === "isinma") return [`bahce:${day}`];
  if (d.tur === "dil") {
    const ders = d.eski_anahtar?.startsWith("ders:") ? d.eski_anahtar.slice(5) : d.id.replace(/^dil:/, "").replace(/\/\d+$/, "").replace(/:[12]$/, "");   // PM-192 parça: dil:<id>[:2]/<n>
    return a.some((x) => x.id === ders) ? [ders] : [];
  }
  if (d.tur === "ses") return a.filter((x) => x.tur === "medya" && x.alt === "ses").map((x) => x.id);
  if (d.tur === "video") { const id = d.eski_anahtar?.replace(/^m1:medya:/, ""); return a.some((x) => x.id === id) ? [id!] : []; }
  if (d.tur === "prova") return [`prova:${day}`];
  if (d.tur === "okuma") return [`okuma:${day}`];
  return [];
}

/** Gün sonu durağı (yolun "Gün sonu" ucu): BAŞLA orada durduğunda `siradaki()`'nin kimliği (inceleme #282 P1-2) */
export const gunSonuId = (day: number) => `gunsonu:${day}`;

/**
 * Akış gününde düğümler akışın sırasıyla dizilir (BAŞLA'nın önünde yapılmamış düğüm kalmasın): her düğüm kendisine eşlenen ilk
 * durağın sırasında. Kayıt yoksa planlayıcının dizisi tahmin edilir: ısınma (vadeli tekrar halka payını aşıyorsa; `isinmaOnce`)
 * → Bahçe önde; sonra sesler.
 */
export function akisSirasi(g: Pick<Gun, "day">, a: Adim[], ilr: Ilerleme): void {
  const k = ilr.akisOzet?.get(g.day);
  const ilk = new Map<string, number>();
  if (k) k.duraklar.forEach((d, i) => { for (const id of durakDugumleri(g.day, d, a)) if (!ilk.has(id)) ilk.set(id, i); });
  else a.forEach((x) => { if (x.tur === "medya" && x.alt === "ses") ilk.set(x.id, -1); else if (x.tur === "bahce" && ilr.isinmaOnce?.has(g.day)) ilk.set(x.id, -2); });
  const yer = new Map(a.map((x, i) => [x.id, i]));
  a.sort((x, y) => (ilk.get(x.id) ?? (k ? 1e6 : 0)) - (ilk.get(y.id) ?? (k ? 1e6 : 0)) || yer.get(x.id)! - yer.get(y.id)!);
}

/**
 * Akış gününde düğümlerin ✓'i (gün bitse de; inceleme #282 P2-1). Halka, ısınma ve dil: akışta bitince. Ses: ilk turun anahtarı;
 * ikinci ses turu şimdiki durakken o turun anahtarı da (#282 P2-7). Video, prova, okuma: yalnız kendi
 * ekranının anahtarı (`bitti`; "şimdi geç" ile atlanan ✓ almaz).
 */
export function akisIsaretle(g: Pick<Gun, "day">, a: Adim[], ilr: Ilerleme): void {
  const k = ilr.akisOzet?.get(g.day);
  if (!k) return;
  const biten = new Set(k.biten);
  // ikinci ses turu şimdiki durakken BAŞLA ses düğümündedir: ✓ o turun anahtarını bekler (#282 P2-7); öncesinde ve sonrasında ilk tur yeter
  const ses2Simdi = k.duraklar[k.durak]?.tur === "ses" && k.duraklar[k.durak]?.ses_turu === "ikinci";
  const dugumDurak = new Map<string, AkisOzet["duraklar"][number][]>();
  for (const d of k.duraklar) for (const id of durakDugumleri(g.day, d, a)) dugumDurak.set(id, [...(dugumDurak.get(id) ?? []), d]);
  for (const x of a) {
    const ds = dugumDurak.get(x.id);
    if (!ds?.length) continue;
    // ses düğümü akış gününde yalnız bugünkü turun anahtarından ✓ alır: kaydın eski (Köy, önceki akış) bitişi bugünkü yarım turu
    // "bitti" göstermesin (PM P0-1: yarıda bırakılan sesli mesaj tikliydi, BAŞLA bir sonraki düğüme kaymıştı)
    if (x.tur === "medya" && x.alt === "ses") {
      const tur = ilr.medyaBitti.has(`${x.id}:1`) && (!ses2Simdi || ilr.medyaBitti.has(`${x.id}:2`));
      // eksiz bitiş (Köy/Yol'dan doğrudan, ya da ses_turu öncesi eski akış kaydı) bugünkü tur yarım başlatılmadıysa geçerli (inceleme #333 P1-1, P2-1, P2-2)
      const yarim = !!ilr.medyaYarim?.has(`${x.id}:1`) || (ses2Simdi && !!ilr.medyaYarim?.has(`${x.id}:2`));
      const tamam = tur || (ilr.medyaBitti.has(x.id) && !yarim);
      x.akisTamam = tamam; x.bitti = tamam; continue;
    }
    if (x.bitti) continue;
    if (ds.every((d) => d.tur === "halka" || d.tur === "isinma" || d.tur === "dil")) x.akisTamam = ds.every((d) => biten.has(d.id));
  }
}

/**
 * BAŞLA'nın yeri (DENETİM-1 P1-4, P1-5, P1-7). Kayıt varsa şimdiki durağın düğümü; gün sonu durağında yolun "Gün sonu" ucu
 * (`gunSonuId`). Kayıt yoksa ilk durağın tahmini: ısınma varsa Bahçe, yoksa sesli gün sesle, sessiz gün Bahçe ile.
 * `akisIsaretle`'den sonra çağrılır.
 */
export function akisKonumu(g: Pick<Gun, "day" | "sesler">, a: Adim[], ilr: Ilerleme): AkisKonum {
  const k = ilr.akisOzet?.get(g.day);
  if (!k) {
    const isinma = !!ilr.isinmaOnce?.has(g.day);
    const ilk = (!isinma && g.sesler?.length ? a.find((x) => x.tur === "medya" && x.alt === "ses" && !x.bitti) : undefined) ?? a.find((x) => x.tur === "bahce");
    return { adim: ilk?.id ?? null, baslik: isinma ? "Isınma" : ilk?.tur === "medya" ? "Sesler" : "Kelime Bahçesi", sira: 1, toplam: 0, kalan_dk: 0, baslandi: false };
  }
  const d = k.duraklar[k.durak];
  const ids = d ? durakDugumleri(g.day, d, a) : [];
  const adim = d?.tur === "gunsonu" || !d ? gunSonuId(g.day) : (ids.map((id) => a.find((x) => x.id === id)).find((x) => x && !x.bitti && !x.akisTamam) ?? a.find((x) => x.id === ids[0]))?.id ?? gunSonuId(g.day);
  const kalan = k.duraklar.slice(k.durak).reduce((t, x) => t + x.tahmini_dk, 0);
  return { adim, baslik: d?.title_tr ?? "Gün sonu", sira: Math.min(k.durak + 1, k.duraklar.length), toplam: k.duraklar.length, kalan_dk: Math.round(kalan), baslandi: true };
}

/** Yol: günler sırayla; şu anki gün = ilk bitmemiş gün. Sonraki günler kilitli (bir önceki bitmeden açılmaz). */
export function yol(gunler: GunDurum[]): { gunler: (GunDurum & { durum: "bitti" | "simdi" | "kilitli" })[]; simdi: GunDurum | null } {
  const sirali = [...gunler].sort((a, b) => a.day - b.day);
  const i = sirali.findIndex((g) => !g.bitti);
  return {
    gunler: sirali.map((g, k) => ({ ...g, durum: i < 0 || k < i ? "bitti" : k === i ? "simdi" : "kilitli" })),
    simdi: i < 0 ? null : sirali[i]!
  };
}

/* ---------- çok haftalı yol (PR B-3; PR B 7087645415 md. 1–4) ---------- */
/** Gün sınırı (yıl): 364. günden sonrası paketten gelse de yola girmez */
export const GUN_SINIR = 364;
/** Hafta = ⌈gün / 7⌉ */
export const haftaOf = (day: number) => Math.ceil(day / 7);
/** Haftanın son günü (hafta sonu düğümü, kupa) */
export const haftaSonuMu = (day: number) => day % 7 === 0;
/** Yolda gösterilen günler: 1…364, sıralı, tekil */
export const yolGunleri = (days: number[]) => [...new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= GUN_SINIR))].sort((a, b) => a - b);
/**
 * Açılışta yüklenecek hafta: kalıcı gün bitişi (`m1:gun:<g>`) olmayan ilk günün haftası; hepsi bittiyse son hafta.
 * Önceki haftaların dosyaları yüklenmez (md. 3; yükleme bütçesi).
 */
export function yuklenecekHafta(days: number[], gunBitti: ReadonlySet<number>): number | null {
  const g = yolGunleri(days);
  if (!g.length) return null;
  const ilk = g.find((d) => !gunBitti.has(d));
  return haftaOf(ilk ?? g[g.length - 1]!);
}
/**
 * Gün kilidi (md. 4): gün, kendinden önceki bütün günler kalıcı olarak bitmişse açıktır (sıra; atlama yok). Pakette olmayan ya da
 * sınır dışındaki gün kilitli sayılmaz (ekran "henüz hazır değil" der). Adresle elle açılan kilitli gün bu kuralla kapanır.
 */
export function gunKilitli(day: number, days: number[], gunBitti: ReadonlySet<number>): boolean {
  const g = yolGunleri(days);
  if (!g.includes(day)) return false;
  return g.some((d) => d < day && !gunBitti.has(d));
}
/** Hafta sonu testi açık mı: haftanın paketteki bütün günleri kalıcı olarak bitmiş (en az bir gün) */
export function haftaBitti(hafta: number, days: number[], gunBitti: ReadonlySet<number>): boolean {
  const g = yolGunleri(days).filter((d) => haftaOf(d) === hafta);
  return g.length > 0 && g.every((d) => gunBitti.has(d));
}
/** Yolda yüklenmemiş günün yerine geçen özet (önceki hafta: bitti; sonraki hafta: kilitli). Adımı yoktur.
 *  `atlandi` (PM-114 B): başlangıçtan önceki bitmemiş gün yolda geçilmiş sayılır (`bitti`), ekranda "atlandı" yazar.
 *  `sinavla` (#345): sınavla geçilen bitmemiş gün de yolda geçilmiş sayılır, ekranda "sınavla geçildi" yazar (gerçek bitiş önce gelir). */
export const gunOzeti = (day: number, title_tr: string, bitti: boolean, atlandi = false, sinavla = false): GunDurum => ({ day, title_tr: isaretsiz(title_tr), adimlar: [], bitti: bitti || atlandi || sinavla,
  ...(!bitti && sinavla ? { sinavla: true } : atlandi ? { atlandi } : {}) });
/** Haftalara böl: her haftanın günleri ve durumu (`simdi`: şimdiki günün haftası) */
export function haftalara<T extends { day: number; durum: "bitti" | "simdi" | "kilitli" }>(gunler: T[]): { hafta: number; gunler: T[]; durum: "bitti" | "simdi" | "kilitli" }[] {
  const m = new Map<number, T[]>();
  for (const g of gunler) { const h = haftaOf(g.day); m.set(h, [...(m.get(h) ?? []), g]); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([hafta, gs]) => ({ hafta, gunler: gs,
    durum: gs.some((g) => g.durum === "simdi") ? "simdi" : gs.every((g) => g.durum === "bitti") ? "bitti" : "kilitli" }));
}

/** Sıradaki adım: şu anki günün ilk hazır ve bitmemiş adımı (seans sırasıyla) */
export function siradaki(g: GunDurum | null): Adim | null {
  // akış günü: BAŞLA akıştaki yerin düğümünde (PM-148 [ANA-T] md. 2; DENETİM-1 P1-5: "BAŞLA Bahçe'de, açtığı Sesler" bitti)
  // gün sonu durağı: BAŞLA yolun "Gün sonu" ucunda (düğüm değil; inceleme #282 P1-2)
  if (g?.akis && g.akisKonum?.adim === gunSonuId(g.day)) { const son = g.adimlar[g.adimlar.length - 1]; if (son) return { ...son, id: gunSonuId(g.day), title_tr: "Gün sonu", href: g.akis }; }
  const k = g?.akisKonum?.adim ? g.adimlar.find((y) => y.id === g.akisKonum!.adim && y.hazir) : undefined;
  const x = k ?? g?.adimlar.find((y) => y.hazir && !y.bitti && !y.akisTamam) ?? g?.adimlar.find((y) => y.hazir && !y.bitti) ?? null;
  // akış günü: Bahçe bitince BAŞLA eski derse değil akışa döner; akış ders, ses, video, prova ve okuma duraklarını kendisi açar
  // (öğrenci simülasyonu 1. gün P1-1). Yol düğümleri kendi ekranlarında kalır (inceleme #184 Y-3)
  return x && g?.akis ? { ...x, href: g.akis } : x;
}

/* ---------- XP ve seri (motivasyon; seviye kanıtla atlanır, XP ile değil) ---------- */
/** `dondurulan`: seri dondurma hakkıyla kurtarılan günler (B11b; XP yok ama seri kırılmaz) */
export interface XpKayit { toplam: number; gunler: Record<string, number>; dondurulan?: string[] }
export const XP_BOS: XpKayit = { toplam: 0, gunler: {} };
/** `bilinen`: "Biliyorum, sına beni" üretimle kanıtlanan yeni kart (tanımadan fazla; PM-066 madde 5) */
export const XP = { dogru: 2, bilinen: 4, adim: 10 } as const;
export const yerelGun = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function xpEkle(x: XpKayit, n: number, now = new Date()): XpKayit {
  const g = yerelGun(now);
  return { toplam: x.toplam + n, gunler: { ...x.gunler, [g]: (x.gunler[g] ?? 0) + n } };
}
/** Göç payı (PM-192): tarihsiz — yalnız toplam; günlük puan ve seri değişmez (bkz. `gocXpVer`) */
export const xpGocEkle = (x: XpKayit, n: number): XpKayit => ({ ...x, toplam: x.toplam + n });
/** Seri: bugünden (bugün henüz çalışılmadıysa dünden) geriye kesintisiz çalışılan gün sayısı */
export function seri(x: XpKayit, now = new Date()): number {
  const aktif = (g: string) => (x.gunler[g] ?? 0) > 0 || !!x.dondurulan?.includes(g);
  const d = new Date(now);
  if (!aktif(yerelGun(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  // dondurulan gün seriyi taşır ama sayıyı artırmaz
  while (aktif(yerelGun(d))) { if ((x.gunler[yerelGun(d)] ?? 0) > 0) n++; d.setDate(d.getDate() - 1); }
  return n;
}
