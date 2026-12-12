/**
 * K-25a canlı sesli konuşma (isler YZ §3–5). Tek arayüz `SesliKonusma`; arkasında taşıyıcı:
 *   mikrofon → 16 kHz, 16 bit ham ses → 40 ms parçalar (`realtimeInput.audio`); bas-konuş (`activityStart` / `activityEnd`);
 *   gelen 24 kHz sesi sırayla çalma; `interrupted` gelince kuyruk boşalır; `goAway` ya da kopma → `sessionResumption.handle` ile
 *   yeniden bağlanma; 8 dakikada konuşmayı kendimiz bitiririz; ekrandan çıkınca `bitir()`.
 * Anahtar sunucudan (`/v1/ai/canli`); asıl anahtar istemcide yoktur. Bütün yan etkiler (soket, mikrofon, çalıcı, sunucu) bağımlılık
 * olarak verilir: birim testleri sahte soketle, deneme ekranı e2e'de `SahteKonusma` ile koşar.
 */
import { CANLI_ILK_SES_MS, CANLI_SINIR_SN, type CanliAnahtar, type CanliRolKarti, type CanliYanit } from "@dw/shared";

export type CanliKip = "kapali" | "baglaniyor" | "hazir" | "dinliyor" | "karsi_konusuyor" | "yeniden_baglaniyor" | "bitti";
export type CanliHataTur = "izin_yok" | "baglanti_yok" | "pay_doldu" | "ilk_ses_gelmedi" | "kesildi" | "sunucu";
export interface CanliHata { tur: CanliHataTur; ham: string }
export interface CanliOlaylar {
  baglandi?: (b: { model: string; ms: number; bicim?: "A" | "B" }) => void;
  /** öğrencinin konuşmasının yazısı (o turda biriken metin) */
  ogrenciYazisi?: (metin: string) => void;
  /** karşıdakinin konuşmasının yazısı (o turda biriken metin) */
  karsiYazisi?: (metin: string) => void;
  /** karşıdakinin sesi geldi; `ilkSesMs` öğrencinin sözü bitince (ya da açılışta) ilk sese kadar geçen süre */
  karsiKonusuyor?: (b: { ilkSesMs: number | null }) => void;
  yanitBitti?: () => void;
  kipDegisti?: (k: CanliKip) => void;
  hata?: (h: CanliHata) => void;
}
export interface SesliKonusma {
  readonly kip: CanliKip;
  baslat(kart: CanliRolKarti): Promise<void>;
  basildi(): void;
  birakildi(): void;
  bitir(): Promise<void>;
}

/* ---------- taşıyıcının bağımlılıkları ---------- */
export interface SoketBenzeri {
  readyState: number;
  send(veri: string): void;
  close(kod?: number, neden?: string): void;
  onopen: ((e: unknown) => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onclose: ((e: { code?: number; reason?: string }) => void) | null;
  onerror: ((e: unknown) => void) | null;
}
export interface Mikrofon { kapat(): void }
export interface Calici { ekle(pcm24k: Int16Array): void; bosalt(): void; kapat(): void }
export interface CanliBagimlilik {
  anahtarAl(kart: CanliRolKarti): Promise<CanliYanit>;
  bitisBildir(sureSn: number): Promise<unknown>;
  soketAc(url: string): SoketBenzeri;
  /** mikrofonu açar; ham örnekler (−1…1) ve örnekleme hızıyla çağırır. İzin reddinde `NotAllowedError` fırlatır. */
  mikrofonAc(ham: (ornek: Float32Array, hiz: number) => void): Promise<Mikrofon>;
  calici(): Calici;
  simdi?: () => number;
}

/* ---------- ses yardımcıları (saf) ---------- */
export const GIDEN_HIZ = 16_000;
export const PARCA_MS = 40;
export const PARCA_ORNEK = (GIDEN_HIZ * PARCA_MS) / 1000; // 640 örnek = 1.280 bayt
export const GELEN_HIZ = 24_000;

/** Ham örnekleri 16 kHz'e indirir (ortalama alarak), 16 bit tamsayıya çevirir ve tam 40 ms parçalar verir; artanı bekletir. */
export class ParcaBolucu {
  private bekleyen: number[] = [];
  private kesir = 0;
  constructor(private cik: (p: Int16Array) => void) {}
  ekle(ornek: Float32Array, hiz: number) {
    const oran = hiz / GIDEN_HIZ;
    if (oran <= 1) for (const x of ornek) this.bekleyen.push(x);
    else {
      let i = this.kesir;
      while (i < ornek.length) {
        const bas = Math.floor(i), son = Math.min(ornek.length, Math.floor(i + oran));
        let t = 0; for (let j = bas; j < son; j++) t += ornek[j]!;
        this.bekleyen.push(son > bas ? t / (son - bas) : ornek[bas]!);
        i += oran;
      }
      this.kesir = i - ornek.length;
    }
    while (this.bekleyen.length >= PARCA_ORNEK) {
      const p = new Int16Array(PARCA_ORNEK);
      for (let k = 0; k < PARCA_ORNEK; k++) { const v = Math.max(-1, Math.min(1, this.bekleyen[k]!)); p[k] = v < 0 ? v * 0x8000 : v * 0x7fff; }
      this.bekleyen.splice(0, PARCA_ORNEK);
      this.cik(p);
    }
  }
  sifirla() { this.bekleyen = []; this.kesir = 0; }
}

export function pcmBase64(p: Int16Array): string {
  const b = new Uint8Array(p.buffer, p.byteOffset, p.byteLength);
  let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function base64Pcm(veri: string): Int16Array {
  const s = atob(veri);
  const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Int16Array(b.buffer, 0, b.length >> 1);
}

/** Bağlantı kurulamadan kapanan soket ya da ağ hatası */
const ACIK = 1;

interface GelenIleti {
  setupComplete?: unknown;
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] };
    inputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
    generationComplete?: boolean; turnComplete?: boolean; interrupted?: boolean;
  };
  goAway?: { timeLeft?: string };
  sessionResumptionUpdate?: { newHandle?: string; resumable?: boolean };
  error?: { message?: string };
}

/** Gerçek taşıyıcı: Gemini canlı ses WebSocket'i (bas-konuş) */
export class CanliTasiyici implements SesliKonusma {
  kip: CanliKip = "kapali";
  private soket: SoketBenzeri | null = null;
  private mik: Mikrofon | null = null;
  private cal: Calici | null = null;
  private bolucu = new ParcaBolucu((p) => this.parcaGonder(p));
  private anahtar: CanliAnahtar | null = null;
  private tutamak: string | null = null;
  private basili = false;
  private hazir = false;
  private baslangic = 0;
  private basladi = false;
  private bekleyenIlkSes: number | null = null;
  private ilkSesSayaci: ReturnType<typeof setTimeout> | null = null;
  private sureSayaci: ReturnType<typeof setTimeout> | null = null;
  private ogrenciMetni = "";
  private karsiMetni = "";
  private yenidenDeneme = 0;
  private bitti = false;
  private bildirildi = false;
  constructor(private d: CanliBagimlilik, private o: CanliOlaylar = {}) {}

  private get simdi() { return (this.d.simdi ?? Date.now)(); }
  private kipYap(k: CanliKip) { if (this.kip === k) return; this.kip = k; this.o.kipDegisti?.(k); }
  private hataVer(tur: CanliHataTur, ham: string) { this.o.hata?.({ tur, ham }); void this.kapat(); }

  async baslat(kart: CanliRolKarti) {
    if (this.kip !== "kapali") return;
    this.kipYap("baglaniyor");
    // önce mikrofon: izin yoksa sunucuda oturum harcanmaz
    try {
      this.mik = await this.d.mikrofonAc((x, hiz) => { if (this.basili && this.hazir) this.bolucu.ekle(x, hiz); });
    } catch (e) {
      return this.hataVer("izin_yok", `${(e as Error).name || "Error"}: ${(e as Error).message || ""}`.trim());
    }
    if (this.bitti) { this.mik.kapat(); return; }
    let y: CanliYanit;
    try { y = await this.d.anahtarAl(kart); } catch (e) {
      const kod = (e as { code?: string }).code ?? "";
      // K-83: sunucu sağlayıcının nedenini (`ayrinti`) gönderdiyse ham hata onu gösterir
      const ayrinti = (e as { ayrinti?: unknown }).ayrinti;
      return this.hataVer(kod === "upstream_busy" || kod === "timeout" ? "baglanti_yok" : "sunucu", `${kod || (e as Error).name}: ${typeof ayrinti === "string" && ayrinti ? ayrinti : (e as Error).message}`);
    }
    if ("yedek" in y) return this.hataVer("pay_doldu", `pay_doldu: ${y.pay.dakika}/${y.pay.sinir_dk} dk`);
    if (this.bitti) return;
    this.anahtar = y;
    this.cal = this.d.calici();
    this.baglan();
  }

  private baglan() {
    const a = this.anahtar!;
    const t0 = this.simdi;
    let s: SoketBenzeri;
    try { s = this.d.soketAc(`${a.ws}?access_token=${encodeURIComponent(a.anahtar)}`); } catch (e) { return this.hataVer("baglanti_yok", String((e as Error).message)); }
    this.soket = s;
    this.hazir = false;
    s.onopen = () => {
      const setup = this.tutamak ? { ...a.setup, sessionResumption: { handle: this.tutamak } } : a.setup;
      s.send(JSON.stringify({ setup }));
    };
    s.onmessage = (e) => { void this.ileti(e.data, t0); };
    s.onerror = () => { /* onclose ardından gelir */ };
    s.onclose = (e) => {
      if (this.soket !== s || this.bitti) return;
      this.soket = null; this.hazir = false;
      // kurulmuş bir oturum koptu ve sürdürme tutamağı var: bir kez yeniden bağlan
      if (this.tutamak && this.basladi && this.yenidenDeneme < 2) { this.yenidenDeneme++; this.kipYap("yeniden_baglaniyor"); this.baglan(); return; }
      this.hataVer(this.basladi ? "kesildi" : "baglanti_yok", `close ${e.code ?? ""} ${e.reason ?? ""}`.trim());
    };
  }

  private async ileti(ham: unknown, t0: number) {
    const metin = typeof ham === "string" ? ham : ham instanceof Blob ? await ham.text() : ham instanceof ArrayBuffer ? new TextDecoder().decode(ham) : "";
    let m: GelenIleti;
    try { m = JSON.parse(metin) as GelenIleti; } catch { return; }
    if (m.error) return this.hataVer("sunucu", m.error.message ?? "error");
    if (m.setupComplete !== undefined) return this.kuruldu(t0);
    if (m.sessionResumptionUpdate?.newHandle) this.tutamak = m.sessionResumptionUpdate.newHandle;
    if (m.goAway) { this.yenidenBaglanGoAway(); return; }
    const sc = m.serverContent;
    if (!sc) return;
    if (sc.interrupted) { this.cal?.bosalt(); }
    if (sc.inputTranscription?.text) { this.ogrenciMetni += sc.inputTranscription.text; this.o.ogrenciYazisi?.(this.ogrenciMetni.trim()); }
    for (const p of sc.modelTurn?.parts ?? []) {
      if (!p.inlineData?.data) continue;
      if (this.kip !== "karsi_konusuyor") {
        if (this.ilkSesSayaci) { clearTimeout(this.ilkSesSayaci); this.ilkSesSayaci = null; }
        const ms = this.bekleyenIlkSes !== null ? this.simdi - this.bekleyenIlkSes : null;
        this.bekleyenIlkSes = null;
        this.karsiMetni = "";
        this.kipYap("karsi_konusuyor");
        this.o.karsiKonusuyor?.({ ilkSesMs: ms });
      }
      this.cal?.ekle(base64Pcm(p.inlineData.data));
    }
    if (sc.outputTranscription?.text) { this.karsiMetni += sc.outputTranscription.text; this.o.karsiYazisi?.(this.karsiMetni.trim()); }
    if (sc.generationComplete || sc.turnComplete) {
      if (this.kip === "karsi_konusuyor") { this.kipYap(this.basili ? "dinliyor" : "hazir"); this.o.yanitBitti?.(); }
    }
  }

  private kuruldu(t0: number) {
    this.hazir = true;
    const ilk = !this.basladi;
    this.o.baglandi?.({ model: this.anahtar!.model, ms: this.simdi - t0, bicim: this.anahtar!.bicim });
    this.kipYap(this.basili ? "dinliyor" : "hazir");
    if (!ilk) return;
    this.basladi = true;
    this.baslangic = this.simdi;
    this.sureSayaci = setTimeout(() => { void this.bitir(); }, (this.anahtar!.sinir_sn || CANLI_SINIR_SN) * 1000);
    // model öğrenciyi bekler: açılış cümlesini söyleten ilk ileti
    this.gonder({ realtimeInput: { text: this.anahtar!.acilis } });
    this.ilkSesBekle(this.simdi);
  }

  private ilkSesBekle(an: number) {
    this.bekleyenIlkSes = an;
    if (this.ilkSesSayaci) clearTimeout(this.ilkSesSayaci);
    this.ilkSesSayaci = setTimeout(() => { this.ilkSesSayaci = null; this.hataVer("ilk_ses_gelmedi", `ilk ses ${CANLI_ILK_SES_MS} ms içinde gelmedi`); }, CANLI_ILK_SES_MS);
  }

  private yenidenBaglanGoAway() {
    const s = this.soket;
    if (!s || !this.tutamak) return; // tutamak yoksa sunucu kapanınca kesildi sayılır
    this.soket = null; this.hazir = false;
    this.kipYap("yeniden_baglaniyor");
    try { s.close(1000, "goAway"); } catch { /* yok */ }
    this.baglan();
  }

  private gonder(x: unknown) { if (this.soket && this.soket.readyState === ACIK && this.hazir) this.soket.send(JSON.stringify(x)); }
  private parcaGonder(p: Int16Array) { this.gonder({ realtimeInput: { audio: { data: pcmBase64(p), mimeType: `audio/pcm;rate=${GIDEN_HIZ}` } } }); }

  basildi() {
    if (this.basili || !this.hazir || this.bitti) return;
    this.basili = true;
    this.cal?.bosalt(); // öğrenci söze girdi: karşıdakinin sesi susar
    this.ogrenciMetni = "";
    this.bolucu.sifirla();
    this.gonder({ realtimeInput: { activityStart: {} } });
    this.kipYap("dinliyor");
  }
  birakildi() {
    if (!this.basili) return;
    this.basili = false;
    this.gonder({ realtimeInput: { activityEnd: {} } });
    this.kipYap("hazir");
    if (this.hazir && !this.bitti) this.ilkSesBekle(this.simdi);
  }

  async bitir() { await this.kapat(); }

  private async kapat() {
    if (this.bitti) return;
    this.bitti = true;
    for (const t of [this.ilkSesSayaci, this.sureSayaci]) if (t) clearTimeout(t);
    this.ilkSesSayaci = this.sureSayaci = null;
    try { this.mik?.kapat(); } catch { /* yok */ }
    try { this.cal?.kapat(); } catch { /* yok */ }
    const s = this.soket; this.soket = null;
    try { s?.close(1000, "bitti"); } catch { /* yok */ }
    this.kipYap("bitti");
    if (this.basladi && !this.bildirildi) {
      this.bildirildi = true;
      try { await this.d.bitisBildir(Math.round((this.simdi - this.baslangic) / 1000)); } catch { /* sayaç yaklaşıktır */ }
    }
  }
}

/* ---------- tarayıcı bağımlılıkları ---------- */
type AC = typeof AudioContext;
const acSinifi = (): AC | null => (globalThis as { AudioContext?: AC; webkitAudioContext?: AC }).AudioContext ?? (globalThis as { webkitAudioContext?: AC }).webkitAudioContext ?? null;

export async function tarayiciMikrofon(ham: (x: Float32Array, hiz: number) => void): Promise<Mikrofon> {
  if (!navigator.mediaDevices?.getUserMedia) { const e = new Error("getUserMedia yok"); e.name = "NotSupportedError"; throw e; }
  const akis = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  const Sinif = acSinifi();
  if (!Sinif) { akis.getTracks().forEach((t) => t.stop()); throw new Error("AudioContext yok"); }
  const ac = new Sinif();
  await ac.resume().catch(() => undefined);
  const kaynak = ac.createMediaStreamSource(akis);
  // ScriptProcessor: WebKit dahil her yerde; 2.048 örnek ≈ 43 ms (48 kHz). Bölücü tam 40 ms parçalara çevirir.
  const isleyici = ac.createScriptProcessor(2048, 1, 1);
  isleyici.onaudioprocess = (e) => ham(new Float32Array(e.inputBuffer.getChannelData(0)), ac.sampleRate);
  kaynak.connect(isleyici); isleyici.connect(ac.destination);
  return { kapat: () => { try { isleyici.disconnect(); kaynak.disconnect(); } catch { /* yok */ } akis.getTracks().forEach((t) => t.stop()); void ac.close().catch(() => undefined); } };
}

export function tarayiciCalici(): Calici {
  const Sinif = acSinifi();
  const ac = Sinif ? new Sinif() : null;
  let sonraki = 0;
  const calan = new Set<AudioBufferSourceNode>();
  return {
    ekle(p) {
      if (!ac) return;
      void ac.resume().catch(() => undefined);
      const buf = ac.createBuffer(1, p.length, GELEN_HIZ);
      const k = buf.getChannelData(0); for (let i = 0; i < p.length; i++) k[i] = p[i]! / 0x8000;
      const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination);
      const bas = Math.max(ac.currentTime + 0.02, sonraki);
      src.start(bas); sonraki = bas + buf.duration;
      calan.add(src); src.onended = () => calan.delete(src);
    },
    bosalt() { for (const s of calan) { try { s.stop(); } catch { /* yok */ } } calan.clear(); sonraki = 0; },
    kapat() { this.bosalt(); void ac?.close().catch(() => undefined); }
  };
}

/* ---------- sahte taşıyıcı (test ve katalog; aynı arayüz) ---------- */
export type SahteSenaryo = "tur" | "izin-yok" | "baglanti-yok" | "pay-doldu";
export class SahteKonusma implements SesliKonusma {
  kip: CanliKip = "kapali";
  private sayac: ReturnType<typeof setTimeout>[] = [];
  private tur = 0;
  constructor(private senaryo: SahteSenaryo, private o: CanliOlaylar = {}, private gecikme = 120) {}
  private kipYap(k: CanliKip) { if (this.kip === k) return; this.kip = k; this.o.kipDegisti?.(k); }
  private sonra(ms: number, f: () => void) { this.sayac.push(setTimeout(() => { if (this.kip !== "bitti") f(); }, ms)); }
  private hata(tur: CanliHataTur, ham: string) { this.o.hata?.({ tur, ham }); this.kipYap("bitti"); }
  private karsi(metin: string) {
    this.kipYap("karsi_konusuyor"); this.o.karsiKonusuyor?.({ ilkSesMs: this.gecikme * 3 }); this.o.karsiYazisi?.(metin);
    this.sonra(this.gecikme * 2, () => { this.kipYap("hazir"); this.o.yanitBitti?.(); });
  }
  async baslat(kart: CanliRolKarti) {
    this.kipYap("baglaniyor");
    if (this.senaryo === "izin-yok") return this.sonra(this.gecikme, () => this.hata("izin_yok", "NotAllowedError: Permission denied"));
    if (this.senaryo === "baglanti-yok") return this.sonra(this.gecikme, () => this.hata("baglanti_yok", "close 1006"));
    if (this.senaryo === "pay-doldu") return this.sonra(this.gecikme, () => this.hata("pay_doldu", "pay_doldu: 60/60 dk"));
    this.sonra(this.gecikme, () => { this.o.baglandi?.({ model: "sahte-live", ms: this.gecikme, bicim: "A" }); this.kipYap("hazir"); this.sonra(this.gecikme, () => this.karsi(kart.acilis_de)); });
  }
  basildi() { if (this.kip === "hazir" || this.kip === "karsi_konusuyor") this.kipYap("dinliyor"); }
  birakildi() {
    if (this.kip !== "dinliyor") return;
    this.kipYap("hazir");
    const n = this.tur++;
    this.o.ogrenciYazisi?.(SAHTE_OGRENCI[n % SAHTE_OGRENCI.length]!);
    this.sonra(this.gecikme * 2, () => this.karsi(SAHTE_KARSI[n % SAHTE_KARSI.length]!));
  }
  async bitir() { this.sayac.forEach(clearTimeout); this.kipYap("bitti"); }
}
const SAHTE_OGRENCI = ["Ich hätte gern zwei Brezen, bitte.", "Nein, danke. Das ist alles."];
const SAHTE_KARSI = ["Gern. Sonst noch etwas?", "Das macht dann zwei Euro vierzig."];

/** Uygulamanın bağımlılıklarıyla gerçek taşıyıcı */
export function canliKonusma(api: { canli(kart: CanliRolKarti): Promise<CanliYanit>; canliBitti(sureSn: number): Promise<unknown> }, o: CanliOlaylar): SesliKonusma {
  return new CanliTasiyici({
    anahtarAl: (k) => api.canli(k),
    bitisBildir: (s) => api.canliBitti(s),
    soketAc: (u) => new WebSocket(u) as unknown as SoketBenzeri,
    mikrofonAc: tarayiciMikrofon,
    calici: tarayiciCalici
  }, o);
}
