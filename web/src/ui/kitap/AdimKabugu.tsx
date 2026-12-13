/**
 * Adım kabuğu (K-4): tek adım tek ekran. Üstte tek satırda X (çıkış), tek ilerleme göstergesi (Raute dizisi; adım başına
 * bir Raute) ve "kitapta: s. N" etiketi; altında kısa yönerge; ortada kahraman sahne (kitabın kırpımı ya da video; düzeltme
 * md. 1–2); altta, başparmak bölgesinde gövde (büyük Almanca metin, seçenekler, tek ana eylem) ve sonuç.
 */
import { yonergeBol, yonergeMetni } from "../../core/kitapYonerge.ts";
import { bolumRozeti, girdiKapali, gorunumSec, kitapTemasi } from "../../core/kitapGorunum.ts";
import { createContext, type ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Adim } from "../../core/kitapTur.ts";
import { dokumAcilabilir, sayfaEtiketi, type Hukum } from "../../core/kitapOyna.ts";
import { Simge } from "../tasarim/index.ts";
import { speak, speakDizi, stopSpeaking } from "../../services/speech.ts";
import { haptic } from "../../services/haptics.ts";
import { Kirpim } from "./Kirpim.tsx";
import { CEVRIMDISI_NOT, cevrimici, type Neden } from "./yz.ts";
import { AdimMenusu } from "./kit/HataBildir.tsx";
import { UstSira } from "./kit/parcalar.tsx";
import { AdimYonergesi } from "./AdimYonergesi.tsx";
import { SesKahramani, SonucAyrinti, SonucCekmecesi, type SonucTur } from "./kit/sahne.tsx";
import { AlmancaMetin } from "./kit/AlmancaMetin.tsx";
import { IkincilDugme } from "./kit/parcalar.tsx";
import { adimHataBildir, adimHataIsaretli } from "../../services/kitapYol.ts";

/**
 * K-8a md. 5: girdi adımında (dinle, oku) Türkçe özet kapalı gelir; ses en az bir kez sonuna kadar çalınınca "Özeti göster"
 * düğmesi çıkar. Kabuk bu durumu gövdeye bağlamla verir (varsayılan: kapalı değil, katalog ve eski gövdeler etkilenmez).
 */
export const GirdiDurum = createContext<{ kapali: boolean; dinlendi: boolean }>({ kapali: false, dinlendi: true });

/**
 * Klavye açıkken (iOS: görünür alan küçülür, düzen alanı küçülmez) kabuk klavyenin üstünde biter: cevap alanı ve gönder
 * görünür kalır, kırpım ve ikincil satırlar gizlenir (iPhone kabulü md. 2). `--kt-kb` klavyenin yüksekliği.
 */
export function useKlavye(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    const el = ref.current;
    if (!vv || !el) return;
    const f = () => {
      // K-46b md. 2 (kök neden): yakınlaşmış sayfada görünür alan da küçülür; bu klavye sanılıp kabuk yüzlerce piksel kısalıyor,
      // "Kontrol et" ve "kapat" ekrandan düşüyordu. Ölçek 1 değilse küçülme klavye sayılmaz.
      const kb = (vv.scale ?? 1) > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const acik = kb > 120;
      el.style.setProperty("--kt-kb", acik ? `${kb}px` : "0px");
      el.classList.toggle("kt-klavye", acik);
    };
    vv.addEventListener("resize", f); vv.addEventListener("scroll", f); f();
    return () => { vv.removeEventListener("resize", f); vv.removeEventListener("scroll", f); };
  }, []);
}
/**
 * K-46b md. 3: gövde kayınca (uzun seçenek listesi) üst kenarı solar; içerik oynatıcının ve kırpımın altında keskin bir çizgiyle
 * kesilmez, üstlerine biniyormuş gibi görünmez. Kaydırma olayı kabarcıklanmaz: kökte yakalama evresinde dinlenir.
 */
export function useKaydi(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const f = (e: Event) => {
      const g = e.target as HTMLElement | null;
      if (!g || !g.classList?.contains("kt-govde")) return;
      const k = g.scrollTop > 2 ? "1" : "0";
      if (g.dataset.kaydi !== k) g.dataset.kaydi = k;
    };
    el.addEventListener("scroll", f, { capture: true, passive: true });
    return () => el.removeEventListener("scroll", f, { capture: true });
  }, []);
}
/** Uygulama arka plana geçince ses ve video durur (iPhone kabulü md. 7); adım yerinde kalır, dönünce yeniden başlatılır. */
export function useArkaPlan(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const f = () => {
      if (document.visibilityState !== "hidden") return;
      stopSpeaking();
      ref.current?.querySelectorAll("audio, video").forEach((m) => { try { (m as HTMLMediaElement).pause(); } catch { /* yok */ } });
    };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
}

/**
 * K-8a düzeltme md. 6: çubuk ödül taşır. Adım geçince önceki yerinden dolar; üst üste doğruda (3+) parıltı; bölüm sınırında
 * çentik, çentik geçilince kısa kutlama ve titreşim. Kabuk her adımda yeniden kurulduğundan önceki konum modülde tutulur.
 * K-13 md. 3: üst sıra kitin `UstSira`sıdır (kapat · 14 px çubuk, sayı yok · seri rozeti); Raute dizisi ve "n/N" kalktı.
 * Ölçü kancaları korunur: `kitap-ilerleme` (çubuğun kabı, `data-tur="cubuk"`), `data-seri`, `data-centik`, `.kt-centik`.
 */
let oncekiCubuk: { toplam: number; sira: number } | null = null;
export const centikGecildi = (centikler: readonly number[], once: number | null, sira: number) => once !== null && once === sira - 1 && centikler.includes(sira);

export function UstBolum({ toplam, sira, centikler = [], seri = 0, geri, sonuclu = false, ek }: {
  toplam: number; sira: number; centikler?: readonly number[]; seri?: number; geri: string;
  /** sonuç çekmecesi açık: seri bu adımda arttıysa cevap doğrudur (çubuk yeşile döner) */ sonuclu?: boolean; ek?: ComponentChildren;
}) {
  const oran = (n: number) => n / Math.max(1, toplam);
  const once = oncekiCubuk && oncekiCubuk.toplam === toplam ? oncekiCubuk.sira : null;
  // çentik kutlaması bu adımda bir kez hesaplanır: sonraki çizimde `oncekiCubuk` güncel olduğundan sınıf hemen düşüyordu
  const ilk = useRef<{ sira: number; gecti: boolean; seri: number } | null>(null);
  if (!ilk.current || ilk.current.sira !== sira) ilk.current = { sira, gecti: centikGecildi(centikler, once, sira), seri };
  const gecti = ilk.current.gecti;
  const artti = seri > ilk.current.seri;
  const [dolu, setDolu] = useState(once !== null && once < sira ? oran(once) : oran(sira));
  useEffect(() => {
    oncekiCubuk = { toplam, sira };
    const r = requestAnimationFrame(() => setDolu(oran(sira)));
    if (gecti) haptic("success");
    return () => cancelAnimationFrame(r);
  }, [toplam, sira]);
  return <UstSira ilerleme={dolu} centikler={centikler.filter((c) => c > 0 && c < toplam).map(oran)} seri={seri} seriArtti={artti} dogru={sonuclu && artti}
    href={geri} etiket={`${toplam} adımın ${sira + 1}.`} ek={ek}
    cubuk={{ test: "kitap-ilerleme", sinif: "kt-rauten", seriParilti: seri >= 3, centikGecti: gecti, centikSinif: "kt-centik" }} />;
}

/** Döküm (`medya.dokum_de`): düğmeyle açılan, kendi içinde kayan kutu; kapalı türde yalnız cevaptan sonra (K-4b md. 6) */
export function Dokum({ metin, acik: ilk = false }: { metin: string; acik?: boolean }) {
  const [acik, setAcik] = useState(ilk);
  return <>
    <button type="button" class="kt-dugme kt-dokum-ac" aria-expanded={acik} data-test="dokum-ac" onClick={() => setAcik(!acik)}><Simge ad="kitap" boy={20} />{acik ? "Dökümü kapat" : "Dökümü aç"}</button>
    {acik && <div class="kt-dokum" role="region" aria-label="Döküm" data-test="dokum">
      <p lang="de">{metin}</p>
      <button type="button" class="kt-ikon kt-dokum-kapat" aria-label="Dökümü kapat" data-test="dokum-kapat" onClick={() => setAcik(false)}><Simge ad="kapat" boy={22} /></button>
    </div>}
  </>;
}

export function AdimKabugu({ adim, seviye, bolum, nefes = false, centikler, seri = 0, serit, adimSira, adimToplam, geri, kirpimSrc, kirpimYukleniyor = false, medyaSrc, tts, children, alt, onSor, ek = false }: {
  adim: Adim; adimSira: number; adimToplam: number; geri: string;
  /** paketin seviyesi: A1'de sayfa numarası gösterilmez (PDF sırası); kitap teması da buradan (K-8a) */ seviye?: string;
  /** K-8a: adımın bölüm harfi (rozet) */ bolum?: string;
  /** K-8a: tek tip akışta görsel nefes (aynı görünüm art arda 6'dan çok) */ nefes?: boolean;
  /** K-8a düzeltme md. 3: A1 foto-hikâye şeridi (yalnız hikâye karelerinde) */ serit?: ComponentChildren;
  /** K-8a düzeltme md. 6: bölüm sınırları (adım sırası) ve üst üste doğru sayısı */ centikler?: readonly number[]; seri?: number;
  kirpimSrc: string | null;
  /** sayfa görüntüsü raftan geliyor */
  kirpimYukleniyor?: boolean;
  /** raftaki ses/video/altyazı adresleri (yoksa null) */
  medyaSrc: { ses: string | null; video: string | null; altyazi: string | null };
  /** kayıt yoksa cihaz sesiyle okunacak Almanca metin */
  tts?: string;
  children: ComponentChildren; alt?: ComponentChildren;
  /** K-6b: adım menüsünde "Öğretmene sor" */ onSor?: () => void;
  /** K-6b: "Bir tane daha" ile gelen ek madde (rozetli; ilerlemeye yazılmaz) */ ek?: boolean;
}) {
  const etiket = sayfaEtiketi(adim, seviye);
  const gorunum = gorunumSec(adim);
  const rozet = bolumRozeti(bolum);
  const yb = yonergeBol(yonergeMetni(adim));
  // K-13 Ek md. 3: "Dökümü aç" yalnız sesi, videosu ya da okuma metni olan adımda (boş ya da sessiz adımda panel çizilmez)
  const okunur = !!adim.medya?.ses || !!adim.medya?.video || adim.govde.tur === "bilgi" || adim.govde.tur === "metinde_isaretle";
  const dokum = adim.medya?.dokum_de?.trim() && okunur && dokumAcilabilir(adim, !!alt) ? adim.medya.dokum_de : null;
  const kok = useRef<HTMLDivElement>(null);
  useKlavye(kok); useArkaPlan(kok); useKaydi(kok);
  const video = !!adim.medya?.video;
  const kapali = girdiKapali(adim);
  // kapalı girdi adımında kaydı olmayan döküm cihaz sesiyle dinletilir (yoksa "önce dinle" diyen ekranda çalacak düğme olmazdı)
  const ttsEtkin = tts ?? (kapali && !video && !adim.medya?.ses ? adim.medya?.dokum_de : undefined);
  const sesVar = !!(adim.medya?.ses || ttsEtkin);
  const [dinlendi, setDinlendi] = useState(false);
  // çalınacak bir şey yoksa (okuma adımı, cihazda olmayan video ya da ses) beklenecek son da yok
  const calinir = video ? !!medyaSrc.video : !!(medyaSrc.ses || ttsEtkin);
  const medya = (video || sesVar) && <MedyaCubugu medya={adim.medya ?? {}} src={medyaSrc} tts={ttsEtkin} kahraman={adim.govde.tur === "dikte" && !adim.kutu} onBitti={() => setDinlendi(true)} />;
  // ortadaki sahne: kırpım (kahraman) ya da video; ikisi de yoksa gövde ortayı alır
  const sahne = adim.kutu
    ? <Kirpim src={kirpimSrc} kutu={adim.kutu} sayfa={adim.sayfa} etiket={etiket ?? undefined} yukleniyor={kirpimYukleniyor} />
    : video ? medya : null;
  return (
    <div class="ds kt" ref={kok} data-test="kitap-adim" data-tur={adim.govde.tur} data-adim={adim.id} data-sahne={sahne ? "1" : "0"} data-sonuc={alt ? "1" : "0"} data-ek={ek ? "1" : undefined}
      data-kitap={kitapTemasi(seviye)} data-gorunum={gorunum ?? "yok"}>
      <header class="kt-bas">
        <UstBolum toplam={adimToplam} sira={adimSira} centikler={centikler} seri={seri} geri={geri} sonuclu={!!alt}
          ek={<AdimMenusu key={adim.id} kaydet={(n) => adimHataBildir(seviye, adim.id, n)} sorgula={() => adimHataIsaretli(seviye, adim.id)} onSor={onSor} />} />
      </header>
      <section class="kt-ust">
        {nefes && <p class="kt-nefes" data-test="nefes" role="status"><Simge ad="yildiz" boy={20} />{rozet ? `${rozet} bölümü: ` : ""}{adimSira} adım geride kaldı. Yeni sayfaya geçiyoruz.</p>}
        {/* K-13 md. 4: tek yönerge (tek satır Türkçe); kitabın Almanca yönergesi başlığa dokununca, uyarlama notu bilgi simgesinin arkasında */}
        {ek && <span class="kit-ek-rozet" data-test="ek-rozet"><Simge ad="yildiz" boy={14} />Ek madde</span>}
        <AdimYonergesi key={adim.id} adim={adim} seviye={seviye} harf={rozet} baslik={yb.baslik} devam={yb.devam} />
      </section>
      {serit}
      {sahne && <section class="kt-sahne" data-test="sahne-alani">{sahne}</section>}
      {medya && sahne !== medya && <div class="kt-medya-cubuk">{medya}</div>}
      {dokum && <div class="kt-dokum-satir"><Dokum key={`${adim.id}:${alt ? 1 : 0}`} metin={dokum} /></div>}
      <main class="kt-govde" data-test="govde"><GirdiDurum.Provider value={{ kapali, dinlendi: dinlendi || !calinir }}>{children}</GirdiDurum.Provider></main>
      {alt && <footer class="kt-alt kt-sonuc">{alt}</footer>}
    </div>
  );
}

/* ---------- Medya çubuğu ---------- */
/** Ses: oynat/durdur + yavaş/normal (kayıt varsa kaydın hızı, yoksa cihaz sesi). Video: önce altyazısız; altyazı düğmeyle. */
export function MedyaCubugu({ medya, src, tts, onBitti, kahraman = false }: { medya: NonNullable<Adim["medya"]>; src: { ses: string | null; video: string | null; altyazi: string | null }; tts?: string;
  /** dikte: ses ekranın kahramanı (büyük biçim) */ kahraman?: boolean;
  /** K-8a md. 5: kayıt, video ya da cihaz sesi sonuna kadar çaldı */ onBitti?: () => void }) {
  const [yavas, setYavas] = useState(false);
  const [caliyor, setCaliyor] = useState(false);
  const [altyazi, setAltyazi] = useState(false);
  const ses = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => () => { stopSpeaking(); ses.current?.pause(); }, []);
  useEffect(() => { if (ses.current) ses.current.playbackRate = yavas ? 0.75 : 1; if (video.current) video.current.playbackRate = yavas ? 0.75 : 1; }, [yavas, src.ses, src.video]);
  useEffect(() => { const t = video.current?.textTracks?.[0]; if (t) t.mode = altyazi ? "showing" : "hidden"; }, [altyazi, src.video]);
  const metin = tts ?? medya.dokum_de;
  // K-8a md. 5: yarıda durdurulan cihaz sesi "sonuna kadar dinlendi" sayılmaz (her çalışın kendi numarası)
  const calNo = useRef(0);
  // HEDEF kural 2 (hedef 1): diktede "Kelime kelime" cümleyi kelime kelime, yavaş ve aralı okur; çal ya da yeniden dokunuş keser
  const [kelimeKelime, setKelimeKelime] = useState(false);
  const kelimeCal = async () => {
    const no = ++calNo.current;
    stopSpeaking(); ses.current?.pause(); setCaliyor(false);
    if (kelimeKelime || !metin) { setKelimeKelime(false); return; }
    const kelimeler = metin.split(/\s+/).map((k) => k.replace(/^[„“"'(]+|[.,!?;:“"')]+$/g, "")).filter(Boolean);
    setKelimeKelime(true);
    await speakDizi(kelimeler.map((de) => ({ de })), "slow", 400, () => no !== calNo.current);
    if (no === calNo.current) { setKelimeKelime(false); onBitti?.(); }
  };
  const cal = async () => {
    const no = ++calNo.current;
    if (kelimeKelime) { stopSpeaking(); setKelimeKelime(false); }
    if (caliyor) { stopSpeaking(); ses.current?.pause(); setCaliyor(false); return; }
    setCaliyor(true);
    if (src.ses && ses.current) { ses.current.currentTime = 0; try { await ses.current.play(); return; } catch { /* kayıt çalınamadı: cihaz sesine düş */ } }
    // K-13 Ek md. 4c: kayıt çalınamadı ve okunacak metin de yok: beklenecek son yok, özet kapalı kalmasın
    if (!metin) { if (no === calNo.current) { setCaliyor(false); onBitti?.(); } return; }
    if (metin) { await speak(metin, "de", yavas ? "slow" : "normal", true); if (no === calNo.current) onBitti?.(); }
    if (no === calNo.current) setCaliyor(false);
  };
  const sesVar = !!(medya.ses || metin);
  // K-13 md. 3 (HEDEF kural 2): ses kitin ses kahramanıdır; diktede büyük (104 px, dalga, Yavaş), başka adımda küçük biçimi
  const [oran, setOran] = useState(0);
  return (
    <div class={`kt-medya${kahraman ? " kahraman" : ""}`} data-test="medya">
      {medya.video && (src.video
        ? <video ref={video} class="kt-video" src={src.video} playsInline controls preload="metadata" data-test="video" data-altyazi={altyazi ? "acik" : "kapali"} onEnded={() => onBitti?.()}>
            {src.altyazi && <track kind="subtitles" srclang="de" label="Deutsch" src={src.altyazi} />}
          </video>
        : <div class="kt-video-yok" data-test="video-yok"><Simge ad="kamera" boy={24} /><span>Video bu cihazda yok; raf bağlanınca burada oynar.</span></div>)}
      {sesVar && !medya.video && <SesKahramani tohum={metin ?? src.ses ?? "ses"} oynuyor={caliyor} ilerleme={caliyor ? oran : 0} kucuk={!kahraman}
        yavas={yavas} onYavas={() => setYavas(!yavas)} onCal={() => void cal()}
        kelime={kelimeKelime} onKelime={kahraman && metin ? () => void kelimeCal() : undefined} />}
      {src.ses && <audio ref={ses} src={src.ses} preload="auto" onEnded={() => { setCaliyor(false); setOran(0); onBitti?.(); }} onPause={() => setCaliyor(false)}
        onError={() => { setCaliyor(false); if (!metin) onBitti?.(); }}
        onTimeUpdate={(e) => { const a = e.currentTarget; if (a.duration > 0) setOran(a.currentTime / a.duration); }} />}
      {medya.video && <>
        <button type="button" class="kt-dugme" aria-pressed={yavas} data-test="medya-yavas" onClick={() => setYavas(!yavas)}><Simge ad="saat" boy={20} />Yavaş</button>
        <button type="button" class="kt-dugme" aria-pressed={altyazi} data-test="altyazi" disabled={!src.video || !src.altyazi} onClick={() => setAltyazi(!altyazi)}>Altyazı</button>
      </>}
    </div>
  );
}

/* ---------- Sonuç ---------- */
/**
 * Cevabın sonucu kitin sonuç çekmecesidir (K-13 md. 3, HEDEF kural 4): doğruda yeşil çekmece, kısa övgü, tamamlanan cümle
 * (dinlenir), puan ve seri kutuları, yeşil "Devam"; yanlışta sıcak ton, doğrusu ve "Neden?" (çevrimdışıysa not); puansızda
 * (açık uçlu, model) bilgi çekmecesi. Efekt ve titreşim burada değil, `oturum.sonucBildir`'de (cevap anında, bir kez).
 * Ölçü kancaları korunur: `geri-bildirim`, `puan-ucus`, `ustuste`, `cumle-dinle`, `not`, `neden`, `neden-metin`, `neden-cevrimdisi`, `devam`.
 */
export const sonucBasligi = (h: Hukum): { tur: SonucTur; baslik: string } =>
  h.tahmin ? { tur: "bilgi", baslik: "Tahminini yaptın." }
    : h.dogru === true && h.duzeltildi ? { tur: "dogru", baslik: "İkinci denemede tamamladın." }
    : h.dogru === true ? { tur: "dogru", baslik: "Tam isabet!" }
    : h.dogru === false ? { tur: "yanlis", baslik: "Bu sefer olmadı." }
    : { tur: "bilgi", baslik: h.oran !== undefined ? "Şimdi denetleyemedim." : h.dogrusu ? "Şimdi örneğe bak." : "Söyledin, sıradaki!" };

/**
 * K-100: ilk yanlışta cevap hemen gösterilmez ("önce 'Bir daha dene'"); bu madde yeniden denendiyse (ikinci yanlış) cevap açıktır.
 * Sesli tekrar ve konuşma adımlarında değişiklik yok. Çağıran ayrıca "Bir daha dene"nin uygun olduğunu denetler.
 */
export const cevapGizlenir = (tur: string, yenidenDenendi: boolean): boolean => !yenidenDenendi && !["tekrarla", "konus", "partner"].includes(tur);

/** K-6b "Bir tane daha" düğmesinin hâli: hazır (görünür) · bekliyor · bitti ("Bugünlük bu kadar"; düğme yok) */
export type BirDahaHal = "hazir" | "bekliyor" | "bitti";
export function SonucPaneli({ h: hGelen, puan, ustUste, onDevam, onNeden, devamMetni, sesli, nedenBaslangic = null, baslik: baslikVer, onSor, birDaha, onYeniden, cevapGizli = false }: {
  h: Hukum; puan: number; ustUste: number; onDevam: () => void;
  /** "Neden?" (yalnız yanlışta) */ onNeden?: () => Promise<Neden>;
  devamMetni?: string;
  /** doğruda tamamlanan cümleyi tekrar dinletir */ sesli?: () => void;
  /** katalog: "Neden?" sonucu hazır */ nedenBaslangic?: Neden | null;
  /** başlığın yerine */ baslik?: string;
  /** K-6b: "Öğretmene sor" (doğru ve yanlışta; çevrimdışıyken de görünür, çekmece tek satırla söyler) */ onSor?: () => void;
  /** K-6b: "Bir tane daha" (yalnız doğruda; çağıran uygunluğu, sınırı ve çevrimiçi olmayı denetler) */ birDaha?: { hal: BirDahaHal; onIste: () => void };
  /** K-94: "Bir daha dene" (yalnız yanlışta; aynı madde yeniden açılır, ilk deneme yanlış sayılır) */ onYeniden?: () => void;
  /** K-100: ilk yanlışta cevap gizli: doğrusu, ayrıntı, not ve "Neden?" yerine tek satır ve "Cevabı göster" */ cevapGizli?: boolean;
}) {
  const [neden, setNeden] = useState<Neden | "bekliyor" | null>(nedenBaslangic);
  const [cevapAcik, setCevapAcik] = useState(false);
  // gizliyken cevabı söyleyen her şey (doğrusu, ayrıntı, ümlaut notu) çekmeceden çıkar; "Cevabı göster" hepsini geri açar
  const gizli = cevapGizli && !cevapAcik && hGelen.dogru === false;
  const h: Hukum = gizli ? { dogru: false } : hGelen;
  const { tur, baslik } = sonucBasligi(h);
  const nedenSor = h.dogru === false && !gizli && onNeden && neden === null && cevrimici()
    ? () => { setNeden("bekliyor"); void onNeden().then(setNeden, () => setNeden({ durum: "cevrimdisi" })); } : undefined;
  // "Neden?" cevabı gelmedi (çevrimdışı ya da hata) ya da çevrimdışıyken hiç sorulamaz: tek satır not
  const nedenYok = neden && neden !== "bekliyor" && neden.durum !== "tamam" ? (neden.durum === "hata" ? neden.ileti : CEVRIMDISI_NOT)
    : h.dogru === false && !gizli && onNeden && neden === null && !cevrimici() ? CEVRIMDISI_NOT : null;
  return (
    <SonucCekmecesi tur={tur} baslik={baslikVer ?? baslik} onDevam={onDevam} devamMetin={devamMetni}
      dogrusu={h.dogru !== true && h.dogrusu && !h.ayrinti ? h.dogrusu : undefined}
      puan={h.dogru === true ? puan : undefined} seri={h.dogru === true && ustUste >= 3 ? ustUste : undefined}
      testler={{ puan: "puan-ucus", seri: "ustuste" }} onNeden={nedenSor}
      yardim={(onSor && h.dogru !== null) || (birDaha && h.dogru === true && birDaha.hal !== "bitti") || (onYeniden && h.dogru === false) ? <>
        {onYeniden && h.dogru === false && <IkincilDugme metin="Bir daha dene" simge="yenile" test="bir-daha-dene" onClick={onYeniden} />}
        {onSor && h.dogru !== null && <IkincilDugme metin="Öğretmene sor" simge="soru" test="ogretmene-sor" onClick={onSor} />}
        {birDaha && h.dogru === true && birDaha.hal !== "bitti" && <IkincilDugme metin={birDaha.hal === "bekliyor" ? "Hazırlanıyor…" : "Bir tane daha"} simge="yenile" test="bir-tane-daha"
          onClick={() => { if (birDaha.hal === "hazir") birDaha.onIste(); }} />}
      </> : undefined}
      // tamamlanan cümle çoğu gövdede zaten yazılı (aynı şey ekranda bir kez); çekmece onu yeniden dinletir
      kutuEk={h.dogru === true && h.cumle && sesli
        ? <button type="button" class="kit-cekmece-dinle" aria-label="Cümleyi dinle" data-test="cumle-dinle" onClick={sesli}><Simge ad="hoparlor" boy={22} /></button> : undefined}>
      {/* tamamlanan cümle: gövdesi cevabı gösteren adımda kabuk bunu gizler (kitap.css), dikte gibi girdisi kapanan adımda doğru anının kartıdır */}
      {/* K-46a: yanlışta yalnız yanlış olan (bütün anahtar değil) */}
      {h.ayrinti && (h.dogru === false || h.duzeltildi) && <SonucAyrinti a={h.ayrinti} duzeltildi={!!h.duzeltildi} />}
      {h.dogru === true && h.cumle && <div class="kit-cekmece-cumle" data-test="sonuc-cumle"><AlmancaMetin metin={h.cumle} baglam="liste" /></div>}
      {/* K-100: gizli cevap satırı ve "Cevabı göster" yan yana (yardım sırası iki düğmede kalır; üçü sığmıyordu) */}
      {gizli && <div class="kit-cekmece-gizli"><p class="kit-cekmece-not" data-test="cevap-gizli">Cevabı görmeden bir kez daha dene.</p>
        <IkincilDugme metin="Cevabı göster" simge="ampul" test="cevabi-goster" kucuk onClick={() => setCevapAcik(true)} /></div>}
      {h.not && <p class="kit-cekmece-not" data-test="not">{h.not}</p>}
      {neden === "bekliyor" && <p class="kit-cekmece-not soluk" aria-busy="true">Açıklama hazırlanıyor…</p>}
      {neden && neden !== "bekliyor" && neden.durum === "tamam" && <p class="kit-cekmece-not" data-test="neden-metin">{neden.note_tr}</p>}
      {nedenYok && <p class="kit-cekmece-not soluk" data-test="neden-cevrimdisi">{nedenYok}</p>}
      {birDaha && h.dogru === true && birDaha.hal === "bitti" && <p class="kit-cekmece-yardim-not" data-test="bir-daha-bitti">Bugünlük bu kadar; bu adımda ek madde kalmadı.</p>}
    </SonucCekmecesi>
  );
}
