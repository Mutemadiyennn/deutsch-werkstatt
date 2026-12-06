/**
 * Kırpım (K-4): kitap sayfası görüntüsünden adımın `kutu`su kadarını gösterir; dokununca sayfanın tamamı açılır (kutu
 * işaretli). Görüntü yoksa (sahte ünite, raf yok) aynı oranlarla çizilmiş sade bir sayfa gösterilir.
 */
import { useState } from "preact/hooks";
import { Simge } from "../tasarim/index.ts";
import { useKatman } from "../tasarim/katman.ts";

export type Kutu = [number, number, number, number];
/** A4 kitap sayfası oranı (görüntü yüklenince gerçeği kullanılır) */
export const SAYFA_ORAN = 1.414;
/** Kırpımın en çok yüksekliği (px): ders ekranı kaydırmasız kalsın */
export const KIRPIM_BOY = 112;
/**
 * Kırpım yerleşimi (saf): kutunun görünür alanı kaplaması için görüntünün genişliği ve kayması (yüzde). Yükseklik oranı
 * kırpımın en/boy oranından (`en * sayfaEn / (boy * sayfaBoy)`).
 */
export function kirpimYerlesim(k: Kutu, oran = SAYFA_ORAN) {
  const [x, y, w, h] = k;
  return { genislik: 100 / w, sol: -(x / w) * 100, ust: -(y / h) * 100, yukseklik: 100 / h, enBoy: w / (h * oran) };
}

/** Sade sayfa çizimi (sahte ünite): başlık şeridi ve satırlar; yalnız belirteç renkleri */
function SahteSayfa({ kutu, sinif, stil }: { kutu?: Kutu; sinif?: string; stil?: Record<string, string> }) {
  const W = 1000, H = Math.round(1000 * SAYFA_ORAN);
  const satirlar = Array.from({ length: 30 }, (_, i) => 90 + i * 44);
  return (
    <svg class={sinif} style={stil} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <rect class="kt-sayfa-zemin" x="0" y="0" width={W} height={H} />
      <rect class="kt-sayfa-baslik" x="50" y="40" width="520" height="34" rx="8" />
      {satirlar.map((y, i) => <rect key={y} class="kt-sayfa-cizgi" x="60" y={y + 20} width={i % 4 === 3 ? 500 : 880} height="14" rx="7" />)}
      {kutu && <rect class="kt-sayfa-kutu" x={kutu[0] * W} y={kutu[1] * H} width={kutu[2] * W} height={kutu[3] * H} rx="10" />}
    </svg>
  );
}

export function Kirpim({ src, kutu, sayfa, etiket }: { src: string | null; kutu: Kutu; sayfa?: number; etiket?: string }) {
  const [oran, setOran] = useState(SAYFA_ORAN);
  const [acik, setAcik] = useState(false);
  const y = kirpimYerlesim(kutu, oran);
  const stil = { width: `${y.genislik}%`, height: `${y.yukseklik}%`, left: `${y.sol}%`, top: `${y.ust}%` };
  return (
    <>
      <button type="button" class="kt-kirpim" data-test="kirpim" aria-label={`Kitaptaki görev${sayfa ? `, sayfa ${sayfa}` : ""}. Sayfanın tamamını aç.`}
        style={{ aspectRatio: String(y.enBoy), width: `min(100%, ${Math.round(KIRPIM_BOY * y.enBoy)}px)` }} onClick={() => setAcik(true)}>
        <div class="kt-kirpim-ic">
          {src
            ? <img src={src} alt="" style={stil} onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth) setOran(i.naturalHeight / i.naturalWidth); }} />
            : <SahteSayfa sinif="kt-sayfa" stil={stil} />}
        </div>
        <span class="kt-kirpim-etiket" aria-hidden="true"><Simge ad="kitap" boy={16} />{etiket ?? "Sayfanın tamamı"}</span>
      </button>
      {acik && <TamSayfa src={src} kutu={kutu} sayfa={sayfa} onKapat={() => setAcik(false)} />}
    </>
  );
}
function TamSayfa({ src, kutu, sayfa, onKapat }: { src: string | null; kutu: Kutu; sayfa?: number; onKapat: () => void }) {
  const kok = useKatman<HTMLDivElement>(true, onKapat);
  return (
    <div class="kt-tam" role="dialog" aria-modal="true" aria-label="Sayfanın tamamı" data-test="tam-sayfa" tabIndex={-1} ref={kok}>
      <div class="kt-tam-bas"><h2>{sayfa ? `Sayfa ${sayfa}` : "Sayfanın tamamı"}</h2>
        <button type="button" class="kt-ikon" aria-label="Kapat" data-test="tam-sayfa-kapat" onClick={onKapat}><Simge ad="kapat" boy={24} /></button></div>
      <div class="kt-tam-sayfa"><div>
        {src ? <img src={src} alt={sayfa ? `Kitap sayfası ${sayfa}` : "Kitap sayfası"} /> : <SahteSayfa kutu={kutu} />}
        {src && <span class="kt-tam-kutu" style={{ left: `${kutu[0] * 100}%`, top: `${kutu[1] * 100}%`, width: `${kutu[2] * 100}%`, height: `${kutu[3] * 100}%` }} />}
      </div></div>
    </div>
  );
}
