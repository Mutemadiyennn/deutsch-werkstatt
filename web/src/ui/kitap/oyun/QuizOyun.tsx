/**
 * K-8b md. 5: quiz (gövde `sec`). Soru başına 20 sn süre halkası; süre biterse doğrusu gösterilir, ceza yok (puansız sonuç,
 * üst üste sayacı bozulmaz). Üst üste doğru çarpanı (×1, ×2, ×3) şeritte; puanı kabuk çarpanla yazar. Süre yalnız bu oyunda;
 * destek basamağı 2 ve üstünde süre kapalı. Soru ve seçenekler `sec` gövdesinin kendisidir (kumanda sabit kalır).
 * Yapay zekâ çağrısı yok; çevrimdışı tam çalışır.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import type { Govde } from "../../../core/kitapTur.ts";
import type { Cevap, Hukum } from "../../../core/kitapOyna.ts";
import { quizCarpan, QUIZ_SURE_SN } from "../../../core/kitapOyun.ts";
import { haptic } from "../../../services/haptics.ts";
import { Rauten, type RState } from "../../raute.tsx";
import { SureHalkasi } from "../kit/oyun.tsx";
import { SecGovde } from "../govdeler.tsx";
import type { Gorunum } from "../../../core/kitapYonerge.ts";

type G = Extract<Govde, { tur: "sec" }>;

export function QuizOyun({ g, oge, tohum, kilit, hukum, onCevap, onSure, ustUste, sureli, gorunum = null }: {
  g: G; oge: number; tohum: string; kilit: boolean; hukum: Hukum | null; onCevap: (c: Cevap) => void;
  /** süre bitti: kabuk doğrusunu puansız gösterir */ onSure: () => void;
  /** üst üste doğru (kabuğun sayacı) */ ustUste: number;
  /** süre açık mı (destek basamağı 2 ve üstünde kapalı) */ sureli: boolean;
  gorunum?: Gorunum | null;
}) {
  const [kalan, setKalan] = useState(QUIZ_SURE_SN);
  const bitti = useRef(false);
  useEffect(() => {
    if (!sureli || kilit) return;
    const bas = Date.now() - (QUIZ_SURE_SN - kalan) * 1000;
    const t = setInterval(() => {
      const k = Math.max(0, QUIZ_SURE_SN - (Date.now() - bas) / 1000);
      setKalan(k);
      if (k <= 0 && !bitti.current) { bitti.current = true; clearInterval(t); haptic("error"); onSure(); }
    }, 250);
    return () => clearInterval(t);
    // kalan yalnız başlangıçta okunur (kilit açılınca kaldığı yerden)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sureli, kilit]);
  const carpan = quizCarpan(ustUste);
  const states: RState[] = g.ogeler.slice(0, 12).map((_, i) => (i < oge ? 1 : 0));
  return <>
    <div class="kit-oyun-serit" data-test="oyun-quiz" data-carpan={carpan} data-sureli={sureli ? "1" : "0"}>
      <SureHalkasi kalan={kalan} toplam={QUIZ_SURE_SN} kapali={!sureli || (kilit && hukum?.dogru !== null)} />
      {g.ogeler.length > 1 && <Rauten states={states} label={`${g.ogeler.length} sorunun ${oge}. sorusu bitti`} size={18} test="oyun-rauten" />}
      <span class={`kit-oyun-carpan${carpan > 1 ? " etkin" : ""}`} data-test="oyun-carpan" aria-label={`Puan çarpanı ${carpan}`}>×{carpan}</span>
    </div>
    <SecGovde g={g} oge={oge} tohum={tohum} kilit={kilit} hukum={hukum} onCevap={onCevap} gorunum={gorunum} />
  </>;
}
