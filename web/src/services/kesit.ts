/**
 * K-27c: kesit çalar. Açık ünitenin kesit dosyasını raftan okur (cihazda saklanır; ağ yoksa son kopya) ve Almanca cümleyi
 * kitabın kaydındaki aralığından çalar. Kayıt bir kez çözülür ve aralık ÖRNEK HASSASİYETİYLE çalınır: tarayıcının kayıt içinde
 * sarması değişken bit hızlı dosyada yüzlerce milisaniye kayabilir (yarım kelime, komşu cümle), çözülmüş tamponda kaymaz.
 * Her başarısızlıkta (dosya yok, cümle yok, ses cihazda yok, ses bağlamı kapalı, çözme ya da çalma hatası) `false` döner: çağıran
 * bugünkü yolla (cihaz sesi) sürer; konsola hata yazılmaz. Hangi ünitenin kesit dosyası olduğu `kitap/ses/dizin.json`'dan okunur:
 * dizinde olmayan ünitenin dosyası istenmez (404 konsola düşmesin).
 */
import { z } from "zod";
import { kesitDizisi, type Kesit, type KesitDosyasi } from "../core/sesCoz.ts";
import { sesBaglami } from "./efekt.ts";
import { rafJson, rafVeri } from "./raf.ts";

const DizinSema = z.object({ paketler: z.record(z.string(), z.object({ dosya: z.string() })) });
export const KESIT_DIZINI = "kitap/ses/dizin.json";
const Sema = z.object({ kesitler: z.record(z.string(), z.array(z.object({ dosya: z.string(), bas: z.number(), bit: z.number(), adim: z.string().optional(), kim: z.string().optional(), son: z.string().optional() }))) });
export const kesitYolu = (seviye: string, unite: number) => `kitap/ses/kesit-${seviye.toLowerCase()}-u${String(unite).padStart(2, "0")}.json`;
/** Yavaş okuma hızı (perde korunur) */
export const KESIT_YAVAS = 0.75;

type Baglam = { seviye: string; unite: number };
let baglam: Baglam | null = null;
let dosya: KesitDosyasi | null = null;
/** Son çözülen kayıt (tek dosya tutulur: 95 saniyelik kayıt bellekte yaklaşık 30 MB) */
let cozuk: { yol: string; tampon: AudioBuffer } | null = null;
/** Çalmanın sonu: bitti, çalınamadı ya da durduruldu (durdurulan çalma yeniden denenmez, cihaz sesine de düşmez) */
type Sonuc = "tamam" | "hata" | "durdu";
let aktif: { bitir: (s: Sonuc) => void } | null = null;
/** Kesit dizini (oturumda bir kez okunur; okunamazsa sonraki ünitede yeniden denenir) */
let dizin: Promise<Record<string, { dosya: string }> | null> | null = null;
const dizinOku = () => {
  if (!dizin) {
    const p = rafJson(KESIT_DIZINI, DizinSema).then((d) => d?.paketler ?? null).catch(() => null);
    dizin = p;
    void p.then((d) => { if (!d && dizin === p) dizin = null; });
  }
  return dizin;
};
/** Bu oturumda okunan Almanca cümleler, kaynağına göre (yalnız bellekte) */
const sayac = { kesit: 0, cihaz: 0 };
export const kesitSayaci = (): Readonly<typeof sayac> => sayac;
export const kesitCihazSay = () => { sayac.cihaz++; };
export const kesitCaliyor = () => aktif !== null;

/** Ders ekranı açılınca ünitesini bildirir; kapanınca `null`. Dosya arka planda yüklenir, konuşmayı bekletmez. */
export function kesitBaglami(b: Baglam | null): void {
  if (b && baglam && b.seviye === baglam.seviye && b.unite === baglam.unite) return;
  baglam = b; dosya = null;
  if (!b) { cozuk = null; return; }
  const yol = kesitYolu(b.seviye, b.unite);
  void dizinOku()
    .then((d) => {
      // dizinde olmayan ünitenin kesit dosyası yoktur: istenmez (cihaz sesi)
      if (baglam !== b || !d || d[`${b.seviye.toLowerCase()}:${String(b.unite).padStart(2, "0")}`]?.dosya !== yol) return null;
      return rafJson(yol, Sema);
    })
    .then((d) => { if (baglam === b && d) dosya = d; })
    .catch(() => { /* raf yok: cihaz sesi */ });
}

export function kesitDur(): void {
  const a = aktif; aktif = null;
  a?.bitir("durdu");
}

const bekle = <T>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/** Kaydın çözülmüş hâli; ses bağlamı yoksa, dosya cihazda yoksa ya da çözülemezse `null` */
async function tampon(ac: AudioContext, yol: string): Promise<AudioBuffer | null> {
  if (cozuk?.yol === yol) return cozuk.tampon;
  try {
    const ham = await rafVeri(yol);
    if (!ham) return null;
    const t = await new Promise<AudioBuffer>((res, rej) => { const p = ac.decodeAudioData(ham, res, rej) as Promise<AudioBuffer> | undefined; if (p && typeof p.then === "function") p.then(res, rej); });
    cozuk = { yol, tampon: t };
    return t;
  } catch { return null; }
}

/** Aralığı tampondan çalar (örnek hassasiyeti; baş ve sonda 12 ve 30 ms yumuşatma: tık sesi olmaz) */
function tamponCal(ac: AudioContext, t: AudioBuffer, k: Kesit, hiz: number): Promise<Sonuc> {
  return new Promise<Sonuc>((res) => {
    let fin = false, z: ReturnType<typeof setTimeout> | undefined, src: AudioBufferSourceNode | undefined;
    const bitir = (ok: Sonuc) => {
      if (fin) return; fin = true;
      if (z) clearTimeout(z);
      try { src?.stop(); } catch { /* başlamadı */ }
      if (aktif?.bitir === bitir) aktif = null;
      res(ok);
    };
    try {
      const sure = Math.min(k.bit, t.duration) - k.bas;
      // aralık kaydın süresini aşıyorsa kayıt bu dosyanın değildir
      if (k.bit > t.duration + 0.5 || sure < 0.3) return res("hata");
      src = ac.createBufferSource(); const g = ac.createGain();
      src.buffer = t; src.playbackRate.value = hiz; src.connect(g); g.connect(ac.destination);
      const t0 = ac.currentTime + 0.02, son = t0 + sure / hiz;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + 0.012);
      g.gain.setValueAtTime(1, Math.max(t0 + 0.012, son - 0.03)); g.gain.linearRampToValueAtTime(0, son);
      src.onended = () => bitir("tamam");
      z = setTimeout(() => bitir("tamam"), (sure / hiz) * 1000 + 800);
      aktif = { bitir };
      src.start(t0, k.bas, sure);
    } catch { bitir("hata"); }
  });
}

/** Yavaş okuma için aralığın tek kanallı WAV'ı: ses öğesi hızı düşürürken perdeyi korur, aralık yine örnek hassasiyetindedir */
function wavParca(t: AudioBuffer, bas: number, bit: number): Blob {
  const hz = t.sampleRate, i0 = Math.max(0, Math.floor(bas * hz)), i1 = Math.min(t.length, Math.ceil(bit * hz)), n = Math.max(0, i1 - i0);
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const yaz = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  yaz(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); yaz(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); yaz(36, "data"); v.setUint32(40, n * 2, true);
  const kanal = Array.from({ length: t.numberOfChannels }, (_, c) => t.getChannelData(c));
  const yumusak = Math.min(Math.floor(0.012 * hz), n >> 1);
  for (let i = 0; i < n; i++) {
    let x = 0; for (const c of kanal) x += c[i0 + i] ?? 0;
    x /= kanal.length || 1;
    if (i < yumusak) x *= i / yumusak; else if (n - i <= yumusak) x *= (n - i) / yumusak;
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true);
  }
  return new Blob([v.buffer], { type: "audio/wav" });
}

function ogeyleCal(url: string, hiz: number, sureSn: number): Promise<Sonuc> {
  return new Promise<Sonuc>((res) => {
    let fin = false, z: ReturnType<typeof setTimeout> | undefined;
    const ses = new Audio();
    const bitir = (ok: Sonuc) => {
      if (fin) return; fin = true;
      if (z) clearTimeout(z);
      try { ses.pause(); } catch { /* yok */ }
      if (aktif?.bitir === bitir) aktif = null;
      res(ok);
    };
    aktif = { bitir };
    try {
      ses.preload = "auto"; ses.src = url;
      const p = ses as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
      p.preservesPitch = true; p.webkitPreservesPitch = true;
      ses.addEventListener("error", () => bitir("hata"));
      ses.addEventListener("ended", () => bitir("tamam"));
      ses.playbackRate = hiz;
      void ses.play().then(() => { if (!fin) z = setTimeout(() => bitir("tamam"), (sureSn / hiz) * 1000 + 1500); }, () => bitir("hata"));
    } catch { bitir("hata"); }
  });
}

async function birKesit(ac: AudioContext, k: Kesit, hiz: number, iptal?: () => boolean): Promise<Sonuc> {
  const t = await bekle(tampon(ac, k.dosya), 4000);
  // kayıt çözülürken durdurulduysa (yeni konuşma, durdur) hiç çalınmaz: iki ses üst üste gelmez
  if (iptal?.()) return "durdu";
  if (!t) return "hata";
  if (hiz >= 1) return tamponCal(ac, t, k, hiz);
  // yavaş: perde korunsun diye ses öğesiyle; öğe ÇALAMAZSA (dokunuş şartı) tampondan, perde biraz kalınlaşır. Durdurulan çalma
  // tampondan yeniden çalınmaz.
  let url: string | null = null;
  try {
    url = URL.createObjectURL(wavParca(t, k.bas, Math.min(k.bit, t.duration)));
    const s = await ogeyleCal(url, hiz, k.bit - k.bas);
    if (s !== "hata") return s;
  } catch { /* tampona düş */ } finally { if (url) { try { URL.revokeObjectURL(url); } catch { /* yok */ } } }
  if (iptal?.()) return "durdu";
  return tamponCal(ac, t, k, 0.85);
}

/**
 * Metnin bütün cümleleri kayıttan çalınabildiyse `true`. `hiz`: 1 ya da yavaşta `KESIT_YAVAS`. `iptal` doğru dönerse (yeni konuşma
 * başladı, durduruldu) çalma kesilir ve `true` döner: çağıran cihaz sesiyle yeniden okumaz.
 */
export async function kesitCal(metin: string, o: { hiz?: number; kim?: string | undefined; iptal?: () => boolean } = {}): Promise<boolean> {
  if (!baglam || !dosya) return false;
  const dizi = kesitDizisi(dosya, metin, { kim: o.kim });
  if (!dizi) return false;
  const ac = sesBaglami();
  if (!ac) return false;
  // ses bağlamı bir dokunuşla açılmış olmalı; kapalıysa bir kez sürdürmeyi dener, olmuyorsa cihaz sesi (sessiz "çalma" olmaz)
  const calisiyor = () => (ac.state as string) === "running";
  if (!calisiyor()) { await bekle(ac.resume().catch(() => undefined), 400); if (!calisiyor()) return false; }
  if (o.iptal?.()) return true;
  for (const [i, k] of dizi.entries()) {
    const s = await birKesit(ac, k, o.hiz ?? 1, o.iptal);
    // durduruldu: kesilir, cihaz sesiyle yeniden okunmaz
    if (o.iptal?.() || s === "durdu") return true;
    // ilk cümle çalınamadıysa cihaz sesi bütün metni okur; ortada kesildiyse baştan okutulmaz
    if (s === "hata") return i > 0;
  }
  sayac.kesit++;
  return true;
}
