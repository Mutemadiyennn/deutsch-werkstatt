/**
 * Adım kabuğu (K-4): tek adım tek ekran. Üstte X (çıkış), tek ilerleme göstergesi (Raute dizisi; adım başına bir Raute)
 * ve "kitapta: s. N" etiketi; altında yönerge, kırpım ve medya çubuğu; ortada gövde; altta sonuç ve tek ana eylem.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Adim } from "../../core/kitapTur.ts";
import { sayfaEtiketi, type Hukum } from "../../core/kitapOyna.ts";
import { Rauten, type RState } from "../raute.tsx";
import { GeriBildirimPaneli, Simge } from "../tasarim/index.ts";
import { speak, stopSpeaking } from "../../services/speech.ts";
import { Kirpim } from "./Kirpim.tsx";
import { CEVRIMDISI_NOT, cevrimici, type Neden } from "./yz.ts";

/** Raute boyu: adım sayısı arttıkça küçülür (en az 8, en çok 18 px); dizi satıra sığar */
export const rauteBoyu = (n: number, en = 300) => Math.max(8, Math.min(18, Math.floor(en / Math.max(1, n) / 1.3)));
export function rauteDurumlari(toplam: number, simdiki: number, bitti: boolean): RState[] {
  return Array.from({ length: toplam }, (_, i) => (bitti || i < simdiki ? 1 : i === simdiki ? 0.5 : 0));
}

export function AdimKabugu({ adim, adimSira, adimToplam, geri, kirpimSrc, medyaSrc, tts, children, alt }: {
  adim: Adim; adimSira: number; adimToplam: number; geri: string;
  kirpimSrc: string | null;
  /** raftaki ses/video/altyazı adresleri (yoksa null) */
  medyaSrc: { ses: string | null; video: string | null; altyazi: string | null };
  /** kayıt yoksa cihaz sesiyle okunacak Almanca metin */
  tts?: string;
  children: ComponentChildren; alt?: ComponentChildren;
}) {
  const etiket = sayfaEtiketi(adim);
  return (
    <div class="ds kt" data-test="kitap-adim" data-tur={adim.govde.tur} data-adim={adim.id}>
      <header class="kt-bas">
        <a class="kt-ikon" href={geri} aria-label="Kapat" data-test="kapat"><Simge ad="kapat" boy={24} /></a>
        <span class="kt-bosluk-dol" />
        {etiket ? <span class="kt-cip" data-test="sayfa-etiketi">{etiket}</span> : <span class="kt-cip ek">ek alıştırma</span>}
      </header>
      <div class="kt-rauten"><Rauten states={rauteDurumlari(adimToplam, adimSira, false)} label={`${adimToplam} adımın ${adimSira + 1}.`} size={rauteBoyu(adimToplam, 360)} test="kitap-ilerleme" /></div>
      <section class="kt-ust">
        <p class="kt-yonerge" data-test="yonerge">{adim.yonerge_tr}</p>
        {adim.yonerge_de && <p class="kt-yonerge-de" lang="de">{adim.yonerge_de}</p>}
        {adim.uyarlama && <p class="kt-uyarlama" data-test="uyarlama">{adim.uyarlama.not_tr}</p>}
        {adim.kutu && <Kirpim src={kirpimSrc} kutu={adim.kutu} sayfa={adim.sayfa} />}
        {(adim.medya?.ses || adim.medya?.video || tts) && <MedyaCubugu medya={adim.medya ?? {}} src={medyaSrc} tts={tts} />}
      </section>
      <main class="kt-govde" data-test="govde">{children}</main>
      {alt && <footer class="kt-alt">{alt}</footer>}
    </div>
  );
}

/* ---------- Medya çubuğu ---------- */
/** Ses: oynat/durdur + yavaş/normal (kayıt varsa kaydın hızı, yoksa cihaz sesi). Video: önce altyazısız; altyazı düğmeyle. */
export function MedyaCubugu({ medya, src, tts }: { medya: NonNullable<Adim["medya"]>; src: { ses: string | null; video: string | null; altyazi: string | null }; tts?: string }) {
  const [yavas, setYavas] = useState(false);
  const [caliyor, setCaliyor] = useState(false);
  const [altyazi, setAltyazi] = useState(false);
  const ses = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => () => { stopSpeaking(); ses.current?.pause(); }, []);
  useEffect(() => { if (ses.current) ses.current.playbackRate = yavas ? 0.75 : 1; if (video.current) video.current.playbackRate = yavas ? 0.75 : 1; }, [yavas, src.ses, src.video]);
  useEffect(() => { const t = video.current?.textTracks?.[0]; if (t) t.mode = altyazi ? "showing" : "hidden"; }, [altyazi, src.video]);
  const metin = tts ?? medya.dokum_de;
  const cal = async () => {
    if (caliyor) { stopSpeaking(); ses.current?.pause(); setCaliyor(false); return; }
    setCaliyor(true);
    if (src.ses && ses.current) { ses.current.currentTime = 0; try { await ses.current.play(); return; } catch { /* kayıt çalınamadı: cihaz sesine düş */ } }
    if (metin) await speak(metin, "de", yavas ? "slow" : "normal", true);
    setCaliyor(false);
  };
  const sesVar = !!(medya.ses || metin);
  return (
    <div class="kt-medya" data-test="medya">
      {medya.video && (src.video
        ? <video ref={video} class="kt-video" src={src.video} playsInline controls preload="metadata" data-test="video" data-altyazi={altyazi ? "acik" : "kapali"}>
            {src.altyazi && <track kind="subtitles" srclang="de" label="Deutsch" src={src.altyazi} />}
          </video>
        : <div class="kt-video-yok" data-test="video-yok"><Simge ad="kamera" boy={24} /><span>Video bu cihazda yok; raf bağlanınca burada oynar.</span></div>)}
      {sesVar && !medya.video && <button type="button" class="kt-dugme yuvarlak" data-test="medya-oynat" aria-label={caliyor ? "Durdur" : "Dinle"} onClick={() => void cal()}>
        <Simge ad={caliyor ? "dur" : "hoparlor"} boy={24} /></button>}
      {src.ses && <audio ref={ses} src={src.ses} preload="auto" onEnded={() => setCaliyor(false)} onPause={() => setCaliyor(false)} />}
      <button type="button" class="kt-dugme" aria-pressed={yavas} data-test="medya-yavas" onClick={() => setYavas(!yavas)}>{yavas ? "Yavaş" : "Normal"}</button>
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
