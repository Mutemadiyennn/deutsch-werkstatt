/**
 * K-8b: oyun tahtasının ortak parçaları (HEDEF kural 5): üstte çözülen sayısı kadar Raute, hamle ve ipucu sayısı. Her oyun
 * kendi tahtasını bu parçalarla kurar; ekrana özel stil yazılmaz (stil `kit.css`, `kit-oyun-*`).
 */
import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { Rauten, type RState } from "../../raute.tsx";
import { efekt, hareketAzalt, kutlamaAcik } from "../../../services/efekt.ts";
import { haptic } from "../../../services/haptics.ts";

export function OyunSeridi({ toplam, cozulen, hamle, ipucu = 0, ek }: { toplam: number; cozulen: number; hamle: number; ipucu?: number;
  /** K-8c1: şeridin ortasına ek parça (ızgaranın sayfa çubuğu) */ ek?: ComponentChildren }) {
  const states: RState[] = Array.from({ length: Math.min(toplam, 12) }, (_, i) => (i < cozulen ? 1 : 0));
  return <div class="kit-oyun-serit" data-test="oyun-serit">
    {toplam > 1 && <Rauten states={states} label={`${toplam} bulmacanın ${cozulen} tanesi çözüldü`} size={20} test="oyun-rauten" />}
    {ek}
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

/**
 * K-8c1: oyun sonu kutlama anı (≤ 1,2 sn): tahtanın içinde Raute patlaması, büyük skor, kutlama sesi ve titreşim (bir kez).
 * "Hareketi azalt" ya da kutlama kapalıysa patlama yok; skor ve başlık yine görünür. Ünite sonu katmanına dokunmaz.
 */
const KUTLA_RENK = ["var(--himmel)", "var(--ok)", "var(--kehribar)", "var(--wiese, var(--ok))"];
export function OyunKutlama({ baslik, skor, sevindi = true, children, test = "oyun-kutlama" }: { baslik: string; skor?: string; sevindi?: boolean; children?: ComponentChildren; test?: string }) {
  const hareket = sevindi && kutlamaAcik() && !hareketAzalt();
  useEffect(() => { if (sevindi) { efekt("kutlama"); haptic("success"); } else haptic("selection"); }, []);
  return <div class={`kit-oyun-kutla${hareket ? " hareket" : ""}`} data-test={test} data-hareket={hareket ? "1" : "0"}>
    {hareket && Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2, r = 90 + (i % 3) * 28;
      return <i key={i} class="kit-oyun-kutla-raute" aria-hidden="true"
        style={{ background: KUTLA_RENK[i % KUTLA_RENK.length], "--dx": `${Math.round(Math.cos(a) * r)}px`, "--dy": `${Math.round(Math.sin(a) * r)}px`, animationDelay: `${(i % 4) * 40}ms` }} />;
    })}
    {children}
    <p class="kt-de kit-oyun-gorev" data-test="oyun-bitti">{baslik}</p>
    {skor && <b class="kit-oyun-kutla-skor" data-test="oyun-kutla-skor">{skor}</b>}
  </div>;
}
