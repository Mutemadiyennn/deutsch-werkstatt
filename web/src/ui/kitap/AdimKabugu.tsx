/**
 * Adım kabuğu (K-4): tek adım tek ekran. Üstte tek satırda X (çıkış), tek ilerleme göstergesi (Raute dizisi; adım başına
 * bir Raute) ve "kitapta: s. N" etiketi; altında kısa yönerge; ortada kahraman sahne (kitabın kırpımı ya da video; düzeltme
 * md. 1–2); altta, başparmak bölgesinde gövde (büyük Almanca metin, seçenekler, tek ana eylem) ve sonuç.
 */
import { yonergeMetni } from "../../core/kitapYonerge.ts";
import { bolumRozeti, girdiKapali, gorunumSec, kitapTemasi } from "../../core/kitapGorunum.ts";
import { createContext, type ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Adim } from "../../core/kitapTur.ts";
import { dokumAcilabilir, sayfaEtiketi, UZUN_OTURUM, type Hukum } from "../../core/kitapOyna.ts";
import { Rauten, type RState } from "../raute.tsx";
import { GeriBildirimPaneli, Simge } from "../tasarim/index.ts";
import { speak, stopSpeaking } from "../../services/speech.ts";
import { haptic } from "../../services/haptics.ts";
import { Kirpim } from "./Kirpim.tsx";
import { CEVRIMDISI_NOT, cevrimici, type Neden } from "./yz.ts";
import { AdimMenusu } from "./kit/HataBildir.tsx";
import { hataBildir, hataIsaretliMi } from "../../services/kitapYol.ts";

/**
 * K-8a md. 5: girdi adımında (dinle, oku) Türkçe özet kapalı gelir; ses en az bir kez sonuna kadar çalınınca "Özeti göster"
 * düğmesi çıkar. Kabuk bu durumu gövdeye bağlamla verir (varsayılan: kapalı değil, katalog ve eski gövdeler etkilenmez).
 */
export const GirdiDurum = createContext<{ kapali: boolean; dinlendi: boolean }>({ kapali: false, dinlendi: true });

/** Raute boyu: adım sayısı arttıkça küçülür (en az 8, en çok 18 px); dizi satıra sığar */
export const rauteBoyu = (n: number, en = 300) => Math.max(8, Math.min(18, Math.floor(en / Math.max(1, n) / 1.3)));
export function rauteDurumlari(toplam: number, simdiki: number, bitti: boolean): RState[] {
  return Array.from({ length: toplam }, (_, i) => (bitti || i < simdiki ? 1 : i === simdiki ? 0.5 : 0));
}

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
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      const acik = kb > 120;
      el.style.setProperty("--kt-kb", acik ? `${kb}px` : "0px");
      el.classList.toggle("kt-klavye", acik);
    };
    vv.addEventListener("resize", f); vv.addEventListener("scroll", f); f();
    return () => { vv.removeEventListener("resize", f); vv.removeEventListener("scroll", f); };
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
 * Tek ilerleme göstergesi: 10 adıma kadar Raute dizisi; daha uzun oturumda (gün oturumu 30+ adım) satıra sığmayan dizi
 * yerine ince çubuk ve "n / N" (K-4b md. 7).
 */
/**
 * K-8a düzeltme md. 6: çubuk ödül taşır. Adım geçince önceki yerinden yaylanarak dolar (220 ms); üst üste doğruda (3+) uçta
 * küçük parıltı; bölüm sınırında çentik, çentik geçilince kısa kutlama ve titreşim. Yeni öğe yok; sayı küçük kalır.
 * "Hareketi azalt"ta yalnız dolma (CSS). Kabuk her adımda yeniden kurulduğundan önceki konum modülde tutulur.
 */
let oncekiCubuk: { toplam: number; sira: number } | null = null;
export const centikGecildi = (centikler: readonly number[], once: number | null, sira: number) => once !== null && once === sira - 1 && centikler.includes(sira);

export function Ilerleme({ toplam, sira, centikler = [], seri = 0 }: { toplam: number; sira: number; centikler?: readonly number[]; seri?: number }) {
  const yuzde = Math.round((100 * sira) / Math.max(1, toplam));
  const once = oncekiCubuk && oncekiCubuk.toplam === toplam ? oncekiCubuk.sira : null;
  // çentik kutlaması bu adımda bir kez hesaplanır: sonraki çizimde `oncekiCubuk` güncel olduğundan sınıf hemen düşüyordu
  const ilk = useRef<{ sira: number; gecti: boolean } | null>(null);
  if (!ilk.current || ilk.current.sira !== sira) ilk.current = { sira, gecti: centikGecildi(centikler, once, sira) };
  const gecti = ilk.current.gecti;
  const [dolu, setDolu] = useState(once !== null && once < sira ? Math.round((100 * once) / Math.max(1, toplam)) : yuzde);
  useEffect(() => {
    oncekiCubuk = { toplam, sira };
    const r = requestAnimationFrame(() => setDolu(yuzde));
    if (gecti) haptic("success");
    return () => cancelAnimationFrame(r);
  }, [toplam, sira]);
  if (toplam <= UZUN_OTURUM) return <Rauten states={rauteDurumlari(toplam, sira, false)} label={`${toplam} adımın ${sira + 1}.`} size={rauteBoyu(toplam, 150)} test="kitap-ilerleme" />;
  return (
    <div class={`kt-cubuk-sar${seri >= 3 ? " seri" : ""}${gecti ? " centik-gecti" : ""}`} data-test="kitap-ilerleme" data-tur="cubuk" data-seri={seri >= 3 ? "1" : undefined} data-centik={gecti ? "gecti" : undefined}>
      <div class="kt-cubuk" role="progressbar" aria-label={`${toplam} adımın ${sira + 1}.`} aria-valuemin={0} aria-valuemax={toplam} aria-valuenow={sira + 1}>
        <span class="kt-cubuk-dolu" style={{ width: `${dolu}%` }} />
        {centikler.filter((c) => c > 0 && c < toplam).map((c) => <i key={c} class={`kt-centik${c <= sira ? " gecildi" : ""}`} style={{ left: `${(100 * c) / toplam}%` }} aria-hidden="true" />)}
      </div>
      <span class="kt-cubuk-sayi" aria-hidden="true">{sira + 1}/{toplam}</span>
    </div>
  );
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

export function AdimKabugu({ adim, seviye, bolum, nefes = false, centikler, seri = 0, serit, adimSira, adimToplam, geri, kirpimSrc, kirpimYukleniyor = false, medyaSrc, tts, children, alt }: {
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
}) {
  const etiket = sayfaEtiketi(adim, seviye);
  const gorunum = gorunumSec(adim);
  const rozet = bolumRozeti(bolum);
  const dokum = adim.medya?.dokum_de && dokumAcilabilir(adim, !!alt) ? adim.medya.dokum_de : null;
  const kok = useRef<HTMLDivElement>(null);
  useKlavye(kok); useArkaPlan(kok);
  const video = !!adim.medya?.video;
  const kapali = girdiKapali(adim);
  // kapalı girdi adımında kaydı olmayan döküm cihaz sesiyle dinletilir (yoksa "önce dinle" diyen ekranda çalacak düğme olmazdı)
  const ttsEtkin = tts ?? (kapali && !video && !adim.medya?.ses ? adim.medya?.dokum_de : undefined);
  const sesVar = !!(adim.medya?.ses || ttsEtkin);
  const [dinlendi, setDinlendi] = useState(false);
  // çalınacak bir şey yoksa (okuma adımı, cihazda olmayan video ya da ses) beklenecek son da yok
  const calinir = video ? !!medyaSrc.video : !!(medyaSrc.ses || ttsEtkin);
  const medya = (video || sesVar) && <MedyaCubugu medya={adim.medya ?? {}} src={medyaSrc} tts={ttsEtkin} onBitti={() => setDinlendi(true)} />;
  // ortadaki sahne: kırpım (kahraman) ya da video; ikisi de yoksa gövde ortayı alır
  const sahne = adim.kutu
    ? <Kirpim src={kirpimSrc} kutu={adim.kutu} sayfa={adim.sayfa} yukleniyor={kirpimYukleniyor} />
    : video ? medya : null;
  return (
    <div class="ds kt" ref={kok} data-test="kitap-adim" data-tur={adim.govde.tur} data-adim={adim.id} data-sahne={sahne ? "1" : "0"} data-sonuc={alt ? "1" : "0"}
      data-kitap={kitapTemasi(seviye)} data-gorunum={gorunum ?? "yok"}>
      <header class="kt-bas">
        <a class="kt-ikon" href={geri} aria-label="Kapat" data-test="kapat"><Simge ad="kapat" boy={24} /></a>
        <div class="kt-rauten"><Ilerleme toplam={adimToplam} sira={adimSira} centikler={centikler} seri={seri} /></div>
        {etiket ? <span class="kt-cip" data-test="sayfa-etiketi">{etiket}</span> : <span class="kt-cip ek">ek alıştırma</span>}
        <AdimMenusu key={adim.id} kaydet={(n) => hataBildir(adim.id, n)} sorgula={() => hataIsaretliMi(adim.id)} />
      </header>
      <section class="kt-ust">
        {nefes && <p class="kt-nefes" data-test="nefes" role="status"><Simge ad="yildiz" boy={20} />{rozet ? `${rozet} bölümü: ` : ""}{adimSira} adım geride kaldı. Yeni sayfaya geçiyoruz.</p>}
        <div class="kt-adim-bas">
          {rozet && <span class="kt-rozet" data-test="bolum-rozeti" data-uzun={rozet.length > 1 ? "1" : undefined} aria-label={`Bölüm ${rozet}`}>{rozet}</span>}
          <p class="kt-yonerge" data-test="yonerge">{yonergeMetni(adim)}</p>
        </div>
        {adim.yonerge_de && <p class="kt-yonerge-de" lang="de">{adim.yonerge_de}</p>}
        {adim.uyarlama && <p class="kt-uyarlama" data-test="uyarlama">{adim.uyarlama.not_tr}</p>}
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
export function MedyaCubugu({ medya, src, tts, onBitti }: { medya: NonNullable<Adim["medya"]>; src: { ses: string | null; video: string | null; altyazi: string | null }; tts?: string;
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
  const cal = async () => {
    const no = ++calNo.current;
    if (caliyor) { stopSpeaking(); ses.current?.pause(); setCaliyor(false); return; }
    setCaliyor(true);
    if (src.ses && ses.current) { ses.current.currentTime = 0; try { await ses.current.play(); return; } catch { /* kayıt çalınamadı: cihaz sesine düş */ } }
    if (metin) { await speak(metin, "de", yavas ? "slow" : "normal", true); if (no === calNo.current) onBitti?.(); }
    if (no === calNo.current) setCaliyor(false);
  };
  const sesVar = !!(medya.ses || metin);
  return (
    <div class="kt-medya" data-test="medya">
      {medya.video && (src.video
        ? <video ref={video} class="kt-video" src={src.video} playsInline controls preload="metadata" data-test="video" data-altyazi={altyazi ? "acik" : "kapali"} onEnded={() => onBitti?.()}>
            {src.altyazi && <track kind="subtitles" srclang="de" label="Deutsch" src={src.altyazi} />}
          </video>
        : <div class="kt-video-yok" data-test="video-yok"><Simge ad="kamera" boy={24} /><span>Video bu cihazda yok; raf bağlanınca burada oynar.</span></div>)}
      {sesVar && !medya.video && <button type="button" class="kt-dugme yuvarlak" data-test="medya-oynat" aria-label={caliyor ? "Durdur" : "Dinle"} onClick={() => void cal()}>
        <Simge ad={caliyor ? "dur" : "hoparlor"} boy={24} /></button>}
      {src.ses && <audio ref={ses} src={src.ses} preload="auto" onEnded={() => { setCaliyor(false); onBitti?.(); }} onPause={() => setCaliyor(false)} />}
      <button type="button" class="kt-dugme" aria-pressed={yavas} data-test="medya-yavas" onClick={() => setYavas(!yavas)}><Simge ad="saat" boy={20} />Yavaş</button>
      {medya.video && <button type="button" class="kt-dugme" aria-pressed={altyazi} data-test="altyazi" disabled={!src.video || !src.altyazi} onClick={() => setAltyazi(!altyazi)}>Altyazı</button>}
    </div>
  );
}

/* ---------- Sonuç ---------- */
/**
 * Cevabın sonucu: doğru (yeşil, puan, üst üste), yanlış (doğrusu, "Neden?"; çevrimdışıysa not), puansız (model).
 * Efekt ve titreşim burada değil, `oturum.sonucBildir`'de (cevap anında, bir kez).
 */
export function SonucPaneli({ h, puan, ustUste, onDevam, onNeden, devamMetni = "Devam", sesli, nedenBaslangic = null, baslik: baslikVer }: {
  h: Hukum; puan: number; ustUste: number; onDevam: () => void;
  /** "Neden?" (yalnız yanlışta) */ onNeden?: () => Promise<Neden>;
  devamMetni?: string;
  /** doğruda tamamlanan cümleyi tekrar dinletir */ sesli?: () => void;
  /** katalog: "Neden?" sonucu hazır */ nedenBaslangic?: Neden | null;
  /** başlığın yerine */ baslik?: string;
}) {
  const [neden, setNeden] = useState<Neden | "bekliyor" | null>(nedenBaslangic);
  const tur = h.dogru === true ? "dogru" : h.dogru === false ? "yanlis" : "denetlenemedi";
  const ek = h.dogru === true ? <span class="kt-puan" data-test="puan-ucus">{puan} puan</span> : undefined;
  // kitap alıştırmasında kısa başlık (konuşma ekranlarının "Tam böyle söylenir"i burada yazılı cevaba da düşüyordu)
  const baslik = baslikVer ?? (h.dogru === true ? "Doğru." : h.dogru === false ? "Olmadı. Doğrusuna bak." : h.oran === undefined ? "Örnek" : undefined);
  return (
    <>
      <GeriBildirimPaneli tur={tur} baslik={baslik} ek={ek}
        dogrusu={h.dogru !== true && h.dogrusu ? h.dogrusu : undefined}
        neden={<>
          {h.dogru === true && h.cumle && <span class="kt-satir"><span class="grow" lang="de">{h.cumle}</span>{sesli && <button type="button" class="kt-ikon" aria-label="Cümleyi dinle" data-test="cumle-dinle" onClick={sesli}><Simge ad="hoparlor" boy={22} /></button>}</span>}
          {h.not && <span class="kt-not" data-test="not">{h.not}</span>}
          {ustUste >= 3 && <span class="kt-ustuste" data-test="ustuste"> {ustUste} üst üste</span>}
          {neden && neden !== "bekliyor" && neden.durum === "tamam" && <span class="kt-neden" data-test="neden-metin">{neden.note_tr}</span>}
          {neden && neden !== "bekliyor" && neden.durum !== "tamam" && <span class="kt-not" data-test="neden-cevrimdisi">{neden.durum === "cevrimdisi" ? CEVRIMDISI_NOT : neden.ileti}</span>}
        </>} />
      {h.dogru === false && onNeden && neden === null && (cevrimici()
        ? <button type="button" class="kt-ikincil" data-test="neden" onClick={async () => { setNeden("bekliyor"); setNeden(await onNeden()); }}>Neden?</button>
        : <p class="kt-not" data-test="neden-cevrimdisi">{CEVRIMDISI_NOT}</p>)}
      <button type="button" class="btn primary kt-birincil" data-test="devam" onClick={onDevam}>{devamMetni}</button>
    </>
  );
}
