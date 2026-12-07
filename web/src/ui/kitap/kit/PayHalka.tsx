/**
 * K-6b md. 3: günlük yapay zekâ payının küçük halkası (partner ekranının başlığı) ve hazır konuşma satırı.
 * Halka yalnız bilgi verir (dokunulmaz); kalan %20'nin altına inince kehribar renge döner.
 */
export function PayHalka({ yuzde, boy = 30 }: { yuzde: number; boy?: number }) {
  const y = Math.max(0, Math.min(100, Math.round(yuzde)));
  const r = (boy - 6) / 2, c = 2 * Math.PI * r;
  return <span class={`kit-pay${y < 20 ? " az" : ""}`} data-test="pay-halka" data-yuzde={y} role="img" aria-label={`Bugünkü yapay zekâ payı: %${y} kaldı`}>
    <svg width={boy} height={boy} viewBox={`0 0 ${boy} ${boy}`} aria-hidden="true">
      <circle class="kit-pay-iz" cx={boy / 2} cy={boy / 2} r={r} />
      <circle class="kit-pay-dolu" cx={boy / 2} cy={boy / 2} r={r} stroke-dasharray={`${(c * y) / 100} ${c}`} transform={`rotate(-90 ${boy / 2} ${boy / 2})`} />
    </svg>
    <b>%{y}</b>
  </span>;
}
/** Hazır konuşmanın ekranın üstündeki tek satırı */
export const HAZIR_NOT = "Bugünkü pay doldu; hazır konuşmayla devam ediyoruz.";
/** K-6b3: öğrenci yavaş ya da hatalı yanıtta "Yapay zekâsız devam"ı seçti (pay dolmadı) */
export const SECIM_NOT = "Yapay zekâsız devam ediyoruz; kalıpları sırayla söyle.";
export function HazirNot({ secim = false }: { secim?: boolean } = {}) {
  return <p class="kit-pay-not" data-test="hazir-not" data-neden={secim ? "secim" : "pay"} role="status">{secim ? SECIM_NOT : HAZIR_NOT}</p>;
}
