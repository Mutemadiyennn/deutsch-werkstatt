/**
 * Ses: cihaz sesi (speechSynthesis) ve konuşma tanıma (webkitSpeechRecognition).
 * Hazır doğal ses dosyaları ve bulut seslendirme sonraki fazda (BLUEPRINT §7). Bu dosya cihaz sesini kullanır
 * ve arayüzde "cihaz sesi" olarak belirtilir.
 * Odak motoru için: konuşurken/dinlerken `audioActive()` true döner (v1 kuralı: ses açıkken süre sayılır).
 */
import { YAVAS_ORANLARI, YAVAS_VARSAYILAN, type Speed, type YavasOrani } from "@dw/shared";
import { splitForSpeech } from "../core/ttsClean.ts";
import { okunurMetin } from "../core/okunur.ts";
import { kesitCal, kesitCaliyor, kesitCihazSay, kesitDur, KESIT_YAVAS } from "./kesit.ts";
import { almancaMi, ANLATICI_ID, BILINMEYEN_ID, konusanBul, OGRENCI_ID, sahneAta, sesCinsi, type Atama, type KarakterSes, type Konusan } from "../core/sesSec.ts";

/**
 * PM 7042161522-1: iOS WebKit 0,72'yi duyulur biçimde yavaşlatmıyordu (o gün yavaş hedefi normalin 1,5 katı süreydi).
 * K-46b md. 4 (sahibi, 11 Aralık): seçenekler 0,85 · 0,75 · 0,6, varsayılan 0,75; kademeyi kabukta ayrıca duraklar ayırır (YAVAS_PLAN).
 * `slow` profildeki seçime göre `setYavasOran` ile değişir.
 */
export const RATE: Record<Speed, number> = { slow: YAVAS_VARSAYILAN, normal: 0.95, natural: 1.05, fast: 1.2 };
export const YAVAS_SECENEK = YAVAS_ORANLARI;
export type YavasOran = YavasOrani;
export function setYavasOran(r: number | undefined) { if (r !== undefined && (YAVAS_SECENEK as readonly number[]).includes(r)) RATE.slow = r; }
/** Ölçülen süre oranı (yavaş ÷ normal) bunun altındaysa ses `rate`i yok sayıyor sayılır */
export const ORAN_ESIK = 1.25;
let speakingN = 0;
let listening = false;
/** yerel seslendirmede süren çağrılar (her biri kendi işaretiyle; durdurulan eski çağrı yenisinin sayacını düşürmez — inceleme #164 P2) */
const yerelAktif = new Set<symbol>();
export const audioActive = () => speakingN > 0 || yerelAktif.size > 0 || listening || kesitCaliyor() || (typeof speechSynthesis !== "undefined" && speechSynthesis.speaking);

export const ttsAvailable = () => (typeof window !== "undefined" && "speechSynthesis" in window) || sesYolu() === "yerel";

/** PM-064: dünya karakterleri (ses: cinsiyet, sıra); içerik yüklenince `setKarakterler` ile verilir */
let karakterler: KarakterSes[] = [];
export function setKarakterler(k: KarakterSes[]) { karakterler = k; }
/** Öğrencinin satırları ("Sen", "{name}", rol "B" öğrenciyse) profildeki hitaba göre (Herr → erkek, Frau → kadın) */
let ogrenciCins: "kadin" | "erkek" | undefined;
export function setOgrenciHitap(h?: "Herr" | "Frau") { ogrenciCins = h === "Herr" ? "erkek" : h === "Frau" ? "kadin" : undefined; }
const OGRENCI = /^(sen|du|ich|öğrenci|ogrenci|\{name\}|learner|student|kullanıcı)$/i;
/**
 * T-0 (K-00c md. 3; inceleme #291 P1-2): içerikte konuşanı "anlatici" yazılan satır anlatıcınındır ("Anlatıcı" etiketi). Konuşanı BOŞ
 * satır kimliği belirsiz biridir (anons, santral, yeni biri): "Başka biri". İkisi de sahnede sabit, karakterlerden ayrı bir gerçek ses alır.
 */
export const ANLATICI = ANLATICI_ID;
export const BILINMEYEN = BILINMEYEN_ID;
/** İçerikteki konuşan alanı: boşsa kimliği belirsiz konuşan */
export const konusanKimi = (a: string | undefined): string => (a && a.trim() ? a : BILINMEYEN);
/** Kaydın hiçbir satırında konuşan yok: tek ses, ekranda ad gösterilmez (anons, radyo kaydı) */
export const konusansiz = (kimler: string[]) => kimler.every((k) => k === BILINMEYEN);
function konusanCoz(a: string | undefined): Konusan | null {
  if (a && OGRENCI.test(a.trim())) return { id: OGRENCI_ID, cinsiyet: ogrenciCins, sira: 0 };
  if (a === ANLATICI || a === BILINMEYEN) return { id: a, sira: 3 };
  return konusanBul(a, karakterler);
}
/**
 * Kabuk 1.5 (PM 7042267632): kabukta iPhone'un kendi seslendirmesi (AVSpeechSynthesizer; eklenti `TextToSpeech`).
 * WKWebView `speechSynthesis` cihazdaki premium/gelişmiş sesleri vermiyor (gerçek cihaz: yalnız "Anna" iki kez).
 * Yerel yol açıksa sesler, hız ve perde eklentiden; tarayıcıda (ve eklentisiz eski kabukta) web yolu yedek kalır.
 */
interface YerelSesHam { name: string; lang: string; voiceURI: string; localService?: boolean; default?: boolean }
interface YerelTts {
  speak(o: { text: string; lang: string; rate: number; pitch: number; volume: number; voice?: number; category?: string; queueStrategy?: number }): Promise<void>;
  stop(): Promise<void>;
  getSupportedVoices(): Promise<{ voices: YerelSesHam[] }>;
}
const yerelTts = (): YerelTts | undefined => {
  const c = (globalThis as any).Capacitor;
  try { return c?.isNativePlatform?.() && (c.isPluginAvailable ? c.isPluginAvailable("TextToSpeech") : !!c.Plugins?.TextToSpeech) ? c.Plugins?.TextToSpeech : undefined; } catch { return undefined; }
};
/** yerel sesler; `sira` eklentinin ses dizinindeki yer (speak `voice` alanı) */
let yerelListe: (YerelSesHam & { sira: number })[] | null = null;
const sesDinleyici = new Set<() => void>();
export function onSesler(f: () => void): () => void { sesDinleyici.add(f); return () => void sesDinleyici.delete(f); }
/** Uygulama açılışında bir kez: kabukta yerel sesleri yükler (başarısızsa web yolu sürer) */
export async function yerelSesleriYukle(): Promise<boolean> {
  const t = yerelTts(); if (!t) return false;
  try {
    const r = await t.getSupportedVoices();
    yerelListe = (r?.voices ?? []).map((v, i) => ({ ...v, sira: i }));
    sesDinleyici.forEach((f) => f());
    return true;
  } catch { return false; }
}
/** Seslendirme yolu: "yerel" (kabuk, iPhone'un kendi sesleri) | "web" (görünümün sesleri) | "yok" */
export const sesYolu = (): "yerel" | "web" | "yok" => (yerelListe && yerelTts() ? "yerel" : typeof window !== "undefined" && "speechSynthesis" in window ? "web" : "yok");
/** Cihazdaki sesler (Profil → Ses denemesi ve atama için); yerel yolda eklentinin listesi */
export const cihazSesleri = (): SpeechSynthesisVoice[] =>
  sesYolu() === "yerel" ? (yerelListe as unknown as SpeechSynthesisVoice[]) : (typeof window !== "undefined" && "speechSynthesis" in window ? speechSynthesis.getVoices() : []);
/** Konuşan(lar)a ses: aynı sahnedekiler birlikte atanır (aynı sahnede iki konuşan aynı sesi almaz) */
export function konusanAta(adlar: (string | undefined)[]): Map<string, Atama> {
  const ks = adlar.map((a) => konusanCoz(a)).filter((x): x is Konusan => !!x);
  const m = sahneAta(ks, cihazSesleri());
  const out = new Map<string, Atama>();
  for (const a of adlar) { const k = a ? konusanCoz(a) : null; if (a && k && m.has(k.id)) out.set(a, m.get(k.id)!); }
  return out;
}
/** Tek konuşanın sabit sesi (sahnesiz): Profil listesi ve tek satırlık "Dinle" bununla aynı sesi çalar (inceleme #117 P1-3) */
export const karakterSesi = (ad: string): Atama | undefined => konusanAta([ad]).get(ad);
/**
 * T-0 (K-00c md. 1): ses listesi geç gelebilir (tarayıcı `voiceschanged`, kabukta eklenti). Sahne başlamadan önce beklenir;
 * en çok `ms` (ses hiç yoksa varsayılan sesle sürer). Liste doluysa hemen döner.
 */
let sesBeklendi = false;
export function sesleriBekle(ms = 1500): Promise<void> {
  // sesi hiç olmayan cihazda bekleme oturumda bir kez (sonraki sahneler gecikmesiz)
  if (sesBeklendi || sesYolu() === "yok" || cihazSesleri().length) return Promise.resolve();
  return new Promise((res) => {
    const t0 = Date.now();
    const bak = () => { if (cihazSesleri().length || Date.now() - t0 >= ms) { sesBeklendi = true; res(); } else setTimeout(bak, 100); };
    bak();
  });
}
/**
 * T-0 (K-00c md. 1, 4, 5): sahne başında BİR KEZ — sesler beklenir, bütün konuşanlar birlikte atanır, eşleme döner ve
 * Tanılama'nın "Son sahne" satırına yazılır. Oynatıcı (ders, akış, Köy kaydı, dizi) bu eşlemeyi sahne boyunca saklar.
 */
export async function sahneHazirla(adlar: (string | undefined)[]): Promise<Map<string, Atama>> {
  await sesleriBekle();
  const m = konusanAta(adlar);
  taniYaz("sahne", [...m].map(([k, a]) => `${k} → ${a.ses?.name ?? "ses yok"} ${a.pitch}`).join(" · ") || `${adlar.length} satır, konuşan yok (tek ses)`);
  return m;
}
/** PM-132 md. 2b: dinlerken ekranda konuşanın adı (öğrenci "Sen", karakter adı, yoksa içerikteki ad) */
/** Adın bir sözcüğü (unvan hariç) sonra gelecek seçeneklerde geçiyorsa ad cevabı verir (RQ-Ş18; inceleme #274 Ö-3, 2. tur P1-A) */
export const adCevapMi = (ad: string, secenekler: string) => { const k = secenekler.split(/[^\p{L}]+/u); return ad.split(/[^\p{L}.]+/u).some((w) => w.length > 2 && !/^(herr|frau|dr\.)$/i.test(w) && k.includes(w)); };
export const konusanAdi = (kim: string): string => (OGRENCI.test(kim.trim()) ? "Sen" : kim === "karsi" ? "Karşındaki" : kim === ANLATICI ? "Anlatıcı" : kim === BILINMEYEN ? "Başka biri" : karakterler.find((c) => c.id === kim)?.name ?? kim);

/**
 * Tanılama (PM-142 md. 2.4): son sahnenin ses atamaları ve son tanıma hatasının ham metni cihazda saklanır;
 * Ben → Tanılama tek ekranda gösterir (sahibinin tek ekran görüntüsü kök nedeni göstersin).
 */
export interface Tani { sahne?: string; hata?: string }
const TANI_KEY = "dw2-tani";
export function taniOku(): Tani { try { return JSON.parse(localStorage.getItem(TANI_KEY) || "{}") as Tani; } catch { return {}; } }
function taniYaz(k: keyof Tani, v: string) { try { localStorage.setItem(TANI_KEY, JSON.stringify({ ...taniOku(), [k]: v })); } catch { /* özel kip */ } }
const hamHata = (e: unknown) => String((e as any)?.message ?? (e as any)?.error ?? e).slice(0, 160);

function voiceFor(lang: "de" | "tr"): SpeechSynthesisVoice | undefined {
  const vs = cihazSesleri();
  const pref = lang === "de" ? ["de-DE", "de-AT", "de"] : ["tr-TR", "tr"];
  for (const p of pref) { const v = vs.find((x) => x.lang.replace("_", "-").startsWith(p)); if (v) return v; }
  return undefined;
}

/**
 * Hız ölçümü (Profil → Ses ve mikrofon): aynı cümle normal ve yavaş çalınır, onstart→onend süresi ses adına göre saklanır.
 * Ölçülmemiş ses için davranış değişmez; ölçülmüş ve yavaşlamayan ses için `speak` yavaşlayan sese ya da gruplu okumaya düşer.
 */
/** `gecikmeMs`: ısıtılmış seste tek sözcüğün başlama gecikmesi; `kademe`: üç yavaş kademenin süresi (oran → ms; PM 7061304527 Bulgu 1) */
export interface HizOlcum { normalMs: number; yavasMs: number; rate: number; gecikmeMs?: number; kademe?: Record<string, number> }
const HIZ_KEY = "dw2-ses-hiz";
export function hizKaydi(): Record<string, HizOlcum> {
  try { const k = JSON.parse(localStorage.getItem(HIZ_KEY) || "{}") as Record<string, HizOlcum>; return Object.fromEntries(Object.entries(k).filter(([, o]) => gecerliOlcum(o))); } catch { return {}; }
}
export function hizKaydet(ad: string, o: HizOlcum) { if (!gecerliOlcum(o)) return; try { const k = hizKaydi(); k[ad] = o; localStorage.setItem(HIZ_KEY, JSON.stringify(k)); } catch { /* özel kip: ölçüm yalnız ekranda kalır */ } }
export const hizOrani = (o: HizOlcum) => o.yavasMs / Math.max(1, o.normalMs);
/** Ölçüm anahtarı: kimlik (aynı adlı iki ses ayrı ölçülür), yoksa ad */
export const sesAnahtar = (v: { name: string; voiceURI?: string }) => v.voiceURI || v.name;
/** true: ölçüldü ve yavaşlamıyor; false: ölçüldü ve yavaşlıyor; undefined: ölçülmedi */
/** PM 7043447488-1: iki süreden biri 0,3 sn'nin altındaysa ses çalmamış demektir; ölçüm sayılmaz (kayıt yok, hüküm yok) */
export const OLCUM_ALT_MS = 300;
export const gecerliOlcum = (o: { normalMs: number; yavasMs: number }) => o.normalMs >= OLCUM_ALT_MS && o.yavasMs >= OLCUM_ALT_MS;
export function yavasliyorMu(ad: string): boolean | undefined { const o = hizKaydi()[ad]; return o && gecerliOlcum(o) ? hizOrani(o) >= ORAN_ESIK : undefined; }
/** Tek cümleyi verilen ses ve hızla çalar; onstart→onend milisaniyesi (onstart hiç gelmezse çağrı→onend; zaman aşımında null) */
export function olcCal(text: string, ses: SpeechSynthesisVoice | undefined, rate: number): Promise<number | null> {
  if (!ttsAvailable()) return Promise.resolve(null);
  // stopSpeaking ya da yeni bir speak ölçümü geçersiz kılar (yarıda kesilen çalma ölçüm sayılmaz; inceleme #162 P2)
  const no = ++konusmaNo;
  const yt = sesYolu() === "yerel" ? yerelTts() : undefined;
  if (yt) {
    // yerel yolda başlama olayı yok (eklentinin iOS tarafı yalnız bitişi bildirir): çağrıdan bitişe. Yavaş kademede uygulamanın
    // gerçekten okuduğu biçim ölçülür: parçalar ve aralarındaki duraklar (YAVAS_PLAN)
    const v = ses ?? voiceFor("de");
    const plan = rate < RATE.normal ? yavasParcalar(sesMetni(text), rate) : { parcalar: [sesMetni(text)], araMs: 0 };
    const t0 = performance.now();
    return (async () => {
      for (let i = 0; i < plan.parcalar.length; i++) {
        if (i > 0) { await new Promise((r) => setTimeout(r, plan.araMs)); if (no !== konusmaNo) return null; }
        if (!(await soyleYerel(yt, plan.parcalar[i]!, "de-DE", v, rate)) || no !== konusmaNo) return null;
      }
      return performance.now() - t0;
    })();
  }
  speechSynthesis.cancel();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(sesMetni(text));
    u.lang = "de-DE"; if (ses) u.voice = ses; else { const v = voiceFor("de"); if (v) u.voice = v; }
    u.rate = rate;
    const t0 = performance.now(); let bas: number | null = null; let fin = false;
    const bit = (ok: boolean) => { if (fin) return; fin = true; speakingN = Math.max(0, speakingN - 1); res(ok && no === konusmaNo ? performance.now() - (bas ?? t0) : null); };
    u.onstart = () => { bas = performance.now(); };
    u.onend = () => bit(true); u.onerror = () => bit(false);
    speakingN++;
    speechSynthesis.speak(u);
    setTimeout(() => bit(false), 30000);
  });
}
/**
 * Başlangıç gecikmesi (PM 7061304527 Bulgu 1 b, d): ses önce bir kez ısıtılır, sonra tek sözcük okunur. Yerel yolda
 * başlama olayı olmadığından tek sözcüğün çağrı→bitiş süresi gecikme sayılır (konuşmanın kendisi birkaç yüz ms; üst sınır).
 * Tarayıcı yolunda çağrı→onstart. Çalmazsa null.
 */
export async function olcGecikme(ses: SpeechSynthesisVoice | undefined): Promise<number | null> {
  if (!ttsAvailable()) return null;
  if ((await olcCal("Ja.", ses, RATE.normal)) === null) return null;
  const no = konusmaNo;
  if (sesYolu() === "yerel") return olcCal("Ja.", ses, RATE.normal);
  speechSynthesis.cancel();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance("Ja.");
    u.lang = "de-DE"; if (ses) u.voice = ses; u.rate = RATE.normal;
    const t0 = performance.now(); let fin = false;
    const bit = (ms: number | null) => { if (fin) return; fin = true; speakingN = Math.max(0, speakingN - 1); res(no === konusmaNo ? ms : null); };
    u.onstart = () => bit(performance.now() - t0); u.onend = () => bit(performance.now() - t0); u.onerror = () => bit(null);
    speakingN++; speechSynthesis.speak(u); setTimeout(() => bit(null), 10000);
  });
}
/**
 * Yavaşlamayan sesin yerine: aynı cinsten (cinsi bilinmiyorsa yine cinsi bilinmeyen), ölçülmüş ve yavaşlayan Almanca ses.
 * `dolu`: sahnedeki öteki konuşanların sesleri — yedek onlardan biri olamaz (PM-064: aynı sahnede iki konuşan aynı sesi almaz;
 * inceleme #162 P1-2). Uygun ses yoksa undefined (gruplu okumaya düşülür).
 */
export function yavaslayanSes(yerine: SpeechSynthesisVoice | undefined, dolu: ReadonlySet<string> = new Set()): SpeechSynthesisVoice | undefined {
  const cins = yerine ? sesCinsi(yerine) : null;
  return cihazSesleri().find((v) => almancaMi(v) && sesAnahtar(v) !== (yerine && sesAnahtar(yerine)) && !dolu.has(v.name) && yavasliyorMu(sesAnahtar(v)) === true && sesCinsi(v) === cins);
}
/**
 * Hiçbir ses yavaşlamıyorsa: cümle kelime gruplarına (noktalama, en çok 3 kelime) bölünür, aralarına duraklama konur.
 * Sıra sayısı ("3.") ve kısaltma ("Dr.", "z.", "B.") noktası grup sınırı değildir (inceleme #162 P2).
 */
const NOKTA_SINIR_DEGIL = /^(\d+|[A-Za-zÄÖÜäöü]{1,3})\.$/;
export function kelimeGruplari(t: string, enCok = 3): string[] {
  const out: string[] = []; let grup: string[] = [];
  const bitir = () => { if (grup.length) out.push(grup.join(" ")); grup = []; };
  for (const k of t.split(/\s+/).filter(Boolean)) {
    grup.push(k);
    const sinir = /[,;:!?]$/.test(k) || (k.endsWith(".") && !NOKTA_SINIR_DEGIL.test(k));
    if (sinir || grup.length >= enCok) bitir();
  }
  bitir();
  return out;
}
export const GRUP_ARA_MS = 350;
/** Kabuk yolunda tek çağrının en uzun metni (harf); normal hızda ≈ 14 sn */
export const PARCA_EN_COK = 200;
/** Cümle sınırlarında (. ! ?) böler; sınırı aşan uzun cümle virgüllerden, o da yetmezse sözcük sınırından bölünür */
export function cumleParcalari(t: string, enCok = PARCA_EN_COK): string[] {
  const out: string[] = []; let c: string[] = [];
  const bitir = () => { if (c.length) out.push(c.join(" ")); c = []; };
  for (const k of t.split(/\s+/).filter(Boolean)) {
    c.push(k);
    const uzun = c.join(" ").length;
    if ((/[!?]$/.test(k) || (k.endsWith(".") && !NOKTA_SINIR_DEGIL.test(k))) || (uzun >= enCok * 0.6 && /[,;:]$/.test(k)) || uzun >= enCok) bitir();
  }
  bitir();
  return out;
}
/**
 * PM 7061304527, 7061337043: kabukta (AVSpeechSynthesizer; eklenti rate × 0,5 gönderir) yerel hız 0,30'un altında premium
 * seslerde doyuyor; üç kademe cihazda ayırt edilmiyordu. Kabuk yolunda kademeyi duraklar ayırır: Biraz yavaş yalnız noktalamada,
 * Yavaş en çok üç kelimelik gruplarda, Çok yavaş sözcük sözcük. Hedef süre oranı ×1,2 / ×1,45 / ×1,75 (cihazda ölçülür).
 * Tarayıcı yolu değişmez (ölçüme bağlı yedek ses / gruplu okuma).
 */
export const YAVAS_PLAN: Record<YavasOran, { enCok: number; araMs: number }> = { 0.85: { enCok: Infinity, araMs: 250 }, 0.75: { enCok: 3, araMs: 350 }, 0.6: { enCok: 1, araMs: 300 } };
export function yavasParcalar(t: string, oran: number): { parcalar: string[]; araMs: number } {
  const p = YAVAS_PLAN[oran as YavasOran];
  return p ? { parcalar: kelimeGruplari(t, p.enCok), araMs: p.araMs } : { parcalar: [t], araMs: 0 };
}

/**
 * Seslendirmeden önce gösterim yer tutucuları temizlenir (D-061): ad girilmemişse "(adın)" okunmaz; hitap seçilmemişse
 * "Herr/Frau" gibi çift biçimin ilki okunur. (Metin ekranda kişiselleştirilmiş hâliyle gelir.)
 */
/** Alıştırma maddesinin başındaki harf etiketi ("a – Hallo!", "b2 – Guten Tag.") okunmaz; sesli harf dizisi ("a – e – i") etiket değildir */
const MADDE_ETIKETI = /^\s*[a-z]\d?\s+[–—-]\s+(?=[\p{Lu}„"«(])/u;
export function sesMetni(t: string, lang: "de" | "tr" = "de"): string {
  // K-126: okunamayan dizi (harf yılanı, "ipucu → cevap" maddesinin ipucu, madde numarası) sese gitmez; Türkçe parça Almanca sesle okunmaz
  return okunurMetin(t, lang === "de").replace(MADDE_ETIKETI, "").replace(/\s*\((?:adın|ülken|şehrin|yaşın|dillerin|mesleğin|hobin|medeni durumun)\)/g, "").replace(/(\p{Lu}\p{Ll}+)\/(\p{Lu}\p{Ll}+)/gu, "$1").replace(/\s+([,.!?])/g, "$1").replace(/\s{2,}/g, " ").trim();
}
/**
 * #58 B7: "Dinlemeye başlangıç hızı" (Profil) gerçekten etkili. Yavaş seçiliyse normal hızda istenen her Almanca cümle
 * bu oturumda İLK kez yavaş (RATE.slow) çalınır, tekrarında normal hızda. İçeriğin belirttiği doğal/hızlı basamaklar
 * (LS-8.1) ve açık "Yavaş" düğmesi değişmez.
 */
let baslangic: "slow" | "normal" = "normal";
const calindi = new Set<string>();
export function setBaslangicHizi(s: "slow" | "normal") { baslangic = s; }
export const baslangicYavas = () => baslangic === "slow";
/**
 * Bu metin (ya da çok satırlı dizinin anahtarı) için ilk çalma hızı. Yalnızca başlangıç Yavaş iken "çalındı" sayar
 * (Normal'de dinlenen cümle sonra Yavaş'a geçilince yine bir kez yavaş gelir; inceleme #77 P2).
 */
export function ilkHiz(text: string, speed: Speed = "normal"): Speed {
  if (baslangic !== "slow") return speed;
  const k = text.trim();
  const ilk = !calindi.has(k);
  calindi.add(k);
  return speed === "normal" && ilk ? "slow" : speed;
}
/** Kabukta robotlaşmayan en düşük hız (eklentiye; AVSpeech 0,15) */
export const RATE_TABAN = 0.3;
/** Yavaş düğmesi hoparlörden en az bu kadar uzun sürsün (tek kelimede de duyulur fark) */
export const YAVAS_FARK = 1.35;
/** Bir alt yavaş kademesi (0,6 → 0,5 → 0,4; en altta 0,4) */
export const altKademe = (r: number): number => { const i = (YAVAS_SECENEK as readonly number[]).indexOf(r); return YAVAS_SECENEK[Math.min(i < 0 ? 1 : i + 1, YAVAS_SECENEK.length - 1)]!; };
/** Oranın durak planı: oranın altında kalmayan en yakın kademe; hiçbiri değilse en alttaki (sözcük sözcük) */
export const kademeOf = (r: number): number => (YAVAS_SECENEK as readonly number[]).find((k) => r >= k - 1e-9) ?? YAVAS_SECENEK[YAVAS_SECENEK.length - 1]!;
/**
 * Kabuk yolunda gerçek hızın okuma planı: kademenin parçaları; gerçek hız kademenin altındaysa (Yavaş = bir alt kademe, en altta
 * RATE_TABAN'a inen hız) duraklar da aynı oranda uzar. Böylece Yavaş'ın süresi her yerde hızla birlikte uzar, durakla seyrelmez
 * (inceleme #333 2. tur P1-2': en alt kademede cümle oranı 1,27 kalıyordu).
 */
export function yavasOkuma(t: string, yr: number): { parcalar: string[]; araMs: number } {
  const k = kademeOf(yr), p = yavasParcalar(t, k);
  return { parcalar: p.parcalar, araMs: Math.round(p.araMs * Math.max(1, k / yr)) };
}
/** Hoparlöre şimdi basılsa yavaş mı çalar (başlangıç hızı Yavaş ve bu metin bu oturumda henüz çalınmadı) */
export const hoparlorYavasMi = (text: string): boolean => baslangic === "slow" && !calindi.has(sesMetni(text).trim());
/**
 * PM kararı (inceleme #333 P1-2/P1-3; #58 B7'yi günceller): Yavaş düğmesi her zaman, hoparlörün o an çaldığından bir kademe yavaştır.
 * Başlangıç hızı Normal → hoparlör normal, Yavaş = seçili kademe. Başlangıç hızı Yavaş → hoparlör ilk çalışta seçili kademe (B7 korunur),
 * Yavaş = bir alt kademe; tek kelimede de oran ≥ YAVAS_FARK olsun diye gerektiğinde gerçek hız düşer (taban RATE_TABAN). Seçili kademe ezilmez.
 */
export function dugmeHizi(dugme: "normal" | "yavas", text: string, speed: Speed = "normal"): { speed: Speed; kesin: boolean; oran?: number } {
  if (dugme === "normal") return { speed, kesin: false };
  if (!hoparlorYavasMi(text)) return { speed: "slow", kesin: true, oran: RATE.slow };
  return { speed: "slow", kesin: true, oran: Math.max(RATE_TABAN, Math.min(altKademe(RATE.slow), RATE.slow / YAVAS_FARK)) };
}
/** Satır satır çalınan diyalog/dinleme: hız bütün dizi için bir kez belirlenir (satırlar arasında karışmaz; inceleme #77 P2) */
export async function speakDizi(lines: { de: string; speed?: Speed; kim?: string }[], speed: Speed = "normal", ara = 0, iptal?: () => boolean, onSatir?: (i: number) => void): Promise<void> {
  const ilk = ilkHiz(lines.map((l) => l.de).join("\n"), "normal") === "slow";
  // sahne: konuşanlar birlikte, sesler gelince bir kez atanır (yavaşta da aynı sesler). Konuşanı olan dizide konuşansız satır "Başka biri"
  if (lines.some((l) => l.kim)) lines = lines.map((l) => ({ ...l, kim: konusanKimi(l.kim) }));
  const sahne = await sahneHazirla(lines.map((l) => l.kim));
  for (const [i, l] of lines.entries()) {
    if (iptal?.()) return;
    onSatir?.(i);
    const sp = l.speed ?? speed;
    const kendi = l.kim ? sahne.get(l.kim) : undefined;
    // yavaşta yedek ses sahnedeki öteki konuşanların sesine düşmesin (inceleme #162 P1-2)
    const dolu = new Set([...sahne.values()].map((a) => a.ses?.name).filter((x): x is string => !!x && x !== kendi?.ses?.name));
    await speak(l.de, "de", ilk && sp === "normal" ? "slow" : sp, true, kendi, dolu);
    if (ara) await new Promise((r) => setTimeout(r, ara));
  }
}
/**
 * `kesin`: hız olduğu gibi (seviye ölçümü, dizi içindeki satır); yoksa başlangıç hızı kuralı uygulanır.
 * `kim`: konuşan (karakter kimliği ya da adı) ya da hazır atama; Almanca bölümler o sesle ve perdeyle okunur (PM-064).
 * "Yavaş" yalnızca `rate`i düşürür; ses ve perde değişmez.
 */
export async function speak(text: string, lang: "de" | "tr" = "de", speed: Speed = "normal", kesin = false, kim?: string | Atama, dolu?: ReadonlySet<string>, oran?: number): Promise<void> {
  const atama: Atama | undefined = typeof kim === "string" ? konusanAta([kim]).get(kim) : kim;
  if (!ttsAvailable()) return;
  text = sesMetni(text, lang);
  if (!text) return; // K-126: okunacak bir şey kalmadı (yalnız harf yılanı): sessiz
  if (lang === "de" && !kesin) speed = ilkHiz(text, speed);
  const yt = sesYolu() === "yerel" ? yerelTts() : undefined;
  if (!yt) speechSynthesis.cancel();
  // konuşma kimliği beklemeden önce alınır: tanıma kapanırken gelen durdurma bu konuşmayı da iptal eder (inceleme #335 P2)
  const iptalNo = ++konusmaNo;
  // yavaşın gerçek hızı: düğmenin istediği oran (dugmeHizi) ya da seçili kademe
  const yr = speed === "slow" ? (oran ?? RATE.slow) : RATE[speed];
  // açık kalmış tanıma oturumu seslendirmeyi susturur (PM P0-8)
  if (yt && sttYolu() === "yerel" && !listening) { await tanimaKapat(); if (iptalNo !== konusmaNo) return; }
  // K-27c: cümle kitabın kaydında varsa oradan çalınır (yavaşta 0,75; perde korunur); yoksa bugünkü yol (cihaz sesi)
  if (lang === "de") {
    kesitDur();
    if (await kesitCal(text, { hiz: speed === "slow" ? KESIT_YAVAS : 1, kim: typeof kim === "string" ? kim : undefined, iptal: () => iptalNo !== konusmaNo })) return;
    if (iptalNo !== konusmaNo) return;
    kesitCihazSay();
  }
  for (const seg of splitForSpeech(text, lang)) {
    const de = seg.lang === "de";
    const av = de && atama?.ses ? sesBul(atama.ses) : undefined;
    let v = av ?? voiceFor(seg.lang);
    let gruplu = false;
    // PM 7042161522-1: ölçülmüş ve yavaşlamayan ses → aynı cinsten yavaşlayan ses; o da yoksa gruplu okuma (tarayıcı yolu)
    if (!yt && de && speed === "slow" && v && yavasliyorMu(sesAnahtar(v)) === false) {
      const y = yavaslayanSes(v, dolu);
      if (y) v = y; else gruplu = true;
    }
    // kabuk yolunda yavaş her zaman kademenin planıyla (YAVAS_PLAN): aynı ses, duraklar
    // kabukta yavaş olmayan hızda da uzun metin cümle cümle (inceleme #335 3. tur): hiçbir tek çağrı ~20 sn'yi geçmez, her parça bitişi ilerleme olayıdır
    const plan = yt && de && speed === "slow" ? yavasOkuma(seg.text, yr) : yt ? { parcalar: cumleParcalari(seg.text), araMs: 0 } : { parcalar: gruplu ? kelimeGruplari(seg.text) : [seg.text], araMs: GRUP_ARA_MS };
    const parcalar = plan.parcalar;
    for (let i = 0; i < parcalar.length; i++) {
      if (iptalNo !== konusmaNo) return;
      if (i > 0) {
        await new Promise((r) => setTimeout(r, plan.araMs));
        // duraklama içinde durdurulduysa ya da yeni konuşma başladıysa sonraki grup okunmaz (inceleme #162 P1-1)
        if (iptalNo !== konusmaNo) return;
      }
      const dil = de ? "de-DE" : "tr-TR", hiz = de ? yr : 1, perde = de && atama ? atama.pitch : undefined;
      if (yt) { if (await soyleYerel(yt, parcalar[i]!, dil, v, hiz, perde)) ilerle(); }
      else await soyle(parcalar[i]!, dil, v, hiz, perde);
    }
  }
}
/** Atanan sesin cihazdaki nesnesi: önce kimlik (voiceURI; aynı adlı iki ses olabilir), sonra ad */
export const sesBul = (s: { name: string; voiceURI?: string }): SpeechSynthesisVoice | undefined =>
  (s.voiceURI ? cihazSesleri().find((x) => x.voiceURI === s.voiceURI) : undefined) ?? cihazSesleri().find((x) => x.name === s.name);
/** Yerel seslendirme: söz bitince (ya da durdurulunca) çözülür; hata olursa false (sessizce geçilir) */
async function soyleYerel(yt: YerelTts, text: string, lang: string, v: SpeechSynthesisVoice | undefined, rate: number, pitch?: number): Promise<boolean> {
  const sira = (v as unknown as { sira?: number } | undefined)?.sira;
  const isaret = Symbol("tts"); yerelAktif.add(isaret);
  // eklenti bitişi bildirmezse de akış kilitlenmez: web yoluyla aynı güvenlik zaman aşımı (inceleme #164 P2)
  // tek kural (inceleme #335 3. tur): her yerel çağrının sınırı da beklenen süre × 2 + 4 sn (metin uzunluğu ve hızdan)
  const sure = 2 * ((text.length * MS_HARF) / Math.min(1, rate)) + 4000;
  try {
    const konus = yt.speak({ text, lang, rate, pitch: pitch ?? 1, volume: 1, ...(sira !== undefined ? { voice: sira } : {}), category: "playback", queueStrategy: 0 }).then(() => true, () => false);
    return await Promise.race([konus, new Promise<boolean>((r) => setTimeout(() => r(false), sure))]);
  } finally { yerelAktif.delete(isaret); }
}
/**
 * PM P0-8 / inceleme #335 P1-1 (PM kararı): Dinle düğmesinin gözcüsü. Sabit 8 sn yok: sınır = beklenen süre × 2 + 4 sn; beklenen süre
 * speak'in gerçekten kullanacağı hızdan (ilk dinlemede başlangıç Yavaş ise yavaş) ve durak planından. Çalma ilerledikçe (tarayıcıda
 * başlangıç/sözcük/bitiş olayı, kabukta parça bitişi) sınır yenilenir. Sınır dolarsa çalma durdurulur: hiç ilerleme olayı gelmediyse
 * "calinamadi", geldiyse yalnız düğme sıfırlanır ("sifirlandi"). Başka bir çalma ya da durdurma gelirse gözcü bırakır ("durdu").
 */
const ilerlemeDinle = new Set<() => void>();
const ilerle = () => { for (const f of ilerlemeDinle) f(); };
export const MS_HARF = 70;
export function beklenenSureMs(text: string, speed: Speed = "normal", kesin = false, oran?: number): number {
  const t = sesMetni(text);
  const s: Speed = !kesin && speed === "normal" && baslangic === "slow" && !calindi.has(t.trim()) ? "slow" : speed;
  // yavaşın gerçek hızı: düğmenin oranı (dugmeHizi, D-129) ya da seçili kademe
  const r = s === "slow" ? Math.min(oran ?? RATE.slow, RATE.slow) : RATE[s];
  const plan = s === "slow" ? yavasParcalar(t, RATE.slow) : { parcalar: [t], araMs: 0 };
  // tarayıcı yolunda yavaşlamayan seste gruplu okuma: en kötü durumda her sözcük arası bir durak
  const duraklar = s === "slow" ? Math.max(plan.parcalar.length - 1, t.split(/\s+/).length - 1) * Math.max(plan.araMs, GRUP_ARA_MS) : 0;
  return 2 * ((t.length * MS_HARF) / Math.min(1, r) + duraklar) + 4000;
}
export type GozcuSonuc = "bitti" | "calinamadi" | "sifirlandi" | "durdu";
export function gozcuyleCal(text: string, speed: Speed = "normal", kim?: string | Atama, sinir?: number, kesin = false, oran?: number): Promise<GozcuSonuc> {
  const sn = sinir ?? beklenenSureMs(text, speed, kesin, oran);
  return new Promise<GozcuSonuc>((res) => {
    let ilerledi = false, bitti = false, t: ReturnType<typeof setTimeout> | undefined;
    const kapat = (x: GozcuSonuc) => { if (bitti) return; bitti = true; clearTimeout(t); ilerlemeDinle.delete(f); res(x); };
    const kur = () => { clearTimeout(t); t = setTimeout(() => { if (konusmaNo !== no) return kapat("durdu"); stopSpeaking(); kapat(ilerledi ? "sifirlandi" : "calinamadi"); }, sn); };
    // KAPI toplu t: WebKit konuşma olaylarını eşzamanlı yayar (cancel → süren sözün end'i, speak → yeni sözün start'ı), yani f
    // speak() dönmeden çağrılabilir. `no` o an henüz yok (eskiden const: TDZ, "Cannot access before initialization"); speak'in
    // kimliği öncekinin bir fazlasıdır: arttırmadan önceki olay (eski sözün iptali) sayılmaz, sonraki (yeni sözün başlangıcı) sayılır.
    const once = konusmaNo;
    let no: number | undefined;
    const f = () => { if (konusmaNo !== (no ?? once + 1)) return; ilerledi = true; kur(); };
    ilerlemeDinle.add(f);
    const p = speak(text, "de", speed, kesin, kim, undefined, oran);
    no = konusmaNo;   // speak kimliğini ilk await'ten önce alır
    kur();
    // parça güvenliği (soyleYerel) asılı parçayı bırakınca speak biter: hiçbir parça çalmadıysa yine "calinamadi"
    void p.then(() => kapat(konusmaNo !== no ? "durdu" : ilerledi ? "bitti" : "calinamadi"), () => kapat("calinamadi"));
  });
}
/** `speak` ya da `stopSpeaking` yeniden çağrılınca süren gruplu okuma kesilir */
let konusmaNo = 0;
function soyle(text: string, lang: string, v: SpeechSynthesisVoice | undefined, rate: number, pitch?: number): Promise<void> {
  return new Promise<void>((res) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    if (v) u.voice = v;
    u.rate = rate;
    if (pitch !== undefined) u.pitch = pitch;
    speakingN++;
    let fin = false;
    const done = () => { if (fin) return; fin = true; speakingN = Math.max(0, speakingN - 1); res(); };
    u.onend = () => { ilerle(); done(); }; u.onerror = done;
    u.onstart = ilerle; u.onboundary = ilerle;
    speechSynthesis.speak(u);
    // bazı tarayıcılar onend göndermez: güvenlik zaman aşımı (yavaşta süre uzar)
    setTimeout(done, Math.min(30000, 1500 + (text.length * 120) / Math.min(1, rate)));
  });
}
export function stopSpeaking() {
  konusmaNo++; speakingN = 0; yerelAktif.clear();
  kesitDur();
  const yt = sesYolu() === "yerel" ? yerelTts() : undefined;
  if (yt) void yt.stop().catch(() => {}); else if (typeof window !== "undefined" && "speechSynthesis" in window) speechSynthesis.cancel();
}

const SR: any = typeof window !== "undefined" ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : undefined;
/** iPhone kabuğu: WKWebView'de tarayıcı tanıması yoksa v1'deki yerel eklenti (cihaz üstü tanıma) */
const NATIVE_SR = () => (globalThis as any).Capacitor?.Plugins?.SpeechRecognition;
export const sttAvailable = () => !!SR || !!NATIVE_SR();
const kabukta = () => !!(globalThis as any).Capacitor?.isNativePlatform?.();
/** Hangi tanıma yolu kullanılacak (PM 7017526063): kabukta her zaman önce iPhone'un kendi tanıması */
export const sttYolu = (): "yerel" | "tarayici" | "yok" => (kabukta() && NATIVE_SR() ? "yerel" : SR ? "tarayici" : NATIVE_SR() ? "yerel" : "yok");

/** Tanıma hatalarının türü ve Türkçe karşılığı (PM 7016783246-2 d): her birinde ne yapılacağı */
export type SttHata = "izin" | "mesgul" | "sessiz" | "hizmet" | "zaman" | "diger";
export function sttHataTuru(e: unknown): SttHata {
  const c = hamHata(e).toLowerCase();
  // iOS eklentisi kod vermez: tanıma hatası telefonun dilinde (Almanca), öbürleri sabit İngilizce metin (PM-137)
  if (/service-not-allowed|siri|diktier|dictation|deaktiviert|disabled|nicht verfügbar/.test(c)) return "hizmet";
  if (/not-allowed|permission|denied|notallowed|security/.test(c)) return "izin";
  if (/audio-capture|busy|in use|notreadable|already|ongoing|verwendet/.test(c)) return "mesgul";
  if (/no.speech|no match|nomatch|sessiz|keine sprache|nicht erkannt|cancel|abgebrochen/.test(c)) return "sessiz";
  if (/unavailable|not supported|stt_unavailable|network|netzwerk|verbindung|language-not-supported/.test(c)) return "hizmet";
  if (/timeout|zaman/.test(c)) return "zaman";
  return "diger";
}
export const STT_HATA_TR: Record<SttHata, string> = {
  izin: "Mikrofon izni yok. iPhone'da Einstellungen › Datenschutz & Sicherheit › Mikrofon ve Spracherkennung listelerinde bu uygulamanın anahtarını aç.",
  mesgul: "Mikrofonu başka bir uygulama kullanıyor (arama, kayıt, başka sekme). Onu kapatıp tekrar dene.",
  sessiz: "Ses gelmedi. Telefonu ağzına yaklaştır, biraz daha yüksek sesle söyle ve tekrar dene.",
  hizmet: "Konuşma tanıma şu an kullanılamıyor. iPhone'da Einstellungen › Allgemein › Tastatur › Diktierfunktion açık olmalı ve internet bağlı olmalı. Şimdilik yazarak cevapla.",
  zaman: "Tanıma zamanında bitmedi. Tekrar dene; olmazsa yazarak cevapla.",
  diger: "Mikrofon kullanılamadı. Tekrar dene ya da yazarak cevapla."
};
/** Öğrenciye görünen metin; "diger"de ham metin de yazılır (ekran görüntüsüyle iletilebilsin; PM-137 md. 1) */
export const sttHataMetni = (e: unknown) => { const t = sttHataTuru(e); return t === "diger" ? `${STT_HATA_TR.diger} (Kod: ${hamHata(e).slice(0, 100)})` : STT_HATA_TR[t]; };

/**
 * K-0 ("Sil, baştan söyle" kabukta çöküyordu): eklentinin (7.0.1, iOS) `stop`u ses motorunu durdurup hemen döner, tanıma görevi
 * bir süre daha yaşar. Hemen gelen `start` eski görevi iptal edip yeni motoru kurar; eski görevin kapanışı yeni motoru durdurur ve
 * paylaşılan isteği boşaltır (yerel tarafta zorunlu açma → uygulama kapanır). Bu yüzden kabukta: her eklenti çağrısı süre sınırlı
 * ve yakalanır, durdurmadan sonra görevin bitişi ("stopped" olayı) beklenir, yeni oturum öncekinin tam kapanmasını bekler.
 */
export const KAPANIS_MS = 800;
/** söz `ms` içinde çözülmezse `yedek` döner (asılı eklenti çağrısı akışı kilitlemez) */
function sinirli<T>(p: unknown, ms: number, yedek: T): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([Promise.resolve(p as T), new Promise<T>((r) => { t = setTimeout(() => r(yedek), ms); })]).finally(() => clearTimeout(t));
}
/** K-0: kabukta tek anda tek tanıma oturumu; her yeni oturum öncekinin sonucunu (kapanış dahil) bekler */
let yerelSira: Promise<void> = Promise.resolve();

/** Kabukta açık kalmış konuşma tanımayı kapatır (seslendirmeden önce ve tanıma bitince; PM P0-8). Eski eklentide sessizce geçer. */
async function tanimaKapat(N: any = NATIVE_SR()): Promise<void> {
  if (!N?.stop) return;
  try { const d = await sinirli<any>(N.isListening?.(), KAPANIS_MS, undefined); if (d && d.listening === false) return; await sinirli(N.stop(), KAPANIS_MS, undefined); } catch { /* eklenti yok ya da eski */ }
}
/** PM-209 Kod-2 (b): kapatma dokunuşundan sonra bu kadar daha dinlenir; son sözcük yutulmaz */
export const SON_DINLEME_MS = 600;
export interface Dinleme {
  /** olası metinler (en iyi ilk); iptal edilirse boş */
  result: Promise<string[]>;
  /** kapat: SON_DINLEME_MS daha dinler, sonra o ana kadar duyulanla biter */
  stop: () => void;
  /** sil: hemen durur, duyulan atılır (sonuç boş) */
  iptal: () => void;
}
/**
 * Almanca konuşma tanıma. `onAra` verilirse dinlerken tanınan metin anında bildirilir (PM-209 Kod-2 a); tarayıcıda ara sonuçlar,
 * kabukta eklentinin `partialResults` olayı (eklenti dinleyici desteklemiyorsa eski yol: yalnız sonuç). Desteklenmiyorsa hata
 * fırlatır; arayüz yazarak cevaba geçer.
 */
export function listenOnce(lang = "de-DE", maxMs = 9000, secenek: { onAra?: (t: string) => void } = {}): Dinleme {
  const { onAra } = secenek;
  if (sttYolu() === "yerel") {
    const N = NATIVE_SR();
    listening = true;
    const canli = !!onAra && typeof N.addListener === "function";
    let son: string[] = [], bitir: (() => void) | null = null, iptalEdildi = false, kapanis: ReturnType<typeof setTimeout> | undefined;
    // K-0: başladı mı (başlamadan gelen durdurma eklentiye gitmez), görev kendiliğinden bitti mi, kapanış ve görev sonu bekleyicisi
    let basladi = false, gorevBitti = false, kapaniyor: Promise<void> | null = null, gorevSonu: (() => void) | null = null;
    /** K-0: durdur, durdurmanın bittiğini ve tanıma görevinin kapandığını bekle (toplam en çok KAPANIS_MS); hata yutulur */
    const kapat = (): Promise<void> => (kapaniyor ??= (async () => {
      if (gorevBitti) return;
      const t0 = Date.now();
      try { await sinirli(N.stop?.(), KAPANIS_MS, undefined); } catch { /* durdurma hatası: mikrofon yine kapalıya döner */ }
      const kalan = KAPANIS_MS - (Date.now() - t0);
      // durdurmanın kendi "stopped" olayı söz çözülmeden gelir; ondan sonraki olay görevin bitişidir
      if (!gorevBitti && kalan > 0) await sinirli(new Promise<void>((r) => { gorevSonu = r; }), kalan, undefined);
    })());
    const onceki = yerelSira;
    // kabuk yolu (inceleme #117 P1-6): önce tanıma izni (verilmezse "izin"), sonra zaman aşımlı tanıma (takılı "Dinliyorum…" yok)
    const result = (async () => {
      const dinleyiciler: { remove?: () => unknown }[] = [];
      try {
        // K-0: önceki oturum (iptal edilen, "Sil, baştan söyle") tamamen kapanmadan yenisi açılmaz
        await onceki;
        if (iptalEdildi) return [];
        const izinli = (x: any) => !x || x.speechRecognition === undefined || x.speechRecognition === "granted";
        let pm: any = null; try { pm = await N.checkPermissions?.(); } catch { /* eski eklenti */ }
        if (!izinli(pm)) { const r = await N.requestPermissions?.(); if (!izinli(r)) throw new Error("not-allowed"); }
        if (iptalEdildi) return [];
        // önceki oturum açık kaldıysa ("Ongoing speech recognition") önce kapatılır (PM-137 md. 2)
        try { if ((await sinirli<any>(N.isListening?.(), KAPANIS_MS, undefined))?.listening) { await sinirli(N.stop(), KAPANIS_MS, undefined); await new Promise((r) => setTimeout(r, 300)); } } catch { /* eski eklenti */ }
        if (canli) {
          // ara sonuç kipi: start hemen döner; metin olaylarla gelir, dinleme "stopped" olayıyla, kapatmayla ya da süreyle biter
          const bitti = new Promise<void>((res) => { bitir = res; });
          try {
            dinleyiciler.push(await N.addListener("partialResults", (d: any) => { const m = (d?.matches ?? []) as string[]; if (m.length && !iptalEdildi) { son = m; onAra!(m[0] ?? ""); } }));
            dinleyiciler.push(await N.addListener("listeningState", (d: any) => {
              if (d?.status !== "stopped") return;
              if (gorevSonu) gorevSonu(); else if (!kapaniyor) gorevBitti = true;
              bitir?.();
            }));
          } catch { /* olay yoksa kapatma ya da süre bitirir */ }
          if (iptalEdildi) return [];
          await N.start({ language: lang, maxResults: 4, partialResults: true, popup: false });
          basladi = true;
          const zaman = setTimeout(() => bitir?.(), maxMs);
          try { await bitti; } finally { clearTimeout(zaman); }
          // K-0: dinleyiciler kalkmadan ve sıra bırakılmadan önce eklentinin durması ve görevin kapanması beklenir
          await kapat();
          return iptalEdildi ? [] : son;
        }
        // süre dolunca durdurulur ve eklentinin durdurma ile verdiği sonuç beklenir (atılmaz); zamanlayıcı her durumda temizlenir
        // ki bir sonraki oturumu yarıda kesmesin (inceleme #117 2. tur P1-A)
        const bas: Promise<any> = N.start({ language: lang, maxResults: 4, partialResults: false, popup: false });
        let zaman: ReturnType<typeof setTimeout> | undefined;
        const sure = new Promise<any>((res, rej) => {
          zaman = setTimeout(() => {
            try { void Promise.resolve(N.stop?.()).catch(() => {}); } catch { /* yok */ }
            void Promise.race([bas, new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 1500))]).then(res, rej);
          }, maxMs);
        });
        try {
          const r: any = await Promise.race([bas, sure]);
          return iptalEdildi ? [] : ((r && r.matches) || []) as string[];
        } finally { clearTimeout(zaman); }
      } catch (e) { if (iptalEdildi) return []; taniYaz("hata", `${new Date().toISOString().slice(5, 16)} UTC yerel: ${hamHata(e)}`); throw e; }
      finally {
        clearTimeout(kapanis);
        // K-0: dinleyicilerin kaldırılması beklenir (süre sınırlı); sonraki oturum eski dinleyicilerin olayını almaz
        await Promise.all(dinleyiciler.map((d) => { try { return sinirli(d.remove?.(), KAPANIS_MS, undefined).catch(() => {}); } catch { return undefined; } }));
        // PM P0-8: eklenti ilk sonuçta çözülür ama ses motoru ve playAndRecord oturumu açık kalır; açık kalınca sonraki seslendirme
        // duyulmuyordu. Sonuç ya da hata gelir gelmez tanıma durdurulur ve bitişi beklenir.
        await tanimaKapat(N);
        listening = false;
      }
    })();
    yerelSira = result.then(() => {}, () => {});
    // K-0: başlamadan gelen durdurma eklentiye gitmez (başlangıç sonrası `kapat` çalışır); kapat yalnız bir kez
    const durdur = () => {
      try { if (!canli) void sinirli(N.stop?.(), KAPANIS_MS, undefined).catch(() => {}); else if (basladi) void kapat(); } catch { /* yok */ }
      bitir?.();
    };
    return {
      result,
      stop: () => { clearTimeout(kapanis); kapanis = setTimeout(durdur, SON_DINLEME_MS); },
      iptal: () => { iptalEdildi = true; clearTimeout(kapanis); durdur(); }
    };
  }
  if (!SR) return { result: Promise.reject(new Error("stt_unavailable")), stop: () => {}, iptal: () => {} };
  const rec = new SR();
  rec.lang = lang; rec.interimResults = !!onAra; rec.maxAlternatives = 4; rec.continuous = false;
  let to: ReturnType<typeof setTimeout>, kapanis: ReturnType<typeof setTimeout> | undefined, iptalEdildi = false;
  const result = new Promise<string[]>((res, rej) => {
    let got: string[] = [], ara = "";
    rec.onresult = (e: any) => {
      const r = e.results[0];
      if (!r || r.isFinal !== false) { got = Array.from({ length: r?.length ?? 0 }, (_, i) => r[i].transcript as string); if (got[0]) onAra?.(got[0]); return; }
      // ara sonuç: o ana kadar duyulan (kesinleşmemiş) metin
      ara = Array.from(e.results as ArrayLike<any>).map((x: any) => x[0]?.transcript ?? "").join(" ").replace(/\s+/g, " ").trim();
      if (ara) onAra?.(ara);
    };
    rec.onerror = (e: any) => { listening = false; clearTimeout(to); clearTimeout(kapanis); if (iptalEdildi) return res([]); taniYaz("hata", `${new Date().toISOString().slice(5, 16)} UTC tarayıcı: ${e.error}`); e.error === "no-speech" || e.error === "aborted" ? res([]) : rej(new Error(e.error || "stt_error")); };
    // kesin sonuç gelmeden bittiyse (kapatma) o ana kadar duyulan ara metin sonuç olur
    rec.onend = () => { listening = false; clearTimeout(to); clearTimeout(kapanis); res(iptalEdildi ? [] : got.length ? got : ara ? [ara] : []); };
  });
  listening = true;
  try { rec.start(); } catch (e) { listening = false; return { result: Promise.reject(e), stop: () => {}, iptal: () => {} }; }
  to = setTimeout(() => { try { rec.stop(); } catch {} }, maxMs);
  return {
    result,
    stop: () => { clearTimeout(kapanis); kapanis = setTimeout(() => { try { rec.stop(); } catch {} }, SON_DINLEME_MS); },
    iptal: () => { iptalEdildi = true; clearTimeout(kapanis); try { (rec.abort ?? rec.stop).call(rec); } catch {} }
  };
}

/** Kısa zil (mola başı/sonu); harici ses dosyası gerektirmez */
export function chime(kind: "start" | "end" = "end") {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const notes = kind === "end" ? [659.25, 880] : [880, 659.25];
    notes.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.18 + 0.5);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * 0.18); o.stop(ac.currentTime + i * 0.18 + 0.55);
    });
    setTimeout(() => ac.close(), 1500);
  } catch {}
}
