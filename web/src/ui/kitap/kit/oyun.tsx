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
