/**
 * K-8b: oyun tahtasının ortak parçaları (HEDEF kural 5): üstte çözülen sayısı kadar Raute, hamle ve ipucu sayısı. Her oyun
 * kendi tahtasını bu parçalarla kurar; ekrana özel stil yazılmaz (stil `kit.css`, `kit-oyun-*`).
 */
import { Rauten, type RState } from "../../raute.tsx";

export function OyunSeridi({ toplam, cozulen, hamle, ipucu = 0 }: { toplam: number; cozulen: number; hamle: number; ipucu?: number }) {
  const states: RState[] = Array.from({ length: Math.min(toplam, 12) }, (_, i) => (i < cozulen ? 1 : 0));
  return <div class="kit-oyun-serit" data-test="oyun-serit">
    {toplam > 1 && <Rauten states={states} label={`${toplam} bulmacanın ${cozulen} tanesi çözüldü`} size={20} test="oyun-rauten" />}
    <span class="kit-oyun-sayac" data-test="oyun-hamle">{hamle} hamle{ipucu ? ` · ${ipucu} ipucu` : ""}</span>
  </div>;
}

/**
 * K-8b md. 5: quizin süre halkası (kalan saniye ortada; son 5 sn uyarı rengi). "Hareketi azalt"ta halka akmaz, yalnız sayı
 * değişir. `kapali`: destek basamağı yüksek ya da cevap verildi (halka durur, sayı gizlenir).
 */
export function SureHalkasi({ kalan, toplam, kapali = false }: { kalan: number; toplam: number; kapali?: boolean }) {
  const r = 20, cevre = 2 * Math.PI * r, oran = Math.max(0, Math.min(1, kalan / toplam));
  return <span class={`kit-oyun-sure${kalan <= 5 && !kapali ? " az" : ""}${kapali ? " kapali" : ""}`} data-test="oyun-sure" data-kalan={Math.ceil(kalan)}
    role="timer" aria-label={kapali ? "Süre yok" : `${Math.ceil(kalan)} saniye kaldı`}>
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
      <circle cx="24" cy="24" r={r} class="kit-oyun-sure-iz" />
      {!kapali && <circle cx="24" cy="24" r={r} class="kit-oyun-sure-dolu" stroke-dasharray={cevre} stroke-dashoffset={cevre * (1 - oran)} transform="rotate(-90 24 24)" />}
    </svg>
    <b>{kapali ? "∞" : Math.ceil(kalan)}</b>
  </span>;
}
