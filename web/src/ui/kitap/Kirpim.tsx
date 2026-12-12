/**
 * Kırpım (K-4; düzeltme 1. tur md. 2): ekranın kahramanı. Kendisine verilen alanı (kabukta `kt-sahne`, ekranın ortası)
 * doldurur; kitap sayfası, adımın `kutu`su bu alana sığacak ölçekte ve ortada çizilir, kutunun çevresi soluk görünür
 * (spot ışığı). Geniş kutu tam genişliğe, uzun kutu tam yüksekliğe sığar. Dokununca sayfanın tamamı açılır (kutu işaretli).
 * Görüntü yoksa (sahte ünite, raf yok) aynı oranlarla çizilmiş sade bir sayfa gösterilir; görüntü gelene dek iskelet.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { Simge } from "../tasarim/index.ts";
import { useKatman } from "../tasarim/katman.ts";
import { kirpimSigdir } from "../../core/kitapOyna.ts";

export type Kutu = [number, number, number, number];
/** A4 kitap sayfası oranı (görüntü yüklenince gerçeği kullanılır) */
export const SAYFA_ORAN = 1.414;
/** Kırpımın hedef yüksekliği (430×932'de kabuk en az bu kadarını ayırır; düzeltme md. 2) */
export const KIRPIM_BOY = 280;
/** Sade sayfa çizimi (sahte ünite): başlık şeridi ve satırlar; yalnız belirteç renkleri */
function SahteSayfa({ kutu, sinif, stil }: { kutu?: Kutu; sinif?: string; stil?: Record<string, string> }) {
  const W = 1000, H = Math.round(1000 * SAYFA_ORAN);
  const satirlar = Array.from({ length: 30 }, (_, i) => 90 + i * 44);
  return (
    <svg class={sinif} style={stil} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <rect class="kt-sayfa-zemin" x="0" y="0" width={W} height={H} />
      <rect class="kt-sayfa-baslik" x="50" y="40" width="520" height="34" rx="8" />
      {satirlar.map((y, i) => <rect key={y} class={i % 7 === 2 ? "kt-sayfa-resim" : "kt-sayfa-cizgi"} x="60" y={y + 20} width={i % 7 === 2 ? 220 : i % 4 === 3 ? 500 : 880} height={i % 7 === 2 ? 34 : 14} rx="7" />)}
      {kutu && <rect class="kt-sayfa-kutu" x={kutu[0] * W} y={kutu[1] * H} width={kutu[2] * W} height={kutu[3] * H} rx="10" />}
    </svg>
  );
}

/** Alanın ölçüsü (ResizeObserver; yoksa — birim testi — sabit bir ölçü) */
function useOlcu<E extends HTMLElement>(): [{ current: E | null }, { en: number; boy: number } | null] {
  const ref = useRef<E>(null);
  const [o, setO] = useState<{ en: number; boy: number } | null>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const al = () => { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) setO((x) => (x && Math.abs(x.en - r.width) < 0.5 && Math.abs(x.boy - r.height) < 0.5 ? x : { en: r.width, boy: r.height })); };
    al();
    if (typeof ResizeObserver === "undefined") { if (!el.getBoundingClientRect().width) setO({ en: 360, boy: KIRPIM_BOY }); return; }
    const ro = new ResizeObserver(al); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, o];
}

export function Kirpim({ src, kutu, sayfa, etiket, yukleniyor = false }: { src: string | null; kutu: Kutu; sayfa?: number; etiket?: string;
  /** görüntü raftan geliyor: iskelet */ yukleniyor?: boolean }) {
  const [oran, setOran] = useState(SAYFA_ORAN);
  const [acik, setAcik] = useState(false);
  // K-5 md. 0b: hangi adresin yüklendiği tutulur (src değişince durum kendiliğinden sıfırlanır). Eskiden src değişiminde çalışan
  // sıfırlama, önbellekteki görüntünün `onLoad`'undan SONRA çalışıp kırpımı "Sayfa geliyor…"da bırakıyordu.
  const [yuklenen, setYuklenen] = useState<string | null>(null);
  const yuklendi = !src || yuklenen === src;
  const img = useRef<HTMLImageElement>(null);
  const [ref, olcu] = useOlcu<HTMLButtonElement>();
  // görüntü önbellekten, ilk çizimden önce gelmiş olabilir (onLoad kaçtı): tamamlanmışsa yüklendi say
  useEffect(() => { const i = img.current; if (src && i?.complete && i.naturalWidth) { setOran(i.naturalHeight / i.naturalWidth); setYuklenen(src); } }, [src]);
  const g = olcu ? kirpimSigdir(kutu, olcu.en, olcu.boy, oran) : null;
  const stil: Record<string, string> = g ? { width: `${g.sayfaEn}px`, height: `${g.sayfaBoy}px`, left: `${g.sol}px`, top: `${g.ust}px` } : { visibility: "hidden" };
  const iskelet = yukleniyor || (!!src && !yuklendi);
  return (
    <>
      <button type="button" ref={ref} class={`kt-kirpim${iskelet ? " iskelet" : ""}`} data-test="kirpim" data-durum={iskelet ? "yukleniyor" : "hazir"}
        aria-label={`Kitaptaki görev${sayfa ? `, sayfa ${sayfa}` : ""}. Sayfanın tamamını aç.`} onClick={() => setAcik(true)}>
        {src
          ? <img ref={img} src={src} alt="" style={stil} onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth) setOran(i.naturalHeight / i.naturalWidth); setYuklenen(src); }} onError={() => setYuklenen(src)} />
          : !yukleniyor && <SahteSayfa sinif="kt-sayfa" stil={stil} />}
        {g && !iskelet && <span class="kt-kirpim-isik" data-test="kirpim-kutu" aria-hidden="true"
          style={{ left: `${g.kutu.sol}px`, top: `${g.kutu.ust}px`, width: `${g.kutu.en}px`, height: `${g.kutu.boy}px` }} />}
        <span class="kt-kirpim-etiket" aria-hidden="true" data-test={etiket && !iskelet ? "sayfa-etiketi" : undefined}><Simge ad="kitap" boy={16} />{iskelet ? "Sayfa geliyor…" : etiket ?? "Sayfanın tamamı"}</span>
      </button>
      {acik && <TamSayfa src={src} kutu={kutu} sayfa={sayfa} onKapat={() => setAcik(false)} />}
    </>
  );
}
/** K-46b md. 1: tam sayfanın kendi büyütmesi (sayfa yakınlaşması görünüm ayarıyla kapalı): en çok bu kat */
export const TAM_EN_COK = 4;
/** çift dokunuşun açtığı kat */
export const TAM_CIFT = 2.5;
const sinirla = (x: number) => Math.min(TAM_EN_COK, Math.max(1, x));
/**
 * K-46b md. 1: sayfa yakınlaşması kapalıyken (görünüm ayarı) tam sayfa kendi büyür: iki parmakla açılır, çift dokunuşla 1 ↔ 2,5 kat
 * (dokunulan nokta parmağın altında kalır). Büyütme yerleşimle yapılır (iç kutunun eni), kaydırma tarayıcının kendi kaydırmasıdır;
 * görünür alanın ölçeği hep 1 kalır, kapatınca ders ekranı yakınlaşmış kalmaz.
 */
function useTamBuyutme() {
  const alan = useRef<HTMLDivElement>(null);
  const [olcek, setOlcek] = useState(1);
  const olcekRef = useRef(1);
  useEffect(() => {
    const el = alan.current; if (!el) return;
    /** kat değişince (cx, cy) noktası (alanın içinde, piksel) yerinde kalır */
    const uygula = (yeni: number, cx: number, cy: number) => {
      const eski = olcekRef.current; yeni = sinirla(yeni);
      if (Math.abs(yeni - eski) < 0.001) return;
      const x = (el.scrollLeft + cx) / eski, y = (el.scrollTop + cy) / eski;
      olcekRef.current = yeni; setOlcek(yeni);
      const ic = el.firstElementChild as HTMLElement | null;
      if (ic) ic.style.width = `${yeni * 100}%`;
      el.scrollLeft = x * yeni - cx; el.scrollTop = y * yeni - cy;
    };
    let iki: { d: number; s: number } | null = null;
    let son = { t: 0, x: 0, y: 0 };
    const uzaklik = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
    const orta = (t: TouchList) => { const r = el.getBoundingClientRect(); return { x: (t[0]!.clientX + t[1]!.clientX) / 2 - r.left, y: (t[0]!.clientY + t[1]!.clientY) / 2 - r.top }; };
    const bas = (e: TouchEvent) => { if (e.touches.length === 2) { iki = { d: uzaklik(e.touches) || 1, s: olcekRef.current }; e.preventDefault(); } };
    const kay = (e: TouchEvent) => {
      if (!iki || e.touches.length !== 2) return;
      e.preventDefault();
      const m = orta(e.touches); uygula(iki.s * (uzaklik(e.touches) / iki.d), m.x, m.y);
    };
    const bit = (e: TouchEvent) => {
      if (iki) { if (e.touches.length < 2) iki = null; son = { t: 0, x: 0, y: 0 }; return; }
      if (e.touches.length || e.changedTouches.length !== 1) return;
      const t = e.changedTouches[0]!, r = el.getBoundingClientRect(), simdi = e.timeStamp;
      const x = t.clientX - r.left, y = t.clientY - r.top;
      if (simdi - son.t < 320 && Math.hypot(x - son.x, y - son.y) < 30) { e.preventDefault(); uygula(olcekRef.current > 1.01 ? 1 : TAM_CIFT, x, y); son = { t: 0, x: 0, y: 0 }; }
      else son = { t: simdi, x, y };
    };
    // fare ve klavyesiz yol (masaüstü, katalog): çift tık aynı işi yapar
    const cift = (e: MouseEvent) => { const r = el.getBoundingClientRect(); uygula(olcekRef.current > 1.01 ? 1 : TAM_CIFT, e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener("touchstart", bas, { passive: false });
    el.addEventListener("touchmove", kay, { passive: false });
    el.addEventListener("touchend", bit, { passive: false });
    el.addEventListener("dblclick", cift);
    return () => { el.removeEventListener("touchstart", bas); el.removeEventListener("touchmove", kay); el.removeEventListener("touchend", bit); el.removeEventListener("dblclick", cift); };
  }, []);
  return { alan, olcek };
}
function TamSayfa({ src, kutu, sayfa, onKapat }: { src: string | null; kutu: Kutu; sayfa?: number; onKapat: () => void }) {
  const kok = useKatman<HTMLDivElement>(true, onKapat);
  const { alan, olcek } = useTamBuyutme();
  return (
    <div class="kt-tam" role="dialog" aria-modal="true" aria-label="Sayfanın tamamı" data-test="tam-sayfa" tabIndex={-1} ref={kok}>
      <div class="kt-tam-bas"><h2>{sayfa ? `Sayfa ${sayfa}` : "Sayfanın tamamı"}</h2>
        <button type="button" class="kt-ikon" aria-label="Kapat" data-test="tam-sayfa-kapat" onClick={onKapat}><Simge ad="kapat" boy={24} /></button></div>
      <div class="kt-tam-sayfa" ref={alan} data-test="tam-sayfa-alan" data-olcek={olcek.toFixed(2)}><div style={{ width: `${olcek * 100}%` }}>
        {src ? <img src={src} alt={sayfa ? `Kitap sayfası ${sayfa}` : "Kitap sayfası"} /> : <SahteSayfa kutu={kutu} />}
        {src && <span class="kt-tam-kutu" style={{ left: `${kutu[0] * 100}%`, top: `${kutu[1] * 100}%`, width: `${kutu[2] * 100}%`, height: `${kutu[3] * 100}%` }} />}
      </div></div>
    </div>
  );
}
